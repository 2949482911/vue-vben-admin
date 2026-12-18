<script lang="ts" setup name="AttributionReplayBatchDrawer">
import type {
  AttributionReplayRunItem,
  AttributionReplayRunState,
} from '#/api/models/attribution';

import { ref, watch } from 'vue';

import {
  Button,
  Drawer,
  Empty,
  Input,
  Select,
  Spin,
  Tag,
} from 'ant-design-vue';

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
  return `¥${Number(value).toFixed(2)}`;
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
      return;
    }
    page.value = 1;
    detail.value = null;
    void loadList();
  },
);

watch(
  () => props.projectId,
  () => {
    if (props.open) {
      page.value = 1;
      detail.value = null;
      void loadList();
    }
  },
);
</script>

<template>
  <Drawer
    :open="open"
    :title="detail ? '重算批次详情 / 版本差异' : '重算批次'"
    :width="880"
    @close="emit('update:open', false)"
  >
    <div v-if="!detail" class="batch-drawer">
      <div class="batch-note">
        批次状态：PENDING 等待中 / RUNNING 计算中 / SUCCESS 成功 / FAILED 失败 / PARTIAL 部分成功；旧 run 结果保留用于版本对比。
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
          style="width: 180px"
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
                <td class="mono">{{ item.runId || '—' }}</td>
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
                  <Button size="small" type="link" @click="viewDetail(item)">
                    查看差异
                  </Button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Empty v-else :image-style="{ height: '48px' }" description="暂无重算批次" />
        <div v-if="total > pageSize" class="batch-pager">
          <Button :disabled="page <= 1" size="small" @click="changePage(-1)">上一页</Button>
          <span>共 {{ total }} 条 · 第 {{ page }} 页</span>
          <Button :disabled="page * pageSize >= total" size="small" @click="changePage(1)">下一页</Button>
        </div>
      </Spin>
    </div>

    <div v-else class="batch-drawer">
      <div class="detail-top">
        <Button size="small" @click="backToList">← 返回批次列表</Button>
        <Button size="small" @click="viewDetail(detail)">刷新详情</Button>
      </div>
      <Spin :spinning="detailLoading">
        <div class="detail-summary">
          <div class="summary-row">
            <span>runId <b class="mono">{{ detail.runId || '—' }}</b></span>
            <Tag :color="stateOf(detail.runState).color">
              {{ stateOf(detail.runState).label }}
            </Tag>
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
        <Empty
          v-else
          :image-style="{ height: '48px' }"
          description="当前批次暂无变更明细"
        />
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
  font-size: 10px;
  font-weight: 600;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 35%);
}

.batch-table tr:last-child td {
  border-bottom: 0;
}

.batch-table .sub {
  margin-top: 2px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.batch-table .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
}

.batch-table .t-bold {
  font-weight: 600;
  color: hsl(var(--foreground));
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
  font-size: 10px;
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
  font-size: 10px;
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
