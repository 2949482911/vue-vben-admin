<script setup lang="ts" name="DpaProductAllocationDrawer">
import type {
  DpaProductAllocationConfig,
  DpaProductAllocationMethod,
} from './types';

/**
 * 巨量投放商品配置抽屉
 *
 * 商品选择与分配规则在同一个抽屉内完成：
 * - 统一配置：严格单选，所有账户/计划共用
 * - 分账户配置：每个账户多选，账户内计划循环使用
 * - 平均分配：全局多选，预览时按计划顺序循环铺开
 */
import type { BytedanceDpaProductAvailablesItem, BytedanceDpaProductListItem } from '#/api/models/bytedance';
import type { AccountInfo } from '#/views/marketing/creation/creation';

import { computed, nextTick, ref, watch } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { Checkbox, Empty, Input, List, message, Radio, RadioGroup, Select, Spin, Tag } from 'ant-design-vue';

import { bytedanceAdvertisementApi } from '#/api';
import LabelList from '#/components/label-list/LabelList.vue';

import { normalizeDpaProductConfig } from './types';

const props = defineProps<{
  accountInfo: AccountInfo[];
}>();

const emit = defineEmits<{
  'update:dpaProductConfig': [value: DpaProductAllocationConfig];
}>();

const MODE_OPTIONS: Array<{
  desc: string;
  label: string;
  value: DpaProductAllocationMethod;
}> = [
  {
    desc: '所有账户、所有计划共用同一个商品',
    label: '统一配置',
    value: 'ALL_SAME',
  },
  {
    desc: '每个账户可多选，账户下的计划循环使用',
    label: '分账户配置',
    value: 'PER_ACCOUNT',
  },
  {
    desc: '多选商品，生成预览时按计划平均分配',
    label: '平均分配',
    value: 'AVERAGE',
  },
];

const method = ref<DpaProductAllocationMethod>('ALL_SAME');
const allSameProducts = ref<BytedanceDpaProductListItem[]>([]);
const averageProducts = ref<BytedanceDpaProductListItem[]>([]);
const accountProducts = ref<Map<string, BytedanceDpaProductListItem[]>>(
  new Map(),
);
const currentAccountId = ref('');
const drawerOpen = ref(false);

const libraries = ref<BytedanceDpaProductAvailablesItem[]>([]);
const libraryId = ref<number | undefined>();
const products = ref<BytedanceDpaProductListItem[]>([]);
const productSearch = ref('');
const loadingLibraries = ref(false);
const loadingProducts = ref(false);

const accountIds = computed(() =>
  props.accountInfo
    .map((account) => account.localAdvertiserId)
    .filter(Boolean),
);

const contextAdvertiserIds = computed(() =>
  method.value === 'PER_ACCOUNT'
    ? currentAccountId.value
      ? [currentAccountId.value]
      : []
    : accountIds.value,
);

const currentAccount = computed(() =>
  props.accountInfo.find(
    (account) => account.localAdvertiserId === currentAccountId.value,
  ),
);

const activeProducts = computed(() => {
  if (method.value === 'ALL_SAME') {
    return allSameProducts.value;
  }
  if (method.value === 'AVERAGE') {
    return averageProducts.value;
  }
  return accountProducts.value.get(currentAccountId.value) ?? [];
});

const filteredProducts = computed(() => {
  const keyword = productSearch.value.trim().toLowerCase();
  if (!keyword) {
    return products.value;
  }
  return products.value.filter(
    (product) =>
      product.name?.toLowerCase().includes(keyword) ||
      product.title?.toLowerCase().includes(keyword) ||
      String(product.product_id).includes(keyword),
  );
});

const selectedKeys = computed(() =>
  activeProducts.value.map((product) => productKey(product)),
);

const selectableProducts = computed(() =>
  filteredProducts.value.filter((product) => product.status === 1),
);
const allSelected = computed(
  () =>
    selectableProducts.value.length > 0 &&
    selectableProducts.value.every((product) =>
      selectedKeys.value.includes(productKey(product)),
    ),
);
const someSelected = computed(() =>
  selectableProducts.value.some((product) =>
    selectedKeys.value.includes(productKey(product)),
  ),
);

