<script lang="ts" setup name="ExperimentDetailDrawer">
import type { AudienceTaskItem } from '#/api/models/attribution_audience';
import type {
  AttributionExperimentBindingItem,
  AttributionExperimentItem,
  AttributionExperimentPerformance,
  ExperimentGuardrailResult,
} from '#/api/models/attribution_experiment';

import { computed, ref, watch } from 'vue';

import {
  Button,
  Drawer,
  Empty,
  message,
  Modal,
  RangePicker,
  Spin,
  Tag,
} from 'ant-design-vue';

import { attributionAudienceApi } from '#/api/core/attribution_audience';
import { attributionExperimentApi } from '#/api/core/attribution_experiment';

import { guardrailKeyLabel, guardrailStatusMeta } from './constants';

const props = defineProps<{
  experimentId?: string;
  open: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const loading = ref(false);
const detail = ref<AttributionExperimentItem | null>(null);
const taskLoading = ref(false);
const taskDetail = ref<AudienceTaskItem | null>(null);
const effectLoading = ref(false);
const performance = ref<AttributionExperimentPerformance | null>(null);
const effectDateRange = ref<[string, string] | undefined>();
const bindings = ref<AttributionExperimentBindingItem[]>([]);
const bindingsLoading = ref(false);
const unbindingId = ref('');

const STATUS_META: Record<string, { color: string; label: string }> = {
  DRAFT: { color: 'default', label: 'DRAFT · 草稿' },
  ENDED: { color: 'blue', label: 'ENDED · 已结束' },
  PAUSED: { color: 'orange', label: 'PAUSED · 已暂停' },
  RUNNING: { color: 'green', label: 'RUNNING · 运行中' },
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

const TASK_STATE_META: Record<string, { color: string; label: string }> = {
  FAILED: { color: 'red', label: 'FAILED' },
  PENDING: { color: 'orange', label: 'PENDING' },
  READY: { color: 'green', label: 'READY' },
  RUNNING: { color: 'blue', label: 'RUNNING' },
};

const STAT_CONCLUSION_META: Record<string, { color: string; label: string }> = {
  INSUFFICIENT_SAMPLE: { color: 'orange', label: '样本不足' },
  NOT_SIGNIFICANT: { color: 'default', label: '未达显著' },
  SIGNIFICANT_NEGATIVE: { color: 'red', label: '显著负向' },
  SIGNIFICANT_POSITIVE: { color: 'green', label: '显著正向' },
};

const statusMeta = computed(() => {
  const status = String(detail.value?.status || '');
  return STATUS_META[status] || { color: 'default', label: status || '—' };
});

const taskMeta = computed(() => {
  const state = String(taskDetail.value?.taskState || '');
  return TASK_STATE_META[state] || { color: 'default', label: state || '—' };
});

const sampleInsufficient = computed(
  () =>
    performance.value?.sampleSufficient === false ||
    String(performance.value?.conclusion || '') === 'INSUFFICIENT_SAMPLE' ||
    String(performance.value?.statisticalConclusion || '') ===
      'INSUFFICIENT_SAMPLE',
);

const statisticalMeta = computed(() => {
  const raw = String(performance.value?.statisticalConclusion || '');
  return (
    STAT_CONCLUSION_META[raw] || {
      color: 'default',
      label: raw || '—',
    }
  );
});

const significanceLabel = computed(() => {
  if (sampleInsufficient.value) return '样本不足（INSUFFICIENT_SAMPLE）';
  return statisticalMeta.value.label === '—'
    ? '样本满足评估门槛'
    : `显著性结论：${statisticalMeta.value.label}`;
});

const isRunningOrEnded = computed(() =>
  ['ENDED', 'PAUSED', 'RUNNING'].includes(String(detail.value?.status || '')),
);

const isEnded = computed(
  () => String(detail.value?.status || '').toUpperCase() === 'ENDED',
);

const guardrailResults = computed<ExperimentGuardrailResult[]>(
  () => performance.value?.guardrails || [],
);

function pickItems<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

function formatCount(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : String(value);
}

function formatMoney(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num)
    ? `¥${num.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`
    : String(value);
}

function formatPercent(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? `${num.toFixed(2)}%` : String(value);
}

function formatRatio(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? `${(num * 100).toFixed(2)}%` : String(value);
}

function formatDecimal(value: unknown, digits = 2) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(digits) : String(value);
}

