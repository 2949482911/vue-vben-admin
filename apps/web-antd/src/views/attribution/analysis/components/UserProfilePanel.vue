<script lang="ts" setup name="UserProfilePanel">
import type {
  UserIdentityCoverage,
  UserProfileCompleteness,
  UserProfileInsight,
} from '#/api/models/attribution_analysis';

import { Empty, Progress } from 'ant-design-vue';

defineProps<{
  identityCoverage?: UserIdentityCoverage[];
  profile?: null | UserProfileInsight;
  profileCompleteness?: UserProfileCompleteness[];
}>();

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '未知';
  return String(value);
}

function clamp(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.min(Math.max(number, 0), 100);
}

function completeFields(list?: UserProfileCompleteness[]) {
  return (list || []).filter((item) => Number(item.rate) > 0);
}
</script>

<template>
  <div class="profile-panel">
    <div class="profile-top">
      <section class="profile-block">
        <div class="profile-block-head">
          <strong>身份覆盖</strong>
          <span>同一 user_uid 下的身份类型</span>
        </div>
        <div v-if="identityCoverage?.length" class="progress-list">
          <div
            v-for="item in identityCoverage"
            :key="item.identityType"
            class="progress-row"
          >
            <span class="progress-label">{{ item.identityType }}</span>
            <Progress
              :percent="clamp(item.rate)"
              :show-info="false"
              size="small"
              :stroke-color="'hsl(var(--primary))'"
              :trail-color="'hsl(var(--muted) / 55%)'"
            />
            <span class="progress-value">
              {{ item.userCount }} · {{ item.rate }}%
            </span>
          </div>
        </div>
        <Empty v-else :image-style="{ height: '38px' }" description="暂无身份数据" />
      </section>

      <section class="profile-block">
        <div class="profile-block-head">
          <strong>画像完整度</strong>
          <span>用户属性非空覆盖</span>
        </div>
        <div v-if="completeFields(profileCompleteness).length" class="progress-list">
          <div
            v-for="item in completeFields(profileCompleteness)"
            :key="item.field"
            class="progress-row"
          >
            <span class="progress-label">{{ item.displayName }}</span>
            <Progress
              :percent="clamp(item.rate)"
              :show-info="false"
              size="small"
              :stroke-color="'hsl(var(--primary))'"
              :trail-color="'hsl(var(--muted) / 55%)'"
            />
            <span class="progress-value">
              {{ item.coveredUserCount }} · {{ item.rate }}%
            </span>
          </div>
        </div>
        <Empty
          v-else
          :image-style="{ height: '38px' }"
          description="暂无画像属性覆盖"
        />
      </section>
    </div>

    <div v-if="profile?.fields?.length" class="distribution-grid">
      <section
        v-for="field in profile.fields"
        :key="field.field"
        class="distribution-card"
      >
        <div class="distribution-head">
          <strong>{{ field.displayName || field.field }}</strong>
          <span>覆盖 {{ field.coverage ?? 0 }}%</span>
        </div>
        <div v-if="field.values?.length" class="distribution-list">
          <div
            v-for="item in field.values.slice(0, 8)"
            :key="`${field.field}-${formatValue(item.value)}`"
            class="distribution-row"
          >
            <span class="distribution-label" :title="formatValue(item.value)">
              {{ formatValue(item.value) }}
            </span>
            <div class="distribution-bar">
              <i :style="{ width: `${clamp(item.rate)}%` }"></i>
            </div>
            <span class="distribution-value">
              {{ item.userCount }} · {{ item.rate ?? 0 }}%
            </span>
          </div>
        </div>
        <Empty
          v-else
          :image-style="{ height: '30px' }"
          description="该字段暂无分布数据"
        />
      </section>
    </div>
    <Empty
      v-else
      :image-style="{ height: '48px' }"
      description="在左侧选择画像属性后展示人群分布"
    />
  </div>
</template>

<style scoped lang="scss">
.profile-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.profile-top {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.profile-block {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.profile-block-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 11px;
}

.profile-block-head span {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.progress-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 190px;
  overflow-y: auto;
}

.progress-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) 90px;
  gap: 8px;
  align-items: center;
}

.progress-label {
  overflow: hidden;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.progress-value {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
  text-align: right;
}

.distribution-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 10px;
}

.distribution-card {
  min-width: 0;
  padding: 10px 12px;
  background: hsl(var(--muted) / 20%);
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.distribution-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 11px;
}

.distribution-head span {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.distribution-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: 220px;
  overflow-y: auto;
}

.distribution-row {
  display: grid;
  grid-template-columns: 90px minmax(0, 1fr) 72px;
  gap: 8px;
  align-items: center;
}

.distribution-label {
  overflow: hidden;
  font-size: 10px;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.distribution-bar {
  height: 4px;
  overflow: hidden;
  background: hsl(var(--muted) / 60%);
  border-radius: 99px;
}

.distribution-bar i {
  display: block;
  height: 100%;
  background: hsl(var(--primary));
  border-radius: inherit;
}

.distribution-value {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
  text-align: right;
}

@media (max-width: 1100px) {
  .profile-top {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
