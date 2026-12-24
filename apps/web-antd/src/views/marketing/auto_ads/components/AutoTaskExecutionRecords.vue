<script setup lang="ts" name="AutoTaskExecutionRecords">
import type { AutoProxyExecutionRecord } from '#/api/models/auto_proxy_ads';

import { computed, ref, watch } from 'vue';

import { LoadingOutlined } from '@ant-design/icons-vue';
import {
  Alert,
  Badge,
  Button,
  Card,
  Empty,
  List,
  Space,
  Spin,
  Tag,
  Typography,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { autoProxyAdsApi } from '#/api/core';

const props = withDefaults(
  defineProps<{
    accountTotals?: Record<string, number>;
    pageSize?: number;
    taskId?: number | string;
  }>(),
  {
    accountTotals: () => ({}),
    pageSize: 10,
    taskId: '',
  },
);

const BATCH_STATUS_META: Record<
  number,
  {
    badge: 'default' | 'error' | 'processing' | 'success' | 'warning';
    label: string;
  }
> = {
  1: { badge: 'default', label: '待处理' },
  2: { badge: 'processing', label: '处理中' },
  3: { badge: 'success', label: '执行成功' },
  4: { badge: 'error', label: '执行失败' },
  5: { badge: 'warning', label: '执行超时' },
};

const STATUS_META: Record<
  string,
  {
    badge: 'default' | 'error' | 'processing' | 'success' | 'warning';
    label: string;
  }
> = {
  blocked: { badge: 'warning', label: '已阻断' },
  failed: { badge: 'error', label: '执行失败' },
  partial: { badge: 'warning', label: '部分成功' },
  pending: { badge: 'default', label: '待执行' },
  running: { badge: 'processing', label: '执行中' },
  skipped: { badge: 'default', label: '已跳过' },
  success: { badge: 'success', label: '执行成功' },
};

const records = ref<AutoProxyExecutionRecord[]>([]);
const total = ref(0);
const loading = ref(false);
const loadingMore = ref(false);
const loadError = ref('');
const loaded = ref(false);

let requestSeq = 0;
let page = 1;

const hasMore = computed(() => records.value.length < total.value);
const countText = computed(() => {
  if (!total.value) {
    return '暂无记录';
  }
  return total.value > props.pageSize
    ? `累计执行 ${total.value} 次`
    : `最近 ${total.value} 次`;
});

function statusMeta(status?: string) {
  return (
    STATUS_META[status ?? ''] ?? {
      badge: 'default' as const,
      label: status || '未知',
    }
  );
}

function effectiveStatusMeta(record: AutoProxyExecutionRecord) {
  const batchStatus = Number(record.batchTaskStatus);
  if (
    record.batchTaskStatus !== null &&
    record.batchTaskStatus !== undefined &&
    BATCH_STATUS_META[batchStatus]
  ) {
    if (batchStatus === 3 && (record.totalAdCount ?? 0) <= 0) {
      return { badge: 'error' as const, label: '执行失败' };
    }
    return BATCH_STATUS_META[batchStatus]!;
  }
  return statusMeta(record.detailStatus);
}

function formatExecuteTime(value?: null | string) {
  if (!value) {
    return '—';
  }
  const time = dayjs(value);
  if (!time.isValid()) {
    return value;
  }
  const today = dayjs();
  if (time.isSame(today, 'day')) {
    return `今天 ${time.format('HH:mm')}`;
  }
  if (time.isSame(today.subtract(1, 'day'), 'day')) {
    return `昨天 ${time.format('HH:mm')}`;
  }
  return time.format('MM-DD HH:mm');
}

function formatDuration(record: AutoProxyExecutionRecord) {
  const start = record.startTime ?? record.executeTime;
  const end = record.endTime;
  if (!start || !end) {
    return '—';
  }
  const startTime = dayjs(start);
  const endTime = dayjs(end);
  if (!startTime.isValid() || !endTime.isValid()) {
    return '—';
  }
  const seconds = Math.max(0, endTime.diff(startTime, 'second'));
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
}

function accountText(record: AutoProxyExecutionRecord) {
  const actual = record.advertiserIds?.length ?? 0;
  const expected = Number(
    props.accountTotals[String(record.labelId ?? '')] ?? actual,
  );
  return expected > 0 ? `${actual}/${expected} 账户` : `${actual} 账户`;
}

async function fetchPage(pageNo: number) {
  const res = await autoProxyAdsApi.fetchExecuteRecords({
    page: pageNo,
    pageSize: props.pageSize,
    taskId: props.taskId,
  });
  return {
    items: res?.items ?? [],
    total: res?.total ?? 0,
  };
}

async function loadFirst() {
  if (!props.taskId) {
    records.value = [];
    total.value = 0;
    loaded.value = true;
    return;
  }
  const seq = ++requestSeq;
  loading.value = true;
  loadError.value = '';
  try {
    const res = await fetchPage(1);
    if (seq !== requestSeq) {
      return;
    }
    records.value = res.items;
    total.value = res.total;
    page = 1;
    loaded.value = true;
  } catch (error: any) {
    if (seq === requestSeq) {
      records.value = [];
      total.value = 0;
      loadError.value = error?.message ?? '执行记录加载失败';
      loaded.value = true;
    }
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
    }
  }
}

