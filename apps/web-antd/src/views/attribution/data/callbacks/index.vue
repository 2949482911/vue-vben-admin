<script lang="ts" setup name="AttributionCallbacks">
import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionCallbackAdapter,
  AttributionCallbackItem,
  AttributionCallbackOpsSummary,
  AttributionCallbackQuery,
} from '#/api/models/attribution';

import { ref, watch } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, RangePicker, Select, Spin, Tabs, Tag } from 'ant-design-vue';
import dayjs from 'dayjs';

import { useVbenVxeGrid } from '#/adapter/vxe-table';

import { attributionDataApi } from '../../api';
import { useAttributionProject } from '../../composables/useAttributionProject';
import {
  callbackStatusMeta,
  configVersionLabel,
} from '../../utils/display';
import ResultDetailDrawer from '../results/ResultDetailDrawer.vue';
import CallbackAlertPanel from './CallbackAlertPanel.vue';
import CallbackLogPanel from './CallbackLogPanel.vue';

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const timeRange = ref<[string, string]>([
  dayjs().subtract(6, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss'),
  dayjs().endOf('day').format('YYYY-MM-DD HH:mm:ss'),
]);
const activeTab = ref('logs');
const adapters = ref<AttributionCallbackAdapter[]>([]);
const adaptersLoading = ref(false);
const opsSummary = ref<AttributionCallbackOpsSummary | null>(null);
const summaryLoading = ref(false);
const refreshKey = ref(0);
const detailOpen = ref(false);
const activeEventId = ref('');

const ADAPTER_STATUS: Record<
  string,
  { color: string; label: string }
> = {
  CONNECTED: { color: 'green', label: '已接入' },
  NOT_CONNECTED: { color: 'default', label: '待接入' },
  PENDING: { color: 'orange', label: '待联调' },
};

const adapterStatusMeta = (status?: string) =>
  ADAPTER_STATUS[status || ''] || ADAPTER_STATUS.NOT_CONNECTED!;

function formatRate(value?: null | number) {
  if (value === null || value === undefined) return '—';
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(2)}%` : '—';
}

function formatRate1(value?: null | number) {
  if (value === null || value === undefined) return '—';
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(1)}%` : '—';
}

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
      query: async ({ page }) => {
        if (!projectId.value) return { items: [], total: 0 };
        const params: AttributionCallbackQuery = {
          endTime: timeRange.value?.[1],
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: projectId.value,
          startTime: timeRange.value?.[0],
        };
        const result = await attributionDataApi.fetchCallbackList(params);
        return { items: result.items, total: Number(result.total ?? 0) };
      },
    },
  },
};

const gridEvents = {
  cellClick: ({ row }: { row: AttributionCallbackItem }) =>
    openDetail(row.eventId),
};

const [Grid, gridApi] = useVbenVxeGrid({
  gridEvents,
  gridOptions,
});

function openDetail(eventId: string) {
  activeEventId.value = eventId;
  detailOpen.value = true;
}

async function loadAdapters() {
  if (!projectId.value) {
    adapters.value = [];
    return;
  }
  adaptersLoading.value = true;
  try {
    adapters.value = await attributionDataApi.fetchCallbackAdapters(projectId.value);
  } finally {
    adaptersLoading.value = false;
  }
}

async function loadOpsSummary() {
  if (!projectId.value) {
    opsSummary.value = null;
    return;
  }
  summaryLoading.value = true;
  try {
    opsSummary.value = await attributionDataApi.fetchCallbackOpsSummary({
      endTime: timeRange.value?.[1],
      projectId: projectId.value,
      startTime: timeRange.value?.[0],
    });
  } finally {
    summaryLoading.value = false;
  }
}

async function refreshSummaries() {
  await Promise.all([loadAdapters(), loadOpsSummary()]);
}

watch(
  projectId,
  (pid) => {
    if (!pid) return;
    void refreshSummaries();
    gridApi.reload();
    refreshKey.value += 1;
  },
  { immediate: true },
);

watch(timeRange, () => {
  if (!projectId.value) return;
  void loadOpsSummary();
  gridApi.reload();
  refreshKey.value += 1;
});

function refreshAll() {
  if (!projectId.value) return;
  void refreshSummaries();
  gridApi.reload();
  refreshKey.value += 1;
}

void loadProjectOptions();
</script>

