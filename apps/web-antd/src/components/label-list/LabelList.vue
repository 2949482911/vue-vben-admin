<script setup lang="ts" name="LabelList">
import { computed } from 'vue';

import { Card, Popover, Tag, Typography } from 'ant-design-vue';

import { getLabelColor } from '#/views/marketing/account/label/constants';

const props = withDefaults(
  defineProps<{
    emptyText?: string;
    labels?: string[];
    maxCount?: number;
  }>(),
  {
    emptyText: '—',
    labels: () => [],
    maxCount: 1,
  },
);

const normalized = computed(() => (props.labels ?? []).filter(Boolean));
const visible = computed(() =>
  normalized.value.slice(0, Math.max(1, props.maxCount)),
);
const hiddenCount = computed(() =>
  Math.max(0, normalized.value.length - visible.value.length),
);
</script>

<template>
  <span v-if="!normalized.length" class="label-list-empty">
    <Typography.Text type="secondary" class="text-xs">
      {{ emptyText }}
    </Typography.Text>
  </span>

  <Popover
    v-else-if="hiddenCount > 0"
    placement="right"
    trigger="hover"
    :mouse-enter-delay="0.15"
  >
    <template #content>
      <Card
        size="small"
        :bordered="false"
        class="label-list-card"
        :title="`全部标签（${normalized.length}）`"
      >
        <div class="label-list-all">
          <Tag
            v-for="name in normalized"
            :key="name"
            :bordered="false"
            :color="getLabelColor(name)"
          >
            {{ name }}
          </Tag>
        </div>
      </Card>
    </template>

    <span class="label-list-trigger">
      <Tag
        v-for="name in visible"
        :key="name"
        class="label-list-tag"
        :bordered="false"
        :color="getLabelColor(name)"
        :title="name"
      >
        {{ name }}
      </Tag>
      <Tag class="label-list-more" :bordered="false">+{{ hiddenCount }}</Tag>
    </span>
  </Popover>

  <span v-else class="label-list-trigger">
    <Tag
      v-for="name in visible"
      :key="name"
      class="label-list-tag"
      :bordered="false"
      :color="getLabelColor(name)"
      :title="name"
    >
      {{ name }}
    </Tag>
  </span>
</template>

<style scoped>
.label-list-trigger {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  max-width: 100%;
}

.label-list-tag {
  max-width: 160px;
  margin-inline-end: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.label-list-more {
  margin-inline-end: 0;
}

.label-list-all {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  max-height: 240px;
  width: 200px;
  overflow-y: auto;
}

.label-list-all :deep(.ant-tag) {
  margin-inline-end: 0;
}

.label-list-card {
  width: 224px;
}

.label-list-card :deep(.ant-card-head) {
  min-height: 36px;
  padding: 0 12px;
  font-size: 13px;
}

.label-list-card :deep(.ant-card-body) {
  padding: 10px 12px;
}
</style>
