<script lang="ts" setup name="AttributionExperiment">
import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionAudienceItem,
} from '#/api/models/attribution_audience';
import type { AttributionExperimentItem } from '#/api/models/attribution_experiment';

import { ref, watch } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Modal, message, Select } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import AppFilterCard from '#/components/app-filter-card/AppFilterCard.vue';
import AppPageHeader from '#/components/app-page-header/AppPageHeader.vue';
import AppStatusTag from '#/components/app-status-tag/AppStatusTag.vue';
import { attributionAudienceApi } from '#/api/core/attribution_audience';
import { attributionExperimentApi } from '#/api/core/attribution_experiment';

import { useAttributionProject } from '../composables/useAttributionProject';
import ExperimentDetailDrawer from './ExperimentDetailDrawer.vue';
import ExperimentEditDrawer from './ExperimentEditDrawer.vue';

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const statusFilter = ref<string | undefined>();
const editOpen = ref(false);
const editingExperiment = ref<AttributionExperimentItem | null>(null);
const detailOpen = ref(false);
const detailId = ref('');
const actionLoadingId = ref('');
const audienceMap = ref<
  Record<string, { currentVersion?: number; name: string }>
>({});

const STATUS_FILTER_OPTIONS = [
  { label: '全部状态', value: undefined },
  { label: 'DRAFT 草稿', value: 'DRAFT' },
  { label: 'RUNNING 运行中', value: 'RUNNING' },
  { label: 'PAUSED 已暂停', value: 'PAUSED' },
  { label: 'ENDED 已结束', value: 'ENDED' },
];

const STATUS_META: Record<string, { color: string; label: string }> = {
  DRAFT: { color: 'default', label: 'DRAFT' },
  ENDED: { color: 'blue', label: 'ENDED' },
  PAUSED: { color: 'orange', label: 'PAUSED' },
  RUNNING: { color: 'green', label: 'RUNNING' },
};

const PLATFORM_LABELS: Record<string, string> = {
  bytedance: '巨量引擎',
  oppo: 'OPPO',
  tencent: '腾讯广告',
  vivo: 'Vivo',
};

const METRIC_LABELS: Record<string, string> = {
  CONVERSION_RATE: '转化率',
  CONVERSION_VALUE: '归因转化价值',
};

function pickItems<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

function pickTotal(response: any, items: unknown[]) {
  return Array.isArray(response) ? items.length : Number(response?.total ?? items.length);
}

function statusMeta(value?: null | string) {
  const status = String(value || '');
  return STATUS_META[status] || { color: 'default', label: status || '—' };
}

function formatRatio(value?: null | number | string) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? `${(num * 100).toFixed(2)}%` : String(value);
}

function platformLabel(value?: null | string) {
  if (!value) return '—';
  return PLATFORM_LABELS[String(value).toLowerCase()] || value;
}

function audienceLabel(id?: null | string, version?: null | number) {
  const mapped = id ? audienceMap.value[String(id)] : undefined;
  const name = mapped?.name || (id ? `#${id}` : '—');
  const ver = version ?? mapped?.currentVersion ?? '—';
  return `${name} · v${ver}`;
}

async function loadAudienceMap() {
  if (!projectId.value) {
    audienceMap.value = {};
    return;
  }
  try {
    const response = await attributionAudienceApi.fetchAudienceList({
      page: 1,
      pageSize: 9999,
      projectId: projectId.value,
    });
    const items = pickItems<AttributionAudienceItem>(response);
    audienceMap.value = Object.fromEntries(
      items.map((item) => [
        String(item.id),
        { currentVersion: item.currentVersion ?? undefined, name: item.name },
      ]),
    );
  } catch {
    audienceMap.value = {};
  }
}