function isSelected(product: BytedanceDpaProductListItem) {
  return selectedKeys.value.includes(productKey(product));
}

const previewPlans = computed(() => {
  const list = activeProducts.value;
  if (list.length === 0) {
    return [];
  }
  const count = method.value === 'PER_ACCOUNT' ? 4 : 6;
  return Array.from({ length: count }, (_, index) => ({
    name: `计划 ${String(index + 1).padStart(2, '0')}`,
    product: list[index % list.length]!,
  }));
});

function productKey(product: BytedanceDpaProductListItem) {
  return `${product.platform_id}_${product.product_id}`;
}

function savedProductsForCurrentContext() {
  if (method.value === 'PER_ACCOUNT') {
    return accountProducts.value.get(currentAccountId.value) ?? [];
  }
  if (method.value === 'AVERAGE') {
    return averageProducts.value;
  }
  return allSameProducts.value;
}

function restoreLibraryFromSelection() {
  const selected = savedProductsForCurrentContext();
  const library = selected.find(
    (product) => product.platform_id !== null && product.platform_id !== undefined,
  )?.platform_id;
  libraryId.value = library as number | undefined;
}

function mergeSelectedProducts() {
  const selected = savedProductsForCurrentContext();
  if (!selected.length) {
    return;
  }
  const map = new Map<string, BytedanceDpaProductListItem>();
  for (const product of selected) {
    map.set(productKey(product), product);
  }
  for (const product of products.value) {
    map.set(productKey(product), product);
  }
  products.value = [...map.values()];
}

function setActiveProducts(list: BytedanceDpaProductListItem[]) {
  if (method.value === 'ALL_SAME') {
    allSameProducts.value = list.slice(0, 1);
  } else if (method.value === 'AVERAGE') {
    averageProducts.value = list;
  } else if (currentAccountId.value) {
    accountProducts.value.set(currentAccountId.value, list);
  }
}

function toggleProduct(
  product: BytedanceDpaProductListItem,
  selected: boolean,
) {
  const key = productKey(product);
  const current = [...activeProducts.value];
  if (method.value === 'ALL_SAME') {
    setActiveProducts(selected ? [product] : []);
    return;
  }
  if (selected) {
    if (!current.some((item) => productKey(item) === key)) {
      current.push(product);
    }
  } else {
    const index = current.findIndex((item) => productKey(item) === key);
    if (index >= 0) {
      current.splice(index, 1);
    }
  }
  setActiveProducts(current);
}

function handleProductClick(product: BytedanceDpaProductListItem) {
  if (product.status !== 1) {
    return;
  }
  if (method.value === 'ALL_SAME') {
    setActiveProducts([product]);
    return;
  }
  toggleProduct(product, !isSelected(product));
}

function handleSelectAll(event: { target: { checked: boolean } }) {
  if (method.value === 'ALL_SAME') {
    return;
  }
  const checked = event.target.checked;
  if (checked) {
    const map = new Map(
      activeProducts.value.map((product) => [productKey(product), product]),
    );
    for (const product of selectableProducts.value) {
      map.set(productKey(product), product);
    }
    setActiveProducts([...map.values()]);
    return;
  }
  const removeKeys = new Set(selectableProducts.value.map(productKey));
  setActiveProducts(
    activeProducts.value.filter(
      (product) => !removeKeys.has(productKey(product)),
    ),
  );
}

function productStatus(status: number) {
  if (status === 1) {
    return { color: 'green', text: '上架' };
  }
  if (status === 0) {
    return { color: 'default', text: '下架' };
  }
  return { color: 'red', text: '删除' };
}

function configuredCount(accountId: string) {
  return accountProducts.value.get(accountId)?.length ?? 0;
}

