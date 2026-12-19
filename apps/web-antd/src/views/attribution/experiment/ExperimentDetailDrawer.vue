<script lang="ts" setup name="ExperimentDetailDrawer">
import type { AudienceTaskItem } from '#/api/models/attribution_audience';
import type {
  AttributionExperimentItem,
  AttributionExperimentPerformance,
} from '#/api/models/attribution_experiment';

import { computed, ref, watch } from 'vue';

import {
  Button,
  Drawer,
  Empty,
  RangePicker,
  Spin,
  Tag,
} from 'ant-design-vue';

import { attributionAudienceApi } from '#/api/core/attribution_audience';
import { attributionExperimentApi } from '#/api/core/attribution_experiment';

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
    String(performance.value?.conclusion || '') === 'INSUFFICIENT_SAMPLE',
);

const isRunningOrEnded = computed(() =>
  ['ENDED', 'PAUSED', 'RUNNING'].includes(String(detail.value?.status || '')),
);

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

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function platformLabel(value?: null | string) {
  if (!value) return '—';
  return PLATFORM_LABELS[String(value).toLowerCase()] || value;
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
  try {
    detail.value = await attributionExperimentApi.fetchExperimentDetail(
      props.experimentId,
    );
    effectDateRange.value =
      detail.value.startDate && detail.value.endDate
        ? [detail.value.startDate, detail.value.endDate]
        : undefined;
    await Promise.all([loadTask(), loadPerformance()]);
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
          实验启停 ≠ 广告启停：广告创建 / 暂停 / 预算由现有自动任务 / AI 托管负责；实验只控制 treatment/control 分组导出、计量周期与结果冻结；不存成员 / 设备快照，结果实时聚合。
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
                <code>{{ taskDetail.mediaAudienceId || '媒体适配器上传待接入' }}</code>
              </div>
              <div v-if="taskDetail.errorMessage" class="error-box">
                {{ taskDetail.errorMessage }}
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
                实时聚合 treatment / control：用户数、转化用户、转化率、转化价值、人均价值、Lift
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
                  {{ sampleInsufficient ? '样本不足（INSUFFICIENT_SAMPLE）' : '样本满足评估门槛' }}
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
                <div class="kpi-item"><span>treatment 转化价值</span><strong>{{ formatMoney(performance.treatmentConversionValue) }}</strong></div>
                <div class="kpi-item"><span>control 转化价值</span><strong>{{ formatMoney(performance.controlConversionValue) }}</strong></div>
                <div class="kpi-item"><span>treatment 人均价值</span><strong>{{ formatMoney(performance.treatmentValuePerUser) }}</strong></div>
                <div class="kpi-item"><span>control 人均价值</span><strong>{{ formatMoney(performance.controlValuePerUser) }}</strong></div>
              </div>
              <div class="effect-foot">
                <span>分组比例 splitRatio={{ formatRatio(performance.splitRatio) }}</span>
                <span>结论：{{ performance.conclusion || '—' }}</span>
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

.effect-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 9px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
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
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
