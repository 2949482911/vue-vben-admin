<script lang="ts" setup name="AttributionResults">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionBasis,
  AttributionCallbackStatus,
  AttributionModel,
  AttributionResultItem,
  AttributionResultSummary,
} from '#/api/models/attribution';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import AppPageHeader from '#/components/app-page-header/AppPageHeader.vue';
import AppStatusTag from '#/components/app-status-tag/AppStatusTag.vue';

import { attributionDataApi } from '../../api';
import { notifyExportTask } from '../../utils/exportTask';
import AttributionKpiCards from '../../components/AttributionKpiCards.vue';
import { useAttributionProject } from '../../composables/useAttributionProject';
import {
  ATTRIBUTION_BASIS_OPTIONS,
  ATTRIBUTION_MODEL_OPTIONS,
  attributionBasisMeta,
  attributionResultMeta,
  attributionSourceMeta,
  CALLBACK_STATUS_OPTIONS,
  callbackStatusMeta,
  configVersionLabel,
  displayId,
  MATCH_TYPE_OPTIONS,
} from '../../utils/display';
import ReplayBatchDrawer from './ReplayBatchDrawer.vue';
import ReplayCreateModal from './ReplayCreateModal.vue';
import ResultDetailDrawer from './ResultDetailDrawer.vue';
import SourceFusionDrawer from './SourceFusionDrawer.vue';

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const summary = ref<AttributionResultSummary | null>(null);
const detailOpen = ref(false);
const activeEventId = ref('');
const exporting = ref(false);
const replayOpen = ref(false);
const batchOpen = ref(false);
const sourceOpen = ref(false);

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
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '批次 runId（留空查当前）' },
      fieldName: 'runId',
      formItemClass: spanClass,
      label: '批次 runId',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: false,
        options: [
          { label: '仅当前版本', value: true },
          { label: '全部版本', value: false },
        ],
        placeholder: '仅当前版本',
      },
      defaultValue: true,
      fieldName: 'isCurrent',
      formItemClass: spanClass,
      label: '当前版本',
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
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '计划 ID' },
      fieldName: 'campaignId',
      formItemClass: spanClass,
      label: '计划 ID',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '广告 ID' },
      fieldName: 'adgroupId',
      formItemClass: spanClass,
      label: '广告 ID',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '素材 ID' },
      fieldName: 'materialId',
      formItemClass: spanClass,
      label: '素材 ID',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: ATTRIBUTION_BASIS_OPTIONS.map((item) => ({
          label: item.label,
          value: item.value,
        })),
        placeholder: '全部归因依据',
      },
      fieldName: 'attributionBasis',
      formItemClass: spanClass,
      label: '归因依据',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: ATTRIBUTION_MODEL_OPTIONS,
        placeholder: '全部模型',
      },
      fieldName: 'attributionModel',
      formItemClass: spanClass,
      label: '模型',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: MATCH_TYPE_OPTIONS,
        placeholder: '全部匹配',
      },
      fieldName: 'matchType',
      formItemClass: spanClass,
      label: '匹配类型',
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
  ],
};

