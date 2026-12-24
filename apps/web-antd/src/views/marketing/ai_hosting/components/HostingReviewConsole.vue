<script setup lang="ts" name="HostingReviewConsole">
/**
 * AI 智能托管 — 待审核队列（统一工作台右栏）
 *
 * 首屏按高 / 中 / 低风险各取 page1（每页 20 条，最多 3 个请求），滚动到底后逐个
 * 风险桶自动加载各自下一页，合并后按 高→中→低、同级创建时间倒序；禁止全量拉取。
 * 点击卡片 / 「查看详情」打开 vben 抽屉查看 HostingDecisionDetail；通过 / 拒绝沿用
 * 二次确认、高风险提示、拒绝原因必填。批量审核收进「批量审核」弹层，不占首屏。
 */
import type {
  HostingAudit,
  HostingDecision,
  ReviewConclusion,
} from '#/api/models/ai_hosting';

import { computed, nextTick, onMounted, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import {
  ClockCircleOutlined,
  EyeOutlined,
  ReloadOutlined,
  SortAscendingOutlined,
} from '@ant-design/icons-vue';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Flex,
  Input,
  List,
  ListItem,
  message,
  Modal,
  Space,
  Spin,
  Tag,
  Typography,
} from 'ant-design-vue';

import { aiHostingApi } from '#/api/core';
import AppEmptyState from '#/components/app-empty-state/AppEmptyState.vue';
import AppStatusTag from '#/components/app-status-tag/AppStatusTag.vue';
import { getPlatformColor, getPlatformLabel } from '#/constants/platform';

import { DECISION_STATUS_MAP, RISK_LEVEL_MAP } from '../constants';
import {
  actionText,
  formatDecisionClock,
  snapshotItems,
} from '../decision';
import HostingDecisionDetail from './HostingDecisionDetail.vue';

// ==================== 待审核队列 ====================

/** 每个风险桶每页 20 条；滚动到底时每个还有下一页的桶各自请求自己的下一页 */
const PENDING_PAGE_SIZE = 20;
const PENDING_RISK_LEVELS = ['high', 'medium', 'low'] as const;
const PENDING_SCROLL_THRESHOLD = 120;

type PendingRiskLevel = (typeof PENDING_RISK_LEVELS)[number];

interface PendingBucket {
  /** 该桶失败过的页码；非空时等待用户点击重试（不自动重试） */
  errorPage: null | number;
  hasMore: boolean;
  items: HostingDecision[];
  /** 已成功加载到的页码 */
  page: number;
  riskLevel: PendingRiskLevel;
  /** 服务端 total（缺失时仅以已加载条数兜底） */
  total: number;
}

interface PendingPageTarget {
  page: number;
  riskLevel: PendingRiskLevel;
}

const RISK_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };

/** 风险优先（高 → 中 → 低），同级按创建时间倒序 */
function sortPending(items: HostingDecision[]) {
  return [...items].sort((a, b) => {
    const riskA = RISK_ORDER[a.riskLevel ?? ''] ?? 9;
    const riskB = RISK_ORDER[b.riskLevel ?? ''] ?? 9;
    if (riskA !== riskB) {
      return riskA - riskB;
    }
    return String(b.createTime ?? '').localeCompare(
      String(a.createTime ?? ''),
    );
  });
}

