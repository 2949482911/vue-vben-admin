<script lang="ts" setup name="AudiencePackageShow">
import type {
  AccountInfo,
  AudienceConfigData,
} from '#/views/marketing/creation/creation';

import { computed } from 'vue';

import { Alert, List, ListItem, Space, Tag, Typography } from 'ant-design-vue';

import { RuleMethod } from '#/views/marketing/creation/creation_enums';

const props = defineProps<{
  accountInfo?: AccountInfo[];
  audience: AudienceConfigData | null;
}>();

/** 将 Map 转换为数组供 List 使用 */
const audienceEntries = computed(() => {
  if (!props.audience?.data || !(props.audience.data instanceof Map)) {
    return [];
  }
  return [...props.audience.data.entries()];
});

const totalCount = computed(() =>
  audienceEntries.value.reduce(
    (total, [, packageList]) => total + (packageList?.length ?? 0),
    0,
  ),
);

const methodLabel = computed(() => {
  switch (props.audience?.config?.method) {
    case RuleMethod.ALL: {
      return '全部相同';
    }
    case RuleMethod.ACCOUNT: {
      return '按账户分配';
    }
    case RuleMethod.AVG: {
      return '平均分配';
    }
    default: {
      return '全部相同';
    }
  }
});

const isAllSame = computed(
  () =>
    props.audience?.config?.method === RuleMethod.ALL ||
    props.audience?.config?.method === RuleMethod.AVG,
);

const allPackages = computed(() =>
  audienceEntries.value.flatMap(([, packageList]) => packageList),
);

const accountGroups = computed(() =>
  audienceEntries.value.map(([accountKey, packages]) => ({
    key: accountKey,
    name: accountName(accountKey),
    packages,
  })),
);

function accountName(accountKey: string) {
  const account = props.accountInfo?.find(
    (item) => item.localAdvertiserId === accountKey,
  );
  return account?.advertiserName || accountKey;
}
</script>

<template>
  <Space
    v-if="audienceEntries.length > 0"
    class="w-full"
    direction="vertical"
    size="small"
  >
    <Space align="center" size="small" wrap>
      <Typography.Text type="secondary">分配方式：</Typography.Text>
      <Tag>{{ methodLabel }}</Tag>
      <Typography.Text type="secondary">
        共 {{ totalCount }} 个定向包
      </Typography.Text>
    </Space>

    <List v-if="isAllSame" :data-source="allPackages" size="small">
      <template #renderItem="{ item }">
        <ListItem>
          <Tag>{{ item.name }}</Tag>
        </ListItem>
      </template>
    </List>

    <List v-else :data-source="accountGroups" size="small">
      <template #renderItem="{ item }">
        <ListItem>
          <Space class="w-full" direction="vertical" size="small">
            <Space align="center" size="small" wrap>
              <Typography.Text type="secondary">
                {{ item.name }}
              </Typography.Text>
              <Tag>{{ item.packages.length }} 个</Tag>
            </Space>
            <Space size="small" wrap>
              <Tag v-for="pkg in item.packages" :key="pkg.id">
                {{ pkg.name }}
              </Tag>
            </Space>
          </Space>
        </ListItem>
      </template>
    </List>
  </Space>

  <Alert v-else message="请选择定向包" show-icon type="error" />
</template>
