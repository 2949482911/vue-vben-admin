<script lang="ts" setup name="AnalysisCompareCards">
import type { AnalysisCompareItem } from '#/api/models/attribution_analysis';

import { Tag } from 'ant-design-vue';

defineProps<{
  items: AnalysisCompareItem[];
}>();

function isRateMetric(item: AnalysisCompareItem) {
  return item.currentRate !== null && item.currentRate !== undefined;
}

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  if (Number.isFinite(number)) {
    return number.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  }
  return String(value);
}

function formatChange(value: unknown, rateMetric = false) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  const sign = number > 0 ? '+' : '';
  return `${sign}${number.toFixed(2)}${rateMetric ? 'pp' : '%'}`;
}

function formatPValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return number < 0.001 ? '<0.001' : number.toFixed(3);
}

function confidenceText(item: AnalysisCompareItem) {
  const confidence = Number(item.confidence ?? 0.95) * 100;
  return `${Number.isFinite(confidence) ? confidence.toFixed(0) : 95}% CI`;
}

function ciText(item: AnalysisCompareItem) {
  if (item.ciLow === null || item.ciLow === undefined) {
    return '置信区间待接入';
  }
  const suffix = isRateMetric(item) ? 'pp' : '%';
  return `${confidenceText(item)} ${formatValue(item.ciLow)}~${formatValue(item.ciHigh)}${suffix}`;
}

function significanceMeta(item: AnalysisCompareItem) {
  if (item.significanceStatus === 'NOT_SUPPORTED') {
    return {
      color: 'default',
      label: '当前指标方法不支持显著性',
      tone: 'neutral',
    };
  }
  if (item.significance === 'SIGNIFICANT_UP') {
    return { color: 'green', label: '显著提升', tone: 'up' };
  }
  if (item.significance === 'SIGNIFICANT_DOWN') {
    return { color: 'red', label: '显著下降', tone: 'down' };
  }
  if (item.significance === 'NOT_SIGNIFICANT') {
    return { color: 'default', label: '波动范围', tone: 'neutral' };
  }
  return {
    color: 'default',
    label: '显著性待接入',
    tone: 'neutral',
  };
}
</script>

<template>
  <div class="compare-metric-grid">
    <div
      v-for="(item, index) in items"
      :key="item.metricKey"
      :class="['compare-metric-card', `tint-${index % 4}`]"
    >
      <div class="compare-name" :title="item.metricName">
        {{ item.metricName || item.metricKey }}
      </div>
      <template v-if="isRateMetric(item)">
        <div class="compare-current">
          {{ formatValue(item.currentRate) }}%
        </div>
        <div class="compare-baseline">
          基线 {{ formatValue(item.baselineRate) }}% ·
          <span
            :class="(Number(item.changeRate) || 0) >= 0 ? 'up' : 'down'"
          >
            {{ formatChange(item.changeRate, true) }}
          </span>
        </div>
        <div class="compare-sub">
          用户数 {{ formatValue(item.current) }} → {{ formatValue(item.baseline) }}
        </div>
      </template>
      <template v-else>
        <div class="compare-current">{{ formatValue(item.current) }}</div>
        <div class="compare-baseline">
          基线 {{ formatValue(item.baseline) }} ·
          <span
            :class="(Number(item.changeRate) || 0) >= 0 ? 'up' : 'down'"
          >
            {{ formatChange(item.changeRate) }}
          </span>
        </div>
      </template>
      <div class="compare-ci">{{ ciText(item) }}</div>
      <div class="compare-foot">
        <Tag :color="significanceMeta(item).color">
          {{ significanceMeta(item).label }}
        </Tag>
        <span v-if="item.pValue !== null && item.pValue !== undefined">
          p={{ formatPValue(item.pValue) }}
        </span>
        <span
          v-if="item.sampleSize !== null && item.sampleSize !== undefined"
        >
          n={{ item.sampleSize }}/{{ item.baselineSampleSize ?? '—' }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.compare-metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
}

.compare-metric-card {
  padding: 12px 14px;
  background: linear-gradient(
    135deg,
    hsl(var(--tint) / 8%),
    hsl(var(--card)) 68%
  );
  border: 1px solid hsl(var(--tint) / 20%);
  border-radius: 10px;
  box-shadow: 0 1px 2px rgb(16 24 40 / 3%);
}

.compare-metric-card.tint-0 {
  --tint: 152 57% 36%;
}

.compare-metric-card.tint-1 {
  --tint: 221 83% 53%;
}

.compare-metric-card.tint-2 {
  --tint: 262 83% 58%;
}

.compare-metric-card.tint-3 {
  --tint: 32 95% 44%;
}

.compare-name {
  overflow: hidden;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compare-current {
  margin-top: 4px;
  font-size: 19px;
  font-weight: 650;
  color: hsl(var(--foreground));
}

.compare-baseline,
.compare-sub {
  margin-top: 2px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.compare-baseline .up {
  color: hsl(var(--primary));
  font-weight: 600;
}

.compare-baseline .down {
  color: hsl(var(--destructive));
  font-weight: 600;
}

.compare-ci {
  margin: 5px 0;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.compare-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}
</style>
