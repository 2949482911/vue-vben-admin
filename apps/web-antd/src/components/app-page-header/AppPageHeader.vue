<script setup lang="ts" name="AppPageHeader">
withDefaults(
  defineProps<{
    description?: string;
    title: string;
  }>(),
  { description: '' },
);
</script>

<template>
  <header class="app-page-header">
    <div class="app-page-header__main">
      <div class="app-page-header__title-row">
        <h2 class="app-page-header__title">{{ title }}</h2>
        <slot name="tags"></slot>
      </div>
      <p v-if="description" class="app-page-header__desc">{{ description }}</p>
      <slot name="meta"></slot>
    </div>
    <div v-if="$slots.actions" class="app-page-header__actions">
      <slot name="actions"></slot>
    </div>
  </header>
</template>

<style scoped lang="scss">
.app-page-header {
  display: flex;
  flex: none;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
}

.app-page-header__main {
  min-width: 0;
}

.app-page-header__title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.app-page-header__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.35;
  color: hsl(var(--foreground));
}

.app-page-header__desc {
  max-width: 920px;
  margin: 4px 0 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: hsl(var(--muted-foreground));
}

.app-page-header__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

@media (max-width: 720px) {
  .app-page-header {
    flex-direction: column;
  }

  .app-page-header__actions {
    justify-content: flex-start;
  }
}
</style>
