<script lang="ts" setup name="AttributionKpiCards">
import type { AttributionResultSummary } from '#/api/models/attribution';

import { computed } from 'vue';

import { Card } from 'ant-design-vue';

const props = withDefaults(
  defineProps<{
    summary?: AttributionResultSummary | null;
  }>(),
  {
    summary: null,
  },
);

const percent = (value?: number) => `${(value ?? 0).toFixed(1)}%`;

const money = (value?: number) =>
  `¥${Number(value ?? 0).toLocaleString('zh-CN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  })}`;

const items = computed(() => [
  {
    label: '事件数',
    sub: '筛选范围内事件',
    value: Number(props.summary?.eventCount ?? 0).toLocaleString('zh-CN'),
  },
  {
    label: '归因数',
    sub: '完成归因的事件',
    value: Number(props.summary?.attributedCount ?? 0).toLocaleString('zh-CN'),
  },
  {
    label: '匹配率',
    sub: 'ID / IP 匹配成功率',
    value: percent(props.summary?.matchRate),
  },
  {
    label: '归因金额',
    sub: '事件 value 汇总',
    value: money(props.summary?.eventValue),
  },
  {
    label: '回传成功率',
    sub: 'MVP 单次尝试',
    value: percent(props.summary?.callbackSuccessRate),
  },
]);
</script>

<template>
  <div class="kpi-grid">
    <Card
      v-for="item in items"
      :key="item.label"
      class="kpi-card"
      :bordered="false"
    >
      <div class="kpi-label">{{ item.label }}</div>
      <div class="kpi-value">{{ item.value }}</div>
      <div class="kpi-sub">{{ item.sub }}</div>
    </Card>
  </div>
</template>

<style scoped lang="scss">
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.kpi-card {
  border: 1px solid hsl(var(--border));
  border-radius: 8px;

  :deep(.ant-card-body) {
    padding: 14px 16px;
  }
}

.kpi-label {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.kpi-value {
  margin-top: 6px;
  font-size: 22px;
  font-weight: 600;
}

.kpi-sub {
  margin-top: 4px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

@media (max-width: 1100px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
