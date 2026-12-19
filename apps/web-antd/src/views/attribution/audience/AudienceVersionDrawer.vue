<script lang="ts" setup name="AudienceVersionDrawer">
import type { AttributionAudienceVersionItem } from '#/api/models/attribution_audience';

import { ref, watch } from 'vue';

import { Drawer, Empty, Spin, Tag } from 'ant-design-vue';

import { attributionAudienceApi } from '#/api/core/attribution_audience';

const props = withDefaults(
  defineProps<{
    audienceId?: string;
    audienceName?: string;
    currentVersion?: null | number;
    open: boolean;
  }>(),
  { audienceId: '', audienceName: '', currentVersion: null },
);

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const loading = ref(false);
const versions = ref<AttributionAudienceVersionItem[]>([]);

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function ruleModeSummary(rule: any) {
  if (!rule) return '手动筛选';
  if (rule.mode === 'TEMPLATE' || rule.templateId) {
    return `模板：${rule.templateName || rule.templateId || '—'}`;
  }
  return '手动筛选';
}

function prettyRule(rule: unknown) {
  if (!rule) return '—';
  if (typeof rule === 'string') return rule;
  try {
    const text = JSON.stringify(rule);
    return text.length > 240 ? `${text.slice(0, 240)}…` : text;
  } catch {
    return String(rule);
  }
}

async function loadVersions() {
  if (!props.open || !props.audienceId) return;
  loading.value = true;
  versions.value = [];
  try {
    const response = await attributionAudienceApi.fetchAudienceVersions(
      props.audienceId,
    );
    versions.value = Array.isArray(response)
      ? response
      : ((response as any)?.items || []);
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.open, props.audienceId],
  () => {
    void loadVersions();
  },
  { immediate: true },
);
</script>

<template>
  <Drawer
    :open="open"
    :title="audienceName ? `${audienceName} · 版本历史` : '人群包版本历史'"
    :width="720"
    @close="emit('update:open', false)"
  >
    <Spin :spinning="loading">
      <div v-if="versions.length" class="version-list">
        <div v-for="item in versions" :key="String(item.id)" class="version-card">
          <div class="version-head">
            <div class="version-title">
              <strong>v{{ item.version ?? '—' }}</strong>
              <Tag
                v-if="item.version === currentVersion"
                color="green"
              >
                当前版本
              </Tag>
              <Tag v-else color="default">历史版本</Tag>
              <Tag
                v-if="item.status === 1"
                color="blue"
              >
                启用
              </Tag>
            </div>
            <span class="version-time">{{ prettyTime(item.createTime) }}</span>
          </div>
          <div class="version-meta">
            <span>覆盖人数 <b>{{ item.coverageCount ?? 0 }}</b></span>
            <span>规则模式 <b>{{ ruleModeSummary(item.rule) }}</b></span>
            <span>规则摘要 <b>{{ item.ruleSummary || '—' }}</b></span>
          </div>
          <div class="version-rule">
            <span>规则 JSON</span>
            <code :title="prettyRule(item.rule)">{{ prettyRule(item.rule) }}</code>
          </div>
        </div>
      </div>
      <Empty v-else-if="!loading" :image-style="{ height: '48px' }" description="暂无版本记录" />
    </Spin>
  </Drawer>
</template>

<style scoped lang="scss">
.version-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.version-card {
  padding: 11px 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
  background: hsl(var(--card));
}

.version-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.version-title {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.version-title strong {
  font-size: 13px;
  color: hsl(var(--foreground));
}

.version-time {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.version-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 7px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.version-meta b {
  color: hsl(var(--foreground));
  font-weight: 550;
}

.version-rule {
  padding: 7px 8px;
  margin-top: 8px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 30%);
  border-radius: 6px;
}

.version-rule code {
  display: block;
  margin-top: 3px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  line-height: 1.5;
  color: hsl(var(--foreground));
  word-break: break-all;
  white-space: pre-wrap;
}
</style>
