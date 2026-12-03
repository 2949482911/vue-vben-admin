<script lang="ts" setup name="TencentProductDrawer">
// 腾讯商品库选择抽屉：参照巨量投放商品配置的交互
// - 全部相同：所有账户共用同一批商品，计划按顺序循环
// - 按账户分配：每个账户单独选择，账户内计划循环
import type { TencentProductCatalogItem, TencentProductItem } from "#/api/models";
import type {
  AccountInfo,
  ProductData,
  ProductSelection
} from "#/views/marketing/creation/creation";

import { computed, nextTick, ref, watch } from "vue";

import { useVbenDrawer } from "@vben/common-ui";

import {
  Checkbox,
  Empty,
  Input,
  List,
  message,
  Radio,
  RadioGroup,
  Select,
  Spin,
  Tag
} from "ant-design-vue";

import { tencentAdvertisementApi } from "#/api/core";
import LabelList from "#/components/label-list/LabelList.vue";
import { RuleMethod } from "#/views/marketing/creation/creation_enums";

const { accountInfo } = defineProps<{
  accountInfo: AccountInfo[];
}>();

const emit = defineEmits(["update:product"]);

const METHOD_OPTIONS = [
  {
    desc: "所有账户共用同一批商品，计划按顺序循环使用",
    label: "全部相同",
    value: RuleMethod.ALL
  },
  {
    desc: "每个账户单独选择商品，账户内计划循环使用",
    label: "按账户分配",
    value: RuleMethod.ACCOUNT
  }
];

/** 「全部相同」的数据统一挂在 0 键下 */
const ALL_KEY = "0";

const method = ref<RuleMethod>(RuleMethod.ALL);
const allSelection = ref<ProductSelection>();
const accountSelections = ref<Map<string, ProductSelection>>(new Map());
const currentAccountId = ref("");
const drawerOpen = ref(false);

const catalogs = ref<Array<TencentProductCatalogItem>>([]);
const currentCatalogId = ref("");
const products = ref<Array<TencentProductItem>>([]);
const productSearch = ref("");
const loadingCatalogs = ref(false);
const loadingProducts = ref(false);

const accountIds = computed(() =>
  accountInfo.map((account) => account.localAdvertiserId).filter(Boolean)
);

/** 当前查询使用的账户：按账户分配只查当前账户，全部相同查所有账户取交集 */
const contextAdvertiserIds = computed(() =>
  method.value === RuleMethod.ACCOUNT
    ? currentAccountId.value
      ? [currentAccountId.value]
      : []
    : accountIds.value
);

const currentAccount = computed(() =>
  accountInfo.find(
    (account) => account.localAdvertiserId === currentAccountId.value
  )
);

const catalogOptions = computed(() =>
  catalogs.value.map((item) => ({
    label: item.product_catalog_name || String(item.product_catalog_id),
    value: String(item.product_catalog_id)
  }))
);

/** 当前分配方式 / 账户下保存的选择 */
const activeSelection = computed(() => {
  if (method.value === RuleMethod.ACCOUNT) {
    return accountSelections.value.get(currentAccountId.value);
  }
  return allSelection.value;
});

/** 只有商品库与当前下拉一致时才展示勾选，避免切换账户瞬间把旧库商品带进来 */
const activeProducts = computed(() => {
  const selection = activeSelection.value;
  if (!selection || !currentCatalogId.value) {
    return [];
  }
  return selection.productCatalogId === currentCatalogId.value
    ? selection.products
    : [];
});

const selectedKeys = computed(
  () => new Set(activeProducts.value.map((product) => product.product_outer_id))
);

const filteredProducts = computed(() => {
  const keyword = productSearch.value.trim().toLowerCase();
  if (!keyword) {
    return products.value;
  }
  return products.value.filter(
    (product) =>
      product.product_name?.toLowerCase().includes(keyword) ||
      product.product_short_name?.toLowerCase().includes(keyword) ||
      product.product_outer_id?.toLowerCase().includes(keyword)
  );
});