const gridOptions: VxeGridProps<AttributionResultItem> = {
  border: true,
  emptyText: '暂无归因结果，请调整筛选条件或时间范围',
  height: 'auto',
  keepSource: true,
  pagerConfig: {
    currentPage: 1,
    enabled: true,
    pageSize: 20,
    pageSizes: [20, 50, 100],
    total: 0,
  },
  rowConfig: { isHover: true },
  showOverflow: false,
  stripe: true,
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'eventName',
      minWidth: 220,
      slots: { default: 'event' },
      title: '事件 / 时间',
    },
    {
      field: 'eventValue',
      slots: { default: 'eventValue' },
      title: '事件值',
      width: 110,
    },
    {
      minWidth: 230,
      slots: { default: 'dimensions' },
      title: '广告维度',
    },
    {
      minWidth: 145,
      slots: { default: 'basis' },
      title: '归因依据',
    },
    {
      field: 'attributionSource',
      minWidth: 120,
      slots: { default: 'attributionSource' },
      title: '归因来源',
    },
    {
      minWidth: 145,
      slots: { default: 'attributionResult' },
      title: '归因结果',
    },
    {
      minWidth: 190,
      slots: { default: 'match' },
      title: '匹配明细',
    },
    {
      minWidth: 170,
      slots: { default: 'model' },
      title: '模型 / 配置',
    },
    {
      field: 'runId',
      slots: { default: 'runId' },
      title: '批次 runId',
      width: 150,
    },
    {
      field: 'isCurrent',
      slots: { default: 'current' },
      title: '当前版本',
      width: 100,
    },
    {
      field: 'callbackStatus',
      slots: { default: 'callback' },
      title: '回传',
      width: 105,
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
        const runId = values.runId?.trim() || undefined;
        const isCurrent = runId ? undefined : (values.isCurrent ?? true);
        const params = {
          adgroupId: values.adgroupId?.trim() || undefined,
          attributionBasis: values.attributionBasis as
            | AttributionBasis
            | undefined,
          attributionModel: values.attributionModel as
            | AttributionModel
            | undefined,
          callbackStatus: values.callbackStatus as
            | AttributionCallbackStatus
            | undefined,
          campaignId: values.campaignId?.trim() || undefined,
          endTime: timeRange[1],
          eventName: values.eventName?.trim() || undefined,
          isCurrent,
          matchType: values.matchType,
          materialId: values.materialId?.trim() || undefined,
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: pid,
          runId,
          startTime: timeRange[0],
        };
        const [result, summaryResult] = await Promise.all([
          attributionDataApi.fetchResultList(params),
          attributionDataApi.fetchResultSummary(params),
        ]);
        summary.value = summaryResult;
        return { items: result.items, total: Number(result.total ?? 0) };
      },
    },
  },
};

