<script setup lang="ts" name="AttributionRejectedDetailDrawer">
import type { AttributionRejectedDetail } from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import {
  Descriptions,
  DescriptionsItem,
  Drawer,
  Spin,
  Tag,
} from 'ant-design-vue';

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

function jsonText(value: unknown) {
  if (value === null || value === undefined) return '—';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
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
  <Drawer v-model:open="visible" :width="680" title="上报诊断详情">
    <Spin :spinning="loading">
      <template v-if="detail">
        <div class="detail-title">
          {{ detail.reject.eventName }}
          <Tag color="red">{{ rejectReasonLabel(detail.reject.reasonCode) }}</Tag>
          <Tag :color="detail.reject.replayable ? 'green' : 'default'">
            {{ detail.reject.replayable ? '可重放' : '不可重放' }}
          </Tag>
        </div>
        <div class="detail-sub mono">
          {{ detail.reject.rejectId }} · {{ detail.reject.createTime }}
        </div>

        <section class="detail-section">
          <div class="section-title">拒绝事件</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="rejectId">
              <span class="mono">{{ detail.reject.rejectId }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="reasonCode">
              {{ detail.reject.reasonCode }} ·
              {{ rejectReasonLabel(detail.reject.reasonCode) }}
            </DescriptionsItem>
            <DescriptionsItem label="errorMessage">
              {{ detail.reject.errorMessage || '—' }}
            </DescriptionsItem>
            <DescriptionsItem label="事件 / 类型">
              {{ detail.reject.eventName }} / {{ detail.reject.eventType }}
            </DescriptionsItem>
            <DescriptionsItem label="事件时间">
              {{ detail.reject.eventTime }}
            </DescriptionsItem>
            <DescriptionsItem label="项目 / SDK 策略 / 环境">
              {{ displayId(detail.reject.projectId) }} /
              {{ displayId(detail.reject.sdkAppId) }} /
              {{ displayId(detail.reject.env) }}
            </DescriptionsItem>
            <DescriptionsItem label="用户">
              userId={{ displayId(detail.reject.userId) }} · anonymousId={{
                displayId(detail.reject.anonymousId)
              }}
            </DescriptionsItem>
            <DescriptionsItem label="设备">
              device={{ displayId(detail.reject.deviceMasked) }} · oaid={{
                displayId(detail.reject.oaidMasked)
              }} · ip={{ displayId(detail.reject.ip) }} · platform={{
                displayId(detail.reject.platform)
              }}
            </DescriptionsItem>
            <DescriptionsItem label="clientEventId">
              <span class="mono">{{ displayId(detail.reject.clientEventId) }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="重放">
              status={{ detail.reject.replayStatus ?? '—' }} · count={{
                detail.reject.replayCount ?? 0
              }} · replayable={{ detail.reject.replayable ? '是' : '否' }}
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section class="detail-section">
          <div class="section-title">rawJson</div>
          <pre class="json">{{ jsonText(detail.rawJson) }}</pre>
        </section>
      </template>
    </Spin>
  </Drawer>
</template>

<style scoped lang="scss">
.detail-title {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 16px;
  font-weight: 600;
}

.detail-sub {
  margin-top: 4px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.detail-section {
  margin-top: 16px;
}

.section-title {
  margin-bottom: 8px;
  font-weight: 500;
}

.json {
  max-height: 320px;
  padding: 8px;
  margin: 0;
  overflow: auto;
  font-size: 11px;
  background: hsl(var(--muted) / 50%);
  border-radius: 6px;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
</style>