async function loadLibraries(preserveLibrary = false) {
  const previousLibraryId = preserveLibrary ? libraryId.value : undefined;
  productSearch.value = '';
  products.value = [];
  if (!preserveLibrary) {
    libraryId.value = undefined;
  }
  if (contextAdvertiserIds.value.length === 0) {
    libraries.value = [];
    libraryId.value = undefined;
    return;
  }
  loadingLibraries.value = true;
  try {
    libraries.value =
      (await bytedanceAdvertisementApi.fetchDpaProductAvailables({
        advertiserId: contextAdvertiserIds.value,
      })) || [];
    if (
      previousLibraryId &&
      libraries.value.some((item) => item.platform_id === previousLibraryId)
    ) {
      libraryId.value = previousLibraryId;
      await loadProducts();
    } else {
      libraryId.value = undefined;
    }
  } catch (error: any) {
    libraries.value = [];
    libraryId.value = undefined;
    message.error(error?.message || '获取商品库失败');
  } finally {
    loadingLibraries.value = false;
  }
}

async function loadProducts() {
  if (!libraryId.value || contextAdvertiserIds.value.length === 0) {
    products.value = [];
    return;
  }
  loadingProducts.value = true;
  try {
    products.value =
      (await bytedanceAdvertisementApi.fetchDpaProductList({
        advertiserId: contextAdvertiserIds.value,
        page: 1,
        pageSize: 50,
        productPlatformId: libraryId.value,
      })) || [];
  } catch (error: any) {
    products.value = [];
    message.error(error?.message || '获取商品列表失败');
  } finally {
    loadingProducts.value = false;
  }
}

function handleLibraryChange(value: unknown) {
  libraryId.value = value as number;
  loadProducts();
}

async function handleAccountChange(accountId: string) {
  currentAccountId.value = accountId;
  restoreLibraryFromSelection();
  await loadLibraries(Boolean(libraryId.value));
  mergeSelectedProducts();
}

watch(
  () => method.value,
  async () => {
    if (!drawerOpen.value) {
      return;
    }
    if (method.value === 'PER_ACCOUNT' && !currentAccountId.value) {
      currentAccountId.value = accountIds.value[0] ?? '';
    }
    await nextTick();
    restoreLibraryFromSelection();
    await loadLibraries(Boolean(libraryId.value));
    mergeSelectedProducts();
  },
);

const [Drawer, drawerApi] = useVbenDrawer<DpaProductAllocationConfig>({
  class: 'w-[75%]',
  closeOnPressEscape: true,
  onCancel() {
    drawerApi.close();
  },
  async onConfirm() {
    if (method.value === 'ALL_SAME' && allSameProducts.value.length === 0) {
      message.warning('请选择 1 个投放商品');
      return;
    }
    if (method.value === 'AVERAGE' && averageProducts.value.length === 0) {
      message.warning('请至少选择 1 个投放商品');
      return;
    }
    if (method.value === 'PER_ACCOUNT') {
      const unconfigured = props.accountInfo.filter(
        (account) => configuredCount(account.localAdvertiserId) === 0,
      );
      if (unconfigured.length > 0) {
        message.warning(
          `请为账户 [${unconfigured.map((account) => account.advertiserName).join('、')}] 选择商品`,
        );
        return;
      }
    }

    const data = new Map<string, BytedanceDpaProductListItem[]>();
    if (method.value === 'PER_ACCOUNT') {
      for (const account of props.accountInfo) {
        const list = accountProducts.value.get(account.localAdvertiserId) ?? [];
        if (list.length > 0) {
          data.set(account.localAdvertiserId, [...list]);
        }
      }
    } else {
      data.set(
        '0',
        method.value === 'ALL_SAME'
          ? [...allSameProducts.value]
          : [...averageProducts.value],
      );
    }

    emit('update:dpaProductConfig', {
      config: { method: method.value },
      data,
    });
    await drawerApi.close();
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      drawerOpen.value = false;
      return;
    }
    drawerOpen.value = false;
    const config = normalizeDpaProductConfig(drawerApi.getData());
    method.value = config.config.method;
    allSameProducts.value = [...(config.data.get('0') ?? [])].slice(0, 1);
    averageProducts.value =
      config.config.method === 'AVERAGE' ? [...(config.data.get('0') ?? [])] : [];
    accountProducts.value = new Map();
    config.data.forEach((list, key) => {
      if (key !== '0' && list.length > 0) {
        accountProducts.value.set(key, [...list]);
      }
    });
    currentAccountId.value = accountIds.value[0] ?? '';
    await nextTick();
    restoreLibraryFromSelection();
    await loadLibraries(Boolean(libraryId.value));
    mergeSelectedProducts();
    drawerOpen.value = true;
  },
});
</script>

