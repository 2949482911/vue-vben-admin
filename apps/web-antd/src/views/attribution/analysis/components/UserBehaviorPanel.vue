<script lang="ts" setup name="UserBehaviorPanel">
import type {
  UserActivityInsight,
  UserBehaviorInsight,
  UserBehaviorItem,
} from '#/api/models/attribution_analysis';

import { computed } from 'vue';

import { Empty } from 'ant-design-vue';

const props = defineProps<{
  activity?: null | UserActivityInsight;
  behavior?: null | UserBehaviorInsight;
  totalUsers?: null | number;
}>();

function labelOf(item: UserBehaviorItem) {
  return item.eventName || item.label || item.key || '未知';
}

function formatNumber(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return number.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function meaningfulLabel(item: UserBehaviorItem, includeEventName = false) {
  const candidates = includeEventName
    ? [item.eventName, item.label, item.key]
    : [item.label, item.key];
  const value = candidates.find((candidate) => {
    const text = candidate === null || candidate === undefined ? '' : String(candidate).trim();
    return text && !['未知', 'null', 'undefined'].includes(text);
  });
  return value ? String(value).trim() : '';
}

function maxCount(items: UserBehaviorItem[]) {
  return Math.max(...items.map((item) => Number(item.eventCount) || 0), 1);
}

function widthOf(item: UserBehaviorItem, items: UserBehaviorItem[]) {
  return `${Math.max((Number(item.eventCount) || 0) / maxCount(items) * 100, 2)}%`;
}

function ranking(items: UserBehaviorItem[]) {
  const valid: Array<UserBehaviorItem & { displayLabel: string }> = [];
  let ignoredEvents = 0;
  for (const item of items) {
    const displayLabel = meaningfulLabel(item);
    if (!displayLabel) {
      ignoredEvents += Number(item.eventCount) || 0;
      continue;
    }
    valid.push({ ...item, displayLabel });
  }
  return { ignoredEvents, items: valid };
}

const topEvents = computed(() => props.behavior?.topEvents || []);
const pageRanking = computed(() => ranking(props.behavior?.topPages || []));
const featureRanking = computed(() => ranking(props.behavior?.featureUsage || []));
const topPages = computed(() => pageRanking.value.items);
const featureUsage = computed(() => featureRanking.value.items);
const hourDistribution = computed(() => {
  const source = props.behavior?.hourDistribution || [];
  return Array.from({ length: 24 }, (_, hour) => {
    const item = source.find((entry) => Number(entry.hour) === hour);
    return { eventCount: Number(item?.eventCount) || 0, hour };
  });
});
const hourMax = computed(() =>
  Math.max(...hourDistribution.value.map((item) => item.eventCount), 1),
);
const dailyTrend = computed(() => props.activity?.dailyTrend || []);
const dailyMax = computed(() =>
  Math.max(...dailyTrend.value.map((item) => Number(item.activeUsers) || 0), 1),
);
const dailyLabelStep = computed(() =>
  Math.max(1, Math.ceil(dailyTrend.value.length / 10)),
);
const hasData = computed(
  () =>
    topEvents.value.length > 0 ||
    topPages.value.length > 0 ||
    featureUsage.value.length > 0,
);
</script>

<template>
  <div v-if="behavior" class="behavior-panel">
    <div class="behavior-top">
      <div class="behavior-stat">
        <span>人均事件数</span>
        <strong>{{ formatNumber(behavior.avgEventsPerUser) }}</strong>
      </div>
      <div class="behavior-stat">
        <span>人均活跃天数</span>
        <strong>{{ formatNumber(behavior.avgActiveDays) }}</strong>
      </div>
      <div class="behavior-stat">
        <span>分析用户</span>
        <strong>{{ formatNumber(totalUsers) }}</strong>
      </div>
      <div class="behavior-stat">
        <span>头部事件覆盖</span>
        <strong>
          {{ topEvents[0]?.rate != null ? `${formatNumber(topEvents[0].rate)}%` : '—' }}
        </strong>
      </div>
    </div>

    <div v-if="dailyTrend.length" class="trend-block">
      <div class="behavior-block-head">
        <strong>活跃趋势</strong>
        <span>每日活跃用户 / 新增用户</span>
      </div>
      <div class="daily-chart">
        <div
          v-for="(item, index) in dailyTrend"
          :key="item.date"
          class="daily-column"
          :title="`${item.date} · 活跃 ${item.activeUsers} / 新增 ${item.newUsers}`"
        >
          <div class="daily-bars">
            <i
              class="daily-active"
              :style="{ height: `${Math.max((Number(item.activeUsers) || 0) / dailyMax * 100, item.activeUsers ? 4 : 0)}%` }"
            ></i>
            <i
              class="daily-new"
              :style="{ height: `${Math.max((Number(item.newUsers) || 0) / dailyMax * 100, item.newUsers ? 3 : 0)}%` }"
            ></i>
          </div>
          <span v-if="index % dailyLabelStep === 0">{{ String(item.date).slice(5) }}</span>
        </div>
      </div>
    </div>

    <div v-if="hasData" class="behavior-grid">
      <section class="behavior-block">
        <div class="behavior-block-head">
          <strong>高频事件</strong>
          <span>用户数 / 次数</span>
        </div>
        <div v-if="topEvents.length" class="rank-list">
          <div
            v-for="item in topEvents"
            :key="labelOf(item)"
            class="rank-row"
          >
            <div class="rank-row-head">
              <span :title="labelOf(item)">{{ labelOf(item) }}</span>
              <b>{{ item.userCount }} / {{ item.eventCount }}</b>
            </div>
            <div class="rank-bar">
              <i :style="{ width: widthOf(item, topEvents) }"></i>
            </div>
          </div>
        </div>
        <Empty v-else :image-style="{ height: '38px' }" description="暂无事件" />
      </section>

      <section class="behavior-block">
        <div class="behavior-block-head">
          <strong>高频页面</strong>
          <span>用户数 / 次数</span>
        </div>
        <div v-if="topPages.length" class="rank-list">
          <div
            v-for="item in topPages"
            :key="labelOf(item)"
            class="rank-row"
          >
            <div class="rank-row-head">
              <span :title="item.displayLabel">{{ item.displayLabel }}</span>
              <b>{{ item.userCount }} / {{ item.eventCount }}</b>
            </div>
            <div class="rank-bar tint-1">
              <i :style="{ width: widthOf(item, topPages) }"></i>
            </div>
          </div>
        </div>
        <Empty
          v-else
          :image-style="{ height: '38px' }"
          description="暂无有效页面标识"
        />
        <div v-if="pageRanking.ignoredEvents" class="rank-footnote">
          未标记页面事件 {{ pageRanking.ignoredEvents }} 次未计入
        </div>
      </section>

      <section class="behavior-block">
        <div class="behavior-block-head">
          <strong>功能使用</strong>
          <span>用户数 / 次数</span>
        </div>
        <div v-if="featureUsage.length" class="rank-list">
          <div
            v-for="item in featureUsage"
            :key="labelOf(item)"
            class="rank-row"
          >
            <div class="rank-row-head">
              <span :title="item.displayLabel">{{ item.displayLabel }}</span>
              <b>{{ item.userCount }} / {{ item.eventCount }}</b>
            </div>
            <div class="rank-bar tint-2">
              <i :style="{ width: widthOf(item, featureUsage) }"></i>
            </div>
          </div>
        </div>
        <Empty
          v-else
          :image-style="{ height: '38px' }"
          description="暂无有效功能标识"
        />
        <div v-if="featureRanking.ignoredEvents" class="rank-footnote">
          未标记功能事件 {{ featureRanking.ignoredEvents }} 次未计入
        </div>
      </section>
    </div>

    <div v-if="hasData" class="hour-block">
      <div class="behavior-block-head">
        <strong>行为时段</strong>
        <span>按事件发生小时聚合</span>
      </div>
      <div class="hour-chart">
        <div
          v-for="item in hourDistribution"
          :key="item.hour"
          class="hour-column"
          :title="`${item.hour}:00 · ${item.eventCount} 次`"
        >
          <i
            :style="{ height: `${Math.max(item.eventCount / hourMax * 100, item.eventCount ? 3 : 0)}%` }"
          ></i>
          <span v-if="item.hour % 3 === 0">{{ item.hour }}</span>
        </div>
      </div>
    </div>

    <Empty
      v-if="!hasData"
      description="行为洞察待接入或当前时间范围无行为数据"
    />
  </div>
  <Empty v-else description="行为洞察待接入" />
</template>

<style scoped lang="scss">
.behavior-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.behavior-top {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 8px;
}

.behavior-stat {
  padding: 9px 11px;
  background: hsl(var(--muted) / 25%);
  border-radius: 8px;
}

.behavior-stat span {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.behavior-stat strong {
  display: block;
  margin-top: 3px;
  font-size: 16px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.behavior-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.behavior-block {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.behavior-block-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 11px;
}

.behavior-block-head span {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 260px;
  overflow-y: auto;
}

.rank-row-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
}

.rank-row-head span {
  overflow: hidden;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-row-head b {
  flex: none;
  font-weight: 500;
  color: hsl(var(--muted-foreground));
}

.rank-footnote {
  padding-top: 7px;
  margin-top: 7px;
  font-size: 8.5px;
  color: hsl(var(--muted-foreground));
  border-top: 1px dashed hsl(var(--border));
}

.rank-bar {
  height: 3px;
  margin-top: 3px;
  overflow: hidden;
  background: hsl(var(--muted) / 55%);
  border-radius: 99px;
}

.rank-bar i {
  display: block;
  height: 100%;
  background: hsl(var(--primary));
  border-radius: inherit;
}

.rank-bar.tint-1 i {
  background: hsl(221 83% 53%);
}

.rank-bar.tint-2 i {
  background: hsl(262 83% 58%);
}

.trend-block,
.hour-block {
  padding: 10px 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.daily-chart {
  display: flex;
  gap: 5px;
  align-items: flex-end;
  height: 130px;
  padding-top: 6px;
}

.daily-column {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: flex-end;
  height: 100%;
  min-width: 0;
}

.daily-bars {
  display: flex;
  flex: 1;
  gap: 2px;
  align-items: flex-end;
  min-height: 0;
}

.daily-bars i {
  flex: 1;
  min-height: 0;
  border-radius: 3px 3px 0 0;
  transition: height 0.2s ease;
}

.daily-active {
  background: hsl(var(--primary) / 70%);
}

.daily-new {
  background: hsl(262 83% 58% / 55%);
}

.daily-column span {
  height: 14px;
  margin-top: 3px;
  overflow: hidden;
  font-size: 8px;
  color: hsl(var(--muted-foreground));
  text-align: center;
  white-space: nowrap;
}

.hour-chart {
  display: flex;
  gap: 3px;
  align-items: flex-end;
  height: 120px;
  padding-top: 6px;
}

.hour-column {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: flex-end;
  height: 100%;
  min-width: 0;
}

.hour-column i {
  display: block;
  min-height: 0;
  background: hsl(var(--primary) / 70%);
  border-radius: 3px 3px 0 0;
  transition: height 0.2s ease;
}

.hour-column span {
  height: 14px;
  margin-top: 2px;
  font-size: 8px;
  color: hsl(var(--muted-foreground));
  text-align: center;
}

@media (max-width: 1200px) {
  .behavior-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
