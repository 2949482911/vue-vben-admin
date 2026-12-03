<script lang="ts" setup name="TencentConversionDrawer">
// 腾讯转化选择抽屉：conversion_id 账户维度，按账户逐个选择
// 支持「同名转化自动补齐未选账户」，避免多账户重复点选
import type { TencentConversionItem } from "#/api/models";
import type { AccountInfo } from "#/views/marketing/creation/creation";
import type {
  TencentConversionData,
  TencentConversionSelection
} from "#/views/marketing/creation/tencent/tencent";

import { computed, ref } from "vue";

import { useVbenDrawer } from "@vben/common-ui";

import {
  Alert,
  Empty,
  Input,
  InputNumber,
  List,
  message,
  Radio,
  Spin,
  Switch,
  Tag
} from "ant-design-vue";

import { tencentAdvertisementApi } from "#/api/core";
import { RuleMethod } from "#/views/marketing/creation/creation_enums";
import {
  getDeepConversionWorthSpecGoalLabel,
  getOptimizationGoalLabel
} from "#/views/marketing/creation/tencent/tencent_enums";

const { accountInfo } = defineProps<{
  accountInfo: AccountInfo[];
}>();

const emit = defineEmits(["update:conversion"]);

const selections = ref<Map<string, TencentConversionSelection>>(new Map());
const currentAccountId = ref("");
const conversionsByAccount = ref<Map<string, TencentConversionItem[]>>(
  new Map()
);
const search = ref("");
const loading = ref(false);
const autoMatch = ref(true);

const currentAccount = computed(() =>
  accountInfo.find(
    (account) => account.localAdvertiserId === currentAccountId.value
  )
);

const currentConversions = computed(
  () => conversionsByAccount.value.get(currentAccountId.value) ?? []
);

const filteredConversions = computed(() => {
  const keyword = search.value.trim().toLowerCase();
  if (!keyword) {
    return currentConversions.value;
  }
  return currentConversions.value.filter(
    (item) =>
      item.conversion_name?.toLowerCase().includes(keyword) ||
      item.optimization_goal?.toLowerCase().includes(keyword)
  );
});

const currentSelection = computed(() =>
  selections.value.get(currentAccountId.value)
);

/** 当前转化是否带深度优化目标，需要填写深度出价 */
const hasDeepGoal = computed(() => {
  const selection = currentSelection.value;
  return Boolean(
    selection?.deepBehaviorGoal ||
      selection?.deepWorthGoal ||
      selection?.deepWorthAdvancedGoal ||
      selection?.deepBehaviorAdvancedGoal
  );
});

const configuredCount = computed(() =>
  accountInfo.filter(
    (account) =>
      selections.value.get(account.localAdvertiserId)?.conversionId
  ).length
);

/**
 * 组装账户转化选择
 * 同名自动补齐时把当前账户填好的深度出价一起带过去，避免多账户重复录入
 */
function buildSelection(
  item: TencentConversionItem,
  copyDeepFrom?: TencentConversionSelection
): TencentConversionSelection {
  return {
    conversionId: item.conversion_id,
    conversionName: item.conversion_name,
    optimizationGoal: item.optimization_goal,
    deepBehaviorGoal: item.deep_behavior_optimization_goal || undefined,
    deepWorthGoal: item.deep_worth_optimization_goal || undefined,
    deepWorthAdvancedGoal: item.deep_worth_advanced_goal || undefined,
    deepBehaviorAdvancedGoal: item.deep_behavior_advanced_goal || undefined,
    deepBehaviorBid: copyDeepFrom?.deepBehaviorBid,
    deepWorthRate: copyDeepFrom?.deepWorthRate,
    deepWorthAdvancedRate: copyDeepFrom?.deepWorthAdvancedRate,
    deepBehaviorAdvancedBid: copyDeepFrom?.deepBehaviorAdvancedBid
  };
}

function selectionOf(item: TencentConversionItem): TencentConversionSelection {
  const previous = currentSelection.value;
  const copyDeepFrom =
    previous?.conversionId === item.conversion_id ? previous : undefined;
  return buildSelection(item, copyDeepFrom);
}