const gridOptions: VxeGridProps<AttributionExperimentItem> = {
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
      field: 'name',
      minWidth: 220,
      slots: { default: 'name' },
      title: '名称',
    },
    {
      field: 'audienceId',
      minWidth: 190,
      slots: { default: 'audience' },
      title: '人群包 / 版本',
    },
    {
      field: 'splitRatio',
      slots: { default: 'splitRatio' },
      title: '分组比例',
      width: 105,
    },
    {
      field: 'platform',
      minWidth: 210,
      slots: { default: 'binding' },
      title: '绑定媒体 / 账户 / 计划',
    },
    {
      field: 'startDate',
      minWidth: 195,
      slots: { default: 'period' },
      title: '实验周期',
    },
    {
      field: 'status',
      slots: { default: 'status' },
      title: '状态',
      width: 120,
    },
    {
      field: 'action',
      title: '操作',
      width: 235,
      fixed: 'right',
      slots: { default: 'action' },
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }) => {
        if (!projectId.value) return { items: [], total: 0 };
        const response = await attributionExperimentApi.fetchExperimentList({
          experimentState: statusFilter.value || undefined,
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: projectId.value,
        });
        const items = pickItems<AttributionExperimentItem>(response);
        return { items, total: pickTotal(response, items) };
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ gridOptions });

function reloadExperiments() {
  gridApi.reload();
}

function openCreate() {
  editingExperiment.value = null;
  editOpen.value = true;
}

function openEdit(row: AttributionExperimentItem) {
  editingExperiment.value = row;
  editOpen.value = true;
}

function openDetail(row: AttributionExperimentItem) {
  detailId.value = String(row.id);
  detailOpen.value = true;
}

function onSaved() {
  gridApi.reload();
  void loadAudienceMap();
}

async function runStateAction(
  row: AttributionExperimentItem,
  action: 'start' | 'pause' | 'end',
) {
  if (!row.id || actionLoadingId.value) return;
  if (action === 'end') {
    Modal.confirm({
      content: '结束实验后不可重启，确认结束该实验并冻结结果？',
      okText: '确认结束',
      title: '结束增量实验',
      onOk: () => executeStateAction(row, action),
    });
    return;
  }
  await executeStateAction(row, action);
}

async function executeStateAction(
  row: AttributionExperimentItem,
  action: 'start' | 'pause' | 'end',
) {
  actionLoadingId.value = String(row.id);
  try {
    if (action === 'start') {
      await attributionExperimentApi.startExperiment(String(row.id));
      message.success('实验已启动，已生成 treatment/control OSS TXT 导出任务');
      gridApi.reload();
      detailId.value = String(row.id);
      detailOpen.value = true;
    } else if (action === 'pause') {
      await attributionExperimentApi.pauseExperiment(String(row.id));
      message.success('实验已暂停');
      gridApi.reload();
    } else {
      await attributionExperimentApi.endExperiment(String(row.id));
      message.success('实验已结束，结果已冻结');
      gridApi.reload();
    }
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    actionLoadingId.value = '';
  }
}

watch(
  projectId,
  (pid) => {
    if (!pid) return;
    void loadAudienceMap();
    gridApi.reload();
  },
  { immediate: true },
);

void loadProjectOptions();
</script>

