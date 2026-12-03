<script lang="ts" setup name="TencentWechatChannelDrawer">
/**
 * 视频号配置抽屉，与巨量抖音号保持一致：
 * - 统一配置：所有账户共用一组，账户内动态创意循环
 * - 分账户配置：每个账户独立多选，账户内动态创意循环
 * - 平均分配：全局视频号按所有账户的动态创意顺序铺开
 */
import type { TencentWechatChannelItem } from "#/api/models";
import type { AccountInfo } from "#/views/marketing/creation/creation";
import type {
  TencentWechatChannelMapping,
  TencentWechatChannelsConfigData,
  TencentWechatChannelsDistributionRule
} from "#/views/marketing/creation/tencent/tencent";

import { computed, ref } from "vue";

import { useVbenDrawer } from "@vben/common-ui";

import {
  Avatar,
  Empty,
  Input,
  message,
  Radio,
  RadioGroup,
  Spin,
  Tag
} from "ant-design-vue";

import { tencentAdvertisementApi } from "#/api/core";
import { normalizeWechatChannelsConfig } from "#/views/marketing/creation/tencent/tencent";

const { accountInfo } = defineProps<{
  accountInfo: AccountInfo[];
}>();

const emit = defineEmits<{
  "update:wechatChannelsConfig": [value: TencentWechatChannelsConfigData];
}>();

/** 视频号版位创意场景 */
const CHANNELS_SCENE = "WECHAT_CHANNELS_ACCOUNT_SECNE_FEEDS_CREATIVE";

const MODE_OPTIONS: Array<{
  desc: string;
  label: string;
  value: TencentWechatChannelsDistributionRule;
}> = [
  {
    desc: "所有账户共用一组视频号，账户内动态创意循环",
    label: "统一配置",
    value: "ALL_SAME"
  },
  {
    desc: "每个账户独立选择，账户内动态创意循环",
    label: "分账户配置",
    value: "PER_ACCOUNT"
  },
  {
    desc: "全局视频号按所有账户的动态创意顺序平均铺开",
    label: "平均分配",
    value: "AVERAGE"
  }
];

const method = ref<TencentWechatChannelsDistributionRule>("ALL_SAME");
const globalChannels = ref<TencentWechatChannelMapping[]>([]);
const accountChannels = ref<Map<string, TencentWechatChannelMapping[]>>(new Map());
const currentAccountId = ref("");
const searchText = ref("");
const loadingScopes = ref<Set<string>>(new Set());
const availableChannels = ref<Map<string, TencentWechatChannelItem[]>>(new Map());

