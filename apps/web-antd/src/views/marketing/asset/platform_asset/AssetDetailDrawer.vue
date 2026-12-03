<script setup lang="ts" name="AssetDetailDrawer">
/**
 * 媒体资产 — 详情（按 assetType 展示巨量返回字段，枚举值首版直接展示原值）
 */
import type {
  PlatformAssetItem,
  PlatformAssetType,
} from '#/api/models/platform_asset';

import { computed } from 'vue';

import {
  Avatar,
  Button,
  Descriptions,
  Drawer,
  Space,
  Tag,
  Typography,
} from 'ant-design-vue';

import { getLabelColor } from '#/views/marketing/account/label/constants';

const props = defineProps<{
  asset: null | PlatformAssetItem;
  open: boolean;
}>();

const emit = defineEmits<{
  tag: [PlatformAssetItem];
  'update:open': [boolean];
}>();

const visible = computed({
  get: () => props.open,
  set: (value) => emit('update:open', value),
});

const TYPE_LABEL: Record<PlatformAssetType, string> = {
  aweme: '抖音号',
  product: '商品',
  product_library: '商品库',
  wechat_channels: '视频号',
};

const PLATFORM_LABEL: Record<string, string> = {
  bytedance: '巨量引擎',
  tencent: '腾讯广告',
};

const platformLabel = computed(
  () =>
    PLATFORM_LABEL[props.asset?.platform ?? ''] ?? props.asset?.platform ?? '-',
);

const typeLabel = computed(() =>
  props.asset ? TYPE_LABEL[props.asset.assetType] : '-',
);

const thumb = computed(
  () =>
    props.asset?.imageUrl ??
    props.asset?.imagesUrl?.[0] ??
    props.asset?.backupImages?.[0] ??
    props.asset?.icon ??
    props.asset?.productImageUrl,
);

function text(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

const detailFields = computed(() => {
  const asset = props.asset;
  if (!asset) return [];
  const base = [
    { label: '媒体平台', value: platformLabel.value },
    { label: '资产类型', value: typeLabel.value },
    { label: '资产 ID', value: asset.assetId },
  ];
  if (asset.assetType === 'wechat_channels') {
    return [
      ...base,
      { label: '授权状态', value: text(asset.authorizationStatus) },
      { label: '授权范围', value: text(asset.authorizationScope) },
      { label: '授权子范围', value: text(asset.authorizationSubScope) },
      { label: '营销专用', value: asset.adAccount ? '是' : '否' },
      { label: '可用状态', value: asset.disabled ? '不可用' : '可用' },
      { label: '禁用原因', value: text(asset.disableMessage) },
      { label: '创建时间', value: text(asset.createdTime) },
      { label: '修改时间', value: text(asset.lastModifiedTime) },
    ];
  }
  if (asset.assetType === 'aweme') {
    return [
      ...base,
      { label: '账号类型', value: text(asset.awemeUserType) },
      { label: '授权类型', value: text(asset.authType) },
      { label: '授权状态', value: text(asset.authStatus) },
      { label: '共享类型', value: text(asset.shareType) },
      { label: '授权到期', value: text(asset.authAutoExpireDate) },
      { label: '开始时间', value: text(asset.startTime) },
      { label: '结束时间', value: text(asset.endTime) },
      { label: '授权场景', value: text(asset.authScenarios) },
      { label: '备注', value: text(asset.note) },
    ];
  }
  if (asset.assetType === 'product_library') {
    if (asset.platform === 'tencent') {
      return [
        ...base,
        { label: '商品库类型', value: text(asset.productCatalogType) },
        { label: '行业类型', value: text(asset.productCatalogVertical) },
        { label: '商品库状态', value: text(asset.productCatalogStatus) },
        { label: '推荐方式', value: text(asset.productRecommendMethods) },
        { label: 'DeepLink', value: text(asset.deepLinkEnabled) },
      ];
    }
    return [
      ...base,
      { label: '店铺类型', value: text(asset.storeType) },
      { label: '来源', value: text(asset.source) },
      { label: '账号类型', value: text(asset.accountType) },
      { label: '创建时间', value: text(asset.platformCreateTime) },
      { label: '修改时间', value: text(asset.platformModifyTime) },
      { label: '历史账号类型', value: text(asset.historyAccountType) },
    ];
  }
  if (asset.assetType === 'product' && asset.platform === 'tencent') {
    return [
      ...base,
      { label: '商品库 ID', value: text(asset.productCatalogId) },
      { label: '客户商品 ID', value: text(asset.productOuterId) },
      { label: '商品简称', value: text(asset.productShortName) },
      { label: '价格', value: text(asset.price) },
      { label: '品牌', value: text(asset.brandName) },
      { label: '品牌 ID', value: text(asset.brandId) },
      { label: '一级类目', value: text(asset.firstCategoryName) },
      { label: '二级类目', value: text(asset.secondCategoryName) },
      { label: '三级类目', value: text(asset.thirdCategoryName) },
      { label: '四级类目', value: text(asset.fourthCategoryName) },
      { label: '视频商品', value: asset.video ? '是' : '否' },
      { label: '数据源', value: text(asset.dataSource) },
      { label: '描述', value: text(asset.description) },
      { label: '自定义数据', value: text(asset.customData) },
    ];
  }
  return [
    ...base,
    { label: '商品状态', value: text(asset.productStatus) },
    { label: '审核状态', value: text(asset.auditStatus) },
    { label: '类目 ID', value: text(asset.categoryId) },
    { label: '品牌 ID', value: text(asset.brandId) },
    { label: '库存', value: text(asset.stock) },
    { label: '创建时间', value: text(asset.platformCreateTime) },
    { label: '修改时间', value: text(asset.platformModifyTime) },
    { label: '拒绝原因', value: text(asset.reason) },
  ];
});
</script>

<template>
  <Drawer v-model:open="visible" :width="480">
    <template #title>
      <div class="flex items-center gap-2">
        <span>资产详情</span>
        <Tag :bordered="false" color="blue">{{ typeLabel }}</Tag>
      </div>
    </template>

    <template v-if="asset">
      <div class="flex items-start gap-3">
        <Avatar
          :size="48"
          :src="thumb"
          class="shrink-0 !bg-primary/10 !text-primary"
          shape="square"
        >
          {{ asset.assetName?.slice(0, 1) }}
        </Avatar>
        <div class="min-w-0 flex-1">
          <Typography.Title :level="5" class="!mb-0 break-all">
            {{ asset.assetName }}
          </Typography.Title>
          <div class="mt-1 text-xs text-muted-foreground">
            {{ platformLabel }} · {{ typeLabel }} · {{ asset.assetId }}
          </div>
        </div>
      </div>

      <Descriptions :column="1" bordered class="mt-4" size="small">
        <Descriptions.Item
          v-for="field in detailFields"
          :key="field.label"
          :label="field.label"
        >
          {{ field.value }}
        </Descriptions.Item>
      </Descriptions>

      <div class="mt-4">
        <div class="mb-2 text-sm font-medium">本地标签</div>
        <Space v-if="(asset.labelNames ?? []).length" :size="[4, 4]" wrap>
          <Tag
            v-for="name in asset.labelNames"
            :key="name"
            :bordered="false"
            :color="getLabelColor(name)"
          >
            {{ name }}
          </Tag>
        </Space>
        <Typography.Text v-else type="secondary" class="text-xs">
          暂无本地标签
        </Typography.Text>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2">
        <Button v-if="asset" @click="emit('tag', asset)">打标签</Button>
        <Button type="primary" @click="visible = false">关闭</Button>
      </div>
    </template>
  </Drawer>
</template>