<template>
  <Page auto-content-height content-class="p-5">
    <div class="experiment-page">
      <AppPageHeader
        description="holdout 分组实验：只控制 treatment/control 分组导出、计量周期与结果冻结，不操作媒体广告。"
        title="增量实验"
      >
        <template #actions>
          <Button :disabled="!projectId" type="primary" @click="openCreate">
            + 新建实验
          </Button>
        </template>
      </AppPageHeader>

      <div class="experiment-notice">
        实验启停 ≠ 广告启停：广告创建 / 暂停 / 预算仍由现有自动任务 / AI 托管负责；实验只控制分组导出（treatment 上传媒体 / control 不上传）、计量周期与结果冻结；不存成员 / 设备快照；实验结果通过现有报表接口实时聚合。样本不足（INSUFFICIENT_SAMPLE）时不给出自动放量建议。
      </div>

      <AppFilterCard>
        <div class="filter-row">
          <Select
            v-model:value="projectId"
            :options="projectSelectOptions"
            class="project-select"
            option-filter-prop="label"
            placeholder="选择项目"
            show-search
          />
          <Select
            v-model:value="statusFilter"
            :options="STATUS_FILTER_OPTIONS"
            allow-clear
            class="status-select"
            placeholder="全部状态"
            @change="reloadExperiments"
          />
          <Button @click="reloadExperiments">查询</Button>
        </div>
      </AppFilterCard>

      <div class="experiment-grid">
        <Grid>
          <template #name="{ row }">
            <div class="table-primary">{{ row.name }}</div>
            <div v-if="row.description" class="table-sub" :title="row.description">
              {{ row.description }}
            </div>
            <div class="table-sub mono">{{ row.id }}</div>
          </template>
          <template #audience="{ row }">
            <div class="table-primary">
              {{ audienceLabel(row.audienceId, row.audienceVersion) }}
            </div>
            <div class="table-sub">split {{ formatRatio(row.splitRatio) }}</div>
          </template>
          <template #splitRatio="{ row }">
            <span class="num-text">{{ formatRatio(row.splitRatio) }}</span>
          </template>
          <template #binding="{ row }">
            <div>{{ platformLabel(row.platform) }} · {{ row.platformAccountId || '—' }}</div>
            <div class="table-sub mono">计划 {{ row.campaignId || '—' }}</div>
            <div class="table-sub mono">{{ row.identityType || '—' }}</div>
          </template>
          <template #period="{ row }">
            <div>{{ row.startDate || '—' }} ~ {{ row.endDate || '—' }}</div>
            <div class="table-sub">
              主指标 {{ METRIC_LABELS[String(row.primaryMetric || '')] || row.primaryMetric || '—' }}
            </div>
          </template>
          <template #status="{ row }">
            <AppStatusTag
              :color="statusMeta(row.status).color"
              :label="statusMeta(row.status).label"
            />
            <div v-if="row.audienceSyncTaskId" class="table-sub">
              分组任务 {{ row.audienceSyncTaskId }}
            </div>
            <div v-if="row.errorMessage" class="table-sub error-text" :title="row.errorMessage">
              {{ row.errorMessage }}
            </div>
          </template>
          <template #action="{ row }">
            <div class="row-actions">
              <Button
                v-if="['DRAFT', 'PAUSED'].includes(String(row.status))"
                :loading="actionLoadingId === String(row.id)"
                size="small"
                type="link"
                @click="openEdit(row)"
              >
                编辑
              </Button>
              <Button
                v-if="['DRAFT', 'PAUSED'].includes(String(row.status))"
                :loading="actionLoadingId === String(row.id)"
                size="small"
                type="link"
                @click="runStateAction(row, 'start')"
              >
                启动
              </Button>
              <Button
                v-if="String(row.status) === 'RUNNING'"
                :loading="actionLoadingId === String(row.id)"
                size="small"
                type="link"
                @click="runStateAction(row, 'pause')"
              >
                暂停
              </Button>
              <Button
                v-if="String(row.status) !== 'ENDED'"
                :loading="actionLoadingId === String(row.id)"
                danger
                size="small"
                type="link"
                @click="runStateAction(row, 'end')"
              >
                结束
              </Button>
              <Button size="small" type="link" @click="openDetail(row)">详情</Button>
              <Button size="small" type="link" @click="openDetail(row)">效果</Button>
            </div>
          </template>
        </Grid>
      </div>

      <ExperimentEditDrawer
        v-model:open="editOpen"
        :experiment="editingExperiment"
        :project-id="projectId"
        @saved="onSaved"
      />
      <ExperimentDetailDrawer
        v-model:open="detailOpen"
        :experiment-id="detailId"
      />
    </div>
  </Page>
</template>

<style scoped lang="scss">
.experiment-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
}

.page-head {
  display: flex;
  flex: none;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: hsl(var(--foreground));
  }

  p {
    margin: 4px 0 0;
    font-size: 11.5px;
    color: hsl(var(--muted-foreground));
  }
}

.page-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.experiment-notice {
  flex: none;
  padding: 9px 12px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.filter-card {
  flex: none;
  border: 1px solid hsl(var(--border));

  :deep(.ant-card-body) {
    padding: 11px 13px;
  }
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.project-select {
  width: 190px;
}

.status-select {
  width: 150px;
}

.experiment-grid {
  flex: 1;
  min-height: 0;
  height: 100%;
}

.table-primary {
  font-weight: 500;
  color: hsl(var(--foreground));
}

.table-sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
}

.num-text {
  font-variant-numeric: tabular-nums;
}

.error-text {
  max-width: 170px;
  color: hsl(var(--destructive));
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0;
  align-items: center;
}
</style>
