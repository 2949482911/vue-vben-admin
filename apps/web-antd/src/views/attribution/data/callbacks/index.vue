<script lang="ts" setup name="AttributionCallbacks">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionCallbackLog,
  AttributionCallbackStatus,
  AttributionCallbackSummary,
} from '#/api/models/attribution';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';

import { attributionDataApi } from '../../api';
import { useAttributionProject } from '../../composables/useAttributionProject';
import {
  CALLBACK_STATUS_OPTIONS,
  callbackStatusMeta,
  displayId,
} from '../../utils/display';

const PLATFORM_OPTIONS = [
  { label: '巨量引擎', value: '巨量引擎' },
  { label: '腾讯广告', value: '腾讯广告' },
  { label: 'vivo', value: 'vivo' },
  { label: 'OPPO', value: 'OPPO' },
];

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const summary = ref<AttributionCallbackSummary | null>(null);

const spanClass = 'col-span-12 md:col-span-6 xl:col-span-4 2xl:col-span-3';

const formOptions: VbenFormProps = {
  collapsed: false,
  compact: true,
  showCollapseButton: true,
  submitOnEnter: true,
  wrapperClass: 'grid-cols-12',
  schema: [
    {
      component: 'Select',
      componentProps: {
        options: projectSelectOptions,
        placeholder: '请选择项目',
        showSearch: true,
        optionFilterProp: 'label',
      },
      fieldName: 'projectId',
      formItemClass: spanClass,
      label: '项目',
      rules: 'required',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: PLATFORM_OPTIONS,
        placeholder: '全部平台',
      },
      fieldName: 'platform',
      formItemClass: spanClass,
      label: '平台',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '事件名称' },
      fieldName: 'eventName',
      formItemClass: spanClass,
      label: '事件',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: CALLBACK_STATUS_OPTIONS.map((item) => ({
          label: item.label,
          value: item.value,
        })),
        placeholder: '全部状态',
      },
      fieldName: 'status',
      formItemClass: spanClass,
      label: '状态',
    },
    {
      component: 'RangePicker',
      componentProps: {
        allowClear: true,
        showTime: true,
        valueFormat: 'YYYY-MM-DD HH:mm:ss',
      },
      fieldName: 'timeRange',
      formItemClass: 'col-span-12 md:col-span-6 xl:col-span-4',
      label: '时间',
    },
  ],
};

const gridOptions: VxeGridProps<AttributionCallbackLog> = {
  border: true,
  height: 'auto',
  keepSource: true,
  showOverflow: false,
  pagerConfig: { pageSize: 20 },
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'platform',
      minWidth: 180,
      slots: { default: 'platformEvent' },
      title: '平台 / 事件',
    },
    {
      field: 'status',
      slots: { default: 'status' },
      title: '状态',
      width: 95,
    },
    {
      minWidth: 120,
      slots: { default: 'retry' },
      title: '重试 (P1)',
    },
    {
      field: 'httpStatus',
      title: 'HTTP',
      width: 80,
    },
    {
      field: 'code',
      slots: { default: 'code' },
      title: 'code',
      width: 90,
    },
    {
      field: 'message',
      minWidth: 180,
      slots: { default: 'message' },
      title: 'message',
    },
    {
      field: 'requestId',
      minWidth: 150,
      slots: { default: 'requestId' },
      title: 'requestId',
    },
    {
      field: 'callbackTime',
      title: '时间',
      width: 175,
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        const values = (formValues ?? {}) as Record<string, any>;
        const pid = String(values.projectId || projectId.value || '');
        if (!pid) {
          summary.value = null;
          return { items: [], total: 0 };
        }
        projectId.value = pid;
        const timeRange = (values.timeRange ?? []) as string[];
        const params = {
          endTime: timeRange[1],
          eventName: values.eventName?.trim() || undefined,
          page: page.currentPage,
          pageSize: page.pageSize,
          platform: values.platform,
          projectId: pid,
          startTime: timeRange[0],
          status: values.status as AttributionCallbackStatus | undefined,
        };
        const [result, summaryResult] = await Promise.all([
          attributionDataApi.fetchCallbackLogs(params),
          attributionDataApi.fetchCallbackSummary(params),
        ]);
        summary.value = summaryResult;
        const total =
          Number(result.total) || summaryResult.total || result.items.length;
        return { items: result.items, total };
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

async function initProjectFilter() {
  await loadProjectOptions();
  if (!projectId.value) return;
  await gridApi.formApi?.updateSchema([
    {
      componentProps: { options: projectSelectOptions.value },
      fieldName: 'projectId',
    },
  ]);
  const values = { projectId: projectId.value };
  await gridApi.formApi?.setValues(values);
  gridApi.formApi?.setLatestSubmissionValues(values as any);
  gridApi.reload();
}

onMounted(initProjectFilter);
</script>

<template>
  <Page content-class="p-5">
    <div class="callbacks-page">
      <div class="page-head">
        <h2>回传监控</h2>
        <Button disabled>
          重试筛选结果
          <Tag class="ml-2" color="orange">P1</Tag>
        </Button>
      </div>

      <div class="stat-grid">
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">回传请求</div>
          <div class="stat-value">{{ summary?.total ?? 0 }}</div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">成功率</div>
          <div class="stat-value">
            {{ ((summary?.successRate ?? 0) * 100).toFixed(1) }}%
          </div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">失败</div>
          <div class="stat-value">{{ summary?.failed ?? 0 }}</div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">待回传</div>
          <div class="stat-value">{{ summary?.pending ?? 0 }}</div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">超窗</div>
          <div class="stat-value">{{ summary?.outOfWindow ?? 0 }}</div>
        </Card>
      </div>

      <Grid>
        <template #platformEvent="{ row }">
          <div class="table-primary">{{ row.platform }}</div>
          <div class="table-sub">{{ row.eventName }}</div>
        </template>
        <template #status="{ row }">
          <Tag :color="callbackStatusMeta(row.status).color">
            {{ callbackStatusMeta(row.status).label }}
          </Tag>
        </template>
        <template #retry="{ row }">
          <div>{{ row.retryCount }} / {{ row.maxRetry }}</div>
          <div class="table-sub">
            nextRetryTime: {{ row.nextRetryTime || 'null' }}
          </div>
        </template>
        <template #code="{ row }">
          <span class="mono">{{ row.code ?? '—' }}</span>
        </template>
        <template #message="{ row }">
          <span class="mono">{{ row.message || '—' }}</span>
        </template>
        <template #requestId="{ row }">
          <span class="mono">{{ displayId(row.requestId) }}</span>
        </template>
      </Grid>
    </div>
  </Page>
</template>

<style scoped lang="scss">
.callbacks-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;
  min-height: 0;
}

.page-head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
  }
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.stat-card {
  border: 1px solid hsl(var(--border));
  border-radius: 8px;

  :deep(.ant-card-body) {
    padding: 14px 16px;
  }
}

.stat-label {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.stat-value {
  margin-top: 5px;
  font-size: 22px;
  font-weight: 600;
}

.table-primary {
  font-weight: 500;
}

.table-sub {
  margin-top: 3px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
</style>