function formatPValue(value: unknown) {
  return formatDecimal(value, 4);
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function platformLabel(value?: null | string) {
  if (!value) return '—';
  return PLATFORM_LABELS[String(value).toLowerCase()] || value;
}

async function loadBindings() {
  const id = props.experimentId || detail.value?.id;
  bindings.value = [];
  if (!id) return;
  bindingsLoading.value = true;
  try {
    const response = await attributionExperimentApi.fetchExperimentBindings(
      String(id),
    );
    bindings.value = pickItems<AttributionExperimentBindingItem>(response);
  } catch {
    bindings.value = [];
  } finally {
    bindingsLoading.value = false;
  }
}

function unbindTask(binding: AttributionExperimentBindingItem) {
  if (!detail.value?.id || !binding.id || unbindingId.value) return;
  Modal.confirm({
    content: `解绑后任务「${binding.taskName || binding.taskId || binding.id}」将不再读取本实验证据，确认解绑？`,
    okText: '确认解绑',
    title: '解绑 AI 托管任务',
    onOk: () => executeUnbind(binding),
  });
}

async function executeUnbind(binding: AttributionExperimentBindingItem) {
  const experimentId = detail.value?.id || props.experimentId;
  if (!experimentId || !binding.id) return;
  unbindingId.value = String(binding.id);
  try {
    const response = await attributionExperimentApi.unbindExperiment(
      String(experimentId),
      String(binding.id),
    );
    bindings.value = pickItems<AttributionExperimentBindingItem>(response);
    message.success('已解绑 AI 托管任务');
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    unbindingId.value = '';
  }
}

async function loadTask() {
  const taskId = detail.value?.audienceSyncTaskId;
  taskDetail.value = null;
  if (!taskId) return;
  taskLoading.value = true;
  try {
    taskDetail.value = await attributionAudienceApi.fetchAudienceTaskDetail(
      String(taskId),
    );
  } catch {
    taskDetail.value = null;
  } finally {
    taskLoading.value = false;
  }
}

async function loadPerformance() {
  const id = props.experimentId || detail.value?.id;
  if (!id) return;
  effectLoading.value = true;
  try {
    performance.value = await attributionExperimentApi.fetchExperimentPerformance(
      {
        endDate: effectDateRange.value?.[1] || undefined,
        id: String(id),
        startDate: effectDateRange.value?.[0] || undefined,
      },
    );
  } catch {
    performance.value = null;
  } finally {
    effectLoading.value = false;
  }
}

async function loadDetail() {
  if (!props.open || !props.experimentId) return;
  loading.value = true;
  detail.value = null;
  performance.value = null;
  taskDetail.value = null;
  bindings.value = [];
  try {
    detail.value = await attributionExperimentApi.fetchExperimentDetail(
      props.experimentId,
    );
    effectDateRange.value =
      detail.value.startDate && detail.value.endDate
        ? [detail.value.startDate, detail.value.endDate]
        : undefined;
    await Promise.all([loadTask(), loadBindings(), loadPerformance()]);
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.open, props.experimentId],
  () => {
    void loadDetail();
  },
  { immediate: true },
);
</script>

<template>
  <Drawer
    :open="open"
    :title="detail?.name ? `增量实验 · ${detail.name}` : '增量实验详情'"
    :width="860"
    @close="emit('update:open', false)"
  >
    <Spin :spinning="loading">
      <div v-if="detail" class="experiment-detail">
        <div class="detail-notice">
          实验启停 ≠ 广告启停：广告创建 / 暂停 / 预算由现有自动任务 / AI 托管负责；实验只控制 treatment/control 分组导出、计量周期与结果冻结；不存成员 / 设备快照，结果实时聚合。AI 托管任务执行加预算/加出价/放量类动作前读取本实验证据自行决策；自动任务不做运行时门禁；决策/审计在 AI 托管决策单/审计，不在实验页另建 Gate 审计。
        </div>

        <div class="detail-head">
          <div>
            <div class="head-title-row">
              <strong>{{ detail.name }}</strong>
              <Tag :color="statusMeta.color">{{ statusMeta.label }}</Tag>
              <Tag>{{ detail.experimentType || 'HOLDOUT' }}</Tag>
            </div>
            <div v-if="detail.description" class="head-desc">{{ detail.description }}</div>
          </div>
          <span class="head-time">
            {{ detail.startDate || '—' }} ~ {{ detail.endDate || '—' }}
          </span>
        </div>

        <div class="kv-grid">
          <div><span>人群包</span><b>#{{ detail.audienceId || '—' }} · v{{ detail.audienceVersion ?? '—' }}</b></div>
          <div><span>splitRatio（对照组比例）</span><b>{{ formatRatio(detail.splitRatio) }}</b></div>
          <div><span>绑定媒体 / 账户</span><b>{{ platformLabel(detail.platform) }} / {{ detail.platformAccountId || '—' }}</b></div>
          <div><span>绑定计划</span><b class="mono">{{ detail.campaignId || '—' }}</b></div>
          <div><span>标识类型</span><b class="mono">{{ detail.identityType || '—' }}</b></div>
          <div><span>主指标</span><b>{{ METRIC_LABELS[String(detail.primaryMetric || '')] || detail.primaryMetric || '—' }}</b></div>
          <div><span>启动时间</span><b>{{ prettyTime(detail.startedAt) }}</b></div>
          <div><span>结束时间</span><b>{{ prettyTime(detail.endedAt) }}</b></div>
        </div>

        <div v-if="detail.errorMessage" class="error-box">
          错误信息：{{ detail.errorMessage }}
        </div>

        <section class="detail-card">
          <div class="card-head">
            <div>
              <strong>AI 托管任务关联</strong>
              <div class="card-sub">
                仅 AI 托管任务读取实验证据做运行时 Gate；自动任务不接运行时门禁
              </div>
            </div>
            <Tag color="purple">{{ bindings.length }} 个</Tag>
          </div>
          <Spin :spinning="bindingsLoading">
            <div v-if="bindings.length" class="binding-list">
              <div v-for="binding in bindings" :key="binding.id" class="binding-row">
                <div class="binding-main">
                  <strong>{{ binding.taskName || `任务 #${binding.taskId}` }}</strong>
                  <div class="binding-sub">
                    taskId <span class="mono">{{ binding.taskId || '—' }}</span> ·
                    {{ platformLabel(binding.platform) }} · 状态
                    {{ binding.taskStatus || '—' }}
                  </div>
                </div>
                <Button
                  v-if="!isEnded"
                  :loading="unbindingId === String(binding.id)"
                  danger
                  size="small"
                  type="link"
                  @click="unbindTask(binding)"
                >
                  解绑
                </Button>
                <Tag v-else>已结束不可解绑</Tag>
              </div>
            </div>
            <div v-else class="empty-inline">暂未关联 AI 托管任务</div>
          </Spin>
        </section>

        <section class="detail-card">
          <div class="card-head">
            <div>
              <strong>实验证据摘要</strong>
              <div class="card-sub">
                实验页只读展示护栏与证据事实；决策/审计在 AI 托管决策单/审计，不在实验页另建 Gate 审计
              </div>
            </div>
            <Tag :color="detail.gateEnabled === false ? 'default' : 'green'">
              {{ detail.gateEnabled === false ? 'AI 托管门禁关闭' : 'AI 托管门禁开启' }}
            </Tag>
          </div>
          <div class="kv-grid">
            <div><span>gateEnabled</span><b>{{ detail.gateEnabled === false ? '关闭' : '开启' }}</b></div>
            <div><span>最小样本用户数 minSampleUsers</span><b>{{ detail.minSampleUsers ?? '—' }}</b></div>
            <div><span>最小样本转化数 minSampleConversions</span><b>{{ detail.minSampleConversions ?? '—' }}</b></div>
            <div><span>护栏配置数</span><b>{{ detail.guardrails?.length ?? 0 }}</b></div>
          </div>
          <div v-if="detail.guardrails?.length" class="guardrail-config">
            <span class="guardrail-config-label">已配置护栏</span>
            <div class="guardrail-tags">
              <Tag
                v-for="(rule, index) in detail.guardrails"
                :key="index"
                color="blue"
              >
                {{ guardrailKeyLabel(rule.key) }} {{ rule.operator }}
                {{ rule.threshold ?? '—' }}
                <template v-if="rule.severity"> · {{ rule.severity }}</template>
                <template v-if="rule.windowDays"> · {{ rule.windowDays }}天</template>
              </Tag>
            </div>
          </div>
          <div class="guardrail-result-head">
            <strong>护栏评估状态</strong>
            <span>来自 performance 实时评估事实</span>
          </div>
          <div v-if="guardrailResults.length" class="guardrail-result-list">
            <div
              v-for="(item, index) in guardrailResults"
              :key="`${item.key}-${index}`"
              class="guardrail-result-row"
            >
              <Tag :color="guardrailStatusMeta(item.status).color">
                {{ guardrailStatusMeta(item.status).label }}
              </Tag>
              <strong>{{ guardrailKeyLabel(item.key) }}</strong>
              <span class="guardrail-compare">
                当前值 <b>{{ formatDecimal(item.currentValue, 4) }}</b>
                {{ item.operator || '' }} 阈值
                <b>{{ item.threshold ?? '—' }}</b>
              </span>
              <Tag :color="String(item.severity).toUpperCase() === 'BLOCK' ? 'red' : 'orange'">
                {{ item.severity || '—' }}
              </Tag>
              <span class="guardrail-message">{{ item.message || '—' }}</span>
            </div>
          </div>
          <div v-else class="empty-inline">
            暂无护栏评估结果（未配置护栏或实验尚未产生效果数据）
          </div>
        </section>

        <section v-if="detail.audienceSyncTaskId" class="detail-card">
          <div class="card-head">
            <div>
              <strong>分组导出任务（OSS TXT）</strong>
              <div class="card-sub">
                audienceSyncTaskId：{{ detail.audienceSyncTaskId }}
              </div>
            </div>
            <Tag :color="taskMeta.color">{{ taskMeta.label }}</Tag>
          </div>
          <Spin :spinning="taskLoading">
            <div v-if="taskDetail" class="task-body">
              <div class="kv-grid">
                <div><span>treatment 数量</span><b>{{ formatCount(taskDetail.treatmentCount) }}</b></div>
                <div><span>control 数量（不上传媒体）</span><b>{{ formatCount(taskDetail.controlCount) }}</b></div>
                <div><span>标识类型</span><b class="mono">{{ taskDetail.identityType || '—' }}</b></div>
                <div><span>过期时间</span><b>{{ prettyTime(taskDetail.expireAt) }}</b></div>
              </div>
              <div class="path-row">
                <span>treatment OSS TXT 路径</span>
                <code>{{ taskDetail.treatmentOssPath || '—' }}</code>
              </div>
              <div class="path-row">
                <span>control OSS TXT 路径（仅内部 OSS、不上传媒体）</span>
                <code>{{ taskDetail.controlOssPath || '—' }}</code>
              </div>
              <div class="path-row">
                <span>媒体人群 ID</span>
                <code v-if="taskDetail.mediaAudienceId">{{ taskDetail.mediaAudienceId }}（VIVO crowdId）</code>
                <code v-else>未生成媒体人群 ID</code>
              </div>
              <div
                v-if="!taskDetail.mediaAudienceId && String(taskDetail.taskState) !== 'FAILED'"
                :class="taskDetail.errorMessage ? 'sync-warning' : 'empty-inline'"
              >
                {{
                  taskDetail.errorMessage
                    ? `媒体同步未执行/失败：${taskDetail.errorMessage}`
                    : '目标平台适配器待接入（当前已内置 VIVO 示例适配器）'
                }}
              </div>
              <div v-if="String(taskDetail.taskState) === 'FAILED' && taskDetail.errorMessage" class="error-box">
                任务失败原因：{{ taskDetail.errorMessage }}
              </div>
            </div>
            <div v-else class="empty-inline">暂无分组导出任务详情</div>
          </Spin>
        </section>

        <section class="detail-card">
          <div class="card-head">
            <div>
              <strong>效果面板</strong>
              <div class="card-sub">
                实时聚合 treatment / control：用户数、转化用户、转化率、转化价值、人均价值、Lift、iROAS、增量价值、媒体消耗与显著性
              </div>
            </div>
            <div class="effect-actions">
              <RangePicker
                v-model:value="effectDateRange"
                :allow-clear="false"
                size="small"
                value-format="YYYY-MM-DD"
              />
              <Button :loading="effectLoading" size="small" @click="loadPerformance">
                刷新效果
              </Button>
            </div>
          </div>

          <Spin :spinning="effectLoading">
            <template v-if="performance">
              <div
                :class="['performance-banner', sampleInsufficient ? 'insufficient' : 'ok']"
              >
                <strong>
                  {{ sampleInsufficient ? '样本不足（INSUFFICIENT_SAMPLE）' : significanceLabel }}
                </strong>
                <span>{{ performance.message || '—' }}</span>
                <span v-if="sampleInsufficient" class="banner-note">
                  样本不足时不给出自动放量建议；请继续观察或扩大样本。
                </span>
              </div>
              <div class="kpi-grid">
                <div class="kpi-item"><span>treatment 用户数</span><strong>{{ formatCount(performance.treatmentUsers) }}</strong></div>
                <div class="kpi-item"><span>control 用户数</span><strong>{{ formatCount(performance.controlUsers) }}</strong></div>
                <div class="kpi-item"><span>treatment 转化用户</span><strong>{{ formatCount(performance.treatmentConvertedUsers) }}</strong></div>
                <div class="kpi-item"><span>control 转化用户</span><strong>{{ formatCount(performance.controlConvertedUsers) }}</strong></div>
                <div class="kpi-item"><span>treatment 转化率</span><strong>{{ formatPercent(performance.treatmentConversionRate) }}</strong></div>
                <div class="kpi-item"><span>control 转化率</span><strong>{{ formatPercent(performance.controlConversionRate) }}</strong></div>
                <div class="kpi-item"><span>ConversionRateLift</span><strong>{{ formatPercent(performance.conversionRateLift) }}</strong></div>
                <div class="kpi-item"><span>ValueLift</span><strong>{{ formatPercent(performance.valueLift) }}</strong></div>
                <div class="kpi-item"><span>增量价值</span><strong>{{ formatMoney(performance.incrementalValue) }}</strong></div>
                <div class="kpi-item"><span>媒体消耗</span><strong>{{ formatMoney(performance.mediaCost) }}</strong></div>
                <div class="kpi-item"><span>iROAS（增量价值/媒体消耗）</span><strong>{{ formatDecimal(performance.incrementalRoas, 2) }}</strong></div>
                <div class="kpi-item"><span>p 值</span><strong>{{ formatPValue(performance.conversionRatePValue) }}</strong></div>
                <div class="kpi-item"><span>treatment 转化价值</span><strong>{{ formatMoney(performance.treatmentConversionValue) }}</strong></div>
                <div class="kpi-item"><span>control 转化价值</span><strong>{{ formatMoney(performance.controlConversionValue) }}</strong></div>
                <div class="kpi-item"><span>treatment 人均价值</span><strong>{{ formatMoney(performance.treatmentValuePerUser) }}</strong></div>
                <div class="kpi-item"><span>control 人均价值</span><strong>{{ formatMoney(performance.controlValuePerUser) }}</strong></div>
              </div>
              <div class="stats-grid">
                <div class="stat-item">
                  <span>显著性结论</span>
                  <strong>
                    <Tag :color="statisticalMeta.color">{{ statisticalMeta.label }}</Tag>
                  </strong>
                </div>
                <div class="stat-item">
                  <span>p 值</span>
                  <strong>{{ formatPValue(performance.conversionRatePValue) }}</strong>
                </div>
                <div class="stat-item">
                  <span>显著性水平 α</span>
                  <strong>{{ formatDecimal(performance.significanceLevel, 2) }}</strong>
                </div>
                <div class="stat-item">
                  <span>Z 值</span>
                  <strong>{{ formatDecimal(performance.conversionRateZScore, 2) }}</strong>
                </div>
                <div class="stat-item">
                  <span>是否显著</span>
                  <strong>
                    <Tag :color="performance.conversionRateSignificant ? 'green' : 'default'">
                      {{ performance.conversionRateSignificant ? '显著' : '未显著' }}
                    </Tag>
                  </strong>
                </div>
              </div>
              <div class="effect-foot">
                <span>分组比例 splitRatio={{ formatRatio(performance.splitRatio) }}</span>
                <span>结论：{{ performance.conclusion || '—' }}</span>
                <span>统计结论：{{ performance.statisticalConclusion || '—' }}</span>
                <span v-if="isRunningOrEnded">实验状态：{{ performance.status || detail.status }}</span>
              </div>
            </template>
            <Empty
              v-else
              :image-style="{ height: '44px' }"
              description="暂无效果数据或尚未启动实验"
            />
          </Spin>
        </section>
      </div>
      <Empty
        v-else-if="!loading"
        :image-style="{ height: '56px' }"
        description="暂无实验详情"
      />
    </Spin>
  </Drawer>
</template>

<style scoped lang="scss">
.experiment-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-notice {
  padding: 9px 11px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.detail-head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
}

.head-title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}

