<script lang="ts" setup name="TencentWechatChannelsCard">
/**
 * 视频号配置卡片
 *
 * 配置存放在 creationInfo.configData.wechatChannelsConfig，
 * 支持统一配置 / 平均分配 / 分账户配置，交互与巨量抖音号一致。
 */
import type { AccountInfo } from "#/views/marketing/creation/creation";
import type {
  TencentWechatChannelsConfigData,
  TencentWechatChannelsDistributionRule
} from "#/views/marketing/creation/tencent/tencent";

import { computed } from "vue";

import { useVbenDrawer } from "@vben/common-ui";

import { Alert, Button, Card, Space, Tag } from "ant-design-vue";

import TencentWechatChannelDrawer
  from "#/views/marketing/creation/tencent/components/TencentWechatChannelDrawer.vue";
import {
  countWechatChannels,
  createEmptyWechatChannelsConfig,
  normalizeWechatChannelsConfig
} from "#/views/marketing/creation/tencent/tencent";

const props = withDefaults(
  defineProps<{
    accountInfo: AccountInfo[];
    disabled?: boolean;
    wechatChannelsConfig?: null | TencentWechatChannelsConfigData;
  }>(),
  {
    disabled: false,
    wechatChannelsConfig: null
  }
);

const emit = defineEmits<{
  "update:wechatChannelsConfig": [value: TencentWechatChannelsConfigData];
}>();

const [WechatChannelDrawerComp, drawerApi] = useVbenDrawer({
  connectedComponent: TencentWechatChannelDrawer
});

const methodLabelMap: Record<TencentWechatChannelsDistributionRule, string> = {
  ALL_SAME: "统一配置",
  AVERAGE: "平均分配",
  PER_ACCOUNT: "分账户配置"
};

const channelConfig = computed(() =>
  normalizeWechatChannelsConfig(props.wechatChannelsConfig)
);

const methodLabel = computed(
  () =>
    methodLabelMap[channelConfig.value.config.method] ??
    methodLabelMap.ALL_SAME
);

const totalCount = computed(() => countWechatChannels(channelConfig.value));

const channelNames = computed(() => {
  const names: string[] = [];
  const seen = new Set<string>();
  channelConfig.value.data.forEach((items) => {
    items.forEach((item) => {
      // 旧策略组只有 ID，名称与 ID 相同，不展示成长串
      if (
        item.channelName &&
        item.channelName !== item.channelId &&
        !seen.has(item.channelName)
      ) {
        seen.add(item.channelName);
        names.push(item.channelName);
      }
    });
  });
  return names;
});

const configuredAccounts = computed(() => {
  if (channelConfig.value.config.method !== "PER_ACCOUNT") {
    return props.accountInfo.length;
  }
  return props.accountInfo.filter(
    (account) =>
      (channelConfig.value.data.get(account.localAdvertiserId)?.length ?? 0) > 0
  ).length;
});

function openDrawer() {
  drawerApi.setData(channelConfig.value);
  drawerApi.open();
}

function updateConfig(data: TencentWechatChannelsConfigData) {
  emit("update:wechatChannelsConfig", normalizeWechatChannelsConfig(data));
}

function handleClear() {
  emit("update:wechatChannelsConfig", createEmptyWechatChannelsConfig());
}
</script>

<template>
  <div class="wechat-channels-card" :class="{ 'is-disabled': disabled }">
    <Card title="视频号配置" class="h-full">
      <div class="flex h-full flex-col">
        <div class="flex-1">
          <template v-if="totalCount > 0">
            <Space :size="8" wrap>
              <Tag color="geekblue">{{ methodLabel }}</Tag>
              <span class="text-sm text-gray-500">
                共 {{ totalCount }} 个视频号
              </span>
              <span
                v-if="channelConfig.config.method === 'PER_ACCOUNT'"
                class="text-sm text-gray-500"
              >
                · 覆盖 {{ configuredAccounts }} / {{ accountInfo.length }} 个账户
              </span>
              <span
                v-else-if="channelConfig.config.method === 'AVERAGE'"
                class="text-sm text-gray-500"
              >
                · 按动态创意平均分配
              </span>
              <span v-else class="text-sm text-gray-500">
                · 全部账户/创意共用
              </span>
            </Space>
            <div v-if="channelNames.length > 0" class="channel-tags">
              <Tag
                v-for="name in channelNames.slice(0, 3)"
                :key="name"
                :bordered="false"
                color="blue"
              >
                {{ name }}
              </Tag>
              <Tag v-if="channelNames.length > 3" :bordered="false">
                +{{ channelNames.length - 3 }}
              </Tag>
            </div>
          </template>
          <Alert v-else type="error" message="请配置视频号品牌" show-icon />
        </div>
        <div class="card-footer">
          <Space :size="8">
            <Button
              v-if="totalCount > 0"
              danger
              type="link"
              @click="handleClear"
            >
              清空
            </Button>
            <Button type="primary" @click="openDrawer">
              {{ totalCount > 0 ? "编辑" : "添加" }}
            </Button>
          </Space>
        </div>
      </div>
    </Card>

    <WechatChannelDrawerComp
      :account-info="accountInfo"
      @update:wechat-channels-config="updateConfig"
    />
  </div>
</template>

<style scoped lang="scss">
.wechat-channels-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  min-height: 0;

  &.is-disabled {
    pointer-events: none;
    opacity: 0.5;
    filter: grayscale(1);
  }
}

.channel-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.card-footer {
  display: flex;
  justify-content: center;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid hsl(var(--border));
}
</style>
