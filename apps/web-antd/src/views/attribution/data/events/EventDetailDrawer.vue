<script setup lang="ts" name="AttributionEventDetailDrawer">
import type { AttributionEventDetail } from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import {
  AimOutlined,
  ApartmentOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  CopyOutlined,
  DesktopOutlined,
  FieldTimeOutlined,
  SettingOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  Card,
  Descriptions,
  DescriptionsItem,
  Drawer,
  message,
  Spin,
  Tabs,
  Tag,
} from 'ant-design-vue';

import { attributionDataApi } from '../../api';
import {
  attributionResultMeta,
  attributionStatusMeta,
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
const detail = ref<AttributionEventDetail | null>(null);
const jsonTab = ref('properties');

const visible = computed({
  get: () => props.open,
  set: (value) => emit('update:open', value),
});

const userMain = computed(() => {
  const event = detail.value?.event;
  if (!event) return '—';
  return (
    event.userName ||
    event.resolvedUserId ||
    event.userId ||
    event.userUid ||
    event.anonymousId ||
    '匿名用户'
  );
});

const userSub = computed(() => {
  const event = detail.value?.event;
  if (!event) return '';
  return [
    event.userId ? `userId ${event.userId}` : '',
    event.anonymousId ? `anonymous ${event.anonymousId}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
});

const resultScore = computed(() => {
  const result = detail.value?.result;
  return result?.attributionScore ?? result?.confidence ?? '—';
});

function jsonText(value: unknown) {
  if (value === null || value === undefined) return '—';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

async function copyJson(value: unknown, label: string) {
  const text = jsonText(value);
  try {
    await navigator.clipboard.writeText(text);
    message.success(`${label} 已复制`);
  } catch {
    message.warning('复制失败，请手动选择文本');
  }
}

async function loadDetail() {
  if (!props.open || !props.eventId || !props.projectId) return;
  loading.value = true;
  detail.value = null;
  try {
    detail.value = await attributionDataApi.fetchEventDetail(
      props.eventId,
      props.projectId,
    );
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.open, props.eventId, props.projectId],
  () => void loadDetail(),
  { immediate: true },
);
</script>

<template>
  <Drawer v-model:open="visible" :width="880" title="事件详情">
    <Spin :spinning="loading">
      <div v-if="detail" class="event-detail">
        <!-- 顶部摘要 -->
        <div class="detail-hero">
          <div class="hero-main">
            <div class="hero-eyebrow">
              {{ detail.event.eventType || 'behavior' }}
              <span class="hero-divider"></span>
              {{ detail.event.eventCategory || '—' }}
            </div>
            <div class="hero-title">
              <span class="truncate">{{ detail.event.eventName }}</span>
              <Tag
                :color="attributionStatusMeta(detail.event.attributionStatus).color"
              >
                {{ attributionStatusMeta(detail.event.attributionStatus).label }}
              </Tag>
              <Tag v-if="detail.event.isTest" color="orange">测试</Tag>
            </div>
            <div class="hero-sub mono">{{ detail.event.eventId }}</div>
            <div class="hero-meta">
              <span>
                <ClockCircleOutlined />
                {{ detail.event.eventTime }}
              </span>
              <span class="mono">
                server {{ detail.event.serverTime || '—' }}
              </span>
            </div>
          </div>
          <div class="hero-side">
            <div class="hero-pill">
              <span>事件值</span>
              <strong>{{ detail.event.eventValue ?? '—' }}</strong>
            </div>
            <div class="hero-pill">
              <span>次数</span>
              <strong>{{ detail.event.eventCount ?? '—' }}</strong>
            </div>
          </div>
        </div>

        <div class="detail-grid">
          <!-- 用户与设备 -->
          <Card :bordered="false" class="detail-card">
            <div class="card-head">
              <span class="head-icon is-primary"><UserOutlined /></span>
              <span>用户与设备</span>
            </div>
            <div class="user-main">{{ userMain }}</div>
            <div class="user-sub mono">{{ userSub || '—' }}</div>
            <div class="info-list">
              <div class="info-row">
                <span>userUid</span>
                <span class="mono">{{ displayId(detail.event.userUid) }}</span>
              </div>
              <div class="info-row">
                <span>设备</span>
                <span class="mono">
                  {{ displayId(detail.event.deviceMasked) }}
                </span>
              </div>
              <div class="info-row">
                <span>OAID</span>
                <span class="mono">{{ displayId(detail.event.oaidMasked) }}</span>
              </div>
              <div class="info-row">
                <span>IP / 平台</span>
                <span class="mono">
                  {{ displayId(detail.event.ip) }} ·
                  {{ displayId(detail.event.platform) }}
                </span>
              </div>
            </div>
          </Card>

          <!-- 事件标识 -->
          <Card :bordered="false" class="detail-card">
            <div class="card-head">
              <span class="head-icon is-violet"><FieldTimeOutlined /></span>
              <span>事件标识</span>
            </div>
            <Descriptions :column="1" :colon="false" class="detail-desc" size="small">
              <DescriptionsItem label="项目">
                <span class="mono">{{ displayId(detail.event.projectId) }}</span>
              </DescriptionsItem>
              <DescriptionsItem label="SDK 策略">
                <span class="mono">{{ displayId(detail.event.sdkAppId) }}</span>
              </DescriptionsItem>
              <DescriptionsItem label="clientEventId">
                <span class="mono">
                  {{ displayId(detail.event.clientEventId) }}
                </span>
              </DescriptionsItem>
              <DescriptionsItem label="事件时间">
                {{ detail.event.eventTime }}
              </DescriptionsItem>
              <DescriptionsItem label="服务端时间">
                {{ detail.event.serverTime || '—' }}
              </DescriptionsItem>
              <DescriptionsItem label="创建时间">
                {{ detail.event.createTime }}
              </DescriptionsItem>
            </Descriptions>
          </Card>
        </div>

        <!-- 归因结果 -->
        <Card :bordered="false" class="detail-card">
          <div class="card-head">
            <span class="head-icon is-success"><AimOutlined /></span>
            <span>归因结果</span>
            <Tag
              v-if="detail.result"
              class="ml-auto"
              :color="callbackStatusMeta(detail.result.callbackStatus).color"
            >
              回传：{{ callbackStatusMeta(detail.result.callbackStatus).label }}
            </Tag>
          </div>

          <template v-if="detail.result">
            <div class="result-banner">
              <Tag
                :color="attributionResultMeta(detail.result).color"
                class="result-tag"
              >
                {{ attributionResultMeta(detail.result).label }}
              </Tag>
              <span class="result-reason">
                {{ attributionResultMeta(detail.result).sub }}
              </span>
            </div>

            <div class="metric-chips">
              <div class="metric-chip">
                <span>模型</span>
                <strong>{{ detail.result.attributionModel || '—' }}</strong>
              </div>
              <div class="metric-chip">
                <span>分数</span>
                <strong>{{ resultScore }}</strong>
              </div>
              <div class="metric-chip">
                <span>配置</span>
                <strong>
                  {{
                    configVersionLabel(
                      detail.result.configVersion,
                      detail.result.configName,
                    )
                  }}
                </strong>
              </div>
            </div>

            <div class="dimension-row">
              <span class="dimension-label">广告维度</span>
              <span class="code-chip">
                campaign {{ displayId(detail.result.campaignId) }}
              </span>
              <span class="code-chip">
                adgroup {{ displayId(detail.result.adgroupId) }}
              </span>
              <span class="code-chip">
                material {{ displayId(detail.result.materialId) }}
              </span>
            </div>
          </template>
          <div v-else class="empty-box">
            <ThunderboltOutlined />
            <span>暂无归因结果</span>
          </div>
        </Card>

        <div v-if="detail.click || detail.matchTrace" class="detail-grid">
          <!-- 点击 -->
          <Card v-if="detail.click" :bordered="false" class="detail-card">
            <div class="card-head">
              <span class="head-icon is-cyan"><DesktopOutlined /></span>
              <span>点击链路</span>
            </div>
            <Descriptions :column="1" :colon="false" class="detail-desc" size="small">
              <DescriptionsItem label="clickId">
                <span class="mono">{{ displayId(detail.click.clickId) }}</span>
              </DescriptionsItem>
              <DescriptionsItem label="mediaClickId">
                <span class="mono">
                  {{ displayId(detail.click.mediaClickId) }}
                </span>
              </DescriptionsItem>
              <DescriptionsItem label="linkCode">
                <span class="mono">{{ displayId(detail.click.linkCode) }}</span>
              </DescriptionsItem>
              <DescriptionsItem label="平台 / 渠道">
                {{ displayId(detail.click.platform) }} /
                {{ displayId(detail.click.channel) }}
              </DescriptionsItem>
              <DescriptionsItem label="点击时间">
                {{ detail.click.clickTime }}
              </DescriptionsItem>
              <DescriptionsItem label="广告维度">
                <span class="code-chip">
                  c {{ displayId(detail.click.campaignId) }}
                </span>
                <span class="code-chip">
                  g {{ displayId(detail.click.adgroupId) }}
                </span>
                <span class="code-chip">
                  m {{ displayId(detail.click.materialId) }}
                </span>
              </DescriptionsItem>
            </Descriptions>
          </Card>

          <!-- 匹配轨迹 -->
          <Card v-if="detail.matchTrace" :bordered="false" class="detail-card">
            <div class="card-head">
              <span class="head-icon is-warning"><ApartmentOutlined /></span>
              <span>匹配轨迹</span>
            </div>
            <Descriptions :column="1" :colon="false" class="detail-desc" size="small">
              <DescriptionsItem label="matchType">
                <Tag>{{ detail.matchTrace.matchType || '—' }}</Tag>
              </DescriptionsItem>
              <DescriptionsItem label="matchDeviceId">
                <span class="mono">
                  {{ displayId(detail.matchTrace.matchDeviceId) }}
                </span>
              </DescriptionsItem>
              <DescriptionsItem label="候选数 / 置信度">
                {{ detail.matchTrace.candidateCount ?? 0 }} /
                {{ detail.matchTrace.confidence ?? '—' }}
              </DescriptionsItem>
              <DescriptionsItem label="reason">
                {{ reasonLabel(detail.matchTrace.reason || undefined) || '—' }}
              </DescriptionsItem>
              <DescriptionsItem label="matchedClickId">
                <span class="mono">
                  {{ displayId(detail.matchTrace.matchedClickId) }}
                </span>
              </DescriptionsItem>
            </Descriptions>
          </Card>
        </div>

        <!-- 配置快照 -->
        <Card v-if="detail.config" :bordered="false" class="detail-card">
          <div class="card-head">
            <span class="head-icon is-indigo"><SettingOutlined /></span>
            <span>配置快照</span>
          </div>
          <div class="metric-chips">
            <div class="metric-chip">
              <span>配置</span>
              <strong>
                {{
                  configVersionLabel(
                    detail.config.configVersion,
                    detail.config.configName,
                  )
                }}
              </strong>
            </div>
            <div class="metric-chip">
              <span>模型</span>
              <strong>
                {{ detail.config.attributionModel || detail.config.model || '—' }}
              </strong>
            </div>
            <div class="metric-chip">
              <span>回传窗口</span>
              <strong>{{ detail.config.callbackWindow ?? '—' }} 天</strong>
            </div>
          </div>
          <div class="dimension-row">
            <span class="dimension-label">窗口</span>
            <span class="code-chip">
              点击 {{ detail.config.clickWindow ?? '—' }} 天
            </span>
            <span class="code-chip">
              IP {{ detail.config.ipWindow ?? '—' }} 天
            </span>
            <span class="code-chip">
              回传 {{ detail.config.callbackWindow ?? '—' }} 天
            </span>
          </div>
        </Card>

        <!-- 属性与原始数据 -->
        <Card :bordered="false" class="detail-card">
          <div class="card-head">
            <span class="head-icon is-muted"><CodeOutlined /></span>
            <span>属性与原始数据</span>
          </div>
          <Tabs v-model:active-key="jsonTab" size="small">
            <Tabs.TabPane key="properties" tab="properties">
              <div class="json-wrap">
                <Button
                  class="json-copy"
                  size="small"
                  type="text"
                  @click="copyJson(detail.properties, 'properties')"
                >
                  <CopyOutlined />
                </Button>
                <pre class="json">{{ jsonText(detail.properties) }}</pre>
              </div>
            </Tabs.TabPane>
            <Tabs.TabPane key="context" tab="contextJson">
              <div class="json-wrap">
                <Button
                  class="json-copy"
                  size="small"
                  type="text"
                  @click="copyJson(detail.contextJson, 'contextJson')"
                >
                  <CopyOutlined />
                </Button>
                <pre class="json">{{ jsonText(detail.contextJson) }}</pre>
              </div>
            </Tabs.TabPane>
            <Tabs.TabPane key="raw" tab="rawJson">
              <div class="json-wrap">
                <Button
                  class="json-copy"
                  size="small"
                  type="text"
                  @click="copyJson(detail.rawJson, 'rawJson')"
                >
                  <CopyOutlined />
                </Button>
                <pre class="json">{{ jsonText(detail.rawJson) }}</pre>
              </div>
            </Tabs.TabPane>
          </Tabs>
        </Card>
      </div>
    </Spin>
  </Drawer>
</template>

<style scoped lang="scss">
.event-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-hero {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 18px 20px;
  background: linear-gradient(
    120deg,
    hsl(var(--primary) / 9%),
    hsl(var(--primary) / 3%) 45%,
    hsl(var(--card)) 75%
  );
  border: 1px solid hsl(var(--primary) / 14%);
  border-radius: 14px;
}

.hero-main {
  min-width: 0;
}

.hero-eyebrow {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 11px;
  font-weight: 600;
  color: hsl(var(--muted-foreground));
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.hero-divider {
  width: 1px;
  height: 10px;
  background: hsl(var(--border));
}

.hero-title {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-top: 6px;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.hero-sub {
  margin-top: 4px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.hero-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));

  span {
    display: inline-flex;
    gap: 5px;
    align-items: center;
  }
}

.hero-side {
  display: flex;
  gap: 8px;
}

.hero-pill {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 86px;
  padding: 8px 12px;
  background: hsl(var(--card) / 80%);
  border: 1px solid hsl(var(--border) / 70%);
  border-radius: 10px;

  span {
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }

  strong {
    font-size: 18px;
    font-weight: 600;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
  }
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.detail-card {
  overflow: hidden;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border) / 85%);
  border-radius: 12px;
  box-shadow:
    0 1px 2px rgb(0 0 0 / 3%),
    0 6px 18px -18px rgb(0 0 0 / 20%);

  :deep(.ant-card-body) {
    padding: 14px 16px;
  }
}

.card-head {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
}

.head-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  font-size: 13px;
  border-radius: 7px;
}

.head-icon.is-primary {
  color: hsl(var(--primary));
  background: hsl(var(--primary) / 12%);
}

.head-icon.is-violet {
  color: hsl(262deg 83% 62%);
  background: hsl(262deg 83% 58% / 12%);
}

.head-icon.is-success {
  color: hsl(var(--success));
  background: hsl(var(--success) / 12%);
}

.head-icon.is-warning {
  color: hsl(var(--warning));
  background: hsl(var(--warning) / 12%);
}

.head-icon.is-cyan {
  color: hsl(190deg 90% 42%);
  background: hsl(190deg 90% 42% / 12%);
}

.head-icon.is-indigo {
  color: hsl(232deg 80% 62%);
  background: hsl(232deg 80% 60% / 12%);
}

.head-icon.is-muted {
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 60%);
}

.user-main {
  overflow: hidden;
  font-size: 16px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-sub {
  margin-top: 3px;
  overflow: hidden;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin-top: 12px;
  border-top: 1px solid hsl(var(--border) / 60%);
}

.info-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 8px;
  padding: 6px 0;
  font-size: 12px;
  border-bottom: 1px solid hsl(var(--border) / 40%);

  &:last-child {
    border-bottom: 0;
  }

  > span:first-child {
    color: hsl(var(--muted-foreground));
  }

  > span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.detail-desc {
  :deep(.ant-descriptions-item) {
    padding-bottom: 6px;
  }

  :deep(.ant-descriptions-item-label) {
    width: 118px;
    color: hsl(var(--muted-foreground));
  }

  :deep(.ant-descriptions-item-content) {
    min-width: 0;
    overflow-wrap: anywhere;
  }
}

.result-banner {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 10px 12px;
  background: hsl(var(--success) / 5%);
  border: 1px solid hsl(var(--success) / 12%);
  border-radius: 10px;
}

.result-tag {
  margin: 0;
  padding: 2px 10px;
  font-size: 13px;
}

.result-reason {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.metric-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.metric-chip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 110px;
  padding: 7px 10px;
  background: hsl(var(--muted) / 30%);
  border: 1px solid hsl(var(--border) / 60%);
  border-radius: 9px;

  span {
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }

  strong {
    font-size: 13px;
    font-weight: 600;
  }
}

.dimension-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 10px;
}

.dimension-label {
  margin-right: 2px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.code-chip {
  display: inline-block;
  padding: 1px 7px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: hsl(var(--foreground) / 80%);
  background: hsl(var(--muted) / 45%);
  border-radius: 6px;
}

.empty-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  justify-content: center;
  padding: 22px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  border: 1px dashed hsl(var(--border));
  border-radius: 10px;

  :deep(.anticon) {
    font-size: 18px;
  }
}

.json-wrap {
  position: relative;
}

.json-copy {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 1;
  color: hsl(var(--muted-foreground));
}

.json {
  max-height: 320px;
  padding: 10px 12px;
  margin: 0;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 1.55;
  background: hsl(var(--muted) / 35%);
  border-radius: 8px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}

@media (max-width: 760px) {
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .hero-side {
    width: 100%;
  }

  .hero-pill {
    flex: 1;
  }
}
</style>
