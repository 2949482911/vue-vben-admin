<script lang="ts" setup name="AttributionCallbacks">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionCallbackItem,
  AttributionCallbackQuery,
  AttributionCallbackStatus,
  AttributionCallbackSummary,
  AttributionQualityQuery,
  AttributionQualitySummary,
} from '#/api/models/attribution';

import { computed, onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Card, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';

import { attributionDataApi } from '../../api';
import { useAttributionProject } from '../../composables/useAttributionProject';
import {
  CALLBACK_STATUS_OPTIONS,
  callbackStatusMeta,
  configVersionLabel,
  reasonLabel,
} from '../../utils/display';
import ResultDetailDrawer from '../results/ResultDetailDrawer.vue';

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const callbackSummary = ref<AttributionCallbackSummary | null>(null);
const quality = ref<AttributionQualitySummary | null>(null);
const detailOpen = ref(false);
const activeEventId = ref('');

const spanClass = 'col-span-12 md:col-span-6 xl:col-span-4 2xl:col-span-3';

const qualityMetrics = computed(() => [
  { label: '事件数', value: quality.value?.eventCount ?? 0 },
  { label: '归因数', value: quality.value?.attributedCount ?? 0 },
  { label: '未匹配数', value: quality.value?.unmatchedCount ?? 0 },
  { label: '匹配率', value: `${(quality.value?.matchRate ?? 0).toFixed(1)}%` },
  {
    label: '回传成功率',
    value: `${(quality.value?.callbackSuccessRate ?? 0).toFixed(1)}%`,
  },
  { label: '归因金额', value: money(quality.value?.eventValue) },
  {
    label: '平均点击到事件',
    value: `${(quality.value?.avgClickToEventSeconds ?? 0).toFixed(1)} 秒`,
  },
]);

const reasonRows = computed(() => {
  const counts = quality.value?.unmatchedReasonCounts ?? {};
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return Object.entries(counts)
    .map(([key, count]) => ({
      count,
      key,
      label: reasonLabel(key),
      percent: total ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);
});

function money(value?: number) {
  return `¥${Number(value ?? 0).toLocaleString('zh-CN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  })}`;
}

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
      fieldName: 'callbackStatus',
      formItemClass: spanClass,
      label: '回传状态',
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

const gridOptions: VxeGridProps<AttributionCallbackItem> = {
  border: true,
  height: 'auto',
  keepSource: true,
  pagerConfig: { pageSize: 20 },
  showOverflow: false,
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'eventName',
      minWidth: 240,
      slots: { default: 'event' },
      title: '事件 / 时间',
    },
    {
      field: 'callbackStatus',
      slots: { default: 'callbackStatus' },
      title: '回传状态',
      width: 110,
    },
    {
      field: 'callbackTime',
      slots: { default: 'callbackTime' },
      title: '回传时间',
      width: 175,
    },
    {
      field: 'callbackCount',
      title: '回传次数',
      width: 100,
    },
    {
      field: 'configVersion',
      minWidth: 150,
      slots: { default: 'config' },
      title: '模型 / 配置',
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        const values = (formValues ?? {}) as Record<string, any>;
        const pid = String(values.projectId || projectId.value || '');
        if (!pid) {
          callbackSummary.value = null;
          quality.value = null;
          return { items: [], total: 0 };
        }
        projectId.value = pid;
        const timeRange = (values.timeRange ?? []) as string[];
        const callbackParams: AttributionCallbackQuery = {
          callbackStatus: values.callbackStatus as
            | AttributionCallbackStatus
            | undefined,
          endTime: timeRange[1],
          eventName: values.eventName?.trim() || undefined,
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: pid,
          startTime: timeRange[0],
        };
        const qualityParams: AttributionQualityQuery = {
          callbackStatus: values.callbackStatus as
            | AttributionCallbackStatus
            | undefined,
          endTime: timeRange[1],
          eventName: values.eventName?.trim() || undefined,
          projectId: pid,
          startTime: timeRange[0],
        };
        const [result, summaryResult, qualityResult] = await Promise.all([
          attributionDataApi.fetchCallbackList(callbackParams),
          attributionDataApi.fetchCallbackSummary(callbackParams),
          attributionDataApi.fetchQualitySummary(qualityParams),
        ]);
        callbackSummary.value = summaryResult;
        quality.value = qualityResult;
        return { items: result.items, total: result.total };
      },
    },
  },
};

const gridEvents = {
  cellClick: ({ row }: { row: AttributionCallbackItem }) =>
    openDetail(row.eventId),
};

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions,
  gridEvents,
  gridOptions,
});