/** 展示层摘要：AI 审核不可用 / JSON error 这类长文本只显示短文案，完整内容由 title 承载 */
function summarizeAiReason(reason?: string): string {
  if (!reason) {
    return '';
  }
  const text = String(reason);
  if (
    /AI\s*审核不可用/.test(text) ||
    /["']error["']\s*:/i.test(text)
  ) {
    return 'AI 审核不可用，已转人工审核';
  }
  return text;
}

function createPendingBuckets(): PendingBucket[] {
  return PENDING_RISK_LEVELS.map((riskLevel) => ({
    errorPage: null,
    hasMore: false,
    items: [],
    page: 0,
    riskLevel,
    total: 0,
  }));
}

const pendingBuckets = ref<PendingBucket[]>(createPendingBuckets());
const pendingList = computed(() =>
  sortPending(pendingBuckets.value.flatMap((bucket) => bucket.items)),
);
/** 全部待审核总数 = 各风险桶服务端 total 之和 */
const pendingTotal = computed(() =>
  pendingBuckets.value.reduce((sum, bucket) => sum + bucket.total, 0),
);
/** 任一风险桶还有下一页即可继续滚动加载 */
const pendingHasMore = computed(() =>
  pendingBuckets.value.some((bucket) => bucket.hasMore),
);
const pendingError = computed(() => {
  const failed = pendingBuckets.value.filter(
    (bucket) => bucket.errorPage !== null,
  );
  if (failed.length === 0) {
    return '';
  }
  const labels = failed
    .map((bucket) => RISK_LEVEL_MAP[bucket.riskLevel]?.label ?? bucket.riskLevel)
    .join('、');
  return `${labels}待审核加载失败，请重试`;
});

const pendingLoading = ref(false);
const pendingLoadingMore = ref(false);
const reviewScrollRef = ref<HTMLElement | null>(null);

let pendingRequestSeq = 0;

/** 缺失 / 异常 total 时退回已加载条数，避免 NaN / undefined 把页面弄崩 */
function normalizePendingTotal(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return value;
  }
  return fallback;
}

function scrollPendingToTop() {
  if (reviewScrollRef.value) {
    reviewScrollRef.value.scrollTop = 0;
  }
}

/**
 * 并发请求多个风险桶的指定页（每桶最多一个请求，单次最多三个）。
 * allSettled：单个桶失败只标记自己的 errorPage，不影响其它桶已加载的数据。
 */
async function requestPendingPages(
  targets: PendingPageTarget[],
  mode: 'initial' | 'more' | 'retry',
) {
  if (targets.length === 0) {
    return;
  }
  const seq = ++pendingRequestSeq;
  const showInitialLoading =
    mode === 'initial' ||
    (mode === 'retry' && pendingList.value.length === 0);
  if (showInitialLoading) {
    pendingLoading.value = true;
  } else {
    pendingLoadingMore.value = true;
  }
  try {
    const settled = await Promise.allSettled(
      targets.map((target) =>
        aiHostingApi.fetchDecisionList({
          decisionStatus: 'pending',
          page: target.page,
          pageSize: PENDING_PAGE_SIZE,
          riskLevel: target.riskLevel,
        }),
      ),
    );
    if (seq !== pendingRequestSeq) {
      return;
    }
    settled.forEach((result, index) => {
      const target = targets[index]!;
      const bucket = pendingBuckets.value.find(
        (item) => item.riskLevel === target.riskLevel,
      );
      if (!bucket) {
        return;
      }
      if (result.status === 'rejected') {
        // 单桶失败：保留该桶已加载数据，等待用户「重试」失败页
        bucket.errorPage = target.page;
        return;
      }
      const res = result.value;
      const items = Array.isArray(res?.items) ? res.items : [];
      if (target.page === 1) {
        bucket.items = items;
      } else {
        const knownIds = new Set(
          bucket.items.map((item) => String(item.id ?? '')),
        );
        bucket.items = [
          ...bucket.items,
          ...items.filter((item) => !item.id || !knownIds.has(String(item.id))),
        ];
      }
      bucket.total = normalizePendingTotal(
        res?.total,
        Math.max(bucket.total, bucket.items.length),
      );
      bucket.page = target.page;
      bucket.errorPage = null;
      // loaded < total 才还有更多；items.length < pageSize 时兜底认为已到底
      bucket.hasMore =
        bucket.items.length < bucket.total &&
        items.length >= PENDING_PAGE_SIZE;
    });
  } finally {
    if (seq === pendingRequestSeq) {
      pendingLoading.value = false;
      pendingLoadingMore.value = false;
    }
  }
}

/** 刷新 / 首屏 / 审批后：重置每个风险桶分页与旧数据，重新拉三个桶的 page1 */
async function fetchPending() {
  // 防重：首屏请求未结束时忽略重复刷新（loading 按钮同步显示）
  if (pendingLoading.value) {
    return;
  }
  pendingBuckets.value = createPendingBuckets();
  pendingLoadingMore.value = false;
  batchSelected.value = [];
  scrollPendingToTop();
  void nextTick(scrollPendingToTop);
  await requestPendingPages(
    PENDING_RISK_LEVELS.map((riskLevel) => ({ page: 1, riskLevel })),
    'initial',
  );
}

