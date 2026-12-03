<script lang="ts" setup name="GroupedFormShell">
/**
 * 分组表单外壳：左侧分组导航 + 右侧分组卡片
 *
 * 配合 vben FormGroupSchema 使用：
 * - 分组 schema 的 name 会渲染为 DOM id，导航按 id 滚动；
 * - 组内栅格、组卡片样式统一在这里维护，后续其他媒体可直接复用。
 */
import { computed, ref } from "vue";

export interface FormGroupNavItem {
  id: string;
  title: string;
}

const props = withDefaults(
  defineProps<{
    groups?: FormGroupNavItem[];
  }>(),
  {
    groups: () => []
  }
);

const activeId = ref(props.groups[0]?.id ?? "");

const navItems = computed(() =>
  props.groups.filter((group) => Boolean(group.id && group.title))
);

function jumpTo(group: FormGroupNavItem) {
  activeId.value = group.id;
  const target = document.getElementById(group.id);
  target?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "start"
  });
}
</script>

<template>
  <div
    class="grouped-form-layout"
    :class="{ 'has-nav': navItems.length > 0 }"
  >
    <nav v-if="navItems.length > 0" class="grouped-form-nav">
      <div class="grouped-form-nav-label">表单分组</div>
      <button
        v-for="item in navItems"
        :key="item.id"
        class="grouped-form-nav-item"
        :class="{ 'is-active': activeId === item.id }"
        :title="item.title"
        type="button"
        @click="jumpTo(item)"
      >
        {{ item.title }}
      </button>
    </nav>

    <div class="grouped-form-main">
      <slot></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.grouped-form-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.grouped-form-layout.has-nav {
  grid-template-columns: 148px minmax(0, 1fr);
}

.grouped-form-nav {
  position: sticky;
  top: 0;
  padding: 10px 8px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.grouped-form-nav-label {
  padding: 0 8px 6px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  letter-spacing: 0.04em;
}

.grouped-form-nav-item {
  display: flex;
  gap: 7px;
  align-items: center;
  width: 100%;
  min-height: 30px;
  padding: 4px 8px;
  overflow: hidden;
  font-size: 13px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
}

.grouped-form-nav-item::before {
  width: 6px;
  height: 6px;
  content: "";
  background: hsl(var(--border));
  border-radius: 50%;
}

.grouped-form-nav-item:hover {
  color: hsl(var(--foreground));
  background: hsl(var(--muted) / 60%);
}

.grouped-form-nav-item.is-active {
  color: hsl(var(--primary));
  background: hsl(var(--primary) / 10%);
}

.grouped-form-nav-item.is-active::before {
  background: hsl(var(--primary));
}

.grouped-form-main {
  min-width: 0;
}

/* 分组内统一单列展示，避免字段并排导致控件被挤压 */
.grouped-form-main :deep(.form-group [data-slot="form-item"]) {
  grid-column: 1 / -1;
}

/* 各媒体字段配置不统一，这里统一标签列宽并禁止换行 */
.grouped-form-main :deep([data-slot="form-label"]) {
  width: 128px !important;
  padding-right: 12px;
  white-space: nowrap;
}

/* 普通输入框 / Select 统一收窄；复杂组件通过 form-item-wide 保持整行 */
.grouped-form-main
  :deep([data-slot="form-item"]:not(.form-item-wide) > .flex-auto) {
  max-width: 400px;
}

.grouped-form-main :deep(.form-group) {
  margin-bottom: 12px;
  overflow: hidden;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.grouped-form-main :deep(.form-group:last-child) {
  margin-bottom: 0;
}

.grouped-form-main :deep(.form-group-header) {
  min-height: 38px;
  padding: 6px 12px;
  margin: 0 !important;
  background: hsl(var(--muted) / 45%);
  border-bottom: 1px solid hsl(var(--border));
  border-left: 3px solid hsl(var(--primary));
}

.grouped-form-main :deep(.form-group-title) {
  font-size: 13px;
  font-weight: 500;
}

.grouped-form-main :deep(.form-group-trigger) {
  width: 100%;
}

@media (max-width: 900px) {
  .grouped-form-layout.has-nav {
    grid-template-columns: minmax(0, 1fr);
  }

  .grouped-form-nav {
    display: none;
  }
}
</style>
