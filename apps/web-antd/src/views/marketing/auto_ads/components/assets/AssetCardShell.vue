<script setup lang="ts" name="AssetCardShell">
import type { AutoProxySupportedAsset } from '#/api/models/auto_proxy_ads';

import { Alert, Card, Space, Tag, Typography } from 'ant-design-vue';

withDefaults(
  defineProps<{
    asset: AutoProxySupportedAsset;
    reuse?: boolean;
  }>(),
  { reuse: false },
);
</script>

<template>
  <Card class="auto-task-card">
    <template #title>
      <Space :size="6">
        <span>{{ asset.label }}</span>
        <Tag
          :bordered="false"
          :color="asset.required ? 'blue' : 'default'"
          size="small"
        >
          {{ asset.required ? '必填' : '可选' }}
        </Tag>
      </Space>
    </template>
    <template #extra>
      <Typography.Text type="secondary" class="text-xs">
        {{ asset.matchRule }}
      </Typography.Text>
    </template>
    <slot></slot>
    <Alert
      v-if="reuse"
      class="mt-3"
      show-icon
      type="info"
      message="编译时直接复用策略组内该类资产，不查询数据库。"
    />
  </Card>
</template>
