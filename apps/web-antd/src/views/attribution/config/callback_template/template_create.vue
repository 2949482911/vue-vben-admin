<script lang="ts" setup name="CreateAttributionCallbackTemplate">
import type {
  AttributionCallbackConditionGroup,
  AttributionCallbackEventMapping,
  AttributionCallbackRatio,
  AttributionCallbackTemplateItem,
  SaveAttributionCallbackTemplateRequest,
} from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { message } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import { attributionCallbackConfigApi } from '#/api/core/attribution';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  extractGroupNav,
} from '#/views/marketing/creation/components/form_layout/schema';

import ConditionGroupsEditor from '../callback_config/ConditionGroupsEditor.vue';
import {
  CALLBACK_CONTENT_OPTIONS,
  getMediaLabel,
  MEDIA_TYPE_OPTIONS,
  normalizeRatio,
} from '../callback_config/constants';
import EventMappingsEditor from '../callback_config/EventMappingsEditor.vue';
import RatioEditor from '../callback_config/RatioEditor.vue';

const emit = defineEmits(['pageReload']);

const isUpdate = ref(false);
const currentMedia = ref('');
const eventMappings = ref<AttributionCallbackEventMapping[]>([]);
const conditionGroups = ref<AttributionCallbackConditionGroup[]>([]);
const defaultRatio = ref<AttributionCallbackRatio>(normalizeRatio());
const loading = ref(false);

const title = computed(() =>
  isUpdate.value ? '编辑回传模板' : '新建回传模板',
);

function onMediaChange(mediaType: string) {
  currentMedia.value = String(mediaType || '');
}

function mediaLabel(mediaType?: string) {
  return getMediaLabel(mediaType);
}

