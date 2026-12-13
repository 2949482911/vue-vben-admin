<script lang="ts" setup name="CallbackConfigIndex">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionCallbackConfigItem,
  SaveAttributionCallbackConfigRequest,
} from '#/api/models/attribution';

import { onMounted, ref } from 'vue';

import { Page, useVbenDrawer } from '@vben/common-ui';

import { Button, message, Switch, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  attributionCallbackConfigApi,
  sdkConfigApi,
} from '#/api/core/attribution';

import ApplyTemplateDrawer from './ApplyTemplateDrawer.vue';
import {
  getCallbackContentLabel,
  getMediaColor,
  getMediaLabel,
  MEDIA_TYPE_OPTIONS,
} from './constants';
import CreateCallbackConfig from './create.vue';

const [CreateDrawer, createDrawerApi] = useVbenDrawer({
  connectedComponent: CreateCallbackConfig,
});
const [ApplyDrawer, applyDrawerApi] = useVbenDrawer({
  connectedComponent: ApplyTemplateDrawer,
});

const projectOptions = ref<Array<{ label: string; value: string }>>([]);
const currentProjectId = ref('');

async function loadProjects() {
  const res = await sdkConfigApi.fetchAvailableProjects();
  projectOptions.value = (res || []).map((item: any) => ({
    label: `${item.name}(${item.id})`,
    value: String(item.id),
  }));
  return projectOptions.value;
}

function openCreateDrawer(row?: AttributionCallbackConfigItem) {
  createDrawerApi.setData(
    row ? { ...row } : { projectId: currentProjectId.value },
  );
  createDrawerApi.open();
}

function openApplyDrawer(templateId?: string) {
  applyDrawerApi.setData({
    projectId: currentProjectId.value,
    ...(templateId ? { templateId } : {}),
  });
  applyDrawerApi.open();
}

function toSavePayload(
  row: AttributionCallbackConfigItem,
  status: number,
): SaveAttributionCallbackConfigRequest {
  return {
    id: String(row.id),
    projectId: String(row.projectId),
    name: row.name,
    mediaType: row.mediaType,
    advertiserId: row.advertiserId || undefined,
    eventMappings: (row.eventMappings || []).map((mapping) => ({
      ...mapping,
      eventConfigId: mapping.eventConfigId
        ? String(mapping.eventConfigId)
        : null,
    })),
    callbackContent: row.callbackContent,
    priority: row.priority,
    callbackWindowDays: row.callbackWindowDays ?? null,
    conditions: row.conditions || [],
    defaultRatio: row.defaultRatio || { mode: 'ALL' },
    remark: row.remark || undefined,
    status,
  };
}

async function toggleStatus(row: AttributionCallbackConfigItem) {
  const nextStatus = row.status === 1 ? 9 : 1;
  await attributionCallbackConfigApi.saveConfig(toSavePayload(row, nextStatus));
  message.success(nextStatus === 1 ? '配置已启用' : '配置已停用');
  pageReload();
}

const formOptions: VbenFormProps = {
  schema: [
    {
      component: 'Select',
      componentProps: {
        options: projectOptions,
        placeholder: '选择项目',
        showSearch: true,
        optionFilterProp: 'label',
      },
      fieldName: 'projectId',
      label: '项目',
      rules: 'required',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: MEDIA_TYPE_OPTIONS,
        placeholder: '全部媒体',
      },
      fieldName: 'mediaType',
      label: '媒体类型',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '配置名称 / 系统事件' },
      fieldName: 'keyword',
      label: '关键字',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: [
          { label: '启用', value: 1 },
          { label: '停用', value: 9 },
        ],
        placeholder: '全部状态',
      },
      fieldName: 'status',
      label: '状态',
    },
  ],
  showCollapseButton: true,
  submitOnEnter: true,
  compact: true,
};