/** 更新当前账户的深度出价 */
function updateDeepValue(
  field:
    | "deepBehaviorAdvancedBid"
    | "deepBehaviorBid"
    | "deepWorthAdvancedRate"
    | "deepWorthRate",
  value: null | number
) {
  const selection = currentSelection.value;
  if (!selection) {
    return;
  }
  const next = new Map(selections.value);
  next.set(currentAccountId.value, {
    ...selection,
    [field]: value && value > 0 ? value : undefined
  });
  selections.value = next;
}

function isSelected(item: TencentConversionItem) {
  return currentSelection.value?.conversionId === item.conversion_id;
}

/**
 * 选择当前账户转化
 * 开启同名自动补齐时，只补齐还没有选择的账户，不覆盖手工指定的账户
 */
function chooseConversion(item: TencentConversionItem) {
  if (!currentAccountId.value) {
    return;
  }
  const baseSelection = selectionOf(item);
  const next = new Map(selections.value);
  next.set(currentAccountId.value, baseSelection);

  if (autoMatch.value) {
    for (const account of accountInfo) {
      const accountId = account.localAdvertiserId;
      if (accountId === currentAccountId.value || next.has(accountId)) {
        continue;
      }
      const match = (conversionsByAccount.value.get(accountId) ?? []).find(
        (conversion) => conversion.conversion_name === item.conversion_name
      );
      if (match) {
        next.set(accountId, buildSelection(match, baseSelection));
      }
    }
  }
  selections.value = next;
}

function sourceText(item: TencentConversionItem) {
  return item.create_source_type === "PLATFORM" ? "平台预置" : "自建";
}

/** 按账户分组；后端必须回填 localAdvertiserId，单账户请求时允许缺省兜底 */
function groupByAccount(items: TencentConversionItem[]) {
  const grouped = new Map<string, TencentConversionItem[]>();
  const singleAccountId =
    accountInfo.length === 1 ? accountInfo[0]!.localAdvertiserId : "";
  items.forEach((item) => {
    if (item.is_deleted) {
      return;
    }
    const accountId = item.localAdvertiserId || singleAccountId;
    if (!accountId) {
      return;
    }
    const list = grouped.get(accountId) ?? [];
    list.push(item);
    grouped.set(accountId, list);
  });
  return grouped;
}

async function loadConversions() {
  if (accountInfo.length === 0) {
    conversionsByAccount.value = new Map();
    return;
  }
  loading.value = true;
  try {
    const items =
      (await tencentAdvertisementApi.fetchConversions({
        advertiserId: accountInfo.map((account) => account.localAdvertiserId)
      })) || [];
    conversionsByAccount.value = groupByAccount(items);
  } catch (error: any) {
    conversionsByAccount.value = new Map();
    message.error(error?.message || "获取转化失败");
  } finally {
    loading.value = false;
  }
}

function handleAccountChange(accountId: string) {
  currentAccountId.value = accountId;
  search.value = "";
}

const [Drawer, drawerApi] = useVbenDrawer({
  class: "w-[70%]",
  closeOnPressEscape: true,
  onCancel() {
    drawerApi.close();
  },
  async onConfirm() {
    // 转化带深度优化目标时，adgroups/add 必须补对应深度出价
    const missingDeepBid = accountInfo.find((account) => {
      const selection = selections.value.get(account.localAdvertiserId);
      if (!selection) {
        return false;
      }
      return (
        (selection.deepBehaviorGoal && !(selection.deepBehaviorBid! > 0)) ||
        (selection.deepWorthGoal && !(selection.deepWorthRate! > 0)) ||
        (selection.deepWorthAdvancedGoal &&
          !(selection.deepWorthAdvancedRate! > 0)) ||
        (selection.deepBehaviorAdvancedGoal &&
          !(selection.deepBehaviorAdvancedBid! > 0))
      );
    });
    if (missingDeepBid) {
      await message.warning(
        `请填写账户 [${missingDeepBid.advertiserName}] 的深度出价（该转化包含深度优化目标）`
      );
      return;
    }
    emit("update:conversion", {
      config: { method: RuleMethod.ACCOUNT },
      data: new Map(selections.value)
    });
    await drawerApi.close();
  },
  async onOpenChange(isOpen) {
    if (!isOpen) {
      return;
    }
    const data = drawerApi.getData() as TencentConversionData | undefined;
    const raw = data?.data;
    const source =
      raw instanceof Map
        ? raw
        : new Map(
            Object.entries(
              (raw ?? {}) as Record<string, TencentConversionSelection>
            )
          );
    selections.value = new Map(source);
    currentAccountId.value = accountInfo[0]?.localAdvertiserId ?? "";
    search.value = "";
    await loadConversions();
  }
});
</script>