const allSelected = computed(
  () =>
    filteredProducts.value.length > 0 &&
    filteredProducts.value.every((product) =>
      selectedKeys.value.has(product.product_outer_id)
    )
);

const someSelected = computed(() =>
  filteredProducts.value.some((product) =>
    selectedKeys.value.has(product.product_outer_id)
  )
);

/** 计划按顺序循环取商品，固定展示 6 行作为分配效果预览 */
const previewPlans = computed(() => {
  const list = activeProducts.value;
  if (list.length === 0) {
    return [];
  }
  return Array.from({ length: 6 }, (_, index) => ({
    name: `计划 ${String(index + 1).padStart(2, "0")}`,
    product: list[index % list.length]!
  }));
});

function isSelected(product: TencentProductItem) {
  return selectedKeys.value.has(product.product_outer_id);
}

function productName(product: TencentProductItem) {
  return (
    product.product_name ||
    product.product_short_name ||
    `商品 ${product.product_outer_id}`
  );
}

/**
 * 统一写回当前上下文的选择
 * 空列表直接删掉，避免留下 "选中了商品库但没有商品" 的脏数据
 */
function setSelection(selection: ProductSelection | undefined) {
  const normalized =
    selection && selection.products.length > 0 ? selection : undefined;
  if (method.value === RuleMethod.ACCOUNT) {
    if (!currentAccountId.value) {
      return;
    }
    const next = new Map(accountSelections.value);
    if (normalized) {
      next.set(currentAccountId.value, normalized);
    } else {
      next.delete(currentAccountId.value);
    }
    accountSelections.value = next;
    return;
  }
  allSelection.value = normalized;
}

function toggleProduct(product: TencentProductItem) {
  if (!currentCatalogId.value) {
    return;
  }
  const list = [...activeProducts.value];
  const index = list.findIndex(
    (item) => item.product_outer_id === product.product_outer_id
  );
  if (index >= 0) {
    list.splice(index, 1);
  } else {
    list.push(product);
  }
  setSelection({
    productCatalogId: currentCatalogId.value,
    products: list
  });
}

function handleProductClick(product: TencentProductItem) {
  toggleProduct(product);
}

function handleSelectAll(event: { target: { checked: boolean } }) {
  if (!currentCatalogId.value) {
    return;
  }
  const checked = event.target.checked;
  const current = [...activeProducts.value];
  if (checked) {
    const map = new Map(
      current.map((product) => [product.product_outer_id, product])
    );
    filteredProducts.value.forEach((product) => {
      map.set(product.product_outer_id, product);
    });
    setSelection({
      productCatalogId: currentCatalogId.value,
      products: [...map.values()]
    });
    return;
  }
  const removeKeys = new Set(
    filteredProducts.value.map((product) => product.product_outer_id)
  );
  const rest = current.filter(
    (product) => !removeKeys.has(product.product_outer_id)
  );
  setSelection(
    rest.length > 0
      ? { productCatalogId: currentCatalogId.value, products: rest }
      : undefined
  );
}

function configuredCount(accountId: string) {
  return accountSelections.value.get(accountId)?.products.length ?? 0;
}

/** 把已保存但当前接口没返回的商品补进列表，否则回显时看不到已选项 */
function mergeSelectedProducts() {
  const selection = activeSelection.value;
  if (
    !selection?.products.length ||
    selection.productCatalogId !== currentCatalogId.value
  ) {
    return;
  }
  const map = new Map<string, TencentProductItem>();
  products.value.forEach((product) => {
    map.set(product.product_outer_id, product);
  });
  selection.products.forEach((product) => {
    map.set(product.product_outer_id, product);
  });
  products.value = [...map.values()];
}

async function loadProducts() {
  const advertiserIds = contextAdvertiserIds.value;
  if (!currentCatalogId.value || advertiserIds.length === 0) {
    products.value = [];
    return;
  }
  loadingProducts.value = true;
  try {
    products.value =
      (await tencentAdvertisementApi.fetchProductItems({
        advertiserId: advertiserIds,
        productCatalogId: Number(currentCatalogId.value)
      })) || [];
    mergeSelectedProducts();
  } catch (error: any) {
    products.value = [];
    message.error(error?.message || "获取商品失败");
  } finally {
    loadingProducts.value = false;
  }
}

