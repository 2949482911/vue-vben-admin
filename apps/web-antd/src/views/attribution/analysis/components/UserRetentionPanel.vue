<script lang="ts" setup name="UserRetentionPanel">
import type { UserRetentionInsight } from '#/api/models/attribution_analysis';

import { computed } from 'vue';

import { Empty, Tag } from 'ant-design-vue';

const props = defineProps<{
  retention?: null | UserRetentionInsight;
}>();

const DEFAULT_WINDOWS = [1, 2, 3, 4, 5, 6, 7, 14, 30, 180, 365];

const windows = computed(() => {
  const configured = props.retention?.windows?.filter((item) => Number.isFinite(item));
  return configured?.length ? configured : DEFAULT_WINDOWS;
});

const summaries = computed(() =>
  windows.value.map((window) => {
    const item = props.retention?.summary?.find(
      (summary) => Number(summary.window) === window,
    );
    return {
      cohortUsers: item?.cohortUsers ?? 0,
      insufficientData: item?.insufficientData ?? item?.rate === null,
      rate: item?.rate ?? null,
      retainedUsers: item?.retainedUsers ?? 0,
      window,
    };
  }),
);

const cohorts = computed(() => props.retention?.cohorts || []);

function rateText(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(2)}%` : '—';
}

function rateNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function cellFor(cohort: (typeof cohorts.value)[number], window: number) {
  return cohort.windows?.[String(window)];
}
</script>

<template>
  <div v-if="retention" class="retention-panel">
    <div class="retention-summary">
      <div
        v-for="(item, index) in summaries"
        :key="item.window"
        :class="['retention-window', `tint-${index % 4}`]"
      >
        <div class="retention-window-head">
          <span>{{ item.window }} 日留存</span>
          <Tag v-if="item.insufficientData" color="default">数据不足</Tag>
        </div>
        <strong>{{ item.insufficientData ? '—' : rateText(item.rate) }}</strong>
        <div class="retention-window-meta">
          回访 {{ item.retainedUsers }} / 队列 {{ item.cohortUsers }}
        </div>
        <div class="retention-window-bar">
          <i
            :style="{ width: `${Math.min(rateNumber(item.rate), 100)}%` }"
          ></i>
        </div>
      </div>
    </div>

    <div v-if="cohorts.length" class="cohort-block">
      <div class="cohort-head">
        <strong>留存队列</strong>
        <span>按首次访问日期分组，列值为回访留存率</span>
      </div>
      <div class="cohort-scroll">
        <table class="cohort-table">
          <thead>
            <tr>
              <th class="cohort-first">首次访问</th>
              <th>队列用户</th>
              <th v-for="window in windows" :key="window">
                D{{ window }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="cohort in cohorts" :key="cohort.cohortDate">
              <td class="cohort-first">{{ cohort.cohortDate }}</td>
              <td>{{ cohort.cohortUsers }}</td>
              <td
                v-for="window in windows"
                :key="window"
                :class="{
                  insufficient: cellFor(cohort, window)?.insufficientData,
                }"
              >
                {{
                  cellFor(cohort, window)?.insufficientData
                    ? '数据不足'
                    : rateText(cellFor(cohort, window)?.rate)
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <Empty
      v-else
      :image-style="{ height: '48px' }"
      description="暂无可计算的留存队列"
    />
  </div>
  <Empty v-else description="留存洞察待接入" />
</template>

<style scoped lang="scss">
.retention-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.retention-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.retention-window {
  padding: 11px 13px;
  background: linear-gradient(
    135deg,
    hsl(var(--tint) / 9%),
    hsl(var(--card)) 70%
  );
  border: 1px solid hsl(var(--tint) / 20%);
  border-radius: 10px;
}

.retention-window.tint-0 {
  --tint: 152 57% 36%;
}

.retention-window.tint-1 {
  --tint: 221 83% 53%;
}

.retention-window.tint-2 {
  --tint: 262 83% 58%;
}

.retention-window.tint-3 {
  --tint: 32 95% 44%;
}

.retention-window-head {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.retention-window strong {
  display: block;
  margin-top: 4px;
  font-size: 21px;
  font-weight: 650;
  color: hsl(var(--foreground));
}

.retention-window-meta {
  margin-top: 2px;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.retention-window-bar {
  height: 3px;
  margin-top: 7px;
  overflow: hidden;
  background: hsl(var(--muted) / 55%);
  border-radius: 99px;
}

.retention-window-bar i {
  display: block;
  height: 100%;
  background: hsl(var(--tint));
  border-radius: inherit;
}

.cohort-block {
  display: flex;
  flex-direction: column;
  min-height: 0;
  gap: 8px;
}

.cohort-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  font-size: 11px;
}

.cohort-head span {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.cohort-scroll {
  max-height: 300px;
  overflow: auto;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.cohort-table {
  width: 100%;
  font-size: 10.5px;
  border-collapse: separate;
  border-spacing: 0;
}

.cohort-table th,
.cohort-table td {
  min-width: 76px;
  padding: 8px 10px;
  text-align: right;
  white-space: nowrap;
  border-bottom: 1px solid hsl(var(--border));
}

.cohort-table th {
  position: sticky;
  top: 0;
  z-index: 2;
  font-weight: 600;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 55%);
}

.cohort-table td {
  color: hsl(var(--foreground));
  background: hsl(var(--card));
}

.cohort-table tr:last-child td {
  border-bottom: 0;
}

.cohort-table .cohort-first {
  position: sticky;
  left: 0;
  z-index: 1;
  min-width: 100px;
  color: hsl(var(--foreground));
  text-align: left;
  background: hsl(var(--card));
}

.cohort-table th.cohort-first {
  z-index: 3;
  background: hsl(var(--muted) / 55%);
}

.cohort-table td.insufficient {
  color: hsl(var(--muted-foreground));
}
</style>
