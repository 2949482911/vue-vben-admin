<script lang="ts" setup name="AttributionResultDetailDrawer">
import type {
  AttributionCallbackLogItem,
  AttributionResultDetail,
  AttributionTouchItem,
} from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import { Button, Drawer, Spin, Tag } from 'ant-design-vue';
import AppEmptyState from '#/components/app-empty-state/AppEmptyState.vue';

import { attributionDataApi } from '../../api';
import CallbackLogDetailDrawer from '../callbacks/CallbackLogDetailDrawer.vue';
import {
  attributionBasisMeta,
  attributionResultMeta,
  attributionSourceMeta,
  callbackStatusMeta,
  configVersionLabel,
  displayId,
  reasonLabel,
} from '../../utils/display';

const props = defineProps<{
  eventId?: string;
  open: boolean;
  projectId?: string;
}>();

const emit = defineEmits<{
  'update:open': [boolean];
}>();

const loading = ref(false);
const detail = ref<AttributionResultDetail | null>(null);
const callbackDetailOpen = ref(false);
const activeCallbackLog = ref<AttributionCallbackLogItem | null>(null);

const visible = computed({
  get: () => props.open,
  set: (value) => emit('update:open', value),
});

const resultMeta = computed(() =>
  detail.value ? attributionResultMeta(detail.value.event) : null,
);

const callbackMeta = computed(() =>
  detail.value
    ? callbackStatusMeta(detail.value.event.callbackStatus)
    : null,
);

const matchLabel = computed(() => {
  const trace = detail.value?.matchTrace;
  return trace
    ? `${trace.matchType} · ${trace.matchDeviceId || '—'}`
    : '—';
});

const eventValueText = computed(() =>
  detail.value?.event.eventValue == null
    ? '—'
    : money(detail.value.event.eventValue),
);

const basisMeta = computed(() =>
  attributionBasisMeta(detail.value?.event?.attributionBasis),
);

const sourceMeta = computed(() =>
  attributionSourceMeta(detail.value?.event?.attributionSource),
);

const touchPath = computed<AttributionTouchItem[]>(() => {
  const raw: any = detail.value?.event?.touchPath;
  if (Array.isArray(raw)) return raw as AttributionTouchItem[];
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as AttributionTouchItem[]) : [];
    } catch {
      return [];
    }
  }
  return [];
});

function creditNumber(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function formatCredit(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(2) : '—';
}

function formatCreditPercent(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? `${(num * 100).toFixed(1)}%` : '—';
}

function touchDims(touch: AttributionTouchItem) {
  return [
    touch.platform,
    touch.advertiserId,
    touch.campaignId,
    touch.adgroupId,
    touch.promotionId,
    touch.creativeId,
    touch.materialId,
  ]
    .filter(Boolean)
    .join(' / ') || '—';
}

const CHANNEL_POLICY_LABELS: Record<string, string> = {
  CLICK_ONLY: '仅点击',
  CLICK_OR_EXPOSURE: '点击 + 曝光',
};

function viewThroughPolicyLabel(value?: null | string) {
  if (!value) return '仅点击';
  return CHANNEL_POLICY_LABELS[value] || value;
}

function weightPercent(value: unknown) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `${Math.round(num * 100)}%`;
}

function multiTouchText(weights: any) {
  if (weights === null || weights === undefined || weights === '') return '—';
  let parsed = weights;
  if (typeof weights === 'string') {
    try {
      parsed = JSON.parse(weights);
    } catch {
      return weights;
    }
  }
  const position = parsed?.position;
  const jShaped = parsed?.jShaped;
  const parts: string[] = [];
  if (position) {
    parts.push(
      `POSITION ${weightPercent(position.first)}/${weightPercent(position.last)}`,
    );
  }
  if (jShaped) {
    parts.push(
      `J_SHAPED ${weightPercent(jShaped.first)}/${weightPercent(jShaped.middle)}/${weightPercent(jShaped.last)}`,
    );
  }
  return parts.length ? parts.join(' · ') : '—';
}