async function loadCatalogs() {
  const advertiserIds = contextAdvertiserIds.value;
  if (advertiserIds.length === 0) {
    catalogs.value = [];
    currentCatalogId.value = "";
    products.value = [];
    return;
  }
  loadingCatalogs.value = true;
  try {
    catalogs.value =
      (await tencentAdvertisementApi.fetchProductCatalogs({ advertiserId: advertiserIds })) ||
      [];
    const savedCatalogId = activeSelection.value?.productCatalogId;
    const target = [savedCatalogId, currentCatalogId.value].find(
      (id) =>
        !!id &&
        catalogs.value.some((item) => String(item.product_catalog_id) === id)
    );
    currentCatalogId.value =
      target ??
      (catalogs.value.length === 1
        ? String(catalogs.value[0]!.product_catalog_id)
        : "");
    await loadProducts();
  } catch (error: any) {
    catalogs.value = [];
    currentCatalogId.value = "";
    products.value = [];
    message.error(error?.message || "获取商品库失败");
  } finally {
    loadingCatalogs.value = false;
  }
}

/** 切换商品库：旧商品不属于新库，直接清掉，避免把旧选择带过去 */
async function handleCatalogChange(value: unknown) {
  currentCatalogId.value = value ? String(value) : "";
  productSearch.value = "";
  const selection = activeSelection.value;
  if (selection && selection.productCatalogId !== currentCatalogId.value) {
    setSelection(undefined);
  }
  await loadProducts();
}

async function handleAccountChange(accountId: string) {
  if (accountId === currentAccountId.value) {
    return;
  }
  currentAccountId.value = accountId;
  productSearch.value = "";
  await loadCatalogs();
  await nextTick();
}

watch(method, async () => {
  if (!drawerOpen.value) {
    return;
  }
  if (method.value === RuleMethod.ACCOUNT && !currentAccountId.value) {
    currentAccountId.value = accountIds.value[0] ?? "";
  }
  productSearch.value = "";
  await loadCatalogs();
});

function normalizeSelection(
  selection: ProductSelection | undefined
): ProductSelection | undefined {
  if (!selection?.products?.length) {
    return undefined;
  }
  return {
    productCatalogId: selection.productCatalogId
      ? String(selection.productCatalogId)
      : "",
    products: [...selection.products]
  };
}

const [Drawer, drawerApi] = useVbenDrawer({
  class: "w-[75%]",
  closeOnPressEscape: true,
  onCancel() {
    drawerApi.close();
  },
  async onConfirm() {
    const data = new Map<string, ProductSelection>();

    if (method.value === RuleMethod.ALL) {
      const selection = allSelection.value;
      if (!selection?.productCatalogId || selection.products.length === 0) {
        await message.warning("请选择投放商品（先选商品库）");
        return;
      }
      data.set(ALL_KEY, selection);
    } else {
      const unconfigured = accountInfo.filter(
        (account) =>
          !accountSelections.value.get(account.localAdvertiserId)
            ?.products.length
      );
      if (unconfigured.length > 0) {
        await message.warning(
          `请为账户 [${unconfigured.map((account) => account.advertiserName).join("、")}] 选择商品`
        );
        return;
      }
      accountInfo.forEach((account) => {
        const selection = accountSelections.value.get(
          account.localAdvertiserId
        );
        if (selection?.products.length) {
          data.set(account.localAdvertiserId, selection);
        }
      });
    }

    emit("update:product", {
      config: { method: method.value },
      data
    });
    await drawerApi.close();
  },
  async onOpenChange(isOpen) {
    if (!isOpen) {
      drawerOpen.value = false;
      return;
    }
    drawerOpen.value = false;
    const config = drawerApi.getData() as ProductData | undefined;
    const rawData = config?.data;
    const source =
      rawData instanceof Map
        ? rawData
        : new Map(
            Object.entries(
              (rawData ?? {}) as Record<string, ProductSelection>
            )
          );

    method.value =
      config?.config?.method === RuleMethod.ACCOUNT
        ? RuleMethod.ACCOUNT
        : RuleMethod.ALL;

    allSelection.value = normalizeSelection(source.get(ALL_KEY));
    accountSelections.value = new Map();
    const savedAccounts = new Map<string, ProductSelection>();
    source.forEach((selection, key) => {
      const normalized = normalizeSelection(selection);
      if (key !== ALL_KEY && normalized) {
        savedAccounts.set(key, normalized);
      }
    });
    accountSelections.value = savedAccounts;

    currentAccountId.value =
      method.value === RuleMethod.ACCOUNT
        ? accountIds.value[0] ?? ""
        : "";
    currentCatalogId.value = "";
    productSearch.value = "";
    await nextTick();
    await loadCatalogs();
    drawerOpen.value = true;
  }
});
</script>