<template>
  <Drawer title="投放商品配置">
    <div class="dpa-drawer">
      <div class="mode-block">
        <div class="block-title">
          <span>配置方式</span>
          <span class="muted">切换方式只改变分配规则，已选商品与账户分配会重新校验</span>
        </div>
        <RadioGroup v-model:value="method" class="mode-grid">
          <Radio
            v-for="option in MODE_OPTIONS"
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
        <aside v-if="method === 'PER_ACCOUNT'" class="account-list">
          <div class="account-head">
            <span>媒体账户</span>
            <span class="muted">
              已配置
              {{
                accountInfo.filter((account) =>
                  configuredCount(account.localAdvertiserId),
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
              active: currentAccountId === account.localAdvertiserId,
            }"
            @click="handleAccountChange(account.localAdvertiserId)"
          >
            <div class="account-name" :title="account.advertiserName">{{ account.advertiserName }}</div>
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
                    : '未配置'
                }}
              </Tag>
            </div>
          </div>
        </aside>

        <div class="picker">
          <div class="picker-toolbar">
            <span class="field-label">商品库</span>
            <Select
              :loading="loadingLibraries"
              :options="
                libraries.map((library) => ({
                  label: library.product_industry
                    ? `${library.name}（${library.product_industry}）`
                    : library.name,
                  value: library.platform_id,
                }))
              "
              :value="libraryId"
              allow-clear
              placeholder="请选择商品库"
              show-search
              style="width: 260px"
              :not-found-content="
                loadingLibraries ? undefined : '暂无可用的商品库'
              "
              @change="handleLibraryChange"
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
                v-if="method !== 'ALL_SAME'"
                :checked="allSelected"
                :disabled="selectableProducts.length === 0"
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
                    :key="productKey(item)"
                    class="product-pick-item"
                    :class="{
                      'is-selected': isSelected(item),
                      'is-disabled': item.status !== 1,
                    }"
                    @click="handleProductClick(item)"
                  >
                    <span class="pick-control">
                      <Radio
                        v-if="method === 'ALL_SAME'"
                        :checked="isSelected(item)"
                        :disabled="item.status !== 1"
                      />
                      <Checkbox
                        v-else
                        :checked="isSelected(item)"
                        :disabled="item.status !== 1"
                      />
                    </span>

                    <div class="product-image placeholder">
                      {{ (item.name || item.title || '商')[0] }}
                    </div>

                    <div class="product-pick-info">
                      <div class="product-name">
                        {{
                          item.name ||
                          item.title ||
                          `商品 ${item.product_id}`
                        }}
                      </div>
                      <div class="product-sub">
                        ID {{ item.product_id }} ·
                        {{ item.first_category || item.third_category || '短剧商品' }}
                      </div>
                    </div>

                    <Tag :color="productStatus(item.status).color">
                      {{ productStatus(item.status).text }}
                    </Tag>
                  </List.Item>
                </template>
              </List>

              <Empty
                v-else
                :image="Empty.PRESENTED_IMAGE_SIMPLE"
                description="请选择商品库或调整搜索条件"
              />
            </Spin>
          </div>

          <div class="selected-block">
            <div class="selected-head">
              <span>
                {{
                  method === 'PER_ACCOUNT'
                    ? `${currentAccount?.advertiserName || '当前账户'}已选商品`
                    : '已选商品'
                }}
              </span>
              <span class="muted">
                {{
                  method === 'ALL_SAME'
                    ? '统一配置仅允许选择 1 个商品'
                    : '按勾选顺序参与分配'
                }}
              </span>
            </div>
            <div v-if="activeProducts.length > 0" class="selected-labels">
              <LabelList
                :labels="
                  activeProducts.map(
                    (product) =>
                      product.name ||
                      product.title ||
                      `商品 ${product.product_id}`,
                  )
                "
              />
            </div>
            <div v-else class="selected-empty">
              请选择{{
                method === 'ALL_SAME' ? ' 1 个' : '至少 1 个'
              }}商品
            </div>
          </div>
        </div>

        <aside class="side-panel">
          <div class="side-card">
            <div class="side-title">
              <span>
                {{
                  method === 'PER_ACCOUNT'
                    ? '账户内分配预览'
                    : method === 'AVERAGE'
                      ? '平均分配预览'
                      : '配置结果'
                }}
              </span>
              <span class="muted">
                {{
                  method === 'PER_ACCOUNT'
                    ? `${previewPlans.length} 个计划`
                    : method === 'AVERAGE'
                      ? '按最终计划数生效'
                      : '统一配置'
                }}
              </span>
            </div>

            <template v-if="method === 'ALL_SAME'">
              <div v-if="activeProducts[0]" class="summary-product">
                <div class="product-image placeholder">
                  {{ (activeProducts[0].name || activeProducts[0].title || '商')[0] }}
                </div>
                <div class="summary-info">
                  <div class="product-name">
                    {{ activeProducts[0].name || activeProducts[0].title }}
                  </div>
                  <div class="product-sub mono">
                    {{ activeProducts[0].product_id }}
                  </div>
                </div>
              </div>
              <div class="hint">
                所有账户、所有项目计划都使用该商品。
              </div>
            </template>

            <template v-else>
              <div v-if="previewPlans.length > 0" class="preview-list">
                <div
                  v-for="plan in previewPlans"
                  :key="plan.name"
                  class="preview-row"
                >
                  <span>{{ plan.name }}</span>
                  <span class="product-pill">
                    {{ plan.product.name || plan.product.title }}
                  </span>
                </div>
              </div>
              <div v-else class="selected-empty">选择商品后展示分配预览</div>
              <div class="hint" style="margin-top: 10px">
                {{
                  method === 'PER_ACCOUNT'
                    ? '同一账户下的计划按顺序循环使用该账户已选商品。'
                    : '商品按顺序平均铺开到计划；商品不足时从头循环。'
                }}
              </div>
            </template>
          </div>

          <div class="side-card rule-card">
            <div class="side-title">分配规则</div>
            <div class="rule-line">
              <span>统一配置</span>
              <span>严格单选，全量共用</span>
            </div>
            <div class="rule-line">
              <span>分账户配置</span>
              <span>每账户必选，账户内循环</span>
            </div>
            <div class="rule-line">
              <span>平均分配</span>
              <span>多选，按计划循环铺开</span>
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