const formSchema = [
  {
    component: 'Input',
    fieldName: 'id',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  defineFormGroup('template-basic', '基本信息', [
    {
      component: 'Input',
      componentProps: {
        maxlength: 64,
        placeholder: '例如 付费分档策略',
      },
      fieldName: 'name',
      rules: 'required',
      label: '模板名称',
    },
    {
      component: 'Select',
      componentProps: {
        options: MEDIA_TYPE_OPTIONS,
        placeholder: '选择媒体',
        onChange: onMediaChange,
      },
      fieldName: 'mediaType',
      rules: 'required',
      label: '媒体类型',
    },
    {
      component: 'Input',
      componentProps: {
        maxlength: 64,
        placeholder: '例如 巨量引擎',
      },
      fieldName: 'productName',
      label: '投放产品',
    },
    {
      component: 'RadioGroup',
      componentProps: {
        buttonStyle: 'solid',
        optionType: 'button',
        options: CALLBACK_CONTENT_OPTIONS,
      },
      defaultValue: 'COUNT_ONLY',
      fieldName: 'callbackContent',
      label: '回传内容',
    },
    {
      component: 'InputNumber',
      componentProps: { class: 'w-full', min: 0 },
      defaultValue: 0,
      fieldName: 'sortOrder',
      label: '排序',
    },
  ]),
  defineFormGroup('template-mapping', '事件映射', [
    {
      component: 'Slot',
      fieldName: 'eventMappings',
      formItemClass: 'col-span-12 form-item-wide',
      hideLabel: true,
    },
  ]),
  defineFormGroup('template-conditions', '条件组（整体生效）', [
    {
      component: 'Slot',
      fieldName: 'conditionGroups',
      formItemClass: 'col-span-12 form-item-wide',
      hideLabel: true,
    },
  ]),
  defineFormGroup('template-default', '默认比例与备注', [
    {
      component: 'Slot',
      fieldName: 'defaultRatio',
      formItemClass: 'col-span-12 form-item-wide',
      hideLabel: true,
    },
    {
      component: 'Textarea',
      componentProps: {
        placeholder: '模板用途说明（可选）',
        rows: 3,
      },
      fieldName: 'remark',
      label: '备注',
    },
  ]),
];

const formGroups = extractGroupNav(formSchema);

const [Form, formApi] = useVbenForm({
  showDefaultActions: false,
  wrapperClass: 'grid-cols-12',
  commonConfig: {
    componentProps: { class: 'w-full' },
    labelClass: 'whitespace-nowrap pr-3',
    labelWidth: 128,
  },
  layout: 'horizontal',
  schema: formSchema,
});

function buildPayload(
  values: Record<string, any>,
): SaveAttributionCallbackTemplateRequest {
  return {
    id: isUpdate.value && values.id ? String(values.id) : null,
    name: String(values.name || '').trim(),
    category: 'CUSTOM',
    productName: values.productName
      ? String(values.productName).trim()
      : undefined,
    mediaType: String(values.mediaType || ''),
    eventMappings: eventMappings.value.map((item) => ({
      ...item,
      eventConfigId: null,
    })),
    callbackContent: values.callbackContent || 'COUNT_ONLY',
    conditions: conditionGroups.value,
    defaultRatio: normalizeRatio(defaultRatio.value),
    remark: values.remark ? String(values.remark).trim() : undefined,
    sortOrder: values.sortOrder ?? 0,
  };
}

const [Drawer, drawerApi] = useVbenDrawer({
  closeOnPressEscape: true,
  async onCancel() {
    await formApi.reset();
    isUpdate.value = false;
    await drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) return;
    if (eventMappings.value.length === 0) {
      message.error('请选择系统事件并完成媒体事件映射');
      return;
    }
    if (eventMappings.value.some((item) => !item.mediaEventType)) {
      message.error('请为每个系统事件选择对应的媒体事件');
      return;
    }
    const values = (await formApi.getValues()) as Record<string, any>;
    loading.value = true;
    try {
      await attributionCallbackConfigApi.saveTemplate(
        buildPayload(values),
      );
      message.success(isUpdate.value ? '模板已更新' : '模板已创建');
      emit('pageReload');
      await formApi.reset();
      await drawerApi.close();
    } finally {
      loading.value = false;
    }
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      isUpdate.value = false;
      return;
    }
    const data = drawerApi.getData() as
      | Partial<AttributionCallbackTemplateItem>
      | undefined;
    isUpdate.value = Boolean(data?.id);
    currentMedia.value = data?.mediaType || '';
    eventMappings.value = (data?.eventMappings || []).map((item) => ({
      ...item,
      eventConfigId: null,
    }));
    conditionGroups.value = (data?.conditions || []).map((group) => ({
      ...group,
      enabled: group.enabled !== false,
      filters: (group.filters || []).map((filter) => ({ ...filter })),
      logic: group.logic || 'AND',
      ratio: normalizeRatio(group.ratio),
    }));
    defaultRatio.value = normalizeRatio(data?.defaultRatio);
    await formApi.setValues({
      callbackContent: data?.callbackContent || 'COUNT_ONLY',
      id: data?.id ? String(data.id) : '',
      mediaType: data?.mediaType || '',
      name: data?.name || '',
      productName: data?.productName || '',
      remark: data?.remark || '',
      sortOrder: data?.sortOrder ?? 0,
    });
  },
});
</script>

<template>
  <Drawer :title="title" class="w-[1100px]" :loading="loading">
    <div class="template-editor">
      <div v-if="currentMedia" class="editor-hint">
        当前媒体：{{ mediaLabel(currentMedia) }}。模板只保存系统事件名称，应用时按目标项目匹配事件 ID。
      </div>
      <GroupedFormShell :groups="formGroups">
        <Form>
          <template #eventMappings>
            <EventMappingsEditor
              v-model="eventMappings"
              :media-type="currentMedia"
              template-mode
            />
          </template>
          <template #conditionGroups>
            <ConditionGroupsEditor
              v-model="conditionGroups"
              template-mode
            />
          </template>
          <template #defaultRatio>
            <div class="default-ratio">
              <div class="default-ratio-hint">
                未命中任何条件组时使用该比例。
              </div>
              <RatioEditor v-model="defaultRatio" />
            </div>
          </template>
        </Form>
      </GroupedFormShell>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.template-editor {
  padding-bottom: 8px;
}

.editor-hint {
  padding: 8px 12px;
  margin-bottom: 12px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--primary) / 6%);
  border-radius: 8px;
}

.default-ratio {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.default-ratio-hint {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}
</style>