<template>
  <Drawer title="选择商品">
    <div class="product-drawer">
      <div class="mode-block">
        <div class="block-title">
          <span>分配方式</span>
          <span class="muted">切换方式只改变分配规则，已选商品会保留</span>
        </div>
        <RadioGroup v-model:value="method" class="mode-grid">
          <Radio
            v-for="option in METHOD_OPTIONS"
            :key="option.value"
            :value="option.value"
            class="mode-card"
          >
            <span class="mode-name">{{ option.label }}</span>
            <span class="mode-desc">{{ option.desc }}</span>
          </Radio>
        </RadioGroup>
      </div>

      <div class="content-row">
        <aside v-if="method === RuleMethod.ACCOUNT" class="account-list">
          <div class="account-head">
            <span>媒体账户</span>
            <span class="muted">
              已配置
              {{
                accountInfo.filter((account) =>
                  configuredCount(account.localAdvertiserId)
                ).length
              }}
              / {{ accountInfo.length }}
            </span>
          </div>
          <div
            v-for="account in accountInfo"
            :key="account.localAdvertiserId"
            class="account-item"
            :class="{
              active: currentAccountId === account.localAdvertiserId
            }"
            @click="handleAccountChange(account.localAdvertiserId)"
          >
            <div class="account-name" :title="account.advertiserName">
              {{ account.advertiserName }}
            </div>
            <div class="account-id">ID {{ account.localAdvertiserId }}</div>
            <div class="account-meta">
              <Tag
                :color="
                  configuredCount(account.localAdvertiserId) > 0
                    ? 'blue'
                    : 'default'
                "
              >
                {{
                  configuredCount(account.localAdvertiserId) > 0
                    ? `已选 ${configuredCount(account.localAdvertiserId)} 个`
                    : "未配置"
                }}
              </Tag>
            </div>
          </div>
        </aside>

        <div class="picker">
          <div class="picker-toolbar">
            <span class="field-label">商品库</span>
            <Select
              :loading="loadingCatalogs"
              :options="catalogOptions"
              :value="currentCatalogId"
              allow-clear
              placeholder="请选择商品库"
              style="width: 260px"
              :not-found-content="
                loadingCatalogs ? undefined : '暂无可用的商品库'
              "
              @change="handleCatalogChange"
            />
            <Input
              v-model:value="productSearch"
              allow-clear
              placeholder="搜索商品名称 / ID"
              style="width: 220px; margin-left: auto"
            />
          </div>

          <div class="product-pick-wrap">
            <div class="pick-head">
              <span class="muted">
                共 {{ filteredProducts.length }} 个商品
              </span>
              <Checkbox
                :checked="allSelected"
                :disabled="filteredProducts.length === 0"
                :indeterminate="someSelected && !allSelected"
                @change="handleSelectAll"
              >
                全选当前
              </Checkbox>
            </div>

            <Spin :spinning="loadingProducts">
              <List
                v-if="filteredProducts.length"
                class="product-pick-list"
                :data-source="filteredProducts"
                :split="false"
                size="small"
              >
                <template #renderItem="{ item }">
                  <List.Item
                    :key="item.product_outer_id"
                    class="product-pick-item"
                    :class="{
                      'is-selected': isSelected(item)
                    }"
                    @click="handleProductClick(item)"
                  >
                    <span class="pick-control">
                      <Checkbox :checked="isSelected(item)" />
                    </span>

                    <div class="product-image placeholder">
                      {{ (productName(item) || "商")[0] }}
                    </div>

                    <div class="product-pick-info">
                      <div class="product-name" :title="productName(item)">
                        {{ productName(item) }}
                      </div>
                      <div class="product-sub">
                        ID {{ item.product_outer_id }}
                        <template v-if="item.brand_name">
                          · {{ item.brand_name }}
                        </template>
                        <template
                          v-else-if="item.first_category_name"
                        >
                          · {{ item.first_category_name }}
                        </template>
                      </div>
                    </div>

                    <div class="product-meta">
                      <span
                        v-if="item.product_select_score"
                        class="muted"
                      >
                        爆量分 {{ item.product_select_score }}
                      </span>
                      <Tag :color="isSelected(item) ? 'blue' : 'default'">
                        {{ isSelected(item) ? "已选" : "可选" }}
                      </Tag>
                    </div>
                  </List.Item>
                </template>
              </List>

              <Empty
                v-else
                :image="Empty.PRESENTED_IMAGE_SIMPLE"
                :description="
                  currentCatalogId
                    ? '没有匹配的商品'
                    : '请选择商品库或调整搜索条件'
                "
              />
            </Spin>
          </div>

          <div class="selected-block">
            <div class="selected-head">
              <span>
                {{
                  method === RuleMethod.ACCOUNT
                    ? `${currentAccount?.advertiserName || "当前账户"}已选商品`
                    : "已选商品"
                }}
              </span>
              <span class="muted">按勾选顺序参与分配</span>
            </div>
            <div v-if="activeProducts.length > 0" class="selected-labels">
              <LabelList
                :labels="activeProducts.map((item) => productName(item))"
              />
            </div>
            <div v-else class="selected-empty">请至少选择 1 个商品</div>
          </div>
        </div>

        <aside class="side-panel">
          <div class="side-card">
            <div class="side-title">
              <span>计划分配预览</span>
              <span class="muted">{{ previewPlans.length }} 个计划</span>
            </div>
            <div v-if="previewPlans.length > 0" class="preview-list">
              <div
                v-for="plan in previewPlans"
                :key="plan.name"
                class="preview-row"
              >
                <span>{{ plan.name }}</span>
                <span class="product-pill">
                  {{ productName(plan.product) }}
                </span>
              </div>
            </div>
            <div v-else class="selected-empty">
              选择商品后展示分配预览
            </div>
            <div class="hint">
              {{
                method === RuleMethod.ACCOUNT
                  ? "当前账户下的计划按顺序循环使用该账户已选商品。"
                  : "所有账户的计划按顺序循环使用已选商品；商品不足时从头循环。"
              }}
            </div>
          </div>

          <div class="side-card rule-card">
            <div class="side-title">分配规则</div>
            <div class="rule-line">
              <span>全部相同</span>
              <span>全账户共享，计划循环</span>
            </div>
            <div class="rule-line">
              <span>按账户分配</span>
              <span>每账户必选，账户内循环</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
