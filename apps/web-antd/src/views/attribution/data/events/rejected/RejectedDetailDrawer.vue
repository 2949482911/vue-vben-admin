<script setup lang="ts" name="AttributionRejectedDetailDrawer">
import type { AttributionRejectedDetail } from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import { Drawer, Empty, Spin, Tag } from 'ant-design-vue';

import { attributionDataApi } from '../../../api';
import { displayId, rejectReasonLabel } from '../../../utils/display';

const props = defineProps<{
  open: boolean;
  projectId?: string;
  rejectId?: string;
}>();

const emit = defineEmits<{
  'update:open': [boolean];
}>();

const loading = ref(false);
const detail = ref<AttributionRejectedDetail | null>(null);

const visible = computed({
  get: () => props.open,
  set: (value) => emit('update:open', value),
});

const reasonText = computed(() =>
  detail.value
    ? rejectReasonLabel(detail.value.reject.reasonCode)
    : '—',
);

function jsonText(value: unknown) {
  if (value === null || value === undefined) return '—';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

async function loadDetail() {
  if (!props.open || !props.rejectId || !props.projectId) return;
  loading.value = true;
  detail.value = null;
  try {
    detail.value = await attributionDataApi.fetchRejectedDetail(
      props.rejectId,
      props.projectId,
    );
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.open, props.rejectId, props.projectId],
  () => void loadDetail(),
  { immediate: true },
);
</script>

<template>
  <Drawer v-model:open="visible" :width="760" title="上报诊断详情">
    <Spin :spinning="loading">
      <div v-if="detail" class="reject-detail">
        <div class="detail-hero">
          <div class="hero-main">
            <div class="hero-title-row">
              <span class="hero-title">{{ detail.reject.eventName }}</span>
              <Tag color="red">{{ reasonText }}</Tag>
            </div>
            <div class="hero-sub">
              <span class="mono">{{ detail.reject.rejectId }}</span>
              <span>·</span>
              <span>{{ prettyTime(detail.reject.createTime) }}</span>
            </div>
            <div class="hero-tags">
              <Tag :color="detail.reject.replayable ? 'green' : 'default'">
                {{ detail.reject.replayable ? '可重放' : '不可重放' }}
              </Tag>
              <Tag>环境 {{ displayId(detail.reject.env) }}</Tag>
            </div>
          </div>
          <div class="hero-value">
            <span>重放次数</span>
            <strong>{{ detail.reject.replayCount ?? 0 }}</strong>
          </div>
        </div>

        <div class="summary-grid">
          <div class="summary-item">
            <span>拒绝码</span>
            <b class="mono">{{ displayId(detail.reject.reasonCode) }}</b>
          </div>
          <div class="summary-item">
            <span>重放状态</span>
            <b>{{ detail.reject.replayStatus ?? '—' }}</b>
          </div>
          <div class="summary-item">
            <span>平台</span>
            <b>{{ displayId(detail.reject.platform) }}</b>
          </div>
          <div class="summary-item">
            <span>项目 ID</span>
            <b class="mono" :title="detail.reject.projectId">
              {{ displayId(detail.reject.projectId) }}
            </b>
          </div>
        </div>

        <div class="panel-grid">
          <section class="panel">
            <div class="panel-title">事件信息</div>
            <div class="info-grid">
              <div class="field full">
                <span>事件名称</span>
                <b>{{ detail.reject.eventName }}</b>
              </div>
              <div class="field">
                <span>事件类型</span>
                <b>{{ displayId(detail.reject.eventType) }}</b>
              </div>
              <div class="field">
                <span>事件时间</span>
                <b>{{ prettyTime(detail.reject.eventTime) }}</b>
              </div>
              <div class="field full">
                <span>clientEventId</span>
                <b class="mono">
                  {{ displayId(detail.reject.clientEventId) }}
                </b>
              </div>
            </div>
          </section>

          <section class="panel">
            <div class="panel-title">拒绝原因</div>
            <div class="info-grid">
              <div class="field full">
                <span>reasonCode</span>
                <b class="mono">{{ displayId(detail.reject.reasonCode) }}</b>
              </div>
              <div class="field full">
                <span>原因说明</span>
                <b>{{ reasonText }}</b>
              </div>
              <div class="field full">
                <span>errorMessage</span>
                <b class="error-text">
                  {{ detail.reject.errorMessage || '—' }}
                </b>
              </div>
            </div>
          </section>
        </div>

        <section class="panel">
          <div class="panel-title">来源与设备</div>
          <div class="info-grid three">
            <div class="field">
              <span>项目 ID</span>
              <b class="mono">{{ displayId(detail.reject.projectId) }}</b>
            </div>
            <div class="field">
              <span>SDK 策略</span>
              <b class="mono">{{ displayId(detail.reject.sdkAppId) }}</b>
            </div>
            <div class="field">
              <span>环境</span>
              <b>{{ displayId(detail.reject.env) }}</b>
            </div>
            <div class="field">
              <span>用户 ID</span>
              <b class="mono">{{ displayId(detail.reject.userId) }}</b>
            </div>
            <div class="field">
              <span>匿名 ID</span>
              <b class="mono">{{ displayId(detail.reject.anonymousId) }}</b>
            </div>
            <div class="field">
              <span>平台</span>
              <b>{{ displayId(detail.reject.platform) }}</b>
            </div>
            <div class="field">
              <span>设备</span>
              <b class="mono">{{ displayId(detail.reject.deviceMasked) }}</b>
            </div>
            <div class="field">
              <span>OAID</span>
              <b class="mono">{{ displayId(detail.reject.oaidMasked) }}</b>
            </div>
            <div class="field">
              <span>IP</span>
              <b class="mono">{{ displayId(detail.reject.ip) }}</b>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-title-row">
            <div class="panel-title">原始上报数据</div>
            <span class="panel-hint">rawJson</span>
          </div>
          <pre class="json">{{ jsonText(detail.rawJson) }}</pre>
        </section>
      </div>
      <Empty
        v-else-if="!loading"
        :image-style="{ height: '60px' }"
        description="暂无诊断详情"
      />
    </Spin>
  </Drawer>
</template>

<style scoped lang="scss">
.reject-detail {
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
  min-width: 110px;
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

.info-grid.three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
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

.error-text {
  padding: 8px 10px;
  white-space: pre-wrap;
  background: hsl(var(--destructive) / 5%);
  border: 1px solid hsl(var(--destructive) / 15%);
  border-radius: 8px;
}

.json {
  max-height: 360px;
  padding: 12px;
  margin: 0;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(var(--foreground));
  background: hsl(var(--muted) / 30%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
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

  .panel-grid,
  .info-grid.three {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
