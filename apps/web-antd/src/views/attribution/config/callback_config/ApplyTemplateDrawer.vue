<script lang="ts" setup name="ApplyAttributionCallbackTemplate">
import type {
  ApplyAttributionCallbackTemplateRequest,
  AttributionCallbackTemplateItem,
} from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { message } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import {
  attributionCallbackConfigApi,
  sdkConfigApi,
} from '#/api/core/attribution';

import { getMediaLabel } from './constants';

const emit = defineEmits(['pageReload']);

const templates = ref<AttributionCallbackTemplateItem[]>([]);
const projectOptions = ref<Array<{ label: string; value: string }>>([]);
const selectedTemplate = ref<AttributionCallbackTemplateItem | null>(null);
const loading = ref(false);

const title = computed(() => '应用回传模板');

async function loadTemplates() {
  templates.value = (await attributionCallbackConfigApi.fetchTemplateList()) || [];
}

async function loadProjects() {
  const res = await sdkConfigApi.fetchAvailableProjects();
  projectOptions.value = (res || []).map((item: any) => ({
    label: `${item.name}(${item.id})`,
    value: String(item.id),
  }));
}

const templateOptions = computed(() =>
  templates.value.map((template) => ({
    label: `${template.name}${template.builtIn ? ' · 系统预置' : ''} · ${getMediaLabel(template.mediaType)}`,
    value: String(template.id),
  })),
);

function onTemplateChange(templateId: string) {
  const template =
    templates.value.find((item) => String(item.id) === String(templateId)) ||
    null;
  selectedTemplate.value = template;
  if (template) {
    void formApi.setValues({
      name: template.name,
      advertiserId: '',
    });
  }
}

const formSchema = [
  {
    component: 'Select',
    componentProps: {
      options: templateOptions,
      placeholder: '选择回传模板',
      showSearch: true,
      optionFilterProp: 'label',
      onChange: onTemplateChange,
    },
    fieldName: 'templateId',
    rules: 'required',
    label: '回传模板',
  },
  {
    component: 'Select',
    componentProps: {
      options: projectOptions,
      placeholder: '选择项目',
      showSearch: true,
      optionFilterProp: 'label',
    },
    fieldName: 'projectId',
    rules: 'required',
    label: '项目',
  },
  {
    component: 'Input',
    componentProps: { placeholder: '默认取模板名称', maxlength: 64 },
    fieldName: 'name',
    label: '配置名称',
  },
  {
    component: 'Input',
    componentProps: { placeholder: '媒体账户 ID，留空取点击账户' },
    fieldName: 'advertiserId',
    label: '媒体账户',
  },
];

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

const [Drawer, drawerApi] = useVbenDrawer({
  async onCancel() {
    await formApi.reset();
    await drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) return;
    const values = (await formApi.getValues()) as Record<string, any>;
    loading.value = true;
    try {
      const payload: ApplyAttributionCallbackTemplateRequest = {
        templateId: String(values.templateId),
        projectId: String(values.projectId),
        name: values.name || undefined,
        advertiserId: values.advertiserId || undefined,
        status: 1,
      };
      await attributionCallbackConfigApi.applyTemplate(payload);
      message.success('模板已应用，生成新的回传配置');
      emit('pageReload');
      await formApi.reset();
      await drawerApi.close();
    } finally {
      loading.value = false;
    }
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) return;
    await Promise.all([loadProjects(), loadTemplates()]);
    const data = drawerApi.getData() as
      | undefined
      | { projectId?: string; templateId?: string };
    selectedTemplate.value = null;
    await formApi.reset();
    await formApi.setValues({
      projectId: data?.projectId ? String(data.projectId) : undefined,
      templateId: data?.templateId ? String(data.templateId) : undefined,
    });
    if (data?.templateId) {
      onTemplateChange(String(data.templateId));
    }
  },
});
</script>

<template>
  <Drawer :title="title" class="w-[720px]" :loading="loading">
    <div class="apply-template">
      <Form />
      <div v-if="selectedTemplate" class="template-preview">
        <div class="template-preview-title">模板内容预览</div>
        <div class="template-preview-row">
          <span>媒体</span>{{ getMediaLabel(selectedTemplate.mediaType) }}
        </div>
        <div class="template-preview-row">
          <span>事件映射</span>
          {{ selectedTemplate.eventMappings?.length ?? 0 }} 组 · 一一映射
        </div>
        <div class="mapping-preview">
          <div
            v-for="mapping in selectedTemplate.eventMappings || []"
            :key="mapping.eventName"
            class="mapping-preview-row"
          >
            <code>{{ mapping.eventName }}</code>
            <span>→</span>
            <b>{{ mapping.mediaEventName || mapping.mediaEventType }}</b>
          </div>
        </div>
        <div class="template-preview-row">
          <span>条件组</span>{{ selectedTemplate.conditions?.length ?? 0 }} 组
        </div>
        <div v-if="selectedTemplate.remark" class="template-preview-row">
          <span>备注</span>{{ selectedTemplate.remark }}
        </div>
        <div class="template-preview-note">
          应用时按系统事件名称匹配目标项目事件，缺事件会阻止应用。
        </div>
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.apply-template {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.template-preview {
  padding: 12px;
  font-size: 12px;
  background: hsl(var(--muted) / 40%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.template-preview-title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 500;
}

.template-preview-row {
  display: flex;
  gap: 12px;
  padding: 3px 0;
  color: hsl(var(--foreground));
}

.template-preview-row span {
  width: 72px;
  color: hsl(var(--muted-foreground));
}

.mapping-preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 0 8px 84px;
}

.mapping-preview-row {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 11px;
}

.mapping-preview-row code {
  font-size: 10.5px;
}

.mapping-preview-row b {
  font-weight: 500;
}

.template-preview-note {
  padding-top: 6px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  border-top: 1px dashed hsl(var(--border));
}
</style>
