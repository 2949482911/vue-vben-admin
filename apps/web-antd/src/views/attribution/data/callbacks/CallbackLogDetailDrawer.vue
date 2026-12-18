<script lang="ts" setup name="CallbackLogDetailDrawer">
import type {
  AttributionCallbackLogDetail,
  AttributionCallbackLogItem,
} from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import { Descriptions, Drawer, Empty, Spin, Tag } from 'ant-design-vue';

import { attributionDataApi } from '../../api';

const props = withDefaults(
  defineProps<{
    log?: AttributionCallbackLogItem | null;
    open: boolean;
    projectId?: string;
  }>(),
  { log: null },
);

const emit = defineEmits<{
  'update:open': [boolean];
}>();

const visible = computed({
  get: () => props.open,
  set: (value) => emit('update:open', value),
});

const loading = ref(false);
const failed = ref(false);
const detail = ref<AttributionCallbackLogDetail | null>(null);

const current = computed<AttributionCallbackLogItem | null>(
  () => detail.value || props.log,
);

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function prettyJson(value?: null | string) {
  if (!value) return '';
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return String(value);
  }
}

function yesNo(value?: boolean | null) {
  if (value === null || value === undefined) return '—';
  return value ? '是' : '否';
}

function retryStateLabel(value?: null | string) {
  if (value === 'SUCCESS') return '已成功';
  if (value === 'RETRYING') return '待重试';
  if (value === 'DEAD') return '已达最大次数-死信';
  return '—';
}

function retrySchedule(row: AttributionCallbackLogItem) {
  if (row.retryState !== 'RETRYING') return '—';
  return row.nextRetryTime ? prettyTime(row.nextRetryTime) : '自动重试中（无固定时间）';
}

async function loadDetail() {
  if (!props.open || !props.projectId || !props.log) return;
  loading.value = true;
  failed.value = false;
  detail.value = null;
  try {
    detail.value = await attributionDataApi.fetchCallbackLogDetail({
      clickId: props.log.clickId || undefined,
      createTime: props.log.createTime,
      eventId: props.log.eventId,
      projectId: props.projectId,
    });
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.open, props.log?.eventId, props.log?.clickId, props.log?.createTime, props.projectId],
  () => {
    if (props.open) void loadDetail();
  },
  { immediate: true },
);
</script>