async function loadDetail() {
  if (!props.open || !props.eventId || !props.projectId) {
    return;
  }
  loading.value = true;
  detail.value = null;
  try {
    detail.value = await attributionDataApi.fetchResultDetail(
      props.eventId,
      props.projectId,
    );
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.open, props.eventId, props.projectId],
  () => {
    void loadDetail();
  },
  { immediate: true },
);

function openCallbackDetail(record: AttributionCallbackLogItem) {
  activeCallbackLog.value = record;
  callbackDetailOpen.value = true;
}

function callbackContentText(record: AttributionCallbackLogItem) {
  if (!record.callbackContent) return '';
  const text = String(record.callbackContent);
  return text.length > 160 ? `${text.slice(0, 160)}…` : text;
}

function money(value: null | number | string) {
  return `¥${Number(value).toFixed(2)}`;
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

const snapshotAvailable = computed(
  () => detail.value?.config?.snapshotAvailable !== false,
);
const historyList = computed(() => detail.value?.history || []);
const currentHistory = computed(
  () =>
    historyList.value.find((item) => item.isCurrent) ||
    historyList.value.find(
      (item) => String(item.runId ?? '') === String(detail.value?.event.runId ?? 'r-none'),
    ) ||
    historyList.value[0],
);
const previousHistory = computed(() => historyList.value.find((item) => !item.isCurrent));

const TRIGGER_LABELS: Record<string, string> = {
  CONFIG_CHANGE: '配置变更',
  LATE_CLICK: '迟到点击',
  MODEL_CHANGE: '模型变更',
};

function triggerText(triggers?: null | string[]) {
  if (!triggers?.length) return '—';
  return triggers.map((item) => TRIGGER_LABELS[item] || item).join(' / ');
}

function jsonText(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return value;
  try {
    const text = JSON.stringify(value);
    return text.length > 180 ? `${text.slice(0, 180)}…` : text;
  } catch {
    return String(value);
  }
}

function historyDims(item?: {
  adgroupId?: null | string;
  campaignId?: null | string;
  creativeId?: null | string;
  materialId?: null | string;
  promotionId?: null | string;
}) {
  if (!item) return '—';
  const values = [
    item.campaignId,
    item.adgroupId,
    item.promotionId,
    item.creativeId,
    item.materialId,
  ].filter(Boolean);
  return values.length ? values.join(' / ') : '未归因';
}

function historyCallback(value?: null | number | string) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? callbackStatusMeta(num as any).label : String(value);
}

function historyValue(value?: null | number | string) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? money(num) : String(value);
}

const historyDiff = computed(() => {
  const oldItem = previousHistory.value;
  const curItem = currentHistory.value;
  if (!oldItem || !curItem) return [];
  return [
    {
      changed: oldItem.matchType !== curItem.matchType,
      field: 'matchType',
      newText: curItem.matchType || '—',
      oldText: oldItem.matchType || '—',
    },
    {
      changed: (oldItem.clickId || '') !== (curItem.clickId || ''),
      field: 'clickId',
      newText: displayId(curItem.clickId),
      oldText: displayId(oldItem.clickId),
    },
    {
      changed: historyDims(oldItem) !== historyDims(curItem),
      field: '广告维度',
      newText: historyDims(curItem),
      oldText: historyDims(oldItem),
    },
    {
      changed: historyValue(oldItem.eventValue) !== historyValue(curItem.eventValue),
      field: '转化价值',
      newText: historyValue(curItem.eventValue),
      oldText: historyValue(oldItem.eventValue),
    },
    {
      changed:
        historyCallback(oldItem.callbackStatus) !== historyCallback(curItem.callbackStatus),
      field: '回传状态',
      newText: historyCallback(curItem.callbackStatus),
      oldText: historyCallback(oldItem.callbackStatus),
    },
  ];
});
</script>