async function loadMore() {
  if (
    !loaded.value ||
    loading.value ||
    loadingMore.value ||
    !hasMore.value
  ) {
    return;
  }
  const seq = requestSeq;
  loadingMore.value = true;
  try {
    const nextPage = page + 1;
    const res = await fetchPage(nextPage);
    if (seq !== requestSeq) {
      return;
    }
    const map = new Map(
      records.value.map((item) => [String(item.id), item]),
    );
    for (const item of res.items) {
      map.set(String(item.id), item);
    }
    records.value = [...map.values()];
    total.value = res.total;
    page = nextPage;
  } catch {
    // 保留已加载数据，允许用户继续滚动重试
  } finally {
    loadingMore.value = false;
  }
}

function handleScroll(event: Event) {
  if (loadingMore.value || !hasMore.value) {
    return;
  }
  const target = event.target as HTMLElement;
  if (target.scrollTop + target.clientHeight >= target.scrollHeight - 40) {
    void loadMore();
  }
}

watch(
  () => [props.taskId, props.pageSize],
  () => {
    records.value = [];
    total.value = 0;
    loaded.value = false;
    void loadFirst();
  },
  { immediate: true },
);

defineExpose({ reload: loadFirst });
</script>

<template>
  <Card title="执行记录">
    <template #extra>
      <Typography.Text type="secondary" class="text-xs">
        {{ countText }}
      </Typography.Text>
    </template>

    <Space
      v-if="loading && !records.length"
      direction="vertical"
      align="center"
      class="exec-loading w-full"
      :size="10"
    >
      <Spin size="large" />
      <Typography.Text type="secondary">加载执行记录...</Typography.Text>
    </Space>

    <Alert
      v-else-if="loadError"
      show-icon
      type="warning"
      :message="loadError"
    />

    <Empty
      v-else-if="loaded && !records.length"
      :image="Empty.PRESENTED_IMAGE_SIMPLE"
      description="暂无执行记录"
    />

    <List
      v-else
      class="exec-list"
      :data-source="records"
      size="small"
      :split="true"
      @scroll="handleScroll"
    >
      <template #renderItem="{ item }">
        <List.Item class="exec-item">
          <List.Item.Meta>
            <template #title>
              <Space :size="6" align="center" wrap>
                <Badge :status="effectiveStatusMeta(item).badge" />
                <span class="exec-status">
                  {{ effectiveStatusMeta(item).label }}
                </span>
                <Tag v-if="item.labelName" :bordered="false" class="exec-label">
                  {{ item.labelName }}
                </Tag>
              </Space>
            </template>

            <template #description>
              <Space direction="vertical" :size="4" class="exec-desc">
                <Space :size="4" class="exec-meta" wrap>
                  <span>{{ formatExecuteTime(item.executeTime) }}</span>
                  <span>·</span>
                  <span>{{ accountText(item) }}</span>
                  <span>·</span>
                  <span>{{ formatDuration(item) }}</span>
                </Space>

                <Space
                  v-if="item.configArea || item.fullParamsData"
                  class="exec-links"
                  :size="0"
                >
                  <Button
                    v-if="item.configArea"
                    :href="item.configArea"
                    size="small"
                    target="_blank"
                    type="link"
                  >
                    配置区
                  </Button>
                  <Button
                    v-if="item.fullParamsData"
                    :href="item.fullParamsData"
                    size="small"
                    target="_blank"
                    type="link"
                  >
                    全部广告参数
                  </Button>
                </Space>

                <Alert
                  v-if="item.errorMsg"
                  class="exec-error"
                  show-icon
                  type="error"
                  :message="item.errorMsg"
                />
              </Space>
            </template>
          </List.Item.Meta>

          <Space direction="vertical" align="end" class="exec-result" :size="0">
            <Typography.Text strong class="exec-ad-count">
              成功广告 {{ item.totalAdCount ?? 0 }}
            </Typography.Text>
          </Space>
        </List.Item>
      </template>

      <template #footer>
        <Space
          v-if="records.length"
          class="exec-footer"
          :size="6"
        >
          <template v-if="loadingMore">
            <LoadingOutlined spin />
            <span>加载中...</span>
          </template>
          <span v-else-if="!hasMore">已全部加载 · 共 {{ total }} 条</span>
          <span v-else>继续滚动加载</span>
        </Space>
      </template>
    </List>
  </Card>
</template>

<style scoped>
.exec-loading {
  min-height: 220px;
  justify-content: center;
}

.exec-list {
  max-height: 360px;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
}

.exec-list :deep(.ant-list-item) {
  gap: 16px;
  align-items: flex-start;
  padding: 12px 2px;
}

.exec-list :deep(.ant-list-item-meta) {
  min-width: 0;
}

.exec-list :deep(.ant-list-item-meta-content) {
  min-width: 0;
}

.exec-list :deep(.ant-list-item-meta-title) {
  margin-bottom: 2px;
}

.exec-list :deep(.ant-list-item-meta-description) {
  color: inherit;
}

.exec-status {
  font-weight: 600;
}

.exec-label {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.exec-desc {
  max-width: 100%;
}

.exec-meta {
  color: hsl(var(--muted-foreground));
  font-size: 12px;
}

.exec-links :deep(.ant-btn) {
  padding-inline: 4px;
}

.exec-error {
  padding: 4px 8px;
}

.exec-error :deep(.ant-alert-message) {
  font-size: 12px;
  word-break: break-word;
}

.exec-result {
  flex: none;
  min-width: 88px;
  text-align: right;
}

.exec-ad-count {
  font-size: 15px;
}

.exec-footer {
  display: flex;
  justify-content: center;
  width: 100%;
  color: hsl(var(--muted-foreground));
  font-size: 12px;
}
</style>