<template>
  <Drawer v-model:open="visible" :width="760" title="回传尝试详情">
    <Spin :spinning="loading">
      <div v-if="current" class="log-detail">
        <div class="detail-hero">
          <div class="hero-main">
            <div class="hero-title-row">
              <span class="hero-title">
                {{ current.attributionEventName || '未知归因事件' }}
              </span>
              <Tag :color="current.success ? 'green' : 'red'">
                {{ current.success ? '回传成功' : '回传失败' }}
              </Tag>
              <Tag v-if="current.deducted" color="orange">已扣量</Tag>
              <Tag v-if="current.conditionMatched === false" color="default">
                条件未命中
              </Tag>
              <Tag v-if="current.alerted" color="red">已告警</Tag>
            </div>
            <div class="hero-sub">
              <span class="mono">{{ current.eventId }}</span>
              <span>·</span>
              <span>{{ prettyTime(current.createTime) }}</span>
            </div>
          </div>
          <div class="hero-metric">
            <span>耗时</span>
            <strong>
              {{ current.latencyMs == null ? '—' : `${current.latencyMs} ms` }}
            </strong>
          </div>
        </div>

        <div class="summary-grid">
          <div class="summary-item">
            <span>尝试次数</span>
            <b>#{{ current.attempt ?? '—' }}{{ current.maxAttempts ? ` / ${current.maxAttempts}` : '' }}</b>
          </div>
          <div class="summary-item">
            <span>重试状态</span>
            <b>{{ retryStateLabel(current.retryState) }}</b>
          </div>
          <div class="summary-item">
            <span>重试调度</span>
            <b>{{ retrySchedule(current) }}</b>
          </div>
          <div class="summary-item">
            <span>HTTP 状态</span>
            <b>{{ current.httpStatus ?? '—' }}</b>
          </div>
          <div class="summary-item">
            <span>错误码</span>
            <b>{{ current.errorCode ?? '—' }}</b>
          </div>
          <div class="summary-item">
            <span>回传模式</span>
            <b>{{ current.callbackMode || '—' }}</b>
          </div>
          <div class="summary-item">
            <span>告警</span>
            <b>{{ current.alerted ? '已告警' : '未告警' }}</b>
          </div>
          <div class="summary-item">
            <span>点击 ID</span>
            <b class="mono">{{ current.clickId || '—' }}</b>
          </div>
        </div>

        <section class="panel">
          <div class="panel-title">回传对象</div>
          <Descriptions :column="2" bordered size="small">
            <Descriptions.Item label="媒体平台">
              {{ current.platform || '—' }}
            </Descriptions.Item>
            <Descriptions.Item label="媒体事件">
              {{ current.mediaEventType || '—' }}
            </Descriptions.Item>
            <Descriptions.Item label="归因事件">
              {{ current.attributionEventName || '—' }}
            </Descriptions.Item>
            <Descriptions.Item label="点击 ID">
              <span class="mono">{{ current.clickId || '—' }}</span>
            </Descriptions.Item>
            <Descriptions.Item label="归因结果 ID">
              <span class="mono">{{ current.attributionResultId || '—' }}</span>
            </Descriptions.Item>
            <Descriptions.Item label="SDK 应用 ID">
              <span class="mono">{{ current.sdkAppId || '—' }}</span>
            </Descriptions.Item>
            <Descriptions.Item label="配置 ID">
              <span class="mono">{{ current.configId || '—' }}</span>
            </Descriptions.Item>
            <Descriptions.Item label="模板 ID">
              <span class="mono">{{ current.templateId || '—' }}</span>
            </Descriptions.Item>
          </Descriptions>
        </section>

        <section class="panel">
          <div class="panel-title">条件与扣量</div>
          <Descriptions :column="2" bordered size="small">
            <Descriptions.Item label="命中条件">
              {{ current.conditionName || '—' }}
            </Descriptions.Item>
            <Descriptions.Item label="条件命中">
              {{ yesNo(current.conditionMatched) }}
            </Descriptions.Item>
            <Descriptions.Item label="是否扣量">
              {{ yesNo(current.deducted) }}
            </Descriptions.Item>
            <Descriptions.Item label="错误信息">
              {{ current.errorMsg || '—' }}
            </Descriptions.Item>
          </Descriptions>
          <div v-if="current.callbackContent" class="code-block-wrap">
            <div class="code-block-title">回传内容</div>
            <pre class="code-block">{{ prettyJson(current.callbackContent) }}</pre>
          </div>
        </section>

        <section v-if="detail" class="panel">
          <div class="panel-title">请求与响应</div>
          <div v-if="detail.requestUrl" class="code-block-wrap">
            <div class="code-block-title">请求 URL（已脱敏）</div>
            <pre class="code-block">{{ detail.requestUrl }}</pre>
          </div>
          <div v-if="detail.requestBody" class="code-block-wrap">
            <div class="code-block-title">请求体</div>
            <pre class="code-block">{{ prettyJson(detail.requestBody) }}</pre>
          </div>
          <div v-if="detail.responseBody" class="code-block-wrap">
            <div class="code-block-title">响应体</div>
            <pre class="code-block">{{ prettyJson(detail.responseBody) }}</pre>
          </div>
          <Empty
            v-if="!detail.requestUrl && !detail.requestBody && !detail.responseBody"
            :image-style="{ height: '40px' }"
            description="该次回传未发起媒体请求或无可展示报文"
          />
        </section>

        <Empty
          v-else-if="failed"
          :image-style="{ height: '44px' }"
          description="回传详情加载失败，可先查看上方基础信息"
        />
      </div>
      <Empty
        v-else-if="!loading"
        :image-style="{ height: '48px' }"
        description="请选择一次回传尝试"
      />
    </Spin>
  </Drawer>
</template>

<style scoped lang="scss">
.log-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-hero {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 12px;
  background: linear-gradient(135deg, hsl(var(--primary) / 8%), hsl(var(--card)) 70%);
  border: 1px solid hsl(var(--primary) / 18%);
  border-radius: 10px;
}

.hero-main {
  min-width: 0;
}

.hero-title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}

.hero-title {
  font-size: 16px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.hero-sub {
  display: flex;
  gap: 6px;
  margin-top: 5px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.hero-metric {
  flex: none;
  text-align: right;
}

.hero-metric span {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.hero-metric strong {
  display: block;
  margin-top: 3px;
  font-size: 16px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.summary-item {
  padding: 9px 11px;
  background: hsl(var(--muted) / 25%);
  border-radius: 8px;
}

.summary-item span {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.summary-item b {
  display: block;
  margin-top: 3px;
  font-size: 13px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.panel {
  padding: 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.panel-title {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.code-block-wrap {
  margin-top: 10px;
}

.code-block-title {
  margin-bottom: 5px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.code-block {
  max-height: 220px;
  padding: 10px;
  margin: 0;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 1.5;
  color: hsl(var(--foreground));
  word-break: break-all;
  white-space: pre-wrap;
  background: hsl(var(--muted) / 35%);
  border-radius: 8px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
}

@media (max-width: 700px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
