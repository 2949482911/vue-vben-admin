<script lang="ts" setup name="SelectionPickerPanel">
/**
 * 创编资产选择面板（定向包 / 落地页 / 标题包共用）
 *
 * 交互参考抖音号配置：
 * - 顶部选择分配方式；
 * - 按账户分配时显示账户卡片；
 * - 左侧可用资产卡片列表，右侧已选列表；
 * - 不再使用表格。
 */
import type { AccountInfo } from "#/views/marketing/creation/creation";

import { computed, ref, watch } from "vue";

import {
  Button,
  Empty,
  Input,
  Radio,
  RadioGroup,
  Spin,
  Tag
} from "ant-design-vue";

export interface PickerModeOption {
  desc?: string;
  label: string;
  value: string;
}

const props = withDefaults(
  defineProps<{
    accounts?: AccountInfo[];
    configuredCount?: (accountId: string) => number;
    currentAccountId?: string;
    emptyText?: string;
    hasMore?: boolean;
    itemKey: (item: any) => string;
    itemSubtitle?: (item: any) => string;
    items: any[];
    itemTitle: (item: any) => string;
    loading?: boolean;
    mode: string;
    modeOptions: PickerModeOption[];
    searchPlaceholder?: string;
    searchText?: string;
    selected: any[];
    selectedTitle?: string;
    title?: string;
    total?: number;
  }>(),
  {
    accounts: () => [],
    configuredCount: () => 0,
    currentAccountId: "",
    emptyText: "暂无可选数据",
    hasMore: false,
    itemSubtitle: undefined,
    loading: false,
    searchPlaceholder: "搜索名称",
    searchText: "",
    selectedTitle: "已选",
    title: "可选项",
    total: 0
  }
);

const emit = defineEmits<{
  "loadMore": [];
  "remove": [item: any];
  "toggle": [item: any];
  "update:currentAccountId": [value: string];
  "update:mode": [value: string];
  "update:searchText": [value: string];
}>();

const selectedKeys = computed(
  () => new Set(props.selected.map((item) => props.itemKey(item)))
);

const keyword = ref(props.searchText);

watch(
  () => props.searchText,
  (value) => {
    keyword.value = value;
  }
);

const accountNameMap = computed(() => {
  const map = new Map<string, string>();
  props.accounts.forEach((account) => {
    map.set(account.localAdvertiserId, account.advertiserName);
  });
  return map;
});

function isSelected(item: any) {
  return selectedKeys.value.has(props.itemKey(item));
}

function subtitleOf(item: any) {
  return props.itemSubtitle?.(item) ?? "";
}

function accountLabel(accountId?: string) {
  if (!accountId) {
    return "";
  }
  return accountNameMap.value.get(accountId) ?? accountId;
}
</script>

