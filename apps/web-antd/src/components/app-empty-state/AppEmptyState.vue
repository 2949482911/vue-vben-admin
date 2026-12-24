<script setup lang="ts" name="AppEmptyState">
import { Empty } from 'ant-design-vue';

withDefaults(
  defineProps<{
    description?: string;
    imageHeight?: string;
  }>(),
  {
    description: '暂无数据',
    imageHeight: '48px',
  },
);
</script>

<template>
  <div class="app-empty-state">
    <Empty
      :image-style="{ height: imageHeight }"
      :description="description"
    />
    <div v-if="$slots.default" class="app-empty-state__extra">
      <slot></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.app-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 0;
}

.app-empty-state__extra {
  width: 100%;
  max-width: 680px;
  margin-top: 8px;
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
  text-align: center;
}
</style>