<template>
  <Drawer v-model:open="visible" :width="880" title="归因详情">
    <Spin :spinning="loading">
      <div v-if="detail" class="result-detail">
        <div class="detail-hero">
          <div class="hero-main">
            <div class="hero-title-row">
              <span class="hero-title">{{ detail.event.eventName }}</span>
              <Tag v-if="detail.event.eventType" color="blue">
                {{ detail.event.eventType }}
              </Tag>
            </div>
            <div class="hero-sub">
              <span class="mono">{{ detail.event.eventId }}</span>
              <span>·</span>
              <span>{{ prettyTime(detail.event.eventTime) }}</span>
            </div>
            <div class="hero-tags">
              <Tag v-if="resultMeta" :color="resultMeta.color">
                {{ resultMeta.label }} · {{ resultMeta.sub }}
              </Tag>
              <Tag v-if="callbackMeta" :color="callbackMeta.color">
                回传：{{ callbackMeta.label }}
              </Tag>
              <Tag v-if="basisMeta.label !== '—'" :color="basisMeta.color">
                归因依据：{{ basisMeta.label }}
              </Tag>
              <Tag v-if="sourceMeta.label !== '—'" :color="sourceMeta.color">
                归因来源：{{ sourceMeta.label }}
              </Tag>
            </div>
          </div>
          <div class="hero-value">
            <span>事件值</span>
            <strong>{{ eventValueText }}</strong>
          </div>
        </div>

        <div class="summary-grid">
          <div class="summary-item">
            <span>归因模型</span>
            <b>{{ detail.event.attributionModel || '—' }}</b>
          </div>
          <div class="summary-item">
            <span>匹配方式</span>
            <b>{{ matchLabel }}</b>
          </div>
          <div class="summary-item">
            <span>候选点击</span>
            <b>{{ detail.matchTrace.candidateCount }}</b>
          </div>
          <div class="summary-item">
            <span>置信度</span>
            <b>{{ detail.matchTrace.confidence ?? '—' }}</b>
          </div>
          <div class="summary-item">
            <span>归因依据</span>
            <b>{{ basisMeta.label }}</b>
          </div>
          <div class="summary-item">
            <span>归因来源</span>
            <b>{{ sourceMeta.label }}</b>
          </div>
        </div>

        <section v-if="touchPath.length" class="panel">
          <div class="panel-title-row">
            <div class="panel-title !mb-0">触点路径</div>
            <span class="panel-hint">{{ touchPath.length }} 个触点 · credit 总和 = 1</span>
          </div>
          <div class="touch-path-list">
            <div
              v-for="(touch, index) in touchPath"
              :key="`${touch.touchType}-${touch.touchId}-${index}`"
              class="touch-path-item"
            >
              <div class="touch-path-rail">
                <span class="touch-index">{{ index + 1 }}</span>
                <i v-if="index < touchPath.length - 1" class="touch-line"></i>
              </div>
              <div class="touch-path-body">
                <div class="touch-path-head">
                  <Tag :color="touch.touchType === 'CLICK' ? 'blue' : 'purple'">
                    {{ touch.touchType === 'CLICK' ? '点击' : '曝光' }}
                  </Tag>
                  <strong class="mono">{{ touch.touchId || '—' }}</strong>
                  <span class="touch-time">{{ prettyTime(touch.time) }}</span>
                </div>
                <div class="touch-dims">{{ touchDims(touch) }}</div>
                <div class="touch-credit-row">
                  <div class="touch-credit-track">
                    <i
                      :style="{
                        width: `${Math.min(creditNumber(touch.credit) * 100, 100)}%`,
                      }"
                    ></i>
                  </div>
                  <span>
                    credit <b>{{ formatCredit(touch.credit) }}</b>（{{ formatCreditPercent(touch.credit) }}）
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div class="touch-foot">触点与 credit 来自归因结果 touchPath；曝光节点 credit 与点击节点 credit 合计为 1。</div>
        </section>

        <div class="panel-grid">
          <section class="panel">
            <div class="panel-title">事件信息</div>
            <div class="info-grid">
              <div class="field full">
                <span>事件 ID</span>
                <b class="mono">{{ detail.event.eventId }}</b>
              </div>
              <div class="field">
                <span>事件类型</span>
                <b>{{ detail.event.eventType || '—' }}</b>
              </div>
              <div class="field">
                <span>事件时间</span>
                <b>{{ prettyTime(detail.event.eventTime) }}</b>
              </div>
              <div class="field">
                <span>事件值</span>
                <b>{{ eventValueText }}</b>
              </div>
              <div class="field">
                <span>回传时间</span>
                <b>{{ prettyTime(detail.event.callbackTime) }}</b>
              </div>
              <div v-if="detail.event.exposureId" class="field">
                <span>曝光 ID</span>
                <b class="mono">{{ detail.event.exposureId }}</b>
              </div>
              <div class="field">
                <span>归因依据</span>
                <b>{{ basisMeta.label }}</b>
              </div>
              <div class="field">
                <span>归因来源</span>
                <b>{{ sourceMeta.label }}</b>
              </div>
            </div>
          </section>

          <section class="panel">
            <div class="panel-title-row">
              <div class="panel-title !mb-0">配置快照</div>
              <Tag :color="snapshotAvailable ? 'green' : 'orange'">
                {{ snapshotAvailable ? 'as-of 快照' : '无 as-of 快照' }}
              </Tag>
            </div>
            <div v-if="!snapshotAvailable" class="snapshot-legacy-note">
              历史快照缺失，展示当前配置（仅参考）
            </div>
            <div class="info-grid">
              <div class="field">
                <span>归因配置</span>
                <b>
                  {{
                    configVersionLabel(
                      detail.config?.configVersion,
                      detail.config?.configName,
                    )
                  }}
                </b>
              </div>
              <div class="field">
                <span>归因模型</span>
                <b>
                  {{
                    detail.config?.model ||
                    detail.config?.attributionModel ||
                    detail.event.attributionModel ||
                    '—'
                  }}
                </b>
              </div>
              <div v-if="detail.config?.configId" class="field full">
                <span>配置 ID</span>
                <b class="mono">{{ detail.config.configId }}</b>
              </div>
              <div class="field">
                <span>自动再归因</span>
                <b>
                  {{ detail.config?.autoReplayEnabled ? '开启' : '关闭' }}
                </b>
              </div>
              <div class="field">
                <span>触发场景</span>
                <b>{{ triggerText(detail.config?.autoReplayTriggers) }}</b>
              </div>
              <div class="field">
                <span>曝光归因</span>
                <b>{{ detail.config?.viewThroughEnabled ? '开启' : '关闭' }}</b>
              </div>
              <div class="field">
                <span>曝光通道策略</span>
                <b>{{ viewThroughPolicyLabel(detail.config?.viewThroughChannelPolicy) }}</b>
              </div>
              <div class="field full">
                <span>多触点权重</span>
                <b class="mono">{{ multiTouchText(detail.config?.multiTouchWeights) }}</b>
              </div>
              <div class="field full">
                <span>idMatchPriority</span>
                <b class="mono">{{ jsonText(detail.config?.idMatchPriority) }}</b>
              </div>
              <div class="field full">
                <span>callbackEvents</span>
                <b class="mono">{{ jsonText(detail.config?.callbackEvents) }}</b>
              </div>
            </div>
            <div class="window-chips">
              <span class="window-chip">
                点击窗口 <b>{{ detail.config?.clickWindow ?? '—' }} 天</b>
              </span>
              <span class="window-chip">
                曝光窗口 <b>{{ detail.config?.exposureWindow ?? '—' }} 天</b>
              </span>
              <span class="window-chip">
                IP 窗口 <b>{{ detail.config?.ipWindow ?? '—' }} 天</b>
              </span>
              <span class="window-chip">
                回传窗口 <b>{{ detail.config?.callbackWindow ?? '—' }} 天</b>
              </span>
              <span class="window-chip">
                迟到窗口 <b>{{ detail.config?.lateWindowDays ?? '—' }} 天</b>
              </span>
              <span class="window-chip">
                重算窗口 <b>{{ detail.config?.replayWindowDays ?? '—' }} 天</b>
              </span>
            </div>
          </section>
        </div>

        <section v-if="historyList.length" class="panel">
          <div class="panel-title-row">
            <div class="panel-title !mb-0">重算历史 / 版本对比</div>
            <span class="panel-hint">{{ historyList.length }} 个版本</span>
          </div>
          <div v-if="historyDiff.length" class="history-diff-wrap">
            <table class="history-diff-table">
              <thead>
                <tr><th>字段</th><th>旧结果</th><th>新结果</th><th>变更</th></tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in historyDiff"
                  :key="row.field"
                  :class="{ changed: row.changed }"
                >
                  <td class="diff-field">{{ row.field }}</td>
                  <td class="diff-old">{{ row.oldText }}</td>
                  <td class="diff-new">{{ row.newText }}</td>
                  <td>
                    <Tag :color="row.changed ? 'green' : 'default'">
                      {{ row.changed ? '变更' : '未变' }}
                    </Tag>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="history-list">
            <div
              v-for="item in historyList"
              :key="String(item.resultId ?? `${item.runId}-${item.attributionTime}`)"
              :class="['history-item', { current: item.isCurrent }]"
            >
              <div class="history-head">
                <span class="mono">runId {{ item.runId ?? '—' }}</span>
                <Tag :color="item.isCurrent ? 'green' : 'default'">
                  {{ item.isCurrent ? '当前 ✓' : '历史版本' }}
                </Tag>
                <span class="history-time">{{ prettyTime(item.attributionTime) }}</span>
              </div>
              <div class="history-meta">
                <span>matchType <b>{{ item.matchType || '—' }}</b></span>
                <span>clickId <b>{{ displayId(item.clickId) }}</b></span>
                <span>广告维度 <b>{{ historyDims(item) }}</b></span>
                <span>转化价值 <b>{{ historyValue(item.eventValue) }}</b></span>
                <span>回传状态 <b>{{ historyCallback(item.callbackStatus) }}</b></span>
                <span>模型 <b>{{ item.attributionModel || '—' }}</b></span>
              </div>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-title">点击匹配</div>
          <div class="info-grid">
            <div class="field">
              <span>clickId</span>
              <b class="mono">{{ displayId(detail.click?.clickId) }}</b>
            </div>
            <div class="field">
              <span>mediaClickId</span>
              <b class="mono">{{ displayId(detail.click?.mediaClickId) }}</b>
            </div>
            <div class="field">
              <span>linkCode</span>
              <b class="mono">{{ displayId(detail.click?.linkCode) }}</b>
            </div>
            <div class="field">
              <span>平台 / 渠道</span>
              <b>
                {{ displayId(detail.click?.platform) }} ·
                {{ displayId(detail.click?.channel) }}
              </b>
            </div>
            <div class="field">
              <span>matchType / matchDeviceId</span>
              <b>{{ matchLabel }}</b>
            </div>
            <div class="field">
              <span>点击时间</span>
              <b>{{ prettyTime(detail.click?.clickTime) }}</b>
            </div>
            <div class="field">
              <span>候选数</span>
              <b>{{ detail.matchTrace.candidateCount }}</b>
            </div>
            <div class="field">
              <span>置信度</span>
              <b>{{ detail.matchTrace.confidence ?? '—' }}</b>
            </div>
            <div class="field full">
              <span>未匹配原因</span>
              <b>
                {{
                  reasonLabel(detail.matchTrace.reason || undefined) || '—'
                }}
              </b>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-title">广告维度</div>
          <div class="info-grid">
            <div class="field">
              <span>campaignId</span>
              <b class="mono">{{ displayId(detail.event.campaignId) }}</b>
            </div>
            <div class="field">
              <span>adgroupId</span>
              <b class="mono">{{ displayId(detail.event.adgroupId) }}</b>
            </div>
            <div class="field">
              <span>promotionId</span>
              <b class="mono">{{ displayId(detail.event.promotionId) }}</b>
            </div>
            <div class="field">
              <span>creativeId</span>
              <b class="mono">{{ displayId(detail.event.creativeId) }}</b>
            </div>
            <div class="field">
              <span>materialId</span>
              <b class="mono">{{ displayId(detail.event.materialId) }}</b>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-title-row">
            <div class="panel-title !mb-0">回传记录</div>
            <span class="panel-hint">
              {{ detail.callbackLogs?.length ?? 0 }} 次尝试
            </span>
          </div>
          <div
            v-if="(detail.callbackLogs?.length ?? 0) > 0"
            class="callback-list"
          >
            <div
              v-for="log in detail.callbackLogs"
              :key="`${log.clickId}-${log.createTime}-${log.attempt}`"
              class="callback-item"
            >
              <div class="callback-top">
                <Tag :color="log.success ? 'green' : 'red'">
                  {{ log.success ? '回传成功' : '回传失败' }}
                </Tag>
                <Tag v-if="log.deducted" color="orange">已扣量</Tag>
                <Tag v-if="log.conditionMatched === false" color="default">
                  条件未命中
                </Tag>
                <span class="callback-platform">
                  {{ log.platform || '—' }} · {{ log.mediaEventType || '—' }}
                </span>
                <span class="callback-time">
                  {{ prettyTime(log.createTime) }}
                </span>
                <Button
                  class="callback-detail-btn"
                  size="small"
                  type="link"
                  @click="openCallbackDetail(log)"
                >
                  详情
                </Button>
              </div>
              <div class="callback-meta">
                <span>HTTP <b>{{ log.httpStatus ?? '—' }}</b></span>
                <span>
                  错误码
                  <code>{{ log.errorCode ?? '—' }}</code>
                </span>
                <span>
                  第 <b>{{ log.attempt ?? '—' }}</b> 次尝试
                </span>
                <span>
                  耗时
                  <b>{{ log.latencyMs == null ? '—' : `${log.latencyMs}ms` }}</b>
                </span>
                <span v-if="log.conditionName">
                  条件 <b>{{ log.conditionName }}</b>
                </span>
              </div>
              <div v-if="log.errorMsg" class="callback-message">
                {{ log.errorMsg }}
              </div>
              <div v-if="log.callbackContent" class="callback-req">
                <span>回传内容</span>
                <code>{{ callbackContentText(log) }}</code>
              </div>
            </div>
          </div>
          <AppEmptyState
            v-else
            image-height="44px"
            description="暂无回传记录"
          />
        </section>
      </div>
      <AppEmptyState
        v-else-if="!loading"
        image-height="60px"
        description="暂无归因详情"
      />
    </Spin>
    <CallbackLogDetailDrawer
      v-model:open="callbackDetailOpen"
      :log="activeCallbackLog"
      :project-id="projectId"
    />
  </Drawer>