<template>
  <div class="selection-picker">
    <div class="mode-block">
      <div class="block-title">
        <span>分配方式</span>
        <span class="muted">支持统一配置和按账户独立选择</span>
      </div>
      <RadioGroup
        :value="mode"
        class="mode-grid"
        @change="emit('update:mode', $event.target.value)"
      >
        <Radio
          v-for="option in modeOptions"
          :key="option.value"
          :value="option.value"
          class="mode-card"
        >
          <span class="mode-name">{{ option.label }}</span>
          <span v-if="option.desc" class="mode-desc">{{ option.desc }}</span>
        </Radio>
      </RadioGroup>
    </div>

    <div v-if="mode === 'account'" class="account-strip">
      <span class="strip-label">媒体账户</span>
      <div
        v-for="account in accounts"
        :key="account.localAdvertiserId"
        class="account-chip"
        :class="{ active: currentAccountId === account.localAdvertiserId }"
        @click="emit('update:currentAccountId', account.localAdvertiserId)"
      >
        <div class="account-main">
          <div class="account-name" :title="account.advertiserName">
            {{ account.advertiserName }}
          </div>
          <div class="account-id">ID {{ account.localAdvertiserId }}</div>
        </div>
        <Tag
          :color="
            configuredCount(account.localAdvertiserId) > 0 ? 'blue' : 'default'
          "
        >
          {{
            configuredCount(account.localAdvertiserId) > 0
              ? `${configuredCount(account.localAdvertiserId)} 个`
              : "未配置"
          }}
        </Tag>
      </div>
    </div>

    <div class="work-grid">
      <section class="pool-col">
        <div class="pool-head">
          <div class="pool-title-wrap">
            <span class="pool-title">{{ title }}</span>
            <small v-if="total > 0">共 {{ total }} 个</small>
          </div>
          <div class="pool-actions">
            <slot name="filters"></slot>
            <Input.Search
              v-model:value="keyword"
              allow-clear
              :placeholder="searchPlaceholder"
              style="width: 240px"
              @search="emit('update:searchText', keyword)"
            />
          </div>
        </div>
        <div class="item-list">
          <Spin :spinning="loading">
            <div
              v-for="item in items"
              :key="itemKey(item)"
              class="item-card"
              :class="{ selected: isSelected(item) }"
              @click="emit('toggle', item)"
            >
              <span class="checkbox"></span>
              <span class="item-avatar">
                {{ itemTitle(item).slice(0, 1) || "选" }}
              </span>
              <div class="item-main">
                <div class="item-name" :title="itemTitle(item)">
                  {{ itemTitle(item) }}
                </div>
                <div class="item-meta">
                  <span v-if="subtitleOf(item)" class="item-sub">
                    {{ subtitleOf(item) }}
                  </span>
                  <span v-if="item.platform" class="platform-tag">
                    {{ item.platform }}
                  </span>
                  <span v-if="item.accountId" class="item-sub">
                    {{ accountLabel(item.accountId) }}
                  </span>
                  <slot name="item-extra" :item="item"></slot>
                </div>
              </div>
            </div>
            <Empty
              v-if="!loading && items.length === 0"
              :image="Empty.PRESENTED_IMAGE_SIMPLE"
              :description="emptyText"
            />
            <div v-if="hasMore" class="load-more">
              <Button size="small" type="link" @click="emit('loadMore')">
                加载更多
              </Button>
            </div>
          </Spin>
        </div>
      </section>

      <aside class="selected-col">
        <div class="selected-head">
          <span class="selected-title">{{ selectedTitle }}</span>
          <small>{{ selected.length }} 个</small>
        </div>
        <div v-if="selected.length > 0" class="selected-list">
          <div
            v-for="(item, index) in selected"
            :key="itemKey(item)"
            class="selected-item"
          >
            <span class="selected-index">{{ index + 1 }}</span>
            <div class="selected-main">
              <div class="selected-name" :title="itemTitle(item)">
                {{ itemTitle(item) }}
              </div>
              <div v-if="subtitleOf(item)" class="selected-sub">
                {{ subtitleOf(item) }}
              </div>
              <slot name="selected-extra" :item="item"></slot>
            </div>
            <span class="remove" @click.stop="emit('remove', item)">×</span>
          </div>
        </div>
        <div v-else class="selected-empty">请在左侧勾选</div>
        <div class="selected-foot">
          {{
            mode === "account"
              ? "切换账户会保留各账户已选内容。"
              : "按勾选顺序参与分配。"
          }}
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped lang="scss">
$font-base: 14px;
$font-sm: 12px;

.selection-picker {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  font-size: $font-base;
}

.mode-block {
  flex: none;
  padding-bottom: 12px;
  border-bottom: 1px solid hsl(var(--border));
}

