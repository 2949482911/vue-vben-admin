<script lang="ts" setup name="ApplyAttributionCallbackTemplate">
import type {
  ApplyAttributionCallbackTemplateRequest,
  AttributionCallbackTemplateItem,
} from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import {
  Checkbox,
  Empty,
  Input,
  message,
  Tag,
} from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import {
  attributionCallbackConfigApi,
  sdkConfigApi,
} from '#/api/core/attribution';

import { getMediaColor, getMediaLabel } from './constants';

const emit = defineEmits(['pageReload']);

const templates = ref<AttributionCallbackTemplateItem[]>([]);
const projectOptions = ref<Array<{ label: string; value: string }>>([]);
const selectedTemplateIds = ref<string[]>([]);
const templateSearch = ref('');
const fixedProjectId = ref('');
const fixedProjectLabel = ref('');
const loading = ref(false);

const title = computed(() =>
  fixedProjectId.value ? '应用模板到当前项目' : '应用回传模板',
);

const selectedTemplates = computed(() =>
  templates.value.filter((template) =>
    selectedTemplateIds.value.includes(String(template.id)),
  ),
);

const filteredTemplates = computed(() => {
  const keyword = templateSearch.value.trim().toLowerCase();
  if (!keyword) return templates.value;
  return templates.value.filter((template) =>
    [
      template.name,
      template.productName,
      template.mediaType,
      template.remark,
      ...(template.eventMappings || []).flatMap((mapping) => [
        mapping.eventName,
        mapping.eventDisplayName,
      ]),
    ]
      .filter(Boolean)
      .some((text) => String(text).toLowerCase().includes(keyword)),
  );
});

const totalMappingCount = computed(() =>
  selectedTemplates.value.reduce(
    (sum, template) => sum + (template.eventMappings?.length || 0),
    0,
  ),
);

async function loadTemplates() {
  templates.value =
    (await attributionCallbackConfigApi.fetchTemplateList()) || [];
}

async function loadProjects() {
  const res = await sdkConfigApi.fetchAvailableProjects();
  projectOptions.value = (res || []).map((item: any) => ({
    label: `${item.name}(${item.id})`,
    value: String(item.id),
  }));
  return projectOptions.value;
}

function isSelected(templateId: string) {
  return selectedTemplateIds.value.includes(templateId);
}

function toggleTemplate(templateId: string) {
  if (isSelected(templateId)) {
    selectedTemplateIds.value = selectedTemplateIds.value.filter(
      (id) => id !== templateId,
    );
    return;
  }
  if (selectedTemplateIds.value.length >= 100) {
    message.warning('单次最多选择 100 个模板');
    return;
  }
  selectedTemplateIds.value = [...selectedTemplateIds.value, templateId];
}

const formSchema = [
  {
    component: 'Input',
    fieldName: 'projectIdLocked',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  {
    component: 'Select',
    componentProps: {
      options: projectOptions,
      placeholder: '选择项目',
      showSearch: true,
      optionFilterProp: 'label',
    },
    dependencies: {
      show: (values: Record<string, any>) => !values.projectIdLocked,
      triggerFields: ['projectIdLocked'],
    },
    fieldName: 'projectId',
    rules: 'required',
    label: '项目',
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
    if (selectedTemplateIds.value.length === 0) {
      message.error('请至少选择一个回传模板');
      return;
    }
    const values = (await formApi.getValues()) as Record<string, any>;
    const projectId = String(values.projectId || fixedProjectId.value);
    loading.value = true;
    try {
      const payload: ApplyAttributionCallbackTemplateRequest = {
        advertiserId: values.advertiserId || undefined,
        projectId,
        status: 1,
        templateIds: [...selectedTemplateIds.value],
      };
      const response =
        await attributionCallbackConfigApi.applyTemplate(payload);
      const count =
        response?.appliedCount ||
        response?.createdConfigIds?.length ||
        selectedTemplateIds.value.length;
      message.success(`已应用 ${count} 个模板，生成 ${count} 条回传配置`);
      emit('pageReload', projectId);
      await formApi.reset();
      await drawerApi.close();
    } finally {
      loading.value = false;
    }
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) return;
    const [projects] = await Promise.all([loadProjects(), loadTemplates()]);
    const data = drawerApi.getData() as
      | undefined
      | {
          projectId?: string;
          templateId?: string;
          templateIds?: string[];
        };
    fixedProjectId.value = data?.projectId ? String(data.projectId) : '';
    fixedProjectLabel.value =
      projects.find((item) => item.value === fixedProjectId.value)?.label ||
      fixedProjectId.value;
    templateSearch.value = '';
    selectedTemplateIds.value = data?.templateIds
      ? data.templateIds.map(String)
      : data?.templateId
        ? [String(data.templateId)]
        : [];
    await formApi.reset();
    await formApi.setValues({
      advertiserId: '',
      projectId: data?.projectId ? String(data.projectId) : undefined,
      projectIdLocked: Boolean(data?.projectId),
    });
  },
});
</script>