.dpa-drawer {
  font-size: $font-base;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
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
  grid-template-columns: repeat(3, minmax(0, 1fr));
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
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.account-item:hover {
  border-color: hsl(var(--primary) / 45%);
}

.account-item.active {
  border-color: hsl(var(--primary));
  background: hsl(var(--primary) / 12%);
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

.product-pick-item.is-disabled {
  cursor: not-allowed;
  opacity: 0.55;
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
  color: hsl(var(--primary-foreground));
  font-size: 16px;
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
  color: hsl(var(--muted-foreground));
  font-size: $font-sm;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.selected-block {
  flex: none;
  margin-top: 10px;
  padding: 10px 12px;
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
  color: hsl(var(--foreground) / 72%);
  font-weight: 400;
}

.selected-labels {
  max-width: 100%;
}

.selected-empty {
  color: hsl(var(--muted-foreground));
  font-size: $font-base;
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

.summary-product {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px;
  background: hsl(var(--primary) / 10%);
  border: 1px solid hsl(var(--primary) / 30%);
  border-radius: 8px;
}

.summary-info {
  min-width: 0;
}

.summary-info .product-name {
  font-size: $font-base;
}

.hint {
  padding: 8px 9px;
  color: hsl(var(--primary));
  font-size: $font-sm;
  line-height: 1.55;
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
  align-items: center;
  justify-content: space-between;
  gap: 8px;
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
  color: hsl(var(--primary));
  font-size: $font-sm;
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
  color: hsl(var(--muted-foreground));
  font-size: $font-sm;
  border-bottom: 1px dashed hsl(var(--border));
}

.rule-line:last-child {
  border-bottom: 0;
}
</style>