.block-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.muted {
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.mode-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.mode-grid:has(.mode-card:nth-child(2):last-child) {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.mode-grid :deep(.ant-radio-wrapper) {
  align-items: flex-start;
  margin: 0;
  padding: 11px 13px;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  transition: all 0.18s ease;
}

.mode-grid :deep(.ant-radio-wrapper:hover) {
  border-color: hsl(var(--primary) / 45%);
}

.mode-grid :deep(.ant-radio-wrapper-checked) {
  background: hsl(var(--primary) / 12%);
  border-color: hsl(var(--primary));
}

.mode-grid :deep(.ant-radio) {
  margin-top: 2px;
}

.mode-name {
  display: block;
  margin-bottom: 2px;
}

.mode-desc {
  display: block;
  font-size: $font-sm;
  line-height: 1.45;
  color: hsl(var(--muted-foreground));
}

.account-strip {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  padding: 10px 0;
  overflow-x: auto;
}

.strip-label {
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
  white-space: nowrap;
}

.account-chip {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  padding: 6px 10px;
  cursor: pointer;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 7px;
}

.account-chip.active {
  background: hsl(var(--primary) / 12%);
  border-color: hsl(var(--primary));
}

.account-main {
  min-width: 0;
}

.account-name {
  max-width: 220px;
  overflow: hidden;
  color: hsl(var(--foreground) / 72%);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-id {
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.work-grid {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) 290px;
  gap: 12px;
  min-height: 0;
  padding-top: 12px;
}

.pool-col,
.selected-col {
  min-height: 0;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.pool-col {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pool-head {
  display: flex;
  flex: none;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid hsl(var(--border));
}

.pool-title-wrap {
  display: flex;
  gap: 8px;
  align-items: baseline;
  min-width: 0;
}

.pool-title {
  font-weight: 500;
}

.pool-title-wrap small {
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.pool-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

.item-list {
  flex: 1;
  min-height: 0;
  padding: 9px;
  overflow-y: auto;
}

.item-card {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px;
  margin-bottom: 8px;
  cursor: pointer;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  transition: all 0.16s ease;
}

.item-card:hover {
  border-color: hsl(var(--primary) / 45%);
}

.item-card.selected {
  background: hsl(var(--primary) / 10%);
  border-color: hsl(var(--primary));
}

.checkbox {
  position: relative;
  flex: none;
  width: 15px;
  height: 15px;
  background: hsl(var(--card));
  border: 1.5px solid hsl(var(--border));
  border-radius: 3px;
}

.item-card.selected .checkbox {
  background: hsl(var(--primary));
  border-color: hsl(var(--primary));
}

.item-card.selected .checkbox::after {
  content: "✓";
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: $font-sm;
  color: hsl(var(--primary-foreground));
}

.item-avatar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  font-size: $font-base;
  color: hsl(var(--primary-foreground));
  background: linear-gradient(
    145deg,
    hsl(var(--primary)),
    hsl(var(--primary) / 55%)
  );
  border-radius: 8px;
}

.item-main {
  flex: 1;
  min-width: 0;
}

.item-name {
  overflow: hidden;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 3px;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.item-sub {
  max-width: 420px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.platform-tag {
  padding: 0 6px;
  color: hsl(var(--primary));
  background: hsl(var(--primary) / 10%);
  border-radius: 3px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 4px 0 8px;
}

.selected-col {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.selected-head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid hsl(var(--border));
}

.selected-title {
  font-weight: 500;
}

.selected-head small {
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.selected-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 7px;
  min-height: 0;
  padding: 9px;
  overflow-y: auto;
}

.selected-item {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px;
  background: hsl(var(--muted) / 55%);
  border: 1px solid hsl(var(--border));
  border-radius: 7px;
}

.selected-index {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  font-size: $font-sm;
  color: hsl(var(--primary-foreground));
  background: hsl(var(--primary));
  border-radius: 50%;
}

.selected-main {
  flex: 1;
  min-width: 0;
}

.selected-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selected-sub {
  overflow: hidden;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.remove {
  cursor: pointer;
  color: hsl(var(--primary) / 65%);
}

.selected-empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 20px;
  font-size: $font-base;
  color: hsl(var(--muted-foreground));
  text-align: center;
}

.selected-foot {
  flex: none;
  padding: 9px 11px;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
  border-top: 1px solid hsl(var(--border));
}

@media (max-width: 760px) {
  .work-grid {
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
  }

  .selected-col {
    min-height: 220px;
  }
}
</style>