<template>
  <Page auto-content-height content-class="p-5">
    <div class="callbacks-page">
      <div class="page-head">
        <div>
          <h2>回传监控</h2>
          <p>回传任务与回传尝试日志统一入口：适配器状态、失败重试可观测、死信与回传通道告警。</p>
        </div>
        <div class="page-actions">
          <Select
            v-model:value="projectId"
            :options="projectSelectOptions"
            class="project-select"
            option-filter-prop="label"
            placeholder="选择项目"
            show-search
          />
          <RangePicker
            v-model:value="timeRange"
            :allow-clear="false"
            show-time
            value-format="YYYY-MM-DD HH:mm:ss"
          />
          <Button @click="refreshAll">↻ 刷新</Button>
        </div>
      </div>

      <Card :bordered="false" class="section-card">
        <div class="section-head">
          <div>
            <strong>媒体适配器状态</strong>
            <span>Vivo 已接入闭环；OPPO 新增接入待联调；其他媒体待接入（阶段 2 按需扩展）</span>
          </div>
          <Tag color="green">
            已接入 {{ adapters.filter((item) => item.status === 'CONNECTED').length }} · 待联调
            {{ adapters.filter((item) => item.status === 'PENDING').length }}
          </Tag>
        </div>
        <Spin :spinning="adaptersLoading">
          <div v-if="adapters.length" class="adapter-grid">
            <div
              v-for="item in adapters"
              :key="item.platform"
              :class="['adapter-card', `adapter-${item.status.toLowerCase()}`]"
            >
              <div class="adapter-head">
                <strong>{{ item.platformName || item.platform }}</strong>
                <Tag :color="adapterStatusMeta(item.status).color">
                  {{ adapterStatusMeta(item.status).label }}
                </Tag>
              </div>
              <p>{{ item.description || '—' }}</p>
              <div class="adapter-meta">
                <Tag v-for="cap in item.capabilities || []" :key="cap">{{ cap }}</Tag>
                <Tag v-if="item.lastSuccessTime">最近成功 {{ item.lastSuccessTime }}</Tag>
                <Tag v-if="item.successRate24h !== null && item.successRate24h !== undefined" color="blue">
                  24h 成功率 {{ formatRate1(item.successRate24h) }}
                </Tag>
              </div>
            </div>
          </div>
          <Empty v-else :image-style="{ height: '40px' }" description="暂无适配器配置" />
        </Spin>
      </Card>

      <Spin :spinning="summaryLoading">
        <div class="ops-summary-grid">
          <Card :bordered="false" class="summary-card">
            <span>回传请求</span>
            <strong>{{ opsSummary?.totalRequests ?? 0 }}</strong>
            <small>实际发起媒体回传（不含已扣量 {{ opsSummary?.deductedCount ?? 0 }}）</small>
          </Card>
          <Card :bordered="false" class="summary-card">
            <span>回传成功率</span>
            <strong>{{ formatRate(opsSummary?.successRate) }}</strong>
            <small>成功 {{ opsSummary?.successCount ?? 0 }} / 总请求 {{ opsSummary?.totalRequests ?? 0 }}</small>
          </Card>
          <Card :bordered="false" class="summary-card">
            <span>待重试</span>
            <strong>{{ opsSummary?.retryingCount ?? 0 }}</strong>
            <small>自动重试中（无固定时间）</small>
          </Card>
          <Card :bordered="false" class="summary-card">
            <span>死信</span>
            <strong>{{ opsSummary?.deadCount ?? 0 }}</strong>
            <small>已达最大重试次数，需人工处理</small>
          </Card>
          <Card :bordered="false" class="summary-card">
            <span>已告警</span>
            <strong>{{ opsSummary?.alertedCount ?? 0 }}</strong>
            <small>飞书 / 钉钉通知</small>
          </Card>
        </div>
      </Spin>

      <div class="callback-tabs">
        <Tabs v-model:active-key="activeTab" class="callback-tabs-inner">
          <Tabs.TabPane key="tasks" tab="回传任务">
            <div class="tab-pane">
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
            </div>
          </Tabs.TabPane>
          <Tabs.TabPane key="logs" tab="回传尝试日志">
            <div class="tab-pane">
              <CallbackLogPanel
                :end-time="timeRange?.[1]"
                :project-id="projectId"
                :refresh-key="refreshKey"
                :start-time="timeRange?.[0]"
              />
            </div>
          </Tabs.TabPane>
          <Tabs.TabPane key="alerts" tab="告警与配置">
            <div class="tab-pane">
              <CallbackAlertPanel
                :project-id="projectId"
                @changed="loadOpsSummary"
              />
            </div>
          </Tabs.TabPane>
        </Tabs>
      </div>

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
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.project-select {
  width: 190px;
}

.section-card,
.summary-card {
  border: 1px solid hsl(var(--border));
}

.section-card {
  flex: none;

  :deep(.ant-card-body) {
    padding: 12px 14px;
  }
}

.section-head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 10px;
}

.section-head strong {
  display: block;
  font-size: 12px;
  color: hsl(var(--foreground));
}

.section-head span {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.adapter-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

.adapter-card {
  padding: 10px 11px;
  background: hsl(var(--muted) / 25%);
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.adapter-card.adapter-connected {
  background: hsl(152 57% 36% / 8%);
  border-color: hsl(152 57% 36% / 22%);
}

.adapter-card.adapter-pending {
  background: hsl(32 95% 44% / 8%);
  border-color: hsl(32 95% 44% / 22%);
}

.adapter-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.adapter-head strong {
  font-size: 11.5px;
  color: hsl(var(--foreground));
}

.adapter-card p {
  margin: 5px 0 0;
  font-size: 10px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
}

.adapter-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 7px;
}

.ops-summary-grid {
  display: grid;
  flex: none;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
}

.summary-card {
  :deep(.ant-card-body) {
    padding: 10px 12px;
  }

  span {
    font-size: 10px;
    color: hsl(var(--muted-foreground));
  }

  strong {
    display: block;
    margin-top: 4px;
    font-size: 20px;
    font-weight: 650;
    color: hsl(var(--foreground));
    font-variant-numeric: tabular-nums;
  }

  small {
    display: block;
    margin-top: 2px;
    font-size: 9px;
    line-height: 1.4;
    color: hsl(var(--muted-foreground));
  }
}

.callback-tabs {
  display: flex;
  flex: 1;
  min-height: 0;
}

.callback-tabs-inner {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  width: 100%;

  :deep(.ant-tabs-content-holder) {
    flex: 1;
    min-height: 0;
  }

  :deep(.ant-tabs-content) {
    height: 100%;
  }

  :deep(.ant-tabs-tabpane-active) {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
}

.tab-pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.table-primary {
  font-weight: 500;
  color: hsl(var(--foreground));
}

.table-sub {
  margin-top: 2px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

@media (max-width: 1200px) {
  .adapter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ops-summary-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
