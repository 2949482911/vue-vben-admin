<script lang="ts" setup name="AttributionResultDetailDrawer">
import type { AttributionResultDetail } from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import {
  Descriptions,
  DescriptionsItem,
  Drawer,
  Spin,
  Table,
  Tag,
  Typography,
} from 'ant-design-vue';

import { attributionDataApi } from '../../api';
import {
  attributionResultMeta,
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

const visible = computed({
  get: () => props.open,
  set: (value) => emit('update:open', value),
});

const callbackColumns = [
  { dataIndex: 'platform', key: 'platform', title: '平台', width: 110 },
  { dataIndex: 'status', key: 'status', title: '状态', width: 90 },
  { dataIndex: 'httpStatus', key: 'httpStatus', title: 'HTTP', width: 80 },
  { dataIndex: 'code', key: 'code', title: 'code', width: 90 },
  { dataIndex: 'requestId', key: 'requestId', title: 'requestId', width: 150 },
  { dataIndex: 'message', key: 'message', title: 'message' },
  { dataIndex: 'callbackTime', key: 'callbackTime', title: '时间', width: 170 },
];

const matchText = computed(() => {
  const trace = detail.value?.matchTrace;
  if (!trace) {
    return '—';
  }
  return `${trace.matchType} · ${trace.matchDeviceId || '—'}`;
});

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

function callbackStatusOf(record: { status?: number }) {
  return callbackStatusMeta(record.status);
}
</script>

<template>
  <Drawer v-model:open="visible" :width="640" title="归因详情">
    <Spin :spinning="loading">
      <template v-if="detail">
        <div class="detail-head">
          <div>
            <Typography.Title :level="5" class="!mb-0">
              {{ detail.event.eventName }}
            </Typography.Title>
            <div class="detail-sub">
              {{ detail.event.eventId }} · {{ detail.event.eventTime }}
            </div>
          </div>
          <div class="flex items-center gap-2">
            <Tag :color="attributionResultMeta(detail.event).color">
              {{ attributionResultMeta(detail.event).label }} ·
              {{ attributionResultMeta(detail.event).sub }}
            </Tag>
            <Tag :color="callbackStatusMeta(detail.event.callbackStatus).color">
              回传：{{ callbackStatusMeta(detail.event.callbackStatus).label }}
            </Tag>
          </div>
        </div>

        <section class="detail-section">
          <div class="section-title">事件</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="eventId">
              <span class="mono">{{ detail.event.eventId }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="事件类型">
              {{ detail.event.eventType }}
            </DescriptionsItem>
            <DescriptionsItem label="事件值">
              {{
                detail.event.eventValue == null
                  ? '—'
                  : `¥${Number(detail.event.eventValue).toFixed(2)}`
              }}
            </DescriptionsItem>
            <DescriptionsItem label="时间">
              {{ detail.event.eventTime }}
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section class="detail-section">
          <div class="section-title">点击匹配</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="clickId / mediaClickId">
              <span class="mono">{{ displayId(detail.click?.clickId) }}</span>
              <span class="mono block">
                {{ displayId(detail.click?.mediaClickId) }}
              </span>
            </DescriptionsItem>
            <DescriptionsItem label="linkCode / 媒体">
              <span class="mono">{{ displayId(detail.click?.linkCode) }}</span>
              · {{ displayId(detail.click?.platform) }} ·
              {{ displayId(detail.click?.channel) }}
            </DescriptionsItem>
            <DescriptionsItem label="matchType / matchDeviceId">
              {{ matchText }}
            </DescriptionsItem>
            <DescriptionsItem label="候选数">
              {{ detail.matchTrace.candidateCount }}
            </DescriptionsItem>
            <DescriptionsItem label="置信度">
              {{ detail.matchTrace.confidence ?? '—' }}
            </DescriptionsItem>
            <DescriptionsItem label="未匹配原因">
              {{ reasonLabel(detail.matchTrace.reason || undefined) || '—' }}
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section class="detail-section">
          <div class="section-title">广告维度</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="campaignId">
              <span class="mono">{{ displayId(detail.event.campaignId) }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="adgroupId">
              <span class="mono">{{ displayId(detail.event.adgroupId) }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="promotionId">
              <span class="mono">{{
                displayId(detail.event.promotionId)
              }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="creativeId">
              <span class="mono">{{ displayId(detail.event.creativeId) }}</span>
            </DescriptionsItem>
            <DescriptionsItem label="materialId">
              <span class="mono">{{ displayId(detail.event.materialId) }}</span>
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section class="detail-section">
          <div class="section-title">配置快照</div>
          <Descriptions bordered :column="1" size="small">
            <DescriptionsItem label="配置">
              {{
                configVersionLabel(
                  detail.config?.configVersion,
                  detail.config?.configName,
                )
              }}
            </DescriptionsItem>
            <DescriptionsItem label="模型">
              {{ detail.config?.model || detail.event.attributionModel || '—' }}
            </DescriptionsItem>
            <DescriptionsItem label="窗口">
              点击 {{ detail.config?.clickWindow ?? '—' }} 天 / IP
              {{ detail.config?.ipWindow ?? '—' }} 天 / 回传
              {{ detail.config?.callbackWindow ?? '—' }} 天
            </DescriptionsItem>
          </Descriptions>
        </section>

        <section class="detail-section">
          <div class="section-title">回传记录</div>
          <Table
            :columns="callbackColumns"
            :data-source="detail.callbackLogs"
            :pagination="false"
            row-key="id"
            size="small"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'status'">
                <Tag :color="callbackStatusOf(record).color">
                  {{ callbackStatusOf(record).label }}
                </Tag>
              </template>
              <template v-else-if="column.key === 'requestId'">
                <span class="mono">{{ displayId(record.requestId) }}</span>
              </template>
              <template v-else-if="column.key === 'message'">
                <span class="mono">{{ record.message || '—' }}</span>
              </template>
            </template>
          </Table>
        </section>
      </template>
    </Spin>
  </Drawer>
</template>

<style scoped lang="scss">
.detail-head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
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

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
</style>