<template>
  <Drawer :title="title" class="w-[760px]" :loading="loading">
    <div class="apply-template">
      <div v-if="fixedProjectId" class="fixed-project">
        <span>当前项目</span>
        <b>{{ fixedProjectLabel }}</b>
      </div>
      <Form />

      <div class="template-picker">
        <div class="picker-head">
          <div>
            <h3>选择回传模板</h3>
            <p>支持多选，批量复制到当前项目并生成多条回传配置。</p>
          </div>
          <Tag color="blue">
            已选 {{ selectedTemplateIds.length }} 个
          </Tag>
        </div>
        <Input
          v-model:value="templateSearch"
          allow-clear
          placeholder="搜索模板名称 / 产品 / 系统事件"
        />
        <div class="template-list">
          <Empty
            v-if="filteredTemplates.length === 0"
            :image-style="{ height: '48px' }"
            description="暂无可用模板，请先到回传模板库创建"
          />
          <div
            v-for="template in filteredTemplates"
            :key="template.id"
            class="template-item"
            :class="{ 'is-selected': isSelected(String(template.id)) }"
            @click="toggleTemplate(String(template.id))"
          >
            <Checkbox
              :checked="isSelected(String(template.id))"
              @click.stop="toggleTemplate(String(template.id))"
            />
            <div class="template-main">
              <div class="template-title">
                <span>{{ template.name }}</span>
                <Tag v-if="template.builtIn" color="blue">系统预置</Tag>
                <Tag :color="getMediaColor(template.mediaType)">
                  {{ getMediaLabel(template.mediaType) }}
                </Tag>
              </div>
              <div class="template-meta">
                {{ template.productName || '未标注投放产品' }} ·
                {{ template.eventMappings?.length ?? 0 }} 组事件映射 ·
                {{ template.conditions?.length ?? 0 }} 组条件
              </div>
              <div v-if="template.remark" class="template-remark">
                {{ template.remark }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="selectedTemplates.length > 0" class="selected-summary">
        <div>
          <strong>{{ selectedTemplates.length }} 个模板</strong>
          <span>共 {{ totalMappingCount }} 组事件映射</span>
        </div>
        <p>
          应用后将在当前项目生成 {{ selectedTemplates.length }}
          条回传配置，事件按系统内置事件自动匹配。
        </p>
        <div class="selected-tags">
          <Tag
            v-for="template in selectedTemplates"
            :key="template.id"
            closable
            @close="toggleTemplate(String(template.id))"
          >
            {{ template.name }}
          </Tag>
        </div>
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.apply-template {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.fixed-project {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 9px 12px;
  font-size: 12px;
  color: hsl(var(--foreground));
  background: hsl(var(--primary) / 6%);
  border: 1px solid hsl(var(--primary) / 15%);
  border-radius: 8px;
}

.fixed-project span {
  color: hsl(var(--muted-foreground));
}

.template-picker {
  padding: 14px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.picker-head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 10px;
}

.picker-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.picker-head p {
  margin: 4px 0 0;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.template-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 300px;
  margin-top: 10px;
  overflow-y: auto;
}

.template-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 12px;
  cursor: pointer;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  transition:
    border-color 0.15s,
    background 0.15s;
}

.template-item:hover {
  background: hsl(var(--muted) / 25%);
}

.template-item.is-selected {
  background: hsl(var(--primary) / 6%);
  border-color: hsl(var(--primary) / 40%);
}

.template-main {
  flex: 1;
  min-width: 0;
}

.template-title {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  font-weight: 500;
}

.template-meta {
  margin-top: 4px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.template-remark {
  margin-top: 3px;
  overflow: hidden;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selected-summary {
  padding: 12px;
  font-size: 12px;
  background: hsl(var(--primary) / 5%);
  border: 1px solid hsl(var(--primary) / 15%);
  border-radius: 8px;
}

.selected-summary > div:first-child {
  display: flex;
  gap: 10px;
  align-items: center;
}

.selected-summary span {
  color: hsl(var(--muted-foreground));
}

.selected-summary p {
  margin: 6px 0;
  color: hsl(var(--muted-foreground));
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