const gridOptions: VxeGridProps<AttributionCallbackConfigItem> = {
  border: true,
  height: 'auto',
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'name',
      title: '配置名称',
      minWidth: 200,
      slots: { default: 'name' },
    },
    {
      field: 'mediaType',
      title: '媒体',
      width: 110,
      slots: { default: 'mediaType' },
    },
    {
      field: 'eventMappings',
      title: '事件映射',
      minWidth: 260,
      slots: { default: 'eventMappings' },
    },
    {
      field: 'callbackContent',
      title: '回传内容',
      width: 120,
      formatter: ({ cellValue }) =>
        getCallbackContentLabel(cellValue as string),
    },
    {
      field: 'conditions',
      title: '条件组',
      width: 90,
      formatter: ({ cellValue }) => (cellValue as unknown[])?.length ?? 0,
    },
    { field: 'priority', title: '优先级', width: 80 },
    {
      field: 'status',
      title: '状态',
      width: 90,
      slots: { default: 'status' },
    },
    {
      field: 'updateTime',
      title: '更新时间',
      width: 170,
      formatter: ({ cellValue }) => formatDateTime(cellValue as string),
    },
    {
      field: 'action',
      title: '操作',
      width: 150,
      fixed: 'right',
      slots: { default: 'action' },
    },
  ],
  keepSource: true,
  pagerConfig: {},
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        const values = (formValues || {}) as Record<string, any>;
        const projectId = String(values.projectId || currentProjectId.value || '');
        currentProjectId.value = projectId;
        if (!projectId) {
          return { items: [], total: 0 };
        }
        const list =
          (await attributionCallbackConfigApi.fetchConfigList({
            projectId,
            mediaType: values.mediaType || undefined,
          })) || [];
        const keyword = String(values.keyword || '').trim().toLowerCase();
        const filtered = list.filter((item) => {
          if (values.status && item.status !== values.status) return false;
          if (!keyword) return true;
          return [
            item.name,
            ...(item.eventMappings || []).flatMap((mapping) => [
              mapping.eventName,
              mapping.eventDisplayName,
              mapping.mediaEventName,
              mapping.mediaEventType,
            ]),
          ]
            .filter(Boolean)
            .some((text) => String(text).toLowerCase().includes(keyword));
        });
        const start = (page.currentPage - 1) * page.pageSize;
        return {
          items: filtered.slice(start, start + page.pageSize),
          total: filtered.length,
        };
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

async function pageReload(projectId?: string) {
  if (projectId) {
    const project = String(projectId);
    currentProjectId.value = project;
    await gridApi.formApi?.setValues({ projectId: project });
  }
  gridApi.query();
}

function formatDateTime(value?: string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

async function initProject() {
  const options = await loadProjects();
  if (options.length === 0) return;
  const formValues = (await gridApi.formApi?.getValues()) || {};
  if (!formValues.projectId) {
    await gridApi.formApi?.setValues({ projectId: options[0]!.value });
  }
  currentProjectId.value = String(formValues.projectId || options[0]!.value);
  pageReload();
}

onMounted(initProject);
</script>

<template>
  <Page>
    <Grid>
      <template #name="{ row }">
        <div class="config-name-line">
          <span class="config-name">{{ row.name }}</span>
          <span class="config-version">v{{ row.version }}</span>
        </div>
      </template>

      <template #eventMappings="{ row }">
        <div class="mapping-pairs">
          <span
            v-for="mapping in (row.eventMappings || []).slice(0, 2)"
            :key="mapping.eventConfigId || mapping.eventName"
            class="mapping-pair"
          >
            <code>{{ mapping.eventName }}</code>
            <span>→</span>
            <b>{{ mapping.mediaEventName || mapping.mediaEventType }}</b>
          </span>
          <Tag v-if="(row.eventMappings || []).length > 2">
            +{{ row.eventMappings.length - 2 }}
          </Tag>
        </div>
      </template>

      <template #mediaType="{ row }">
        <Tag :color="getMediaColor(row.mediaType)">
          {{ getMediaLabel(row.mediaType) }}
        </Tag>
      </template>

      <template #status="{ row }">
        <Switch
          :checked="row.status === 1"
          size="small"
          @click="toggleStatus(row)"
        />
      </template>

      <template #action="{ row }">
        <Button type="link" size="small" @click="openCreateDrawer(row)">
          编辑
        </Button>
        <Button type="link" size="small" @click="openApplyDrawer()">
          应用模板
        </Button>
      </template>

      <template #toolbar-tools>
        <Button type="primary" @click="openCreateDrawer()">新建配置</Button>
        <Button class="ml-2" @click="openApplyDrawer()">应用模板</Button>
      </template>
    </Grid>
    <CreateDrawer @page-reload="pageReload" />
    <ApplyDrawer @page-reload="pageReload" />
  </Page>
</template>

<style scoped lang="scss">
.config-name-line {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
}

.config-name {
  overflow: hidden;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.config-version {
  flex: none;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.mapping-pairs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.mapping-pair {
  display: inline-flex;
  gap: 3px;
  align-items: center;
  padding: 2px 6px;
  font-size: 11px;
  background: hsl(var(--muted) / 35%);
  border-radius: 5px;
}

.mapping-pair code {
  font-size: 10.5px;
}

.mapping-pair b {
  font-weight: 500;
}
</style>