/** 滚动到底：对还有下一页的每个风险桶各请求下一页（最多 3 个） */
async function loadMorePending() {
  if (
    pendingLoading.value ||
    pendingLoadingMore.value ||
    pendingError.value ||
    !pendingHasMore.value
  ) {
    return;
  }
  const targets: PendingPageTarget[] = [];
  for (const bucket of pendingBuckets.value) {
    if (bucket.hasMore && bucket.errorPage === null) {
      targets.push({ page: bucket.page + 1, riskLevel: bucket.riskLevel });
    }
  }
  await requestPendingPages(targets, 'more');
}

/** 只有用户点击「重试」才重新请求失败的风险桶失败页 */
async function retryPendingFailed() {
  if (pendingLoading.value || pendingLoadingMore.value) {
    return;
  }
  const targets: PendingPageTarget[] = [];
  for (const bucket of pendingBuckets.value) {
    if (bucket.errorPage !== null) {
      targets.push({ page: bucket.errorPage, riskLevel: bucket.riskLevel });
    }
  }
  await requestPendingPages(targets, 'retry');
}

function handlePendingScroll() {
  const el = reviewScrollRef.value;
  if (!el) {
    return;
  }
  if (
    el.scrollHeight - el.scrollTop - el.clientHeight <=
    PENDING_SCROLL_THRESHOLD
  ) {
    void loadMorePending();
  }
}

// ==================== 详情抽屉 ====================

const selectedDecision = ref<HostingDecision | null>(null);
const audits = ref<HostingAudit[]>([]);
const auditsLoading = ref(false);
let auditsRequestSeq = 0;

const [DecisionDrawer, decisionDrawerApi] = useVbenDrawer({
  class: 'w-[600px]',
  footer: true,
  showCancelButton: false,
  showConfirmButton: false,
  closeOnPressEscape: true,
  onOpenChange(isOpen) {
    if (!isOpen) {
      auditsRequestSeq += 1;
      auditsLoading.value = false;
      selectedDecision.value = null;
      audits.value = [];
    }
  },
});

async function loadAudits(decisionId?: number | string) {
  const seq = ++auditsRequestSeq;
  audits.value = [];
  if (!decisionId) {
    auditsLoading.value = false;
    return;
  }
  auditsLoading.value = true;
  try {
    const res = await aiHostingApi.fetchDecisionAudits(decisionId);
    if (seq !== auditsRequestSeq) {
      return;
    }
    audits.value = Array.isArray(res) ? res : [];
  } catch {
    if (seq !== auditsRequestSeq) {
      return;
    }
    audits.value = [];
    message.error('审核留痕加载失败');
  } finally {
    if (seq === auditsRequestSeq) {
      auditsLoading.value = false;
    }
  }
}

function openDetail(record: HostingDecision) {
  selectedDecision.value = record;
  audits.value = [];
  decisionDrawerApi.open();
  void loadAudits(record.id);
}

const drawerActionable = computed(
  () => selectedDecision.value?.decisionStatus === 'pending',
);

/** 已真实下发且在回滚窗口内 */
const drawerRollbackable = computed(
  () => selectedDecision.value?.rollbackStatus === 'available',
);

const drawerFooterHint = computed(() => {
  const decision = selectedDecision.value;
  if (!decision) {
    return '';
  }
  if (drawerActionable.value) {
    return decision.riskLevel === 'high'
      ? '高风险决策，通过后将立即执行'
      : '通过后将立即进入执行链路，请确认';
  }
  const label =
    DECISION_STATUS_MAP[decision.decisionStatus ?? '']?.label ??
    decision.decisionStatus ??
    '-';
  return `该决策已处理（${label}），无需操作`;
});

// ==================== 审批（二次确认） ====================

const review = ref<{
  conclusion: ReviewConclusion;
  ids: string[];
  open: boolean;
  reason: string;
  submitting: boolean;
}>({
  conclusion: 'approve',
  ids: [],
  open: false,
  reason: '',
  submitting: false,
});

/** 本次审批涉及的决策（用于高风险提示） */
const reviewItems = ref<HostingDecision[]>([]);

const reviewHighRisk = computed(() =>
  reviewItems.value.filter((decision) => decision.riskLevel === 'high'),
);