const accountList = computed(() => {
  const seen = new Set<string>();
  return accountInfo.filter((account) => {
    const key = account.localAdvertiserId;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
});

const currentAccount = computed(() =>
  accountList.value.find(
    (account) => account.localAdvertiserId === currentAccountId.value
  )
);

const currentScopeKey = computed(() =>
  method.value === "PER_ACCOUNT" ? currentAccountId.value : "0"
);

const currentSelection = computed(() => {
  if (method.value === "PER_ACCOUNT") {
    return accountChannels.value.get(currentAccountId.value) ?? [];
  }
  return globalChannels.value;
});

const loading = computed(() => loadingScopes.value.has(currentScopeKey.value));

const filteredChannels = computed(() => {
  const keyword = searchText.value.trim().toLowerCase();
  const list =
    availableChannels.value.get(currentScopeKey.value)?.filter(isUsable) ?? [];
  if (!keyword) {
    return list;
  }
  return list.filter(
    (item) =>
      item.wechat_channels_account_name?.toLowerCase().includes(keyword) ||
      item.wechat_channels_account_id?.toLowerCase().includes(keyword)
  );
});

const previewRows = computed(() => {
  const items = currentSelection.value;
  if (items.length === 0) {
    return [];
  }
  const count = method.value === "AVERAGE" ? 8 : 4;
  return Array.from({ length: count }, (_, index) => ({
    channel: items[index % items.length]!,
    name: `创意 ${String(index + 1).padStart(2, "0")}`
  }));
});

function isUsable(item: TencentWechatChannelItem) {
  return !item.is_disable && !item.is_blocked && !item.is_private;
}

/** 旧策略组迁移后只有 ID，名称回退成「视频号」 */
function displayName(channel: TencentWechatChannelMapping) {
  return channel.channelName && channel.channelName !== channel.channelId
    ? channel.channelName
    : "视频号";
}

function isSelected(channelId: string) {
  return currentSelection.value.some((item) => item.channelId === channelId);
}

function setCurrentSelection(items: TencentWechatChannelMapping[]) {
  if (method.value === "PER_ACCOUNT") {
    if (!currentAccountId.value) {
      return;
    }
    accountChannels.value.set(currentAccountId.value, items);
    accountChannels.value = new Map(accountChannels.value);
  } else {
    globalChannels.value = items;
  }
}

function toggleChannel(item: TencentWechatChannelItem) {
  const channelId = item.wechat_channels_account_id;
  if (isSelected(channelId)) {
    setCurrentSelection(
      currentSelection.value.filter((channel) => channel.channelId !== channelId)
    );
    return;
  }
  setCurrentSelection([
    ...currentSelection.value,
    {
      channelId,
      channelName: item.wechat_channels_account_name
    }
  ]);
}

function removeChannel(channelId: string) {
  setCurrentSelection(
    currentSelection.value.filter((item) => item.channelId !== channelId)
  );
}

function configuredCount(accountId: string) {
  return accountChannels.value.get(accountId)?.length ?? 0;
}

function setLoading(scopeKey: string, value: boolean) {
  const next = new Set(loadingScopes.value);
  if (value) {
    next.add(scopeKey);
  } else {
    next.delete(scopeKey);
  }
  loadingScopes.value = next;
}

/** 旧策略组只存了 ID，用可用列表把已选项名称补回来 */
function syncSelectedNames(
  scopeKey: string,
  list: TencentWechatChannelItem[]
) {
  const nameMap = new Map(
    list.map((item) => [
      item.wechat_channels_account_id,
      item.wechat_channels_account_name
    ])
  );
  const patch = (items: TencentWechatChannelMapping[]) =>
    items.map((item) => {
      if (item.channelName && item.channelName !== item.channelId) {
        return item;
      }
      const channelName = nameMap.get(item.channelId);
      return channelName ? { ...item, channelName } : item;
    });

  if (scopeKey === "0") {
    globalChannels.value = patch(globalChannels.value);
    return;
  }
  const items = accountChannels.value.get(scopeKey);
  if (items) {
    accountChannels.value.set(scopeKey, patch(items));
    accountChannels.value = new Map(accountChannels.value);
  }
}

async function loadChannels(scopeKey: string, advertiserIds: string[], force = false) {
  if (advertiserIds.length === 0) {
    return;
  }
  if (!force && availableChannels.value.has(scopeKey)) {
    syncSelectedNames(
      scopeKey,
      availableChannels.value.get(scopeKey) ?? []
    );
    return;
  }
  setLoading(scopeKey, true);
  try {
    const list =
      (await tencentAdvertisementApi.fetchWechatChannelsAccounts({
        advertiserId: advertiserIds,
        scene: CHANNELS_SCENE
      })) || [];
    const next = new Map(availableChannels.value);
    next.set(scopeKey, list);
    availableChannels.value = next;
    syncSelectedNames(scopeKey, list);
  } catch (error: any) {
    message.error(error?.message || "获取视频号失败");
  } finally {
    setLoading(scopeKey, false);
  }
}

function ensureScopeLoaded() {
  if (method.value === "PER_ACCOUNT") {
    const account = currentAccount.value;
    if (account) {
      void loadChannels(
        account.localAdvertiserId,
        [account.localAdvertiserId]
      );
    }
    return;
  }
  void loadChannels(
    "0",
    accountList.value.map((account) => account.localAdvertiserId)
  );
}

function switchMode(value: TencentWechatChannelsDistributionRule) {
  method.value = value;
  if (value === "PER_ACCOUNT" && !currentAccountId.value) {
    currentAccountId.value = accountList.value[0]?.localAdvertiserId ?? "";
  }
  ensureScopeLoaded();
}

function selectAccount(accountId: string) {
  currentAccountId.value = accountId;
  ensureScopeLoaded();
}

const [Drawer, drawerApi] = useVbenDrawer({
  class: "w-[75%]",
  closeOnClickModal: false,
  onCancel() {
    drawerApi.close();
  },
  onConfirm() {
    if (method.value === "PER_ACCOUNT") {
      const unconfigured = accountList.value.filter(
        (account) => configuredCount(account.localAdvertiserId) === 0
      );
      if (unconfigured.length > 0) {
        message.warning(
          `请为账户 [${unconfigured
            .map((account) => account.advertiserName)
            .join("、")}] 选择视频号`
        );
        return;
      }
    } else if (globalChannels.value.length === 0) {
      message.warning("请至少选择 1 个视频号");
      return;
    }

    const data = new Map<string, TencentWechatChannelMapping[]>();
    if (method.value === "PER_ACCOUNT") {
      for (const account of accountList.value) {
        data.set(account.localAdvertiserId, [
          ...(accountChannels.value.get(account.localAdvertiserId) ?? [])
        ]);
      }
    } else {
      data.set("0", [...globalChannels.value]);
    }
    emit("update:wechatChannelsConfig", {
      config: { method: method.value },
      data
    });
    drawerApi.close();
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      return;
    }
    const config = normalizeWechatChannelsConfig(
      drawerApi.getData() as TencentWechatChannelsConfigData
    );
    method.value = config.config.method;
    globalChannels.value = [...(config.data.get("0") ?? [])].map((item) => ({
      ...item
    }));
    accountChannels.value = new Map();
    config.data.forEach((items, key) => {
      if (key !== "0" && items.length > 0) {
        accountChannels.value.set(
          key,
          items.map((item) => ({ ...item }))
        );
      }
    });
    currentAccountId.value = accountList.value[0]?.localAdvertiserId ?? "";
    searchText.value = "";
    availableChannels.value = new Map();
    await loadChannels(
      method.value === "PER_ACCOUNT"
        ? currentAccountId.value
        : "0",
      method.value === "PER_ACCOUNT"
        ? [currentAccountId.value].filter(Boolean)
        : accountList.value.map((account) => account.localAdvertiserId)
    );
  }
});
</script>

<template>
  <Drawer title="视频号配置">
    <div class="channel-drawer">
      <div class="mode-block">
        <div class="block-title">
          <span>配置方式</span>
          <span class="muted">
            三种模式均支持多选，按勾选顺序参与循环分配
          </span>
        </div>
        <RadioGroup
          :value="method"
          class="mode-grid"
          @change="switchMode($event.target.value)"
        >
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

      <div v-if="method === 'PER_ACCOUNT'" class="account-strip">
        <span class="strip-label">媒体账户</span>
        <div
          v-for="account in accountList"
          :key="account.localAdvertiserId"
          class="account-chip"
          :class="{
            active: currentAccountId === account.localAdvertiserId
          }"
          @click="selectAccount(account.localAdvertiserId)"
        >
          <div>
            <div class="account-name" :title="account.advertiserName">
              {{ account.advertiserName }}
            </div>
            <div class="account-id">ID {{ account.localAdvertiserId }}</div>
          </div>
          <Tag
            :color="
              configuredCount(account.localAdvertiserId) > 0
                ? 'geekblue'
                : 'default'
            "
          >
            {{
              configuredCount(account.localAdvertiserId) > 0
                ? `${configuredCount(account.localAdvertiserId)} 个视频号`
                : "未配置"
            }}
          </Tag>
        </div>
      </div>

      <div class="work-grid">
        <section class="pool-col">
          <div class="pool-head">
            <span class="pool-title">
              {{
                method === "PER_ACCOUNT"
                  ? `${currentAccount?.advertiserName || "账户"}可用视频号`
                  : "可用视频号"
              }}
            </span>
            <Input
              v-model:value="searchText"
              allow-clear
              placeholder="搜索视频号名称 / ID"
              style="width: 240px"
            />
          </div>
          <div class="channel-list">
            <Spin :spinning="loading">
              <div
                v-for="item in filteredChannels"
                :key="item.wechat_channels_account_id"
                class="channel-item"
                :class="{
                  selected: isSelected(item.wechat_channels_account_id)
                }"
                @click="toggleChannel(item)"
              >
                <span class="checkbox"></span>
                <Avatar
                  :size="36"
                  :src="item.wechat_channels_account_icon"
                  shape="square"
                  class="channel-avatar"
                >
                  {{ item.wechat_channels_account_name?.slice(0, 1) }}
                </Avatar>
                <div class="channel-main">
                  <div class="channel-name">
                    {{ item.wechat_channels_account_name }}
                  </div>
                  <div class="channel-meta">
                    <span class="type-tag">视频号</span>
                    <span class="auth-tag">{{
                      item.authorization_status || "已授权"
                    }}</span>
                  </div>
                </div>
              </div>
              <Empty
                v-if="!loading && filteredChannels.length === 0"
                description="暂无可用视频号，请检查账户授权状态"
              />
            </Spin>
          </div>
        </section>

        <aside class="selected-col">
          <div class="selected-head">
            <span class="selected-title">
              {{
                method === "PER_ACCOUNT"
                  ? `${currentAccount?.advertiserName || "账户"}已选`
                  : "已选视频号"
              }}
            </span>
            <small>{{ currentSelection.length }} 个</small>
          </div>
          <div v-if="currentSelection.length > 0" class="selected-list">
            <div
              v-for="(item, index) in currentSelection"
              :key="item.channelId"
              class="selected-item"
            >
              <span class="selected-index">{{ index + 1 }}</span>
              <div class="selected-main">
                <div class="selected-name">{{ displayName(item) }}</div>
              </div>
              <span class="remove" @click="removeChannel(item.channelId)">
                ×
              </span>
            </div>
          </div>
          <div v-else class="selected-empty">
            请在左侧勾选视频号
          </div>
          <div class="selected-foot">
            {{
              method === "PER_ACCOUNT"
                ? "切换账户会保留各账户已选视频号。"
                : "按勾选顺序动态创意循环。"
            }}
          </div>
        </aside>

        <aside class="side-col">
          <div class="side-card">
            <div class="side-title">
              <span>
                {{
                  method === "PER_ACCOUNT"
                    ? "账户内分配预览"
                    : method === "AVERAGE"
                      ? "平均分配预览"
                      : "创意分配预览"
                }}
              </span>
              <small>{{ previewRows.length }} 个动态创意</small>
            </div>
            <div v-if="previewRows.length > 0" class="preview-list">
              <div
                v-for="row in previewRows"
                :key="row.name"
                class="preview-row"
              >
                <span>{{ row.name }}</span>
                <span class="channel-pill">{{ displayName(row.channel) }}</span>
              </div>
            </div>
            <div v-else class="selected-empty">选择视频号后展示分配预览</div>
            <div class="hint">
              {{
                method === "PER_ACCOUNT"
                  ? "该账户下的动态创意按已选视频号顺序循环；每个账户必须至少选择 1 个。"
                  : method === "AVERAGE"
                    ? "视频号按全局动态创意顺序铺开，不足时从头循环。"
                    : "所有账户共用这组视频号，每个账户内的动态创意从第 1 个开始循环。"
              }}
            </div>
          </div>
          <div class="side-card rule-card">
            <div class="side-title">配置规则</div>
            <div class="rule-line">
              <span>统一配置</span><span>共用一组，账户内循环</span>
            </div>
            <div class="rule-line">
              <span>分账户配置</span><span>每账户独立选择</span>
            </div>
            <div class="rule-line">
              <span>平均分配</span><span>全局按创意铺开</span>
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