<template>
  <Drawer title="选择转化">
    <div class="conversion-drawer">
      <Alert
        type="info"
        show-icon
        message="转化可选：不选时按营销单元的优化目标提交。选中带深度优化目标的转化时，需要填写对应深度出价；开启同名自动补齐后，选中一个转化会同步给其他存在同名转化的账户。"
      />

      <div class="content-row">
        <aside class="account-list">
          <div class="account-head">
            <span>媒体账户</span>
            <span class="muted">
              已选 {{ configuredCount }} / {{ accountInfo.length }}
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
            <div class="account-selected">
              <Tag
                :color="
                  selections.get(account.localAdvertiserId) ? 'blue' : 'default'
                "
              >
                {{
                  selections.get(account.localAdvertiserId)?.conversionName ||
                  "未选择"
                }}
              </Tag>
            </div>
          </div>
        </aside>

        <div class="conversion-main">
          <div class="toolbar">
            <Input
              v-model:value="search"
              allow-clear
              placeholder="搜索转化名称 / 优化目标"
              style="width: 280px"
            />
            <span class="auto-match">
              <Switch v-model:checked="autoMatch" size="small" />
              同名转化自动补齐未选账户
            </span>
          </div>

          <div class="list-head">
            <span class="muted">
              {{ currentAccount?.advertiserName || "当前账户" }} ·
              {{ filteredConversions.length }} 个转化
            </span>
          </div>

          <Spin :spinning="loading">
            <List
              v-if="filteredConversions.length"
              class="conversion-list"
              :data-source="filteredConversions"
              :split="false"
              size="small"
            >
              <template #renderItem="{ item }">
                <List.Item
                  :key="item.conversion_id"
                  class="conversion-item"
                  :class="{ 'is-selected': isSelected(item) }"
                  @click="chooseConversion(item)"
                >
                  <span class="pick-control">
                    <Radio :checked="isSelected(item)" />
                  </span>

                  <div class="conversion-info">
                    <div class="conversion-name" :title="item.conversion_name">
                      {{ item.conversion_name }}
                    </div>
                    <div class="conversion-sub">
                      优化目标：{{
                        getOptimizationGoalLabel(item.optimization_goal)
                      }}
                      <template v-if="item.deep_behavior_optimization_goal">
                        · 深度优化：{{
                          getOptimizationGoalLabel(
                            item.deep_behavior_optimization_goal
                          )
                        }}
                      </template>
                    </div>
                  </div>

                  <div class="conversion-meta">
                    <Tag color="default">{{ sourceText(item) }}</Tag>
                    <Tag v-if="item.site_set_enable === false" color="orange">
                      版位不可用
                    </Tag>
                  </div>
                </List.Item>
              </template>
            </List>

            <Empty
              v-else
              :image="Empty.PRESENTED_IMAGE_SIMPLE"
              :description="
                loading
                  ? '加载中'
                  : currentConversions.length
                    ? '没有匹配的转化'
                    : '该账户暂无可用转化，请先在腾讯后台配置'
              "
            />
          </Spin>

          <div
            v-if="currentSelection && hasDeepGoal"
            class="deep-bid-block"
          >
            <div class="deep-bid-title">
              深度出价（{{ currentSelection.conversionName }}）
            </div>
            <div class="deep-bid-grid">
              <div v-if="currentSelection.deepWorthGoal" class="deep-bid-item">
                <span class="deep-bid-label">
                  深度优化 ROI ·
                  {{
                    getDeepConversionWorthSpecGoalLabel(
                      currentSelection.deepWorthGoal
                    )
                  }}
                </span>
                <InputNumber
                  :value="currentSelection.deepWorthRate"
                  :min="0.001"
                  :max="1000"
                  :precision="4"
                  :step="0.01"
                  placeholder="如 0.8"
                  @update:value="
                    (val) => updateDeepValue('deepWorthRate', Number(val) || null)
                  "
                />
              </div>
              <div
                v-if="currentSelection.deepWorthAdvancedGoal"
                class="deep-bid-item"
              >
                <span class="deep-bid-label">
                  强化优化 ROI ·
                  {{
                    getDeepConversionWorthSpecGoalLabel(
                      currentSelection.deepWorthAdvancedGoal
                    )
                  }}
                </span>
                <InputNumber
                  :value="currentSelection.deepWorthAdvancedRate"
                  :min="0.001"
                  :max="1000"
                  :precision="4"
                  :step="0.01"
                  placeholder="如 0.8"
                  @update:value="
                    (val) =>
                      updateDeepValue('deepWorthAdvancedRate', Number(val) || null)
                  "
                />
              </div>
              <div
                v-if="currentSelection.deepBehaviorGoal"
                class="deep-bid-item"
              >
                <span class="deep-bid-label">
                  深度优化出价 ·
                  {{ getOptimizationGoalLabel(currentSelection.deepBehaviorGoal) }}
                </span>
                <InputNumber
                  :value="currentSelection.deepBehaviorBid"
                  :min="1"
                  :precision="0"
                  :step="10"
                  addon-after="分"
                  @update:value="
                    (val) => updateDeepValue('deepBehaviorBid', Number(val) || null)
                  "
                />
              </div>
              <div
                v-if="currentSelection.deepBehaviorAdvancedGoal"
                class="deep-bid-item"
              >
                <span class="deep-bid-label">
                  加强优化出价 ·
                  {{
                    getOptimizationGoalLabel(
                      currentSelection.deepBehaviorAdvancedGoal
                    )
                  }}
                </span>
                <InputNumber
                  :value="currentSelection.deepBehaviorAdvancedBid"
                  :min="1"
                  :precision="0"
                  :step="10"
                  addon-after="分"
                  @update:value="
                    (val) =>
                      updateDeepValue('deepBehaviorAdvancedBid', Number(val) || null)
                  "
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
$font-sm: 12px;

