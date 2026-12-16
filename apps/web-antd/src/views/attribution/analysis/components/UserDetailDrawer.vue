<script lang="ts" setup name="UserDetailDrawer">
import type {
  AnalysisUserItem,
  UserDetailResponse,
  UserValueInsightConfig,
} from '#/api/models/attribution_analysis';

import { computed, ref, watch } from 'vue';

import { Card, Drawer, Empty, Tag } from 'ant-design-vue';

import { attributionAnalysisApi } from '#/api/core/attribution_analysis';

const props = withDefaults(
  defineProps<{
    dateTimeRange: string[];
    open: boolean;
    projectId: string;
    user?: AnalysisUserItem | null;
    valueInsight?: UserValueInsightConfig;
  }>(),
  {
    user: null,
    valueInsight: undefined,
  },
);

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const loading = ref(false);
const detailData = ref<UserDetailResponse | null>(null);
const failed = ref(false);

function cleanName(value: unknown) {
  const text = value === null || value === undefined ? '' : String(value).trim();
  if (!text || text.startsWith('a:')) return '';
  return text;
}

const displayName = computed(() => {
  if (props.user && !props.user.userId && props.user.anonymousId) {
    return `匿名用户 ${String(props.user.anonymousId).slice(0, 8)}`;
  }
  return (
    cleanName(detailData.value?.profile?.displayName) ||
    cleanName(props.user?.displayName) ||
    props.user?.userId ||
    props.user?.userUid ||
    '用户'
  );
});

const identities = computed(() => {
  if (detailData.value?.profile?.identities?.length) {
    return detailData.value.profile.identities;
  }
  return (props.user?.identityTypes || []).map((type) => ({
    type,
    value: '—',
  }));
});

const propertyEntries = computed(() =>
  Object.entries(detailData.value?.profile?.properties || props.user?.properties || {})
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .slice(0, 16),
);

const summaryCards = computed(() => [
  { key: 'events', label: '事件数', value: detailData.value?.summary?.eventCount ?? props.user?.eventCount },
  { key: 'active-days', label: '活跃天数', value: detailData.value?.summary?.activeDays ?? props.user?.activeDays },
  { key: 'sessions', label: '会话数', value: detailData.value?.summary?.sessions ?? props.user?.sessions },
  { key: 'avg-duration', label: '平均会话时长(分)', value: detailData.value?.summary?.avgSessionDuration },
]);

const attributionText = computed(() => {
  const attribution = detailData.value?.attribution || props.user?.attribution;
  if (!attribution) return '—';
  return [
    attribution.platform,
    attribution.channel,
    attribution.campaignId,
    attribution.creativeId,
  ]
    .filter(Boolean)
    .join(' / ') || '未匹配归因';
});

const payAmount = computed(
  () => detailData.value?.value?.payAmount ?? props.user?.payAmount,
);

const dailyActivity = computed(() => detailData.value?.dailyActivity || []);
const maxDailyEvent = computed(() =>
  Math.max(...dailyActivity.value.map((item) => Number(item.eventCount) || 0), 1),
);

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  if (Number.isFinite(number) && `${value}`.trim() !== '') {
    return number.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  }
  return String(value);
}

function tierColor(tier?: null | string) {
  if (tier === 'HIGH') return 'green';
  if (tier === 'MEDIUM') return 'blue';
  if (tier === 'LOW') return 'default';
  return 'default';
}

function activityTierLabel(tier?: null | string) {
  if (tier === 'HIGH') return '高活跃';
  if (tier === 'MEDIUM') return '中活跃';
  if (tier === 'LOW') return '低活跃';
  return '';
}

function valueTierLabel(tier?: null | string) {
  if (tier === 'HIGH') return '高价值';
  if (tier === 'MEDIUM') return '中价值';
  if (tier === 'LOW') return '低价值';
  if (tier === 'NON_PAYER') return '未付费';
  return '';
}

