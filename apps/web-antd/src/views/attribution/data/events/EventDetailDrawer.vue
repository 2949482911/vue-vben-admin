<script setup lang="ts" name="AttributionEventDetailDrawer">
import type { AttributionEventDetail } from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import {
  Descriptions,
  DescriptionsItem,
  Drawer,
  Spin,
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
  <Drawer v-model:open="visible" :width="720" title="事件详情">
    <Spin :spinning="loading">
      <template v-if="detail">
        <div class="detail-head">
          <div>
            <div class="detail-title">
              {{ detail.event.eventName }}
              <Tag :color="attributionStatusMeta(detail.event.attributionStatus).color">
                {{ attributionStatusMeta(detail.event.attributionStatus).label }}
              </Tag>
              <Tag v-if="detail.event.isTest" color="orange">测试</Tag>
            </div>
            <div class="detail-sub mono">
              {{ detail.event.eventId }} · {{ detail.event.eventTime }}
            </div>
          </div>
        </div>

        <section class="detail-section">
          <div class="section-title">事件信息</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="eventId">
              <span class="mono">{{ detail.event.eventId }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="事件类型 / 分类">
              {{ detail.event.eventType }} / {{ detail.event.eventCategory }}
            </DescriptionsItem>
            <DescriptionsItem label="事件时间 / 服务端时间">
              {{ detail.event.eventTime }} / {{ detail.event.serverTime }}
            </DescriptionsItem>
            <DescriptionsItem label="项目 / SDK 策略">
              {{ displayId(detail.event.projectId) }} /
              {{ displayId(detail.event.sdkAppId) }}
            </DescriptionsItem>
            <DescriptionsItem label="用户">
              userUid={{ displayId(detail.event.userUid) }} · userId={{
                displayId(detail.event.userId)
              }} · anonymousId={{ displayId(detail.event.anonymousId) }}
            </DescriptionsItem>
            <DescriptionsItem label="设备">
              device={{ displayId(detail.event.deviceMasked) }} · oaid={{
                displayId(detail.event.oaidMasked)
              }} · ip={{ displayId(detail.event.ip) }} · platform={{
                displayId(detail.event.platform)
              }}
            </DescriptionsItem>
            <DescriptionsItem label="事件值 / 次数">
              {{ detail.event.eventValue ?? '—' }} /
              {{ detail.event.eventCount ?? '—' }}
            </DescriptionsItem>
            <DescriptionsItem label="clientEventId">
              <span class="mono">{{ displayId(detail.event.clientEventId) }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="创建时间">
              {{ detail.event.createTime }}
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section class="detail-section">
          <div class="section-title">归因结果</div>
          <template v-if="detail.result">
            <div class="result-line">
              <Tag :color="attributionResultMeta(detail.result).color">
                {{ attributionResultMeta(detail.result).label }} ·
                {{ attributionResultMeta(detail.result).sub }}
              </Tag>
              <Tag :color="callbackStatusMeta(detail.result.callbackStatus).color">
                回传：{{ callbackStatusMeta(detail.result.callbackStatus).label }}
              </Tag>
            </div>
            <Descriptions bordered :column="1" size="small">
              <DescriptionsItem label="模型 / 分数">
                {{ detail.result.attributionModel }} /
                {{ detail.result.attributionScore ?? detail.result.confidence ?? '—' }}
              </DescriptionsItem>
              <DescriptionsItem label="配置">
                {{
                  configVersionLabel(
                    detail.result.configVersion,
                    detail.result.configName,
                  )
                }}
              </DescriptionsItem>
              <DescriptionsItem label="广告维度">
                campaign {{ displayId(detail.result.campaignId) }} · adgroup
                {{ displayId(detail.result.adgroupId) }} · material
                {{ displayId(detail.result.materialId) }}
              </DescriptionsItem>
            </Descriptions>
          </template>
          <div v-else class="empty-line">暂无归因结果</div>
        </section>

        <section v-if="detail.click" class="detail-section">
          <div class="section-title">点击</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="clickId / mediaClickId">
              {{ displayId(detail.click.clickId) }} /
              {{ displayId(detail.click.mediaClickId) }}
            </DescriptionsItem>
            <DescriptionsItem label="linkCode / 平台 / 渠道">
              {{ displayId(detail.click.linkCode) }} /
              {{ displayId(detail.click.platform) }} /
              {{ displayId(detail.click.channel) }}
            </DescriptionsItem>
            <DescriptionsItem label="点击时间">
              {{ detail.click.clickTime }}
            </DescriptionsItem>
            <DescriptionsItem label="广告维度">
              campaign {{ displayId(detail.click.campaignId) }} · adgroup
              {{ displayId(detail.click.adgroupId) }} · material
              {{ displayId(detail.click.materialId) }}
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section v-if="detail.matchTrace" class="detail-section">
          <div class="section-title">匹配轨迹</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="matchType / matchDeviceId">
              {{ detail.matchTrace.matchType }} /
              {{ displayId(detail.matchTrace.matchDeviceId) }}
            </DescriptionsItem>
            <DescriptionsItem label="候选数 / confidence">
              {{ detail.matchTrace.candidateCount ?? 0 }} /
              {{ detail.matchTrace.confidence ?? '—' }}
            </DescriptionsItem>
            <DescriptionsItem label="reason">
              {{ reasonLabel(detail.matchTrace.reason || undefined) || '—' }}
            </DescriptionsItem>
            <DescriptionsItem label="matchedClickId">
              {{ displayId(detail.matchTrace.matchedClickId) }}
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section v-if="detail.config" class="detail-section">
          <div class="section-title">配置快照</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="配置">
              {{
                configVersionLabel(
                  detail.config.configVersion,
                  detail.config.configName,
                )
              }}
            </DescriptionsItem>
            <DescriptionsItem label="模型">
              {{ detail.config.attributionModel || detail.config.model || '—' }}
            </DescriptionsItem>
            <DescriptionsItem label="窗口">
              点击 {{ detail.config.clickWindow ?? '—' }} 天 / IP
              {{ detail.config.ipWindow ?? '—' }} 天 / 回传
              {{ detail.config.callbackWindow ?? '—' }} 天
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section class="detail-section">
          <div class="section-title">属性 / 上下文 / rawJson</div>
          <div class="json-block">
            <div class="json-label">properties</div>
            <pre class="json">{{ jsonText(detail.properties) }}</pre>
          </div>
          <div class="json-block">
            <div class="json-label">contextJson</div>
            <pre class="json">{{ jsonText(detail.contextJson) }}</pre>
          </div>
          <div class="json-block">
            <div class="json-label">rawJson</div>
            <pre class="json">{{ jsonText(detail.rawJson) }}</pre>
          </div>
        </section>
      </template>
    </Spin>
  </Drawer>
</template>

<style scoped lang="scss">
.detail-head {
  margin-bottom: 16px;
}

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
  margin-bottom: 18px;
}

.section-title {
  margin-bottom: 8px;
  font-weight: 500;
}

.result-line {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.empty-line {
  color: hsl(var(--muted-foreground));
}

.json-block {
  margin-bottom: 10px;
}

.json-label {
  margin-bottom: 4px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.json {
  max-height: 220px;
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
