<script lang="ts" setup name="CallbackTemplateDetail">
import type { AttributionCallbackTemplateItem } from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { Empty, Tag } from 'ant-design-vue';

import {
  describeRatio,
  getCallbackContentLabel,
  getMediaColor,
  getMediaLabel,
  getOperatorLabel,
  SYSTEM_FIELDS,
  USER_FIELDS,
} from '../callback_config/constants';

const template = ref<AttributionCallbackTemplateItem>(
  {} as AttributionCallbackTemplateItem,
);

const [Drawer, drawerApi] = useVbenDrawer({
  onOpenChange(isOpen: boolean) {
    if (isOpen) {
      template.value = (drawerApi.getData() ||
        {}) as AttributionCallbackTemplateItem;
    }
  },
});

const title = computed(() => template.value.name || '回传模板详情');

function fieldLabel(field?: string) {
  if (!field) return '—';
  const found = [...SYSTEM_FIELDS, ...USER_FIELDS].find(
    (item) => item.field === field,
  );
  return found?.label || field;
}

function filterValue(filter: Record<string, any>) {
  if (!filter || filter.value === null || filter.value === undefined) {
    return '';
  }
  const value = Array.isArray(filter.value)
    ? filter.value.join(', ')
    : filter.value;
  if (filter.operator === 'BETWEEN') {
    return `${value} ~ ${filter.value2 ?? ''}`;
  }
  return String(value);
}
</script>

<template>
  <Drawer :title="title" class="w-[760px]">
    <div class="template-detail">
      <div class="template-hero">
        <div class="flex flex-wrap items-center gap-2">
          <span class="template-hero-name">{{ template.name }}</span>
          <Tag v-if="template.builtIn" color="blue">系统预置</Tag>
          <Tag v-else color="default">自定义</Tag>
          <Tag :color="getMediaColor(template.mediaType)">
            {{ getMediaLabel(template.mediaType) }}
          </Tag>
        </div>
        <div class="template-hero-meta">
          版本 v{{ template.version }} ·
          {{ template.productName || '未标注投放产品' }} ·
          {{ template.eventMappings?.length ?? 0 }} 组事件映射
        </div>
        <div v-if="template.remark" class="template-hero-remark">
          {{ template.remark }}
        </div>
      </div>

      <div class="template-section">
        <div class="template-section-title">回传内容</div>
        <div class="template-kv">
          <span>回传内容</span>
          {{ getCallbackContentLabel(template.callbackContent) }}
        </div>
        <div class="template-kv">
          <span>默认比例</span>
          {{ describeRatio(template.defaultRatio) }}
        </div>
      </div>

      <div class="template-section">
        <div class="template-section-title">
          事件映射（{{ template.eventMappings?.length ?? 0 }}）
        </div>
        <Empty
          v-if="!template.eventMappings?.length"
          :image-style="{ height: '40px' }"
          description="未配置事件映射"
        />
        <div v-else class="mapping-list">
          <div
            v-for="mapping in template.eventMappings"
            :key="mapping.eventName"
            class="mapping-row"
          >
            <Tag color="blue">系统事件</Tag>
            <code>{{ mapping.eventName }}</code>
            <span>{{ mapping.eventDisplayName }}</span>
            <em>→</em>
            <Tag color="green">媒体事件</Tag>
            <b>{{ mapping.mediaEventName || mapping.mediaEventType }}</b>
            <span class="mapping-code">{{ mapping.mediaEventType }}</span>
          </div>
        </div>
      </div>

      <div class="template-section">
        <div class="template-section-title">
          条件组（{{ template.conditions?.length ?? 0 }}）
        </div>
        <Empty
          v-if="!template.conditions?.length"
          :image-style="{ height: '40px' }"
          description="未配置条件组，全部按默认比例回传"
        />
        <div
          v-for="(group, index) in template.conditions"
          :key="index"
          class="template-group"
        >
          <div class="template-group-header">
            <span class="font-medium">{{ group.name || `条件${index + 1}` }}</span>
            <Tag :color="group.enabled === false ? 'default' : 'green'">
              {{ group.enabled === false ? '停用' : '启用' }}
            </Tag>
            <Tag>{{ group.logic === 'OR' ? 'OR 任一' : 'AND 全部' }}</Tag>
            <span class="template-group-ratio">
              {{ describeRatio(group.ratio) }}
            </span>
          </div>
          <div class="template-group-filters">
            <div
              v-for="(filter, filterIndex) in group.filters"
              :key="filterIndex"
              class="template-filter"
            >
              <span>{{ fieldLabel(filter.field) }}</span>
              <em>{{ getOperatorLabel(filter.operator) }}</em>
              <b v-if="filterValue(filter)">{{ filterValue(filter) }}</b>
              <small v-if="filter.windowHours">
                · 点击后 {{ filter.windowHours }} 小时内
              </small>
            </div>
          </div>
          <div v-if="group.remark" class="template-group-remark">
            {{ group.remark }}
          </div>
        </div>
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.template-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.template-hero {
  padding: 16px;
  background: linear-gradient(
    135deg,
    hsl(var(--primary) / 8%),
    hsl(var(--card))
  );
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.template-hero-name {
  font-size: 16px;
  font-weight: 600;
}

.template-hero-meta {
  margin-top: 8px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.template-hero-remark {
  margin-top: 8px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.template-section {
  padding: 14px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.template-section-title {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
}

.template-kv {
  display: flex;
  gap: 12px;
  padding: 3px 0;
  font-size: 13px;
}

.template-kv span {
  width: 88px;
  color: hsl(var(--muted-foreground));
}

.mapping-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mapping-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 8px 10px;
  font-size: 12px;
  background: hsl(var(--muted) / 35%);
  border-radius: 7px;
}

.mapping-row code {
  font-size: 11px;
}

.mapping-row em {
  font-style: normal;
  color: hsl(var(--muted-foreground));
}

.mapping-row b {
  font-weight: 500;
}

.mapping-code {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.template-group {
  padding: 10px 12px;
  margin-bottom: 8px;
  background: hsl(var(--muted) / 35%);
  border-radius: 8px;
}

.template-group:last-child {
  margin-bottom: 0;
}

.template-group-header {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 13px;
}

.template-group-ratio {
  margin-left: auto;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.template-group-filters {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 8px;
}

.template-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
  font-size: 12px;
}

.template-filter span {
  color: hsl(var(--foreground));
}

.template-filter em {
  font-style: normal;
  color: hsl(var(--muted-foreground));
}

.template-filter b {
  font-weight: 500;
  color: hsl(var(--primary));
}

.template-filter small {
  color: hsl(var(--muted-foreground));
}

.template-group-remark {
  margin-top: 6px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}
</style>