async function loadDetail() {
  if (!props.open || !props.user?.userUid || !props.projectId) return;
  loading.value = true;
  failed.value = false;
  detailData.value = null;
  try {
    detailData.value = await attributionAnalysisApi.fetchUserDetail({
      dateTimeRange: props.dateTimeRange,
      insights: props.valueInsight ? { value: props.valueInsight } : undefined,
      projectId: props.projectId,
      recentEventSize: 50,
      userUid: props.user.userUid,
    });
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function close() {
  emit('update:open', false);
}

watch(
  () => [props.open, props.user?.userUid, props.projectId],
  () => {
    if (props.open) {
      void loadDetail();
    }
  },
  { immediate: true },
);
</script>

<template>
  <Drawer
    :open="open"
    :width="840"
    title="用户画像"
    @close="close"
  >
    <div class="user-detail">
      <div class="detail-profile">
        <div class="detail-avatar">
          {{ String(displayName).slice(0, 1).toUpperCase() }}
        </div>
        <div class="detail-profile-main">
          <div class="detail-name-row">
            <strong>{{ displayName }}</strong>
            <Tag
              v-if="activityTierLabel(props.user?.activityTier)"
              :color="tierColor(props.user?.activityTier)"
            >
              {{ activityTierLabel(props.user?.activityTier) }}
            </Tag>
            <Tag
              v-if="valueTierLabel(detailData?.value?.valueTier || props.user?.valueTier)"
              :color="tierColor(detailData?.value?.valueTier || props.user?.valueTier)"
            >
              {{ valueTierLabel(detailData?.value?.valueTier || props.user?.valueTier) }}
            </Tag>
          </div>
          <div class="detail-id-row">
            <span class="mono">{{ props.user?.userUid }}</span>
            <span v-if="props.user?.userId">user_id {{ props.user.userId }}</span>
            <span v-if="props.user?.anonymousId">anonymous_id {{ props.user.anonymousId }}</span>
          </div>
          <div class="detail-identities">
            <Tag v-for="item in identities" :key="`${item.type}-${item.value}`">
              {{ item.type }}{{ item.value && item.value !== '—' ? `: ${item.value}` : '' }}
            </Tag>
            <span v-if="!identities.length" class="muted">暂无身份记录</span>
          </div>
        </div>
        <div class="detail-last-seen">
          <span>最近活跃</span>
          <strong>{{ detailData?.summary?.lastSeen || props.user?.lastSeen || '—' }}</strong>
        </div>
      </div>

      <div v-if="loading" class="detail-loading">画像加载中…</div>
      <template v-else>
        <div class="detail-metrics">
          <div v-for="item in summaryCards" :key="item.key" class="detail-metric">
            <span>{{ item.label }}</span>
            <strong>{{ formatValue(item.value) }}</strong>
          </div>
          <div class="detail-metric">
            <span>付费金额</span>
            <strong>{{ formatValue(payAmount) }}</strong>
          </div>
          <div class="detail-metric">
            <span>来源归因</span>
            <strong class="detail-metric-text">{{ attributionText }}</strong>
          </div>
        </div>

        <Card :bordered="false" size="small" class="detail-card" title="画像属性">
          <div v-if="propertyEntries.length" class="property-grid">
            <div v-for="[key, value] in propertyEntries" :key="key" class="property-row">
              <span>{{ key }}</span>
              <strong :title="String(value)">{{ formatValue(value) }}</strong>
            </div>
          </div>
          <Empty v-else :image-style="{ height: '38px' }" description="暂无画像属性" />
        </Card>

        <div class="detail-two-col">
          <Card :bordered="false" size="small" class="detail-card" title="高频事件">
            <div v-if="detailData?.topEvents?.length" class="mini-rank-list">
              <div v-for="item in detailData?.topEvents" :key="item.eventName" class="mini-rank-row">
                <span>{{ item.eventName }}</span>
                <b>{{ item.eventCount }}</b>
              </div>
            </div>
            <div v-else-if="props.user?.topEvents?.length" class="mini-rank-list">
              <div v-for="item in props.user.topEvents" :key="item.eventName" class="mini-rank-row">
                <span>{{ item.eventName }}</span>
                <b>{{ item.eventCount }}</b>
              </div>
            </div>
            <Empty v-else :image-style="{ height: '38px' }" description="暂无事件画像" />

            <div v-if="detailData?.topPages?.length" class="detail-subblock">
              <div class="detail-subhead">常访问页面</div>
              <div class="mini-rank-list">
                <div v-for="item in detailData.topPages" :key="item.pageUrl" class="mini-rank-row">
                  <span :title="item.pageUrl">{{ item.pageUrl }}</span>
                  <b>{{ item.eventCount }}</b>
                </div>
              </div>
            </div>
          </Card>

          <Card :bordered="false" size="small" class="detail-card" title="近期行为">
            <div v-if="detailData?.recentEvents?.length" class="timeline">
              <div v-for="item in detailData?.recentEvents" :key="item.eventId" class="timeline-item">
                <span class="timeline-dot"></span>
                <div class="timeline-main">
                  <div class="timeline-head">
                    <strong>{{ item.eventName }}</strong>
                    <span>{{ item.eventTime }}</span>
                  </div>
                  <div v-if="item.pageUrl" class="timeline-url" :title="item.pageUrl">
                    {{ item.pageUrl }}
                  </div>
                </div>
              </div>
            </div>
            <Empty v-else :image-style="{ height: '38px' }" description="暂无近期行为" />
          </Card>
        </div>

        <Card
          v-if="dailyActivity.length"
          :bordered="false"
          size="small"
          class="detail-card"
          title="每日活跃"
        >
          <div class="daily-strip">
            <div
              v-for="item in dailyActivity"
              :key="item.date"
              class="daily-item"
              :title="`${item.date} · ${item.eventCount} 个事件`"
            >
              <div class="daily-track">
                <i
                  :style="{ height: `${Math.max((Number(item.eventCount) || 0) / maxDailyEvent * 100, item.eventCount ? 4 : 0)}%` }"
                ></i>
              </div>
              <span>{{ String(item.date).slice(5) }}</span>
            </div>
          </div>
        </Card>

        <Empty
          v-if="failed"
          :image-style="{ height: '48px' }"
          description="用户画像详情接口暂未返回数据，基础画像仍可查看"
        />
      </template>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.user-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-profile {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px;
  background: linear-gradient(135deg, hsl(var(--primary) / 8%), hsl(var(--card)) 70%);
  border: 1px solid hsl(var(--primary) / 18%);
  border-radius: 10px;
}

.detail-avatar {
  display: grid;
  flex: none;
  width: 42px;
  height: 42px;
  font-size: 17px;
  font-weight: 650;
  color: hsl(var(--primary));
  background: hsl(var(--primary) / 12%);
  border-radius: 50%;
  place-items: center;
}

.detail-profile-main {
  flex: 1;
  min-width: 0;
}

.detail-name-row {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}

.detail-name-row strong {
  font-size: 16px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.detail-id-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.detail-identities {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 7px;
}

.detail-last-seen {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 3px;
  align-items: flex-end;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.detail-last-seen strong {
  font-size: 10px;
  font-weight: 500;
  color: hsl(var(--foreground));
}

.detail-loading {
  padding: 36px 0;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  text-align: center;
}

.detail-metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 8px;
}

.detail-metric {
  padding: 9px 10px;
  background: hsl(var(--muted) / 25%);
  border-radius: 8px;
}

.detail-metric span {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.detail-metric strong {
  display: block;
  margin-top: 3px;
  font-size: 15px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.detail-metric strong.detail-metric-text {
  overflow: hidden;
  font-size: 10px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-card {
  border: 1px solid hsl(var(--border));
}

.daily-strip {
  display: flex;
  gap: 5px;
  align-items: flex-end;
  min-height: 96px;
  padding-bottom: 2px;
  overflow-x: auto;
}

.daily-item {
  display: flex;
  flex: 0 0 28px;
  flex-direction: column;
  gap: 3px;
  align-items: center;
  height: 92px;
}

.daily-track {
  display: flex;
  flex: 1;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  min-height: 0;
  background: hsl(var(--muted) / 25%);
  border-radius: 4px;
}

.daily-track i {
  display: block;
  width: 100%;
  min-height: 0;
  background: hsl(var(--primary) / 65%);
  border-radius: 4px;
}

.daily-item span {
  font-size: 8px;
  color: hsl(var(--muted-foreground));
  white-space: nowrap;
}

.property-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 14px;
}

.property-row {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  min-width: 0;
  font-size: 10px;
}

.property-row span {
  flex: none;
  color: hsl(var(--muted-foreground));
}

.property-row strong {
  overflow: hidden;
  font-weight: 500;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-two-col {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.3fr);
  gap: 12px;
}

.detail-subblock {
  padding-top: 10px;
  margin-top: 10px;
  border-top: 1px dashed hsl(var(--border));
}

.detail-subhead {
  margin-bottom: 7px;
  font-size: 10px;
  font-weight: 600;
  color: hsl(var(--muted-foreground));
}

.mini-rank-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 210px;
  overflow-y: auto;
}

.mini-rank-row {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
}

.mini-rank-row span {
  overflow: hidden;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-rank-row b {
  flex: none;
  font-weight: 500;
  color: hsl(var(--muted-foreground));
}

.timeline {
  display: flex;
  flex-direction: column;
  max-height: 260px;
  padding-left: 4px;
  overflow-y: auto;
}

.timeline-item {
  position: relative;
  display: flex;
  gap: 9px;
  padding-bottom: 10px;
}

.timeline-dot {
  position: relative;
  flex: none;
  width: 7px;
  height: 7px;
  margin-top: 4px;
  background: hsl(var(--primary));
  border-radius: 50%;
}

.timeline-dot::after {
  position: absolute;
  top: 9px;
  left: 3px;
  width: 1px;
  height: calc(100% + 12px);
  content: '';
  background: hsl(var(--border));
}

.timeline-item:last-child .timeline-dot::after {
  display: none;
}

.timeline-main {
  flex: 1;
  min-width: 0;
}

.timeline-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}

.timeline-head strong {
  font-size: 10.5px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.timeline-head span {
  flex: none;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.timeline-url {
  margin-top: 2px;
  overflow: hidden;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 9px;
}

.muted {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

@media (max-width: 800px) {
  .detail-profile {
    flex-wrap: wrap;
  }

  .detail-last-seen {
    align-items: flex-start;
  }

  .detail-two-col {
    grid-template-columns: minmax(0, 1fr);
  }

  .property-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
