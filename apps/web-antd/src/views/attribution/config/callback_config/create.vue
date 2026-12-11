<script lang="ts" setup name="CreateAttributionCallbackConfig">
import type {
  AttributionCallbackConditionGroup,
  AttributionCallbackConfigItem,
  AttributionCallbackEventMapping,
  AttributionCallbackRatio,
  SaveAttributionCallbackConfigRequest,
} from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { message } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import {
  attributionCallbackConfigApi,
  sdkConfigApi,
} from '#/api/core/attribution';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  extractGroupNav,
} from '#/views/marketing/creation/components/form_layout/schema';

import ConditionGroupsEditor from './ConditionGroupsEditor.vue';
import {
  CALLBACK_CONTENT_OPTIONS,
  getMediaLabel,
  MEDIA_TYPE_OPTIONS,
  normalizeRatio,
} from './constants';
import EventMappingsEditor from './EventMappingsEditor.vue';
import RatioEditor from './RatioEditor.vue';

const emit = defineEmits(['pageReload']);

const isUpdate = ref(false);
const conditionGroups = ref<AttributionCallbackConditionGroup[]>([]);
const defaultRatio = ref<AttributionCallbackRatio>(normalizeRatio());
const projectOptions = ref<Array<{ label: string; value: string }>>([]);
const currentMedia = ref('');
const currentProjectId = ref('');
const eventMappings = ref<AttributionCallbackEventMapping[]>([]);
const loading = ref(false);

const title = computed(() => (isUpdate.value ? '编辑回传配置' : '新建回传配置'));

function mediaLabel(mediaType?: string) {
  return getMediaLabel(mediaType);
}

async function loadProjects() {
  if (projectOptions.value.length > 0) return;
  const res = await sdkConfigApi.fetchAvailableProjects();
  projectOptions.value = (res || []).map((item: any) => ({
    label: `${item.name}(${item.id})`,
    value: String(item.id),
  }));
}

function onProjectChange(projectId: string) {
  currentProjectId.value = String(projectId || '');
  eventMappings.value = [];
}

function onMediaChange(mediaType: string) {
  currentMedia.value = String(mediaType || '');
}