/** 开启一次审批确认；单条 / 批量都走这里 */
function startReview(conclusion: ReviewConclusion, items: HostingDecision[]) {
  const ids = items
    .map((item) => item.id)
    .filter((id): id is string => !!id);
  if (ids.length === 0) {
    message.warning('决策缺少 ID，无法审批');
    return;
  }
  reviewItems.value = items;
  review.value = {
    conclusion,
    ids,
    open: true,
    reason: '',
    submitting: false,
  };
  batchOpen.value = false;
}

/** 详情抽屉里的单条审批 */
function reviewSingle(conclusion: ReviewConclusion) {
  const decision = selectedDecision.value;
  if (!decision) {
    return;
  }
  startReview(conclusion, [decision]);
}

/** 详情抽屉里的单条回滚（二次确认） */
function rollbackSingle() {
  const id = selectedDecision.value?.id;
  if (id === undefined || id === null) {
    return;
  }
  Modal.confirm({
    title: '确认回滚',
    content: '将对本次真实下发执行反向动作，把广告恢复到改动前状态。',
    okText: '确认回滚',
    okButtonProps: { danger: true },
    async onOk() {
      const n = await aiHostingApi.fetchRollbackDecision([id]);
      message.success(`已回滚 ${n ?? 0} 条`);
      decisionDrawerApi.close();
      await fetchPending();
    },
  });
}

async function submitReview() {
  const { conclusion, ids, reason } = review.value;
  if (conclusion === 'reject' && !reason.trim()) {
    message.warning('请填写拒绝原因（用于留痕）');
    return;
  }
  review.value.submitting = true;
  try {
    const result = await aiHostingApi.fetchReviewDecision({
      ids,
      conclusion,
      reason: reason.trim() || undefined,
    });
    const executed = Number(result ?? 0);
    // 清理旧消息，避免多次审批时失败/成功 toast 叠加
    message.destroy();
    if (conclusion === 'approve') {
      if (executed > 0) {
        message.success(`已通过并执行 ${executed} 条决策`);
      } else {
        message.warning('审批已提交，但执行未成功，请查看决策详情/审计');
      }
    } else {
      message.success(`已拒绝 ${ids.length} 条决策`);
    }
    review.value.open = false;
    reviewItems.value = [];
    batchSelected.value = [];
    decisionDrawerApi.close();
    await fetchPending();
  } finally {
    review.value.submitting = false;
  }
}

// ==================== 批量审核（弹层入口，不占首屏） ====================

const batchOpen = ref(false);
const batchSelected = ref<string[]>([]);

const allBatchSelected = computed(
  () =>
    pendingList.value.length > 0 &&
    batchSelected.value.length === pendingList.value.length,
);
const batchIndeterminate = computed(
  () => batchSelected.value.length > 0 && !allBatchSelected.value,
);

function openBatchReview() {
  if (pendingList.value.length === 0) {
    message.info('暂无待审核决策');
    return;
  }
  batchSelected.value = [];
  batchOpen.value = true;
}

function isBatchSelected(id?: string) {
  return !!id && batchSelected.value.includes(id);
}

function toggleBatchItem(id?: string) {
  if (!id) {
    return;
  }
  batchSelected.value = batchSelected.value.includes(id)
    ? batchSelected.value.filter((item) => item !== id)
    : [...batchSelected.value, id];
}

function toggleBatchAll() {
  batchSelected.value = allBatchSelected.value
    ? []
    : pendingList.value
        .map((item) => item.id)
        .filter((id): id is string => !!id);
}

function submitBatch(conclusion: ReviewConclusion) {
  const items = pendingList.value.filter(
    (item) => !!item.id && batchSelected.value.includes(item.id),
  );
  if (items.length === 0) {
    message.warning('请先选择要处理的决策');
    return;
  }
  startReview(conclusion, items);
}

onMounted(() => {
  void fetchPending();
});
</script>

