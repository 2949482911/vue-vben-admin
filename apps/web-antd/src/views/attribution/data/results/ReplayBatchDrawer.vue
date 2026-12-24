<script lang="ts" setup name="AttributionReplayBatchDrawer">
import type {
  AttributionReplayCompareResponse,
  AttributionReplayCompareRunItem,
  AttributionReplayRunItem,
  AttributionReplayRunState,
} from '#/api/models/attribution';

import { onBeforeUnmount, ref, watch } from 'vue';

import {
  Button,
  Drawer,
  Input,
  Select,
  Spin,
  Tag,
} from 'ant-design-vue';
import AppEmptyState from '#/components/app-empty-state/AppEmptyState.vue';

import { attributionDataApi } from '../../api';
import { callbackStatusMeta, displayId } from '../../utils/display';

const props = defineProps<{
  open: boolean;
  projectId: string;
}>();

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const loading = ref(false);
const detailLoading = ref(false);
const items = ref<AttributionReplayRunItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const runState = ref<AttributionReplayRunState | undefined>();
const runType = ref('');
const detail = ref<AttributionReplayRunItem | null>(null);
const compareGroupIdFilter = ref('');
const compareView = ref<AttributionReplayCompareResponse | null>(null);
const compareLoading = ref(false);
const compareRefreshing = ref(false);
const currentCompareGroupId = ref('');
let comparePollTimer: ReturnType<typeof setTimeout> | null = null;

const STATE_META: Record<string, { color: string; label: string }> = {
  FAILED: { color: 'red', label: 'FAILED' },
  PARTIAL: { color: 'orange', label: 'PARTIAL' },
  PENDING: { color: 'default', label: 'PENDING' },
  RUNNING: { color: 'blue', label: 'RUNNING' },
  SUCCESS: { color: 'green', label: 'SUCCESS' },
};

const TRIGGER_LABELS: Record<string, string> = {
  CONFIG_CHANGE: '配置变更',
  LATE_CLICK: '迟到点击',
  MANUAL_REPLAY: '手动发起',
  MODEL_CHANGE: '模型变更',
};

const stateOptions = [
  { label: '全部状态', value: undefined },
  { label: 'PENDING', value: 'PENDING' },
  { label: 'RUNNING', value: 'RUNNING' },
  { label: 'SUCCESS', value: 'SUCCESS' },
  { label: 'FAILED', value: 'FAILED' },
  { label: 'PARTIAL', value: 'PARTIAL' },
];

function stateOf(state?: null | string) {
  return STATE_META[state || ''] || { color: 'default', label: state || '—' };
}

function triggerLabel(value?: null | string) {
  if (!value) return '—';
  return TRIGGER_LABELS[value] || value;
}

function formatRange(value?: null | string[] | string) {
  if (!value) return '—';
  return Array.isArray(value) ? value.join(' ~ ') : String(value);
}

function formatTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function statusLabel(value?: null | number | string) {
  if (value === null || value === undefined || value === '') return '—';
  const numeric = Number(value);
  if (Number.isFinite(numeric)) {
    return callbackStatusMeta(numeric as any).label;
  }
  return String(value);
}

function money(value?: null | number | string) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? `¥${num.toFixed(2)}` : String(value);
}

function formatCount(value: unknown) {
  if (value === null || value === undefined || value === '') return '0';
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : String(value);
}

function stopComparePolling() {
  if (comparePollTimer) {
    clearTimeout(comparePollTimer);
    comparePollTimer = null;
  }
}

function compareHasPending(response = compareView.value) {
  return (response?.runs || []).some((run) =>
    ['PENDING', 'RUNNING'].includes(String(run.runState || '').toUpperCase()),
  );
}

function diffText(oldValue: unknown, newValue: unknown, formatter?: (v: any) => string) {
  const oldText = oldValue === null || oldValue === undefined || oldValue === ''
    ? '—'
    : formatter
      ? formatter(oldValue)
      : String(oldValue);
  const newText = newValue === null || newValue === undefined || newValue === ''
    ? '—'
    : formatter
      ? formatter(newValue)
      : String(newValue);
  return { changed: oldText !== newText, newText, oldText };
}

function isChanged(
  oldValue: unknown,
  newValue: unknown,
  formatter?: (v: any) => string,
) {
  return diffText(oldValue, newValue, formatter).changed;
}