const formSchema = [
  {
    component: 'Input',
    fieldName: 'id',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  {
    component: 'Input',
    fieldName: 'status',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  defineFormGroup('callback-basic', '基础信息', [
    {
      component: 'Select',
      componentProps: {
        options: projectOptions,
        placeholder: '选择项目',
        showSearch: true,
        optionFilterProp: 'label',
        onChange: onProjectChange,
      },
      fieldName: 'projectId',
      rules: 'required',
      label: '项目',
      dependencies: {
        disabled: () => isUpdate.value,
        triggerFields: ['*'],
      },
    },
    {
      component: 'Input',
      componentProps: {
        placeholder: '例如 Vivo-用户提现-激活',
        maxlength: 64,
      },
      fieldName: 'name',
      rules: 'required',
      label: '配置名称',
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
        placeholder: '媒体账户 ID，留空取点击账户',
      },
      fieldName: 'advertiserId',
      label: '媒体账户',
    },
  ]),
  defineFormGroup('callback-mapping', '事件映射', [
    {
      component: 'Slot',
      fieldName: 'eventMappings',
      formItemClass: 'col-span-12 form-item-wide',
      hideLabel: true,
    },
  ]),
  defineFormGroup('callback-settings', '回传设置', [
    {
      component: 'RadioGroup',
      componentProps: {
        options: CALLBACK_CONTENT_OPTIONS,
        buttonStyle: 'solid',
        optionType: 'button',
      },
      defaultValue: 'COUNT_ONLY',
      fieldName: 'callbackContent',
      label: '回传内容',
    },
    {
      component: 'InputNumber',
      componentProps: {
        min: 0,
        placeholder: '数值越小优先级越高',
        class: 'w-full',
      },
      defaultValue: 100,
      fieldName: 'priority',
      label: '优先级',
    },
    {
      component: 'InputNumber',
      componentProps: {
        min: 0,
        max: 365,
        placeholder: '留空取归因配置窗口',
        class: 'w-full',
      },
      fieldName: 'callbackWindowDays',
      label: '回传窗口',
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: true,
      fieldName: 'enabled',
      label: '状态',
    },
  ]),
  defineFormGroup('callback-conditions', '条件组（整体生效）', [
    {
      component: 'Slot',
      fieldName: 'conditionGroups',
      formItemClass: 'col-span-12 form-item-wide',
      hideLabel: true,
    },
  ]),
  defineFormGroup('callback-default', '默认比例与备注', [
    {
      component: 'Slot',
      fieldName: 'defaultRatio',
      formItemClass: 'col-span-12 form-item-wide',
      hideLabel: true,
    },
    {
      component: 'Textarea',
      componentProps: {
        rows: 3,
        placeholder: '补充说明（可选）',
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

function buildPayload(values: Record<string, any>): SaveAttributionCallbackConfigRequest {
  const enabled = values.enabled !== false;
  const groups = conditionGroups.value.map((group) => ({
    ...group,
    filters: (group.filters || []).map((filter) => ({
      ...filter,
      windowHours: filter.windowHours ?? undefined,
    })),
  }));
  return {
    id: isUpdate.value ? String(values.id || '') : null,
    projectId: String(values.projectId || ''),
    name: String(values.name || '').trim(),
    mediaType: String(values.mediaType || ''),
    advertiserId: values.advertiserId
      ? String(values.advertiserId).trim()
      : undefined,
    eventMappings: eventMappings.value.map((mapping) => ({
      eventConfigId: mapping.eventConfigId
        ? String(mapping.eventConfigId)
        : null,
      eventDisplayName: mapping.eventDisplayName || '',
      eventName: mapping.eventName,
      mediaEventName: mapping.mediaEventName || '',
      mediaEventType: mapping.mediaEventType,
    })),
    callbackContent: values.callbackContent || 'COUNT_ONLY',
    priority: values.priority ?? 100,
    callbackWindowDays: values.callbackWindowDays ?? null,
    conditions: groups,
    defaultRatio: normalizeRatio(defaultRatio.value),
    remark: values.remark ? String(values.remark).trim() : undefined,
    status: enabled ? 1 : 9,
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
    console.log(eventMappings);
    if (!result.valid) return;

    const values = (await formApi.getValues()) as Record<string, any>;
    if (eventMappings.value.length === 0) {
      message.error('请选择系统事件并完成媒体事件映射');
      return;
    }
    if (eventMappings.value.some((mapping) => !mapping.mediaEventType)) {
      message.error('请为每个系统事件选择对应的媒体事件');
      return;
    }
    const payload = buildPayload(values);
    loading.value = true;
    try {
      await attributionCallbackConfigApi.saveConfig(payload);
      message.success(isUpdate.value ? '配置已更新' : '配置已创建');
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
    await loadProjects();
    const data = drawerApi.getData() as
      | (Partial<AttributionCallbackConfigItem> & { projectId?: string })
      | undefined;
    isUpdate.value = Boolean(data?.id);

    const projectId = String(data?.projectId || '');
    currentProjectId.value = projectId;
    currentMedia.value = data?.mediaType || '';
    eventMappings.value = (data?.eventMappings || []).map((mapping) => ({
      ...mapping,
      eventConfigId: mapping.eventConfigId
        ? String(mapping.eventConfigId)
        : null,
    }));
    conditionGroups.value = (data?.conditions || []).map((group) => ({
      ...group,
      enabled: group.enabled !== false,
      logic: group.logic || 'AND',
      filters: (group.filters || []).map((filter) => ({ ...filter })),
      ratio: normalizeRatio(group.ratio),
      callbackContent: group.callbackContent ?? null,
      remark: group.remark ?? '',
    }));
    defaultRatio.value = normalizeRatio(data?.defaultRatio);

    await formApi.setValues({
      id: data?.id ? String(data.id) : '',
      projectId,
      name: data?.name || '',
      mediaType: data?.mediaType || '',
      advertiserId: data?.advertiserId || '',
      callbackContent: data?.callbackContent || 'COUNT_ONLY',
      priority: data?.priority ?? 100,
      callbackWindowDays: data?.callbackWindowDays ?? undefined,
      enabled: data?.id ? data.status === 1 : true,
      remark: data?.remark || '',
    });
  },
});
</script>

<template>
  <Drawer :title="title" class="w-[1100px]" :loading="loading">
    <div class="callback-editor">
      <div v-if="currentMedia" class="callback-editor-hint">
        当前媒体：{{ mediaLabel(currentMedia) }}，媒体事件来自
        system_behavior_type_list。
      </div>
      <GroupedFormShell :groups="formGroups">
        <Form>
          <template #eventMappings>
            <EventMappingsEditor
              v-model="eventMappings"
              :media-type="currentMedia"
              :project-id="currentProjectId"
            />
          </template>
          <template #conditionGroups>
            <ConditionGroupsEditor
              v-model="conditionGroups"
              :project-id="currentProjectId"
            />
          </template>
          <template #defaultRatio>
            <div class="default-ratio">
              <div class="default-ratio-hint">
                未命中任何条件组时使用该比例；留空等同于全部回传。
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
.callback-editor {
  padding-bottom: 8px;
}

.callback-editor-hint {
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
