<script lang="ts" setup name="AttributionUnmatched">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionUnmatchedItem,
  AttributionUnmatchedSummary,
} from '#/api/models/attribution';

import { computed, onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';

import { attributionDataApi } from '../../api';
import { notifyExportTask } from '../../utils/exportTask';
import { useAttributionProject } from '../../composables/useAttributionProject';
import { reasonLabel } from '../../utils/display';

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const summary = ref<AttributionUnmatchedSummary | null>(null);
const exporting = ref(false);

const spanClass = 'col-span-12 md:col-span-6 xl:col-span-4 2xl:col-span-3';

const reasonRows = computed(() => {
  const counts = summary.value?.reasonCounts ?? {};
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

const gridOptions: VxeGridProps<AttributionUnmatchedItem> = {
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
      field: 'eventTime',
      slots: { default: 'eventTime' },
      title: '时间',
      width: 180,
    },
    {
      field: 'eventName',
      slots: { default: 'eventName' },
      title: '事件',
      width: 180,
    },
    {
      field: 'reason',
      slots: { default: 'reason' },
      title: '原因',
      width: 180,
    },
    {
      field: 'deviceMasked',
      slots: { default: 'deviceMasked' },
      title: '脱敏设备',
      width: 160,
    },
    {
      field: 'candidateCount',
      title: '候选数',
      width: 100,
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
          matchType: 'NO_MATCH' as const,
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: pid,
          startTime: timeRange[0],
        };
        const [result, summaryResult] = await Promise.all([
          attributionDataApi.fetchUnmatchedList(params),
          attributionDataApi.fetchUnmatchedSummary(params),
        ]);
        summary.value = summaryResult;
        return { items: result.items, total: Number(result.total ?? 0) };
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

async function exportUnmatched() {
  if (exporting.value) return;
  const values = ((await gridApi.formApi?.getValues()) || {}) as Record<string, any>;
  const pid = String(values.projectId || projectId.value || '');
  if (!pid) return;
  const timeRange = (values.timeRange ?? []) as string[];
  exporting.value = true;
  try {
    const response = await attributionDataApi.fetchUnmatchedExport({
      endTime: timeRange[1],
      eventName: values.eventName?.trim() || undefined,
      page: 1,
      projectId: pid,
      startTime: timeRange[0],
    });
    notifyExportTask(response);
  } finally {
    exporting.value = false;
  }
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
    <div class="unmatched-page">
      <div class="page-head">
        <Button :loading="exporting" :disabled="!projectId" @click="exportUnmatched">
          导出未匹配 CSV
        </Button>
      </div>

      <div class="stat-grid">
        <Card :bordered="false" class="stat-card">
          <div class="stat-label">未匹配事件</div>
          <div class="stat-value">{{ summary?.total ?? 0 }}</div>
        </Card>
        <Card
          v-for="item in reasonRows.slice(0, 3)"
          :key="item.key"
          :bordered="false"
          class="stat-card"
        >
          <div class="stat-label">{{ item.label }}</div>
          <div class="stat-value">{{ item.count }}</div>
          <div class="stat-sub">{{ item.percent }}%</div>
        </Card>
      </div>

      <Card :bordered="false" class="panel-card">
        <div class="panel-title">原因分布</div>
        <div class="bars">
          <div v-for="item in reasonRows" :key="item.key" class="bar-row">
            <span class="bar-label">{{ item.label }}</span>
            <span class="bar-track">
              <span :style="{ width: `${Math.max(item.percent, 4)}%` }"></span>
            </span>
            <span class="bar-value">{{ item.count }}</span>
          </div>
        </div>
      </Card>

      <Grid>
        <template #eventTime="{ row }">
          <span class="mono">{{ row.eventTime }}</span>
        </template>
        <template #eventName="{ row }">
          <span class="table-primary">{{ row.eventName }}</span>
        </template>
        <template #reason="{ row }">
          <Tag color="red">{{ reasonLabel(row.reason) }}</Tag>
        </template>
        <template #deviceMasked="{ row }">
          <span class="mono">{{ row.deviceMasked || '—' }}</span>
        </template>
      </Grid>
    </div>
  </Page>
</template>

<style scoped lang="scss">
.unmatched-page {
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

.stat-card,
.panel-card {
  border: 1px solid hsl(var(--border));
  border-radius: 8px;

  :deep(.ant-card-body) {
    padding: 14px 16px;
  }
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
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

.stat-sub {
  margin-top: 3px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.panel-title {
  margin-bottom: 10px;
  font-weight: 500;
}

.bars {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.bar-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) 40px;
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

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
</style>