const gridEvents = {
  cellClick: ({ row }: { row: AttributionResultItem }) =>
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

async function exportResults() {
  if (exporting.value) return;
  const values = ((await gridApi.formApi?.getValues()) || {}) as Record<string, any>;
  const pid = String(values.projectId || projectId.value || '');
  if (!pid) return;
  const timeRange = (values.timeRange ?? []) as string[];
  const runId = values.runId?.trim() || undefined;
  const isCurrent = runId ? undefined : (values.isCurrent ?? true);
  exporting.value = true;
  try {
    const response = await attributionDataApi.fetchResultExport({
      adgroupId: values.adgroupId?.trim() || undefined,
      attributionBasis: values.attributionBasis as
        | AttributionBasis
        | undefined,
      attributionModel: values.attributionModel as AttributionModel | undefined,
      callbackStatus: values.callbackStatus as AttributionCallbackStatus | undefined,
      campaignId: values.campaignId?.trim() || undefined,
      endTime: timeRange[1],
      eventName: values.eventName?.trim() || undefined,
      isCurrent,
      matchType: values.matchType,
      materialId: values.materialId?.trim() || undefined,
      page: 1,
      projectId: pid,
      runId,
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
  const values = { isCurrent: true, projectId: projectId.value };
  await gridApi.formApi?.setValues(values);
  gridApi.formApi?.setLatestSubmissionValues(values as any);
  gridApi.reload();
}

onMounted(initProjectFilter);
</script>

<template>
  <Page auto-content-height content-class="p-5">
    <div class="results-page">
      <AppPageHeader
        description="查看当前或历史批次归因结果、触点依据与归因来源；支持筛选、导出、发起再归因及并行模型对比。"
        title="归因结果"
      >
        <template #actions>
          <Button :loading="exporting" :disabled="!projectId" @click="exportResults">
            导出结果 CSV
          </Button>
          <Button :disabled="!projectId" @click="sourceOpen = true">
            多源融合规则
          </Button>
          <Button :disabled="!projectId" @click="batchOpen = true">重算批次</Button>
          <Button :disabled="!projectId" type="primary" @click="replayOpen = true">
            发起再归因
          </Button>
        </template>
      </AppPageHeader>

      <AttributionKpiCards :summary="summary" />

      <div class="results-grid">
        <Grid>
        <template #event="{ row }">
          <div class="table-primary">
            {{ row.eventName }}
            <Tag color="blue">{{ row.eventType }}</Tag>
          </div>
          <div class="table-sub mono">{{ row.eventTime }}</div>
        </template>
        <template #eventValue="{ row }">
          {{
            row.eventValue == null
              ? '—'
              : `¥${Number(row.eventValue).toFixed(2)}`
          }}
        </template>
        <template #dimensions="{ row }">
          <div class="mono" :title="row.campaignId || '—'">
            campaign {{ displayId(row.campaignId) }}
          </div>
          <div class="mono table-sub" :title="row.materialId || '—'">
            adgroup {{ displayId(row.adgroupId) }} · material
            {{ displayId(row.materialId) }}
          </div>
        </template>
        <template #basis="{ row }">
          <AppStatusTag
            :color="attributionBasisMeta(row.attributionBasis).color"
            :label="attributionBasisMeta(row.attributionBasis).label"
          />
          <div v-if="row.exposureId" class="table-sub mono">
            exposure {{ displayId(row.exposureId) }}
          </div>
          <div
            v-if="row.attributionBasis === 'MULTI_TOUCH' && (row.touchPath?.length ?? 0) > 0"
            class="table-sub"
          >
            {{ row.touchPath?.length }} 个触点
          </div>
        </template>
        <template #attributionSource="{ row }">
          <AppStatusTag
            :color="attributionSourceMeta(row.attributionSource).color"
            :label="attributionSourceMeta(row.attributionSource).label"
          />
        </template>
        <template #attributionResult="{ row }">
          <AppStatusTag
            :color="attributionResultMeta(row).color"
            :label="attributionResultMeta(row).label"
          />
          <div class="table-sub">{{ attributionResultMeta(row).sub }}</div>
        </template>
        <template #match="{ row }">
          <div>{{ row.matchType }}</div>
          <div class="table-sub">
            matchDeviceId: {{ displayId(row.matchDeviceId) }} · 分数
            {{ row.attributionScore ?? row.confidence ?? '—' }}
          </div>
        </template>
        <template #model="{ row }">
          <div>{{ row.attributionModel }}</div>
          <div class="table-sub">
            {{ configVersionLabel(row.configVersion, row.configName) }}
          </div>
        </template>
        <template #runId="{ row }">
          <span class="mono">{{ row.runId ?? '—' }}</span>
        </template>
        <template #current="{ row }">
          <AppStatusTag
            :label="row.isCurrent ? '当前版本' : '历史版本'"
            :tone="row.isCurrent ? 'success' : 'neutral'"
          />
        </template>
        <template #callback="{ row }">
          <AppStatusTag
            :color="callbackStatusMeta(row.callbackStatus).color"
            :label="callbackStatusMeta(row.callbackStatus).label"
          />
        </template>
        </Grid>
      </div>

      <ResultDetailDrawer
        v-model:open="detailOpen"
        :event-id="activeEventId"
        :project-id="projectId"
      />
      <ReplayCreateModal
        v-model:open="replayOpen"
        :project-id="projectId"
        @created="() => { gridApi.reload(); batchOpen = true; }"
      />
      <ReplayBatchDrawer
        v-model:open="batchOpen"
        :project-id="projectId"
      />
      <SourceFusionDrawer
        v-model:open="sourceOpen"
        :project-id="projectId"
      />
    </div>
  </Page>
</template>

<style scoped lang="scss">
.results-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
}

.results-grid {
  flex: 1;
  min-height: 0;
}

.table-primary {
  font-weight: 500;
}

.table-sub {
  margin-top: 3px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}
</style>
