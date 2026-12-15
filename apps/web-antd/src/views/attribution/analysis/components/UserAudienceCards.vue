<script lang="ts" setup name="UserAudienceCards">
import type {
  UserActivityInsight,
  UserValueInsight,
} from '#/api/models/attribution_analysis';

import { computed } from 'vue';

import { Empty } from 'ant-design-vue';

const props = defineProps<{
  activity?: null | UserActivityInsight;
  summary?: Record<string, any>;
  value?: null | UserValueInsight;
}>();

function numberValue(value: unknown) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function formatNumber(value: unknown) {
  const number = numberValue(value);
  if (number === null) return '—';
  return number.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function formatRate(value: unknown) {
  const number = numberValue(value);
  if (number === null) return '—';
  return `${number.toFixed(2)}%`;
}

function rateOf(count: unknown, total: unknown) {
  const numerator = numberValue(count);
  const denominator = numberValue(total);
  if (numerator === null || !denominator) return null;
  // 事件表活跃用户可能尚未回写 user_profile，超过画像用户数时不做伪比例。
  if (numerator > denominator) return null;
  return (numerator / denominator) * 100;
}

const totalUsers = computed(
  () => numberValue(props.summary?.user_count) ?? props.activity?.activeUserCount ?? null,
);

const audienceCards = computed(() => {
  const highTier = props.value?.tiers?.find((item) => item.key === 'HIGH');
  const items = [
    {
      count:
        props.activity?.activeUserCount ??
        props.summary?.active_user_count ??
        props.summary?.user_count,
      key: 'active',
      label: '活跃用户',
      tone: 0,
      hint: '事件表去重',
    },
    {
      count: props.activity?.newUserCount ?? props.summary?.new_user_count,
      key: 'new',
      label: '新增用户',
      tone: 1,
      hint: '首次访问在周期内',
    },
    {
      count:
        props.activity?.returningUserCount ??
        props.summary?.returning_user_count,
      key: 'returning',
      label: '回流用户',
      tone: 2,
      hint: '周期前已访问',
    },
    {
      count: props.activity?.silentUserCount,
      key: 'silent',
      label: '沉默用户',
      tone: 1,
      hint: '周期内无事件',
    },
    {
      count: props.value?.payerCount ?? props.summary?.payer_count,
      key: 'payer',
      label: '付费用户',
      tone: 3,
      hint: '周期内产生付费',
    },
    {
      count: highTier?.userCount ?? props.summary?.high_value_user_count,
      key: 'high-value',
      label: '高价值用户',
      tone: 0,
      hint: '达到高价值门槛',
    },
  ];
  return items.map((item) => ({
    ...item,
    rate:
      item.key === 'payer'
        ? props.value?.payingRate ?? rateOf(item.count, totalUsers.value)
        : rateOf(item.count, totalUsers.value),
  }));
});

const valueCards = computed(() => [
  {
    key: 'arpu',
    label: 'ARPU',
    value: props.value?.arpu ?? props.summary?.arpu,
  },
  {
    key: 'arppu',
    label: 'ARPPU',
    value: props.value?.arppu ?? props.summary?.arppu,
  },
  {
    key: 'total',
    label: '付费总额',
    value: props.value?.totalAmount ?? props.summary?.total_amount,
  },
  {
    key: 'active-days',
    label: '人均活跃天数',
    value:
      props.activity?.avgActiveDays ?? props.summary?.avg_active_days,
  },
]);

const hasAudience = computed(() => audienceCards.value.some((item) => numberValue(item.count) !== null));

const profileLag = computed(() => {
  const active = numberValue(props.activity?.activeUserCount);
  const total = numberValue(totalUsers.value);
  return active !== null && total !== null && active > total;
});

const activityTiers = computed(() => props.value?.activityTiers || []);
const valueTiers = computed(() => props.value?.tiers || []);
const valueNote = computed(() => {
  if (props.value?.configured === false) {
    return '未配置付费口径，不计算付费指标';
  }
  const payerCount = numberValue(props.value?.payerCount);
  if (payerCount !== null && payerCount === 0) {
    return '已配置付费口径，当前范围无付费用户';
  }
  return '金额单位与付费金额属性一致';
});
</script>

<template>
  <div class="audience-section">
    <div v-if="hasAudience" class="audience-grid">
      <div
        v-for="item in audienceCards"
        :key="item.key"
        :class="['audience-card', `tint-${item.tone}`]"
      >
        <span class="audience-label">{{ item.label }}</span>
        <strong>{{ formatNumber(item.count) }}</strong>
        <div class="audience-meta">
          <span>{{ item.hint }}</span>
          <span>{{ formatRate(item.rate) }}</span>
        </div>
        <div class="audience-bar">
          <i
            :style="{ width: `${Math.min(Math.max(Number(item.rate) || 0, 0), 100)}%` }"
          ></i>
        </div>
      </div>
    </div>
    <Empty
      v-else
      :image-style="{ height: '46px' }"
      description="暂无人群规模数据，请确认后端已返回 activity/value"
    />
    <div v-if="profileLag" class="audience-note">
      活跃用户按事件表去重，当前多于画像用户数 {{ formatNumber(totalUsers) }}，比例暂不计算。
    </div>

    <div class="value-strip">
      <div v-for="item in valueCards" :key="item.key" class="value-strip-item">
        <span>{{ item.label }}</span>
        <strong>{{ formatNumber(item.value) }}</strong>
      </div>
      <div class="value-strip-note">
        {{ valueNote }}
      </div>
    </div>

    <div class="tier-grid">
      <section class="tier-card">
        <div class="tier-head">
          <strong>活跃分层</strong>
          <span>按周期活跃天数</span>
        </div>
        <div v-if="activityTiers.length" class="tier-list">
          <div v-for="item in activityTiers" :key="item.key" class="tier-row">
            <span class="tier-label">{{ item.label }}</span>
            <div class="tier-bar">
              <i :style="{ width: `${Math.min(Number(item.rate) || 0, 100)}%` }"></i>
            </div>
            <span class="tier-value">{{ item.userCount }} · {{ formatRate(item.rate) }}</span>
          </div>
        </div>
        <Empty v-else :image-style="{ height: '28px' }" description="暂无活跃分层" />
      </section>

      <section class="tier-card">
        <div class="tier-head">
          <strong>价值分层</strong>
          <span>按付费金额门槛</span>
        </div>
        <div v-if="valueTiers.length" class="tier-list">
          <div v-for="item in valueTiers" :key="item.key" class="tier-row">
            <span class="tier-label">{{ item.label }}</span>
            <div class="tier-bar">
              <i :style="{ width: `${Math.min(Number(item.rate) || 0, 100)}%` }"></i>
            </div>
            <span class="tier-value">{{ item.userCount }} · {{ formatRate(item.rate) }}</span>
          </div>
        </div>
        <Empty
          v-else
          :image-style="{ height: '28px' }"
          description="未配置付费口径或无付费分层"
        />
      </section>
    </div>
  </div>
</template>

<style scoped lang="scss">
.audience-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.audience-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.audience-card {
  padding: 11px 13px;
  background: linear-gradient(
    135deg,
    hsl(var(--tint) / 9%),
    hsl(var(--card)) 70%
  );
  border: 1px solid hsl(var(--tint) / 20%);
  border-radius: 10px;
}

.audience-card.tint-0 {
  --tint: 152 57% 36%;
}

.audience-card.tint-1 {
  --tint: 221 83% 53%;
}

.audience-card.tint-2 {
  --tint: 262 83% 58%;
}

.audience-card.tint-3 {
  --tint: 32 95% 44%;
}

.audience-label {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.audience-card strong {
  display: block;
  margin-top: 3px;
  font-size: 22px;
  font-weight: 650;
  color: hsl(var(--foreground));
}

.audience-meta {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: space-between;
  margin-top: 3px;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.audience-bar {
  height: 3px;
  margin-top: 7px;
  overflow: hidden;
  background: hsl(var(--muted) / 55%);
  border-radius: 99px;
}

.audience-bar i {
  display: block;
  height: 100%;
  background: hsl(var(--tint));
  border-radius: inherit;
}

.audience-note {
  padding: 7px 10px;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 25%);
  border-radius: 7px;
}

.value-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 9px 11px;
  background: hsl(var(--muted) / 25%);
  border-radius: 9px;
}

.value-strip-item {
  display: flex;
  gap: 5px;
  align-items: baseline;
  padding-right: 10px;
  border-right: 1px solid hsl(var(--border));
}

.value-strip-item span {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.value-strip-item strong {
  font-size: 13px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.value-strip-note {
  margin-left: auto;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.tier-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.tier-card {
  padding: 9px 11px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.tier-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 7px;
  font-size: 10.5px;
}

.tier-head span {
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.tier-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tier-row {
  display: grid;
  grid-template-columns: 66px minmax(0, 1fr) 70px;
  gap: 8px;
  align-items: center;
}

.tier-label {
  overflow: hidden;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tier-bar {
  height: 4px;
  overflow: hidden;
  background: hsl(var(--muted) / 55%);
  border-radius: 99px;
}

.tier-bar i {
  display: block;
  height: 100%;
  background: hsl(var(--primary));
  border-radius: inherit;
}

.tier-value {
  font-size: 9px;
  color: hsl(var(--muted-foreground));
  text-align: right;
}

@media (max-width: 900px) {
  .tier-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
