<script lang="ts" setup name="UserAttributionPanel">
import type { UserAttributionInsight } from '#/api/models/attribution_analysis';

import { computed } from 'vue';

import { Empty, Tag } from 'ant-design-vue';

const props = defineProps<{
  attribution?: null | UserAttributionInsight;
}>();

const rows = computed(() => props.attribution?.rows || []);

function platformText(row: (typeof rows.value)[number]) {
  return row.platform || '未知媒体';
}

function campaignText(row: (typeof rows.value)[number]) {
  return row.campaignId || row.creativeId || '未匹配计划/创意';
}

function rateValue(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(Math.max(number, 0), 100) : 0;
}

function rateText(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(2)}%` : '—';
}
</script>

<template>
  <div v-if="attribution" class="attribution-panel">
    <div class="attribution-head">
      <div>
        <strong>用户来源归因</strong>
        <span>按用户首次有效归因结果去重，展示媒体、渠道与计划/创意贡献</span>
      </div>
      <Tag color="blue">{{ rows.length }} 个来源组合</Tag>
    </div>

    <div v-if="rows.length" class="attribution-list">
      <div v-for="(row, index) in rows" :key="`${row.platform}-${row.channel}-${row.campaignId}-${index}`" class="attribution-row">
        <div class="attribution-main">
          <div class="attribution-title">
            <strong>{{ platformText(row) }}</strong>
            <span v-if="row.channel">{{ row.channel }}</span>
          </div>
          <div class="attribution-sub">{{ campaignText(row) }}</div>
        </div>
        <div class="attribution-stats">
          <span>
            <b>{{ row.userCount }}</b> 用户
          </span>
          <span>
            <b>{{ row.attributedUserCount ?? 0 }}</b> 归因
          </span>
          <span>
            <b>{{ row.conversionUserCount ?? 0 }}</b> 转化
          </span>
        </div>
        <div class="attribution-rate">
          <span>{{ rateText(row.rate) }}</span>
          <div class="attribution-bar">
            <i :style="{ width: `${rateValue(row.rate)}%` }"></i>
          </div>
        </div>
      </div>
    </div>
    <Empty
      v-else
      :image-style="{ height: '48px' }"
      description="暂无用户归因结果，或归因表在当前时间范围无数据"
    />
  </div>
  <Empty v-else description="用户归因洞察待接入" />
</template>

<style scoped lang="scss">
.attribution-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.attribution-head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  justify-content: space-between;
}

.attribution-head strong {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.attribution-head span {
  display: block;
  margin-top: 3px;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.attribution-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 420px;
  padding-right: 2px;
  overflow-y: auto;
}

.attribution-row {
  display: grid;
  grid-template-columns: minmax(180px, 1.4fr) minmax(220px, 1fr) 150px;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  background: hsl(var(--muted) / 20%);
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.attribution-main {
  min-width: 0;
}

.attribution-title {
  display: flex;
  gap: 7px;
  align-items: baseline;
}

.attribution-title strong {
  overflow: hidden;
  font-size: 12px;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attribution-title span {
  flex: none;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.attribution-sub {
  margin-top: 3px;
  overflow: hidden;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attribution-stats {
  display: flex;
  gap: 14px;
  align-items: center;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.attribution-stats b {
  font-size: 12px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.attribution-rate {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  text-align: right;
}

.attribution-bar {
  height: 4px;
  overflow: hidden;
  background: hsl(var(--muted) / 55%);
  border-radius: 99px;
}

.attribution-bar i {
  display: block;
  height: 100%;
  background: hsl(var(--primary));
  border-radius: inherit;
}

@media (max-width: 1100px) {
  .attribution-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .attribution-rate {
    text-align: left;
  }
}
</style>