$font-base: 14px;
$font-sm: 12px;

.product-drawer {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  font-size: $font-base;
}

.mode-block {
  flex: none;
  padding-bottom: 14px;
  border-bottom: 1px solid hsl(var(--border));
}

.block-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  color: hsl(var(--foreground));
}

.muted {
  color: hsl(var(--muted-foreground));
  font-size: $font-sm;
}

.mode-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.mode-grid :deep(.ant-radio-wrapper) {
  align-items: flex-start;
  margin: 0;
  padding: 12px 14px;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  transition: all 0.18s ease;
}

.mode-grid :deep(.ant-radio-wrapper:hover) {
  border-color: hsl(var(--primary) / 45%);
}

.mode-grid :deep(.ant-radio-wrapper-checked) {
  border-color: hsl(var(--primary));
  background: hsl(var(--primary) / 12%);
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
  color: hsl(var(--muted-foreground));
  font-size: $font-sm;
  line-height: 1.45;
}

.content-row {
  display: flex;
  flex: 1;
  min-height: 0;
  padding-top: 14px;
}

.account-list {
  flex: none;
  width: 210px;
  padding-right: 14px;
  margin-right: 14px;
  overflow-y: auto;
  border-right: 1px solid hsl(var(--border));
}

.account-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  color: hsl(var(--foreground) / 72%);
  font-size: $font-base;
  font-weight: 400;
}

