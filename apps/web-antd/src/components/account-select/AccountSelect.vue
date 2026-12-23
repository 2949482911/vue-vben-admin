<script setup lang="ts" name="AccountSelect">
import type { AdvertiserItem } from '#/api/models/marketing';

import { computed, onMounted, ref, watch } from 'vue';

import { Select, Spin, Typography } from 'ant-design-vue';

import { advertiserApi } from '#/api/core';

interface AccountOption {
  label: string;
  name: string;
  value: string;
}

const props = withDefaults(
  defineProps<{
    autoLoad?: boolean;
    disabled?: boolean;
    maxTagCount?: 'responsive' | number;
    multiple?: boolean;
    pageSize?: number;
    placeholder?: string;
    platform?: string;
    projectId?: string;
  }>(),
  {
    autoLoad: true,
    disabled: false,
    maxTagCount: 1,
    multiple: true,
    pageSize: 20,
    placeholder: '请选择账户',
    platform: 'bytedance',
    projectId: undefined,
  },
);

const value = defineModel<string | string[] | undefined>('value', {
  default: undefined,
});

const isMultiple = computed(() => props.multiple !== false);

const selectedIds = computed<string[]>(() => {
  if (Array.isArray(value.value)) return value.value;
  return value.value ? [String(value.value)] : [];
});

const selectValue = computed<string | string[] | undefined>({
  get: () =>
    isMultiple.value ? selectedIds.value : selectedIds.value[0],
  set: (next) => {
    if (isMultiple.value) {
      value.value = Array.isArray(next) ? next : next ? [String(next)] : [];
      return;
    }
    const nextValue = Array.isArray(next) ? next[0] : next;
    value.value = nextValue ? String(nextValue) : undefined;
  },
});

const options = ref<AccountOption[]>([]);
const selectedLabels = ref(new Map<string, AccountOption>());
const loading = ref(false);
const loadingMore = ref(false);
const keyword = ref('');
const page = ref(1);
const hasMore = ref(true);
const loaded = ref(false);

let requestSeq = 0;

const displayOptions = computed(() => {
  const map = new Map(options.value.map((item) => [item.value, item]));
  // 外部回显的 ID 尚未出现在已加载分页时，用缓存名称或 ID 占位
  for (const id of selectedIds.value) {
    if (!map.has(id)) {
      map.set(id, selectedLabels.value.get(id) ?? { label: id, name: id, value: id });
    }
  }
  return [...map.values()];
});

function accountLabel(item: AdvertiserItem) {
  const name = item.advertiserName || item.advertiserId;
  return {
    label: `${name}（${item.advertiserId}）`,
    name,
    value: String(item.advertiserId),
  };
}

async function fetchPage(pageNum: number, search: string) {
  const res: any = await advertiserApi.fetchAdvertiserList({
    page: pageNum,
    pageSize: props.pageSize,
    platform: props.platform,
    projectId: props.projectId || undefined,
    advertiserName: search || undefined,
  } as any);
  const items: AdvertiserItem[] = res?.items ?? [];
  return {
    items: items.map(accountLabel),
    total: Number(res?.total ?? items.length),
  };
}

function mergeOptions(current: AccountOption[], incoming: AccountOption[]) {
  const map = new Map(current.map((item) => [item.value, item]));
  for (const item of incoming) {
    map.set(item.value, item);
  }
  return [...map.values()];
}

async function ensureSelectedLabels() {
  const selected = selectedIds.value;
  if (!selected.length) {
    return;
  }
  const existing = new Set(options.value.map((item) => item.value));
  const missing = selected
    .filter((id) => !existing.has(id) && !selectedLabels.value.has(id))
    .slice(0, 20);
  if (!missing.length) {
    return;
  }
  const fetched = await Promise.all(
    missing.map(async (id) => {
      try {
        const res: any = await advertiserApi.fetchAdvertiserList({
          page: 1,
          pageSize: 1,
          platform: props.platform,
          advertiserId: id,
        } as any);
        const item: AdvertiserItem | undefined = res?.items?.[0];
        return item ? accountLabel(item) : null;
      } catch {
        return null;
      }
    }),
  );
  const cache = new Map(selectedLabels.value);
  for (const item of fetched) {
    if (item) {
      cache.set(item.value, item);
    }
  }
  selectedLabels.value = cache;
}

