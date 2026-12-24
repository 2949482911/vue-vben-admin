<script setup lang="ts" name="AppFilterCard">
import { Card } from 'ant-design-vue';

withDefaults(
  defineProps<{
    description?: string;
    title?: string;
  }>(),
  { description: '', title: '' },
);
</script>

<template>
  <Card :bordered="false" class="app-filter-card">
    <div v-if="title || description || $slots.extra" class="app-filter-card__head">
      <div v-if="title || description">
        <strong v-if="title">{{ title }}</strong>
        <span v-if="description">{{ description }}</span>
      </div>
      <div v-if="$slots.extra" class="app-filter-card__extra">
        <slot name="extra"></slot>
      </div>
    </div>
    <slot></slot>
  </Card>
</template>

<style scoped lang="scss">
.app-filter-card {
  flex: none;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;

  :deep(.ant-card-body) {
    padding: 11px 13px;
  }
}

.app-filter-card__head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 9px;

  strong {
    font-size: 12px;
    color: hsl(var(--foreground));
  }

  span {
    margin-left: 6px;
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }
}

.app-filter-card__extra {
  display: flex;
  gap: 6px;
  align-items: center;
}
</style>