async function loadList() {
  if (!props.projectId) return;
  loading.value = true;
  try {
    const response = await attributionDataApi.fetchReplayList({
      compareGroupId: compareGroupIdFilter.value.trim() || undefined,
      page: page.value,
      pageSize,
      projectId: props.projectId,
      runState: runState.value,
      runType: runType.value.trim() || undefined,
    });
    items.value = response.items || [];
    total.value = Number(response.total ?? items.value.length);
  } finally {
    loading.value = false;
  }
}

async function viewDetail(item: AttributionReplayRunItem) {
  if (!props.projectId || !item.runId) return;
  detailLoading.value = true;
  detail.value = item;
  try {
    detail.value = await attributionDataApi.fetchReplayDetail({
      projectId: props.projectId,
      runId: item.runId,
    });
  } finally {
    detailLoading.value = false;
  }
}

function backToList() {
  detail.value = null;
}

function backFromCompare() {
  stopComparePolling();
  compareView.value = null;
  currentCompareGroupId.value = '';
}

async function loadCompare(groupId: string, silent = false) {
  if (!props.projectId || !groupId) return;
  if (!silent) {
    currentCompareGroupId.value = groupId;
    detail.value = null;
    compareView.value = null;
    compareLoading.value = true;
    stopComparePolling();
  } else {
    compareRefreshing.value = true;
  }
  try {
    const response = await attributionDataApi.compareReplay({
      compareGroupId: groupId,
      projectId: props.projectId,
    });
    if (!props.open || currentCompareGroupId.value !== groupId) return;
    compareView.value = response || null;
    stopComparePolling();
    if (compareHasPending(response)) {
      comparePollTimer = setTimeout(() => {
        void loadCompare(groupId, true);
      }, 3000);
    }
  } catch {
    if (!silent) compareView.value = null;
  } finally {
    if (silent) {
      compareRefreshing.value = false;
    } else {
      compareLoading.value = false;
    }
  }
}

function openCompare(groupId?: null | string) {
  if (!groupId) return;
  void loadCompare(String(groupId));
}

function refreshCompare() {
  if (currentCompareGroupId.value) {
    void loadCompare(currentCompareGroupId.value);
  }
}

async function viewCompareRunDetail(run: AttributionReplayCompareRunItem) {
  if (!props.projectId || !run.runId) return;
  stopComparePolling();
  detailLoading.value = true;
  detail.value = {
    attributionModel: run.attributionModel,
    changedEvents: run.changedEvents,
    changes: run.changes || [],
    compareGroupId: run.compareGroupId,
    configVersion: run.configVersion,
    createdAt: run.createdAt,
    dateTimeRange: compareView.value?.dateTimeRange || undefined,
    errorMessage: run.errorMessage,
    finishedAt: run.finishedAt,
    processedEvents: run.processedEvents,
    projectId: run.projectId,
    runId: run.runId,
    runState: run.runState,
    scopeSummary: compareView.value?.scopeSummary || undefined,
    startedAt: run.startedAt,
    totalEvents: run.totalEvents,
  } as AttributionReplayRunItem;
  try {
    detail.value = await attributionDataApi.fetchReplayDetail({
      projectId: props.projectId,
      runId: run.runId,
    });
  } catch {
    // 保留 run 汇总信息，错误由全局请求拦截器展示
  } finally {
    detailLoading.value = false;
  }
}

function changePage(delta: number) {
  const next = page.value + delta;
  if (next < 1 || (next - 1) * pageSize >= total.value) return;
  page.value = next;
  void loadList();
}

watch(
  () => props.open,
  (open) => {
    if (!open) {
      detail.value = null;
      compareView.value = null;
      currentCompareGroupId.value = '';
      stopComparePolling();
      return;
    }
    page.value = 1;
    detail.value = null;
    compareView.value = null;
    currentCompareGroupId.value = '';
    stopComparePolling();
    void loadList();
  },
);

watch(
  () => props.projectId,
  () => {
    if (props.open) {
      page.value = 1;
      detail.value = null;
      compareView.value = null;
      currentCompareGroupId.value = '';
      stopComparePolling();
      void loadList();
    }
  },
);

onBeforeUnmount(stopComparePolling);
</script>