async function loadFirst() {
  const seq = ++requestSeq;
  loading.value = true;
  try {
    const res = await fetchPage(1, keyword.value);
    if (seq !== requestSeq) {
      return;
    }
    options.value = res.items;
    page.value = 1;
    hasMore.value = res.items.length < res.total;
    loaded.value = true;
    await ensureSelectedLabels();
  } catch {
    if (seq === requestSeq) {
      options.value = [];
      hasMore.value = false;
      loaded.value = true;
    }
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
    }
  }
}

async function loadMore() {
  if (!loaded.value || !hasMore.value || loading.value || loadingMore.value) {
    return;
  }
  loadingMore.value = true;
  const seq = requestSeq;
  try {
    const nextPage = page.value + 1;
    const res = await fetchPage(nextPage, keyword.value);
    if (seq !== requestSeq) {
      return;
    }
    options.value = mergeOptions(options.value, res.items);
    page.value = nextPage;
    hasMore.value = options.value.length < res.total;
  } catch {
    hasMore.value = false;
  } finally {
    loadingMore.value = false;
  }
}

let searchTimer: ReturnType<typeof setTimeout> | undefined;

function handleSearch(search: string) {
  keyword.value = search.trim();
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    void loadFirst();
  }, 300);
}

let scrollTimer: ReturnType<typeof setTimeout> | undefined;

function handlePopupScroll(event: Event) {
  if (scrollTimer) {
    return;
  }
  scrollTimer = setTimeout(() => {
    scrollTimer = undefined;
    const target = event.target as HTMLElement;
    if (target.scrollTop + target.clientHeight >= target.scrollHeight - 24) {
      void loadMore();
    }
  }, 150);
}

function handleFocus() {
  if (!loaded.value) {
    void loadFirst();
  }
}

watch(
  selectedIds,
  (next) => {
    const allowed = new Set(next);
    const cache = new Map(
      [...selectedLabels.value].filter(([id]) => allowed.has(id)),
    );
    selectedLabels.value = cache;
    void ensureSelectedLabels();
  },
  { deep: true },
);

watch(
  () => [props.platform, props.projectId],
  () => {
    value.value = isMultiple.value ? [] : undefined;
    options.value = [];
    loaded.value = false;
    hasMore.value = true;
    keyword.value = '';
    void loadFirst();
  },
);

onMounted(() => {
  if (props.autoLoad !== false) {
    void loadFirst();
  }
});

defineExpose({ refresh: loadFirst });
</script>

<template>
  <Select
    v-model:value="selectValue"
    allow-clear
    class="account-select"
    :disabled="disabled"
    :filter-option="false"
    :loading="loading"
    :max-tag-count="isMultiple ? maxTagCount : undefined"
    :mode="isMultiple ? 'multiple' : undefined"
    :options="displayOptions"
    :placeholder="placeholder"
    show-search
    @focus="handleFocus"
    @popup-scroll="handlePopupScroll"
    @search="handleSearch"
  >
    <template #option="option">
      <div class="account-select__option">
        <span class="account-select__name" :title="option.name">
          {{ option.name || option.label }}
        </span>
        <span class="account-select__id">{{ option.value }}</span>
      </div>
    </template>

    <template #dropdownRender="{ menuNode }">
      <div>
        <component :is="menuNode" />
        <div v-if="loadingMore" class="account-select__footer">
          <Spin size="small" />
        </div>
        <div
          v-else-if="loaded && !hasMore && options.length"
          class="account-select__footer"
        >
          <Typography.Text type="secondary" class="text-xs">
            没有更多账户
          </Typography.Text>
        </div>
      </div>
    </template>
  </Select>
</template>

<style scoped>
.account-select {
  width: 100%;
}

.account-select__option {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.35;
}

.account-select__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-select__id {
  color: hsl(var(--muted-foreground));
  font-size: 12px;
}

.account-select__footer {
  padding: 6px 0;
  text-align: center;
}
</style>