.conversion-drawer {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.content-row {
  display: flex;
  flex: 1;
  min-height: 0;
  margin-top: 12px;
}

.account-list {
  flex: none;
  width: 230px;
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
}

.muted {
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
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
  max-width: 200px;
  overflow: hidden;
  color: hsl(var(--foreground) / 72%);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-id {
  margin-top: 2px;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.account-selected {
  margin-top: 7px;
  overflow: hidden;
}

.account-selected :deep(.ant-tag) {
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversion-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.toolbar {
  display: flex;
  flex: none;
  gap: 12px;
  align-items: center;
  margin-bottom: 10px;
}

.auto-match {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  margin-left: auto;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.list-head {
  flex: none;
  margin-bottom: 8px;
}

.conversion-main :deep(.ant-spin-nested-loading) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.conversion-main :deep(.ant-spin-container) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.conversion-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding-right: 4px;
  overflow-y: auto;
}

.conversion-list :deep(.ant-list-items) {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.conversion-item {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 14px;
  cursor: pointer;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  transition: all 0.16s ease;
}

.conversion-item:hover {
  border-color: hsl(var(--primary) / 45%);
}

.conversion-item.is-selected {
  background: hsl(var(--primary) / 8%);
  border-color: hsl(var(--primary));
}

.pick-control {
  display: flex;
  flex: none;
  pointer-events: none;
}

.conversion-info {
  flex: 1;
  min-width: 0;
}

.conversion-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversion-sub {
  margin-top: 2px;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.conversion-meta {
  display: flex;
  flex: none;
  gap: 6px;
  align-items: center;
}

.deep-bid-block {
  flex: none;
  padding: 10px 12px;
  margin-top: 10px;
  background: hsl(var(--primary) / 6%);
  border: 1px solid hsl(var(--primary) / 25%);
  border-radius: 8px;
}

.deep-bid-title {
  margin-bottom: 8px;
  font-size: 13px;
  color: hsl(var(--foreground) / 72%);
}

.deep-bid-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
}

.deep-bid-item {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.deep-bid-label {
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}
</style>