<template>
  <Card class="review-card">
    <template #title>
      <Space :size="8" align="center" wrap>
        <Typography.Text strong>待审核</Typography.Text>
        <Tag :bordered="false" :color="pendingTotal > 0 ? 'orange' : 'default'">
          {{ pendingTotal }}
        </Tag>
        <Typography.Text class="risk-hint" type="secondary">
          <SortAscendingOutlined /> 风险优先
        </Typography.Text>
      </Space>
    </template>
    <template #extra>
      <Space :size="4">
        <Button type="text" size="small" @click="openBatchReview">
          批量审核
        </Button>
        <Button
          aria-label="刷新待审核"
          :loading="pendingLoading"
          size="small"
          type="text"
          @click="fetchPending"
        >
          <template #icon><ReloadOutlined /></template>
        </Button>
      </Space>
    </template>

    <div class="review-body">
      <div
        ref="reviewScrollRef"
        class="review-scroll"
        @scroll.passive="handlePendingScroll"
      >
        <Flex
          v-if="pendingLoading && pendingList.length === 0"
          align="center"
          class="review-loading"
          justify="center"
        >
          <Spin />
        </Flex>
        <AppEmptyState
          v-else-if="pendingError && pendingList.length === 0"
          description="待审核队列加载失败"
        >
          <Space :size="4" direction="vertical">
            <Typography.Text type="secondary">
              {{ pendingError }}
            </Typography.Text>
            <Button size="small" @click="retryPendingFailed">
              重试
            </Button>
          </Space>
        </AppEmptyState>
        <AppEmptyState
          v-else-if="pendingList.length === 0"
          description="暂无待审核决策"
        >
          <Typography.Text type="secondary">
            当前没有需要人工确认的决策
          </Typography.Text>
        </AppEmptyState>
        <div v-else class="review-list">
          <Alert
            v-if="pendingError"
            class="review-error"
            message="待审核队列加载失败"
            show-icon
            type="error"
          >
            <template #description>
              <Flex align="center" :gap="8" wrap="wrap">
                <span>{{ pendingError }}</span>
                <Button size="small" type="link" @click="retryPendingFailed">
                  重试
                </Button>
              </Flex>
            </template>
          </Alert>
          <article
            v-for="item in pendingList"
            :key="item.id"
            class="review-item"
            role="button"
            tabindex="0"
            @click="openDetail(item)"
            @keydown.enter="openDetail(item)"
          >
            <Flex align="center" :gap="6" justify="space-between">
              <Space :size="4" wrap>
                <AppStatusTag
                  v-if="item.riskLevel"
                  :color="RISK_LEVEL_MAP[item.riskLevel]?.color || 'default'"
                  :label="
                    RISK_LEVEL_MAP[item.riskLevel]?.label || item.riskLevel
                  "
                />
                <Tag :bordered="false" :color="getPlatformColor(item.platform)">
                  {{ getPlatformLabel(item.platform) }}
                </Tag>
              </Space>
              <Typography.Text
                class="review-time text-xs"
                :title="item.createTime"
                type="secondary"
              >
                <ClockCircleOutlined />
                {{ formatDecisionClock(item.createTime) }}
              </Typography.Text>
            </Flex>

            <div class="review-target">
              <Typography.Text
                class="review-account-name truncate"
                :title="item.advertiserName"
              >
                {{ item.advertiserName || '-' }}
              </Typography.Text>
              <Typography.Text
                class="review-target-name truncate"
                type="secondary"
                :title="item.targetName"
              >
                {{ item.targetName || '-' }}
              </Typography.Text>
            </div>

            <div class="review-route">
              <Typography.Text class="review-rule truncate" :title="item.ruleName">
                {{ item.ruleName || '-' }}
              </Typography.Text>
              <Typography.Text class="review-route-arrow" type="secondary">
                →
              </Typography.Text>
              <Typography.Text
                class="review-action-text truncate"
                :title="actionText(item.action, item.params)"
              >
                {{ actionText(item.action, item.params) }}
              </Typography.Text>
            </div>

            <div
              v-if="snapshotItems(item.metricSnapshot).length"
              class="review-metrics"
            >
              <div
                v-for="metric in snapshotItems(item.metricSnapshot)"
                :key="metric.label"
                class="review-metric"
              >
                <Typography.Text
                  class="review-metric-label"
                  type="secondary"
                  :title="metric.label"
                >
                  {{ metric.label }}
                </Typography.Text>
                <Typography.Text
                  class="review-metric-value"
                  :title="metric.value"
                >
                  {{ metric.value }}
                </Typography.Text>
              </div>
            </div>

            <Flex
              v-if="item.aiReason"
              align="flex-start"
              class="review-reason"
              :gap="8"
            >
              <Tag :bordered="false" class="review-ai-tag" color="geekblue">
                AI
              </Tag>
              <Typography.Text
                class="reason-text"
                type="secondary"
                :title="item.aiReason"
              >
                {{ summarizeAiReason(item.aiReason) }}
              </Typography.Text>
            </Flex>

            <div class="review-actions">
              <Button
                class="review-detail-link"
                type="link"
                size="small"
                @click.stop="openDetail(item)"
              >
                <template #icon><EyeOutlined /></template>
                查看详情
              </Button>
              <Button
                class="review-approve-button"
                size="small"
                type="primary"
                @click.stop="startReview('approve', [item])"
              >
                通过
              </Button>
            </div>
          </article>
        </div>
      </div>

      <div class="review-foot">
        <Typography.Text
          v-if="pendingLoadingMore || (pendingList.length > 0 && !pendingError)"
          class="text-xs"
          type="secondary"
        >
          <template v-if="pendingLoadingMore">正在加载下一页…</template>
          <template v-else-if="pendingHasMore">
            已加载 {{ pendingList.length }} / 共 {{ pendingTotal }} 条
          </template>
          <template v-else>已加载全部 {{ pendingTotal }} 条</template>
        </Typography.Text>
      </div>
    </div>
  </Card>

  <!-- ==================== 决策详情抽屉 ==================== -->
  <DecisionDrawer title="决策详情">
    <HostingDecisionDetail
      :audits="audits"
      :audits-loading="auditsLoading"
      :decision="selectedDecision"
    />
    <template #footer>
      <Flex
        align="center"
        class="w-full"
        :gap="8"
        justify="space-between"
        wrap="wrap"
      >
        <Typography.Text type="secondary">
          {{ drawerFooterHint }}
        </Typography.Text>
        <Space :size="8" wrap>
          <template v-if="drawerActionable">
            <Button danger @click="reviewSingle('reject')">拒绝</Button>
            <Button type="primary" @click="reviewSingle('approve')">
              通过并执行
            </Button>
          </template>
          <template v-else-if="drawerRollbackable">
            <Button danger @click="rollbackSingle()">回滚</Button>
            <Button @click="decisionDrawerApi.close()">关闭</Button>
          </template>
          <Button v-else @click="decisionDrawerApi.close()">关闭</Button>
        </Space>
      </Flex>
    </template>
  </DecisionDrawer>

  <!-- ==================== 审批二次确认 ==================== -->
  <Modal
    v-model:open="review.open"
    :confirm-loading="review.submitting"
    :ok-button-props="{ danger: review.conclusion === 'reject' }"
    :ok-text="review.conclusion === 'approve' ? '通过并执行' : '确认拒绝'"
    :title="review.conclusion === 'approve' ? '确认通过并执行' : '确认拒绝'"
    cancel-text="取消"
    centered
    @ok="submitReview"
  >
    <Flex vertical :gap="12">
      <Alert
        :description="
          review.conclusion === 'approve'
            ? '通过后立即进入执行链路；当前为演练模式时不会调用媒体接口。'
            : '拒绝后不执行任何媒体动作，原因会写入留痕。'
        "
        :message="`本次将处理 ${review.ids.length} 条决策`"
        :type="review.conclusion === 'approve' ? 'warning' : 'error'"
        show-icon
      />

      <Alert
        v-if="review.conclusion === 'approve' && reviewHighRisk.length"
        :message="`包含 ${reviewHighRisk.length} 条高风险决策`"
        show-icon
        type="error"
      >
        <template #description>
          <Space :size="0" direction="vertical">
            <Space v-for="item in reviewHighRisk" :key="item.id" :size="4">
              <span>{{ item.advertiserName }}</span>
              <Typography.Text strong>{{ item.targetName }}</Typography.Text>
            </Space>
          </Space>
        </template>
      </Alert>

      <Input.TextArea
        v-if="review.conclusion === 'reject'"
        v-model:value="review.reason"
        :rows="3"
        placeholder="请填写拒绝原因（必填），用于留痕"
      />
    </Flex>
  </Modal>

  <!-- ==================== 批量审核弹层 ==================== -->
  <Modal v-model:open="batchOpen" :footer="null" :width="720" title="批量审核">
    <Flex vertical :gap="10">
      <Flex align="center" justify="space-between">
        <Checkbox
          :checked="allBatchSelected"
          :indeterminate="batchIndeterminate"
          @change="toggleBatchAll"
        >
          全选已加载的 {{ pendingList.length }} 条
        </Checkbox>
        <Typography.Text type="secondary">
          已选 {{ batchSelected.length }} / 已加载 {{ pendingList.length }} 条
        </Typography.Text>
      </Flex>
      <Typography.Text class="text-xs" type="secondary">
        全选仅作用于已加载的 {{ pendingList.length }} 条（待审核共
        {{ pendingTotal }} 条）
      </Typography.Text>
      <List :data-source="pendingList" class="batch-list">
        <template #renderItem="{ item }">
          <ListItem>
            <Checkbox
              :checked="isBatchSelected(item.id)"
              @change="toggleBatchItem(item.id)"
            >
              <div class="batch-item">
                <Space :size="4" wrap>
                  <AppStatusTag
                    v-if="item.riskLevel"
                    :color="RISK_LEVEL_MAP[item.riskLevel]?.color || 'default'"
                    :label="
                      RISK_LEVEL_MAP[item.riskLevel]?.label || item.riskLevel
                    "
                  />
                  <Typography.Text strong>
                    {{ item.advertiserName || '-' }}
                  </Typography.Text>
                  <Typography.Text type="secondary">
                    · {{ item.targetName || '-' }}
                  </Typography.Text>
                </Space>
                <Typography.Text class="text-xs" type="secondary">
                  {{ item.ruleName || '-' }} →
                  {{ actionText(item.action, item.params) }}
                </Typography.Text>
              </div>
            </Checkbox>
          </ListItem>
        </template>
      </List>
      <Flex :gap="8" justify="flex-end">
        <Button @click="batchOpen = false">取消</Button>
        <Button
          danger
          :disabled="batchSelected.length === 0"
          @click="submitBatch('reject')"
        >
          批量拒绝
        </Button>
        <Button
          type="primary"
          :disabled="batchSelected.length === 0"
          @click="submitBatch('approve')"
        >
          批量通过并执行
        </Button>
      </Flex>
    </Flex>
  </Modal>