.channel-drawer {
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
  grid-template-columns: minmax(0, 1fr) 270px 282px;
  gap: 12px;
  min-height: 0;
  padding-top: 12px;
}

.pool-col,
.selected-col,
.side-col {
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

.pool-title {
  min-width: 0;
  max-width: 360px;
  overflow: hidden;
  font-weight: 400;
  color: hsl(var(--foreground) / 72%);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.channel-list {
  flex: 1;
  min-height: 0;
  padding: 9px;
  overflow-y: auto;
}

.channel-item {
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

.channel-item:hover {
  border-color: hsl(var(--primary) / 45%);
}

.channel-item.selected {
  background: hsl(var(--primary) / 12%);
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

.channel-item.selected .checkbox {
  background: hsl(var(--primary));
  border-color: hsl(var(--primary));
}

.channel-item.selected .checkbox::after {
  content: "✓";
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: $font-sm;
  color: hsl(var(--primary-foreground));
}

.channel-avatar {
  flex: none;
}

.channel-main {
  flex: 1;
  min-width: 0;
}

.channel-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.channel-meta {
  display: flex;
  gap: 7px;
  align-items: center;
  margin-top: 3px;
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
}

.type-tag {
  padding: 1px 6px;
  color: hsl(var(--primary));
  font-size: $font-sm;
  background: hsl(var(--primary) / 12%);
  border: 1px solid hsl(var(--primary) / 30%);
  border-radius: 4px;
}

.auth-tag {
  color: hsl(var(--success));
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
  min-width: 0;
  overflow: hidden;
  font-weight: 400;
  color: hsl(var(--foreground) / 72%);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selected-head small {
  flex: none;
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

.side-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  overflow-y: auto;
  background: hsl(var(--muted) / 45%);
}

.side-card {
  padding: 11px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.side-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.side-title small {
  font-size: $font-sm;
  color: hsl(var(--muted-foreground));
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

.channel-pill {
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

.hint {
  padding: 8px 9px;
  margin-top: 9px;
  font-size: $font-sm;
  line-height: 1.55;
  color: hsl(var(--primary));
  background: hsl(var(--primary) / 10%);
  border: 1px solid hsl(var(--primary) / 28%);
  border-radius: 6px;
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