<template>
  <Drawer
    :open="open"
    :title="
      detail
        ? '重算批次详情 / 版本差异'
        : compareView
          ? '并行模型对比'
          : '重算批次'
    "
    :width="920"
    @close="emit('update:open', false)"
  >
    <div v-if="detail" class="batch-drawer">
      <div class="detail-top">
        <Button size="small" @click="backToList">
          {{ compareView ? '← 返回模型对比' : '← 返回批次列表' }}
        </Button>
        <Button size="small" @click="viewDetail(detail)">刷新详情</Button>
      </div>
      <Spin :spinning="detailLoading">
        <div class="detail-summary">
          <div class="summary-row">
            <span>runId <b class="mono">{{ detail.runId || '—' }}</b></span>
            <Tag :color="stateOf(detail.runState).color">
              {{ stateOf(detail.runState).label }}
            </Tag>
            <span v-if="detail.compareGroupId" class="compare-inline">
              <Tag color="purple">并行对比</Tag>
              <b class="mono">{{ detail.compareGroupId }}</b>
            </span>
            <span>触发 <b>{{ triggerLabel(detail.triggerType) }}</b></span>
            <span>操作人 <b>{{ detail.createUsername || '—' }}</b></span>
          </div>
          <div class="summary-row">
            <span>范围 <b>{{ formatRange(detail.dateTimeRange) }}</b></span>
            <span>总事件 <b>{{ detail.totalEvents ?? 0 }}</b></span>
            <span>已处理 <b>{{ detail.processedEvents ?? 0 }}</b></span>
            <span>变更 <b>{{ detail.changedEvents ?? 0 }}</b></span>
          </div>
          <div v-if="detail.scopeSummary" class="batch-note">{{ detail.scopeSummary }}</div>
          <div v-if="detail.errorMessage" class="error-box">{{ detail.errorMessage }}</div>
        </div>

        <div class="changes-head">
          <strong>版本差异（旧结果 vs 新结果）</strong>
          <span>共 {{ detail.changes?.length ?? 0 }} 条变更</span>
        </div>
        <div v-if="detail.changes?.length" class="batch-table-wrap">
          <table class="batch-table diff-table">
            <thead>
              <tr>
                <th>事件</th>
                <th>matchType</th>
                <th>clickId</th>
                <th>campaignId</th>
                <th>转化价值</th>
                <th>回传状态</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="change in detail.changes || []" :key="String(change.eventId)">
                <td>
                  <div class="t-bold">{{ change.eventName || '—' }}</div>
                  <div class="sub mono">{{ change.eventId || '—' }}</div>
                  <div class="sub">
                    run {{ change.oldRunId ?? '—' }} → {{ change.newRunId ?? '—' }}
                  </div>
                </td>
                <td :class="{ changed: isChanged(change.oldMatchType, change.newMatchType) }">
                  {{ change.oldMatchType || '—' }} → <b>{{ change.newMatchType || '—' }}</b>
                </td>
                <td :class="{ changed: isChanged(change.oldClickId, change.newClickId, (v) => displayId(String(v))) }">
                  {{ change.oldClickId || '—' }} → <b>{{ displayId(change.newClickId ? String(change.newClickId) : undefined) }}</b>
                </td>
                <td :class="{ changed: isChanged(change.oldCampaignId, change.newCampaignId, (v) => displayId(String(v))) }">
                  {{ displayId(change.oldCampaignId ? String(change.oldCampaignId) : undefined) }} →
                  <b>{{ displayId(change.newCampaignId ? String(change.newCampaignId) : undefined) }}</b>
                </td>
                <td :class="{ changed: isChanged(change.oldEventValue, change.newEventValue) }">
                  {{ money(change.oldEventValue) }} → <b>{{ money(change.newEventValue) }}</b>
                </td>
                <td :class="{ changed: isChanged(change.oldCallbackStatus, change.newCallbackStatus) }">
                  {{ statusLabel(change.oldCallbackStatus) }} →
                  <b>{{ statusLabel(change.newCallbackStatus) }}</b>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <AppEmptyState
          v-else
          image-height="48px"
          description="当前批次暂无变更明细"
        />
      </Spin>
    </div>

    <div v-else-if="compareView" class="batch-drawer">
      <div class="detail-top">
        <Button size="small" @click="backFromCompare">← 返回批次列表</Button>
        <Button
          :loading="compareLoading || compareRefreshing"
          size="small"
          @click="refreshCompare"
        >
          刷新对比
        </Button>
      </div>
      <div class="batch-note">
        并行模型对比为影子批次：不覆盖当前归因结果（is_current=false）、不更新事件归因状态/当前版本、不重复回传。存在 PENDING/RUNNING 的 run 时每 3 秒自动刷新。
      </div>
      <Spin :spinning="compareLoading">
        <div class="detail-summary">
          <div class="summary-row">
            <span>
              compareGroupId
              <b class="mono">{{ compareView.compareGroupId || currentCompareGroupId || '—' }}</b>
            </span>
            <span>项目 <b class="mono">{{ compareView.projectId || projectId || '—' }}</b></span>
            <span>日期 <b>{{ formatRange(compareView.dateTimeRange) }}</b></span>
            <span>模型数 <b>{{ compareView.runs?.length ?? 0 }}</b></span>
          </div>
          <div v-if="compareView.scopeSummary" class="batch-note">
            {{ compareView.scopeSummary }}
          </div>
          <div v-if="compareView.eventConfigIds?.length" class="summary-row">
            <span>事件配置 <b class="mono">{{ compareView.eventConfigIds.join(', ') }}</b></span>
          </div>
        </div>
        <div v-if="compareView.runs?.length" class="batch-table-wrap">
          <table class="batch-table compare-table">
            <thead>
              <tr>
                <th>模型 / runId</th>
                <th>状态</th>
                <th>事件数</th>
                <th>归因事件数</th>
                <th>未匹配数</th>
                <th>匹配率</th>
                <th>归因价值</th>
                <th>多触点事件</th>
                <th>曝光依据</th>
                <th>点击依据</th>
                <th>对比当前变化数</th>
                <th>配置版本</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="run in compareView.runs || []" :key="String(run.runId)">
                <td>
                  <div class="t-bold">{{ run.attributionModel || '—' }}</div>
                  <div class="sub mono">{{ run.runId || '—' }}</div>
                </td>
                <td>
                  <Tag :color="stateOf(run.runState).color">
                    {{ stateOf(run.runState).label }}
                  </Tag>
                  <div
                    v-if="run.errorMessage"
                    class="error-text"
                    :title="run.errorMessage"
                  >
                    {{ run.errorMessage }}
                  </div>
                </td>
                <td>{{ formatCount(run.eventCount ?? run.totalEvents) }}</td>
                <td>{{ formatCount(run.attributedCount) }}</td>
                <td>{{ formatCount(run.unmatchedCount) }}</td>
                <td>{{ run.matchRate || '—' }}</td>
                <td>{{ money(run.attributedValue) }}</td>
                <td>{{ formatCount(run.multiTouchCount) }}</td>
                <td>{{ formatCount(run.exposureCount) }}</td>
                <td>{{ formatCount(run.clickCount) }}</td>
                <td>{{ formatCount(run.changedEvents) }}</td>
                <td>{{ run.configVersion ? `v${run.configVersion}` : '—' }}</td>
                <td>
                  <Button
                    :disabled="!run.runId"
                    size="small"
                    type="link"
                    @click="viewCompareRunDetail(run)"
                  >
                    查看差异
                  </Button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <AppEmptyState
          v-else
          image-height="48px"
          description="对比组暂无模型 run"
        />
      </Spin>
    </div>

    <div v-else class="batch-drawer">
      <div class="batch-note">
        批次状态：PENDING 等待中 / RUNNING 计算中 / SUCCESS 成功 / FAILED 失败 / PARTIAL 部分成功；旧 run 结果保留用于版本对比。并行对比批次带「并行对比」标记，可打开模型对比视图。
      </div>
      <div class="batch-toolbar">
        <Select
          v-model:value="runState"
          :options="stateOptions"
          placeholder="状态"
          style="width: 150px"
          @change="() => { page = 1; loadList(); }"
        />
        <Input
          v-model:value="runType"
          allow-clear
          placeholder="批次类型 runType"
          style="width: 150px"
          @press-enter="() => { page = 1; loadList(); }"
        />
        <Input
          v-model:value="compareGroupIdFilter"
          allow-clear
          placeholder="对比组 compareGroupId"
          style="width: 210px"
          @press-enter="() => { page = 1; loadList(); }"
        />
        <Button @click="() => { page = 1; loadList(); }">查询</Button>
      </div>
      <Spin :spinning="loading">
        <div v-if="items.length" class="batch-table-wrap">
          <table class="batch-table">
            <thead>
              <tr>
                <th>runId</th>
                <th>状态</th>
                <th>触发 / 范围</th>
                <th>事件数（总/处理/变更）</th>
                <th>配置版本 / 模型</th>
                <th>操作人 / 时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in items" :key="String(item.runId)">
                <td>
                  <div class="mono">{{ item.runId || '—' }}</div>
                  <div v-if="item.compareGroupId" class="sub compare-group">
                    <Tag color="purple">并行对比</Tag>
                    <span class="mono">{{ item.compareGroupId }}</span>
                  </div>
                </td>
                <td>
                  <Tag :color="stateOf(item.runState).color">
                    {{ stateOf(item.runState).label }}
                  </Tag>
                  <div v-if="item.errorMessage" class="error-text" :title="item.errorMessage">
                    {{ item.errorMessage }}
                  </div>
                </td>
                <td>
                  <div>{{ triggerLabel(item.triggerType) }}</div>
                  <div class="sub">{{ formatRange(item.dateTimeRange) }}</div>
                  <div v-if="item.scopeSummary" class="sub">{{ item.scopeSummary }}</div>
                </td>
                <td>
                  {{ item.totalEvents ?? 0 }} / {{ item.processedEvents ?? 0 }} /
                  <b>{{ item.changedEvents ?? 0 }}</b>
                </td>
                <td>
                  <div>{{ item.configVersion ? `v${item.configVersion}` : '—' }}</div>
                  <div class="sub">{{ item.attributionModel || '—' }}</div>
                </td>
                <td>
                  <div>{{ item.createUsername || '—' }}</div>
                  <div class="sub">{{ formatTime(item.createdAt || item.startedAt) }}</div>
                </td>
                <td>
                  <Button
                    v-if="item.compareGroupId"
                    size="small"
                    type="link"
                    @click="openCompare(item.compareGroupId)"
                  >
                    模型对比
                  </Button>
                  <Button size="small" type="link" @click="viewDetail(item)">
                    查看差异
                  </Button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <AppEmptyState v-else image-height="48px" description="暂无重算批次" />
        <div v-if="total > pageSize" class="batch-pager">
          <Button :disabled="page <= 1" size="small" @click="changePage(-1)">上一页</Button>
          <span>共 {{ total }} 条 · 第 {{ page }} 页</span>
          <Button :disabled="page * pageSize >= total" size="small" @click="changePage(1)">下一页</Button>
        </div>
      </Spin>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.batch-drawer {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.batch-note {
  padding: 8px 10px;
  font-size: 11px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 35%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.batch-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.batch-table-wrap {
  overflow-x: auto;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.batch-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.batch-table th,
.batch-table td {
  padding: 8px 9px;
  text-align: left;
  vertical-align: top;
  white-space: nowrap;
  border-bottom: 1px solid hsl(var(--border));
}

.batch-table th {
  font-size: 11px;
  font-weight: 600;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 35%);
}

.batch-table tr:last-child td {
  border-bottom: 0;
}

.batch-table .sub {
  margin-top: 2px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.batch-table .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}

.batch-table .t-bold {
  font-weight: 600;
  color: hsl(var(--foreground));
}

.compare-group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  margin-top: 3px;
}

.compare-inline {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.compare-table {
  min-width: 1320px;
}

.diff-table td.changed {
  background: hsl(var(--primary) / 8%);
}

.diff-table b {
  color: hsl(var(--foreground));
}

.error-text {
  max-width: 180px;
  margin-top: 3px;
  overflow: hidden;
  font-size: 11px;
  color: hsl(var(--destructive));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.batch-pager {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.detail-top {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.detail-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.summary-row b {
  color: hsl(var(--foreground));
  font-weight: 600;
}

.changes-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
}

.changes-head strong {
  font-size: 12px;
  color: hsl(var(--foreground));
}

.changes-head span {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.error-box {
  padding: 8px 10px;
  font-size: 11px;
  color: hsl(var(--destructive));
  background: hsl(var(--destructive) / 8%);
  border: 1px solid hsl(var(--destructive) / 20%);
  border-radius: 8px;
}
</style>