.account-item {
  padding: 10px 11px;
  margin-bottom: 8px;
  cursor: pointer;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  transition: all 0.16s ease;
}

.account-item:hover {
  border-color: hsl(var(--primary) / 45%);
}

.account-item.active {
  background: hsl(var(--primary) / 12%);
  border-color: hsl(var(--primary));
}

.account-name {
  max-width: 190px;
  overflow: hidden;
  color: hsl(var(--foreground) / 72%);
  font-weight: 400;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-id {
  margin-top: 2px;
  color: hsl(var(--muted-foreground));
  font-size: $font-sm;
}

.account-meta {
  margin-top: 7px;
}

.picker {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.picker-toolbar {
  display: flex;
  flex: none;
  gap: 10px;
  align-items: center;
  margin-bottom: 10px;
}

.field-label {
  white-space: nowrap;
}

.product-pick-wrap {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.pick-head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.product-pick-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding-right: 4px;
  overflow-y: auto;
}

.product-pick-wrap :deep(.ant-spin-nested-loading) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.product-pick-wrap :deep(.ant-spin-container) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.product-pick-list :deep(.ant-list-items) {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.product-pick-item {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 14px;
  cursor: pointer;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  transition: all 0.16s ease;
}

.product-pick-item:hover {
  border-color: hsl(var(--primary) / 45%);
}

.product-pick-item.is-selected {
  background: hsl(var(--primary) / 8%);
  border-color: hsl(var(--primary));
}

.pick-control {
  display: flex;
  flex: none;
  pointer-events: none;
}

.product-pick-info {
  flex: 1;
  min-width: 0;
}

.product-image {
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 8px;
  object-fit: cover;
}

.product-image.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  color: hsl(var(--primary-foreground));
  background: linear-gradient(
    145deg,
    hsl(var(--primary)),
    hsl(var(--primary) / 55%)
  );
}

.product-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.product-sub {
  margin-top: 2px;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.product-meta {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 6px;
  align-items: flex-end;
}

.selected-block {
  flex: none;
  padding: 10px 12px;
  margin-top: 10px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.selected-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-weight: 400;
  color: hsl(var(--foreground) / 72%);
}

.selected-labels {
  max-width: 100%;
}

.selected-empty {
  font-size: $font-base;
  color: hsl(var(--muted-foreground));
}

.side-panel {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 12px;
  width: 286px;
  margin-left: 16px;
  overflow-y: auto;
}

.side-card {
  padding: 13px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.side-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 9px;
}

.hint {
  padding: 8px 9px;
  margin-top: 10px;
  font-size: $font-sm;
  line-height: 1.55;
  color: hsl(var(--primary));
  background: hsl(var(--primary) / 10%);
  border: 1px solid hsl(var(--primary) / 28%);
  border-radius: 6px;
}

.preview-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.preview-row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 7px 8px;
  font-size: $font-base;
  background: hsl(var(--muted) / 55%);
  border: 1px solid hsl(var(--border));
  border-radius: 6px;
}

.product-pill {
  max-width: 160px;
  padding: 2px 7px;
  overflow: hidden;
  font-size: $font-sm;
  color: hsl(var(--primary));
  text-overflow: ellipsis;
  white-space: nowrap;
  background: hsl(var(--primary) / 12%);
  border: 1px solid hsl(var(--primary) / 30%);
  border-radius: 4px;
}

.rule-card {
  background: hsl(var(--card));
}

.rule-line {
  display: flex;
  justify-content: space-between;
  padding: 5px 0;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
  border-bottom: 1px dashed hsl(var(--border));
}

.rule-line:last-child {
  border-bottom: 0;
}
</style>