.head-title-row strong {
  font-size: 15px;
  color: hsl(var(--foreground));
}

.head-desc {
  margin-top: 4px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.head-time {
  flex: none;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 14px;
}

.kv-grid > div {
  padding: 8px 9px;
  background: hsl(var(--muted) / 25%);
  border-radius: 7px;
}

.kv-grid span {
  display: block;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.kv-grid b {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  font-weight: 550;
  color: hsl(var(--foreground));
  word-break: break-all;
}

.binding-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.binding-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  background: hsl(var(--muted) / 25%);
  border-radius: 7px;
}

.binding-main strong {
  display: block;
  font-size: 11.5px;
  color: hsl(var(--foreground));
}

.binding-sub {
  margin-top: 2px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.guardrail-config {
  margin-top: 9px;
}

.guardrail-config-label {
  display: block;
  margin-bottom: 4px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.guardrail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.guardrail-result-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  margin: 10px 0 7px;

  strong {
    font-size: 11px;
    color: hsl(var(--foreground));
  }

  span {
    font-size: 10px;
    color: hsl(var(--muted-foreground));
  }
}

.guardrail-result-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.guardrail-result-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  align-items: center;
  padding: 8px 10px;
  font-size: 10.5px;
  background: hsl(var(--muted) / 22%);
  border-radius: 7px;

  strong {
    color: hsl(var(--foreground));
  }
}

.guardrail-compare {
  color: hsl(var(--muted-foreground));

  b {
    color: hsl(var(--foreground));
    font-variant-numeric: tabular-nums;
  }
}

.guardrail-message {
  flex: 1 1 220px;
  min-width: 180px;
  color: hsl(var(--muted-foreground));
  word-break: break-word;
}

.detail-card {
  padding: 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.card-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 10px;
}

.card-head strong {
  font-size: 12px;
  color: hsl(var(--foreground));
}

.card-sub {
  margin-top: 2px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.effect-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.task-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.path-row {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.path-row span {
  display: block;
  margin-bottom: 2px;
}

.path-row code {
  display: block;
  padding: 6px 7px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 9.5px;
  line-height: 1.5;
  color: hsl(var(--foreground));
  word-break: break-all;
  background: hsl(var(--muted) / 30%);
  border-radius: 5px;
}

.performance-banner {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 10px;
  margin-bottom: 10px;
  font-size: 10.5px;
  line-height: 1.5;
  border-radius: 8px;
}

.performance-banner.ok {
  color: hsl(152 57% 30%);
  background: hsl(152 57% 36% / 8%);
  border: 1px solid hsl(152 57% 36% / 22%);
}

.performance-banner.insufficient {
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
}

.performance-banner strong {
  font-size: 11px;
}

.banner-note {
  font-size: 10px;
  opacity: 0.85;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.kpi-item {
  padding: 8px 9px;
  background: hsl(var(--muted) / 25%);
  border-radius: 7px;
}

.kpi-item span {
  display: block;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.kpi-item strong {
  display: block;
  margin-top: 2px;
  font-size: 14px;
  font-weight: 650;
  color: hsl(var(--foreground));
  font-variant-numeric: tabular-nums;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;
}

.stat-item {
  padding: 8px 9px;
  background: hsl(var(--muted) / 25%);
  border-radius: 7px;
}

.stat-item span {
  display: block;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.stat-item strong {
  display: block;
  margin-top: 3px;
  font-size: 12px;
  font-weight: 600;
  color: hsl(var(--foreground));
  font-variant-numeric: tabular-nums;
}

.effect-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 9px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.sync-warning {
  padding: 6px 8px;
  font-size: 10px;
  line-height: 1.5;
  color: hsl(32 95% 38%);
  word-break: break-word;
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 6px;
}

.error-box {
  padding: 8px 10px;
  font-size: 10.5px;
  color: hsl(var(--destructive));
  background: hsl(var(--destructive) / 8%);
  border: 1px solid hsl(var(--destructive) / 20%);
  border-radius: 7px;
}

.empty-inline {
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

@media (max-width: 720px) {
  .kv-grid,
  .kpi-grid,
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