</template>

<style scoped lang="scss">
.result-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 8px;
}

.detail-hero {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 16px;
  background:
    linear-gradient(
      135deg,
      hsl(var(--primary) / 8%),
      hsl(var(--primary) / 2%)
    );
  border: 1px solid hsl(var(--primary) / 18%);
  border-radius: 14px;
}

.hero-main {
  flex: 1;
  min-width: 0;
}

.hero-title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.hero-title {
  font-size: 18px;
  font-weight: 600;
  color: hsl(var(--foreground));
  overflow-wrap: anywhere;
}

.hero-sub {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.hero-value {
  flex-shrink: 0;
  min-width: 120px;
  padding: 10px 14px;
  text-align: right;
  background: hsl(var(--background));
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.hero-value span {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.hero-value strong {
  display: block;
  margin-top: 4px;
  font-size: 20px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.summary-item {
  padding: 10px 12px;
  background: hsl(var(--muted) / 25%);
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.summary-item span {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.summary-item b {
  display: block;
  margin-top: 5px;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.panel {
  padding: 14px 16px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 12px;
}

.panel-title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.panel-title::before {
  width: 3px;
  height: 14px;
  content: '';
  background: hsl(var(--primary));
  border-radius: 999px;
}

.panel-title-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.panel-title-row .panel-title {
  margin-bottom: 0;
}

.panel-hint {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}

.field {
  min-width: 0;
}

.field.full {
  grid-column: span 2;
}

.field span {
  display: block;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.field b {
  display: block;
  margin-top: 4px;
  overflow-wrap: anywhere;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.5;
  color: hsl(var(--foreground));
}

.window-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px dashed hsl(var(--border));
}

.window-chip {
  padding: 5px 9px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 30%);
  border-radius: 7px;
}

.window-chip b {
  margin-left: 4px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.callback-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.callback-item {
  padding: 12px;
  background: hsl(var(--muted) / 18%);
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.callback-top {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.callback-platform {
  font-size: 12px;
  font-weight: 500;
  color: hsl(var(--foreground));
}

.callback-time {
  margin-left: auto;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.callback-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  margin-top: 8px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.callback-meta b {
  margin-left: 3px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.callback-meta code,
.callback-req code {
  padding: 1px 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: hsl(var(--foreground));
  background: hsl(var(--background));
  border: 1px solid hsl(var(--border));
  border-radius: 4px;
}

.callback-message {
  margin-top: 8px;
  overflow-wrap: anywhere;
  font-size: 12px;
  line-height: 1.5;
  color: hsl(var(--foreground));
}

.callback-req {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin-top: 6px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

@media (max-width: 640px) {
  .detail-hero {
    flex-direction: column;
  }

  .hero-value {
    width: 100%;
    text-align: left;
  }

  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .panel-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.snapshot-legacy-note {
  padding: 7px 9px;
  margin-bottom: 8px;
  font-size: 11px;
  color: #b45309;
  background: #fff7e8;
  border: 1px solid #f5d9a6;
  border-radius: 7px;
}

.history-diff-wrap,
.history-list {
  overflow-x: auto;
  margin-top: 8px;
}

.history-diff-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10.5px;
}

.history-diff-table th,
.history-diff-table td {
  padding: 7px 8px;
  text-align: left;
  border-bottom: 1px solid hsl(var(--border));
}

.history-diff-table th {
  font-size: 11px;
  font-weight: 600;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 35%);
}

.history-diff-table tr.changed td {
  background: hsl(var(--primary) / 8%);
}

.history-diff-table .diff-field {
  font-weight: 600;
  color: hsl(var(--foreground));
}

.history-diff-table .diff-old {
  color: hsl(var(--muted-foreground));
}

.history-diff-table .diff-new {
  font-weight: 550;
  color: hsl(var(--foreground));
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.history-item {
  padding: 8px 10px;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  background: hsl(var(--muted) / 20%);
}

.history-item.current {
  border-color: hsl(var(--primary) / 30%);
  background: hsl(var(--primary) / 6%);
}

.history-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.history-time {
  margin-left: auto;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.history-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 12px;
  margin-top: 6px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.history-meta b {
  font-weight: 550;
  color: hsl(var(--foreground));
}


.touch-path-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.touch-path-item {
  display: flex;
  gap: 9px;
}

.touch-path-rail {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  width: 20px;
}

.touch-index {
  display: grid;
  flex: none;
  width: 18px;
  height: 18px;
  font-size: 10.5px;
  font-weight: 650;
  color: hsl(var(--primary-foreground, 0 0% 100%));
  background: hsl(var(--primary));
  border-radius: 50%;
  place-items: center;
}

.touch-line {
  display: block;
  flex: 1;
  width: 1px;
  min-height: 20px;
  background: hsl(var(--border));
}

.touch-path-body {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  margin-bottom: 8px;
  background: hsl(var(--muted) / 25%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.touch-path-head {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}

.touch-path-head strong {
  font-size: 11px;
  color: hsl(var(--foreground));
}

.touch-time {
  margin-left: auto;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.touch-dims {
  margin-top: 4px;
  font-size: 10.5px;
  line-height: 1.45;
  color: hsl(var(--muted-foreground));
  word-break: break-all;
}

.touch-credit-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 6px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.touch-credit-track {
  flex: 1;
  height: 5px;
  overflow: hidden;
  background: hsl(var(--muted) / 55%);
  border-radius: 99px;
}

.touch-credit-track i {
  display: block;
  height: 100%;
  background: hsl(var(--primary));
  border-radius: inherit;
}

.touch-credit-row b {
  color: hsl(var(--foreground));
}

.touch-foot {
  margin-top: 2px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

</style>

<style scoped lang="scss">
.callback-detail-btn {
  padding: 0 2px;
  margin-left: auto;
}

.snapshot-legacy-note {
  padding: 7px 9px;
  margin-bottom: 8px;
  font-size: 11px;
  color: #b45309;
  background: #fff7e8;
  border: 1px solid #f5d9a6;
  border-radius: 7px;
}

.history-diff-wrap,
.history-list {
  overflow-x: auto;
  margin-top: 8px;
}

.history-diff-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10.5px;
}

.history-diff-table th,
.history-diff-table td {
  padding: 7px 8px;
  text-align: left;
  border-bottom: 1px solid hsl(var(--border));
}

.history-diff-table th {
  font-size: 11px;
  font-weight: 600;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 35%);
}

.history-diff-table tr.changed td {
  background: hsl(var(--primary) / 8%);
}

.history-diff-table .diff-field {
  font-weight: 600;
  color: hsl(var(--foreground));
}

.history-diff-table .diff-old {
  color: hsl(var(--muted-foreground));
}

.history-diff-table .diff-new {
  font-weight: 550;
  color: hsl(var(--foreground));
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.history-item {
  padding: 8px 10px;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  background: hsl(var(--muted) / 20%);
}

.history-item.current {
  border-color: hsl(var(--primary) / 30%);
  background: hsl(var(--primary) / 6%);
}

.history-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.history-time {
  margin-left: auto;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.history-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 12px;
  margin-top: 6px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.history-meta b {
  font-weight: 550;
  color: hsl(var(--foreground));
}


.touch-path-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.touch-path-item {
  display: flex;
  gap: 9px;
}

.touch-path-rail {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  width: 20px;
}

.touch-index {
  display: grid;
  flex: none;
  width: 18px;
  height: 18px;
  font-size: 10.5px;
  font-weight: 650;
  color: hsl(var(--primary-foreground, 0 0% 100%));
  background: hsl(var(--primary));
  border-radius: 50%;
  place-items: center;
}

.touch-line {
  display: block;
  flex: 1;
  width: 1px;
  min-height: 20px;
  background: hsl(var(--border));
}

.touch-path-body {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  margin-bottom: 8px;
  background: hsl(var(--muted) / 25%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.touch-path-head {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}

.touch-path-head strong {
  font-size: 11px;
  color: hsl(var(--foreground));
}

.touch-time {
  margin-left: auto;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.touch-dims {
  margin-top: 4px;
  font-size: 10.5px;
  line-height: 1.45;
  color: hsl(var(--muted-foreground));
  word-break: break-all;
}

.touch-credit-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 6px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.touch-credit-track {
  flex: 1;
  height: 5px;
  overflow: hidden;
  background: hsl(var(--muted) / 55%);
  border-radius: 99px;
}

.touch-credit-track i {
  display: block;
  height: 100%;
  background: hsl(var(--primary));
  border-radius: inherit;
}

.touch-credit-row b {
  color: hsl(var(--foreground));
}

.touch-foot {
  margin-top: 2px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

</style>