function openDetail(eventId: string) {
  activeEventId.value = eventId;
  detailOpen.value = true;
}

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
      <Card :bordered="false" class="quality-card">
        <div class="quality-title">质量看板</div>
        <div class="quality-grid">
          <div
            v-for="item in qualityMetrics"
            :key="item.label"
            class="quality-item"
          >
            <div class="quality-label">{{ item.label }}</div>
            <div class="quality-value">{{ item.value }}</div>
          </div>
        </div>
        <div v-if="reasonRows.length" class="reason-block">
          <div class="reason-title">未匹配原因</div>
          <div class="bars">
            <div v-for="item in reasonRows" :key="item.key" class="bar-row">
              <span class="bar-label">{{ item.label }}</span>
              <span class="bar-track">
                <span
                  :style="{ width: `${Math.max(item.percent, 4)}%` }"
                ></span>
              </span>
              <span class="bar-value">{{ item.count }}</span>
            </div>
          </div>
        </div>
      </Card>

      <div class="stat-grid">
        <Card :bordered="false" class="stat-card">
          <div class="stat-label" title="实际发起媒体回传的数量，不含已扣量">
            回传请求
          </div>
          <div class="stat-value">
            {{
              (callbackSummary?.total ?? 0) -
              (callbackSummary?.deducted ?? 0)
            }}
          </div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">成功率</div>
          <div class="stat-value">
            {{ (callbackSummary?.successRate ?? 0).toFixed(2) }}%
          </div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">待回传</div>
          <div class="stat-value">{{ callbackSummary?.pending ?? 0 }}</div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">成功</div>
          <div class="stat-value">{{ callbackSummary?.success ?? 0 }}</div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">失败</div>
          <div class="stat-value">{{ callbackSummary?.failed ?? 0 }}</div>
        </Card>
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">超窗</div>
          <div class="stat-value">{{ callbackSummary?.expired ?? 0 }}</div>
        </Card>
        <Card :bordered="false" class="stat-card stat-card-deducted">
          <div
            class="stat-label"
            title="条件未命中或扣量，未发起媒体请求"
          >
            已扣量
          </div>
          <div class="stat-value">{{ callbackSummary?.deducted ?? 0 }}</div>
        </Card>
      </div>

      <Grid>
        <template #event="{ row }">
          <div class="table-primary">
            {{ row.eventName }} <Tag color="blue">{{ row.eventType }}</Tag>
          </div>
          <div class="table-sub">{{ row.eventTime }}</div>
        </template>
        <template #callbackStatus="{ row }">
          <Tag :color="callbackStatusMeta(row.callbackStatus).color">
            {{ callbackStatusMeta(row.callbackStatus).label }}
          </Tag>
        </template>
        <template #callbackTime="{ row }">
          {{ row.callbackTime || '—' }}
        </template>
        <template #config="{ row }">
          <div>{{ row.attributionModel }}</div>
          <div class="table-sub">
            {{ configVersionLabel(row.configVersion, row.configName) }}
          </div>
        </template>
      </Grid>

      <ResultDetailDrawer
        v-model:open="detailOpen"
        :event-id="activeEventId"
        :project-id="projectId"
      />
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

.page-head h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.quality-card,
.stat-card {
  border: 1px solid hsl(var(--border));
  border-radius: 8px;

  :deep(.ant-card-body) {
    padding: 14px 16px;
  }
}

.quality-title {
  margin-bottom: 10px;
  font-size: 15px;
  font-weight: 600;
}

.quality-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.quality-item {
  padding: 10px 12px;
  background: hsl(var(--muted) / 35%);
  border-radius: 6px;
}

.quality-label,
.stat-label {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.quality-value,
.stat-value {
  margin-top: 5px;
  font-size: 20px;
  font-weight: 600;
}

.reason-block {
  padding-top: 12px;
  margin-top: 14px;
  border-top: 1px solid hsl(var(--border));
}

.reason-title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 500;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 12px;
}

.stat-card-deducted .stat-value {
  color: #722ed1;
}

.bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bar-row {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) 40px;
  gap: 8px;
  align-items: center;
}

.bar-label {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.bar-track {
  height: 8px;
  overflow: hidden;
  background: hsl(var(--muted));
  border-radius: 999px;

  span {
    display: block;
    height: 100%;
    background: hsl(var(--primary));
    border-radius: 999px;
  }
}

.bar-value {
  font-size: 12px;
  text-align: right;
}

.table-primary {
  font-weight: 500;
}

.table-sub {
  margin-top: 3px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

@media (max-width: 1200px) {
  .quality-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stat-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