</template>

<style scoped lang="scss">
/* 仅保留锁定高度与原型视觉所需的布局声明，颜色取主题 token */
.review-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.review-card :deep(.ant-card-head) {
  flex: none;
  min-height: 44px;
  padding: 0 12px;
}

.review-card :deep(.ant-card-head-title) {
  overflow: visible;
  white-space: normal;
}

.review-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0 12px 8px;
}

.risk-hint {
  font-size: 12px;
}

.review-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.review-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.review-loading {
  min-height: 180px;
}

.review-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 2px 0 4px;
}

.review-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 12px 14px;
  cursor: pointer;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}

.review-item:hover {
  background: hsl(var(--accent) / 55%);
  border-color: hsl(var(--primary) / 35%);
}

.review-item:focus-visible {
  outline: 2px solid hsl(var(--primary) / 35%);
  outline-offset: 1px;
}

.review-time {
  flex: none;
  white-space: nowrap;
}

.review-target {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.review-account-name {
  display: block;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-target-name {
  display: block;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.4;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-route {
  display: flex;
  gap: 6px;
  align-items: baseline;
  min-width: 0;
  font-size: 12px;
  line-height: 1.5;
}

.review-route > * {
  min-width: 0;
}

.review-route-arrow {
  flex: none;
}

.review-action-text {
  flex: none;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.review-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.review-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 6px 8px;
  background: hsl(var(--accent) / 70%);
  border-radius: 6px;
}

.review-metric-label {
  display: block;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.3;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-metric-value {
  display: block;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-reason {
  padding: 8px 10px;
  background: hsl(var(--accent));
  border-radius: 6px;
}

.review-ai-tag {
  flex: none;
  margin: 0;
}

.reason-text {
  display: -webkit-box;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.review-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-top: 8px;
  margin-top: 2px;
  border-top: 1px solid hsl(var(--border));
}

.review-actions :deep(.ant-btn) {
  flex: none;
  height: 28px;
}

.review-foot {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  justify-content: flex-start;
  padding-top: 6px;
  margin-top: 6px;
  border-top: 1px solid hsl(var(--border));
}

.review-error {
  margin-bottom: 8px;
}

.batch-list {
  max-height: 360px;
  overflow-y: auto;
}

.batch-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  white-space: normal;
}
</style>
