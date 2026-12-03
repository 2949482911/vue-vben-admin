<script setup lang="ts">
import type { PlatformAssetColumns, PlatformAssetFilters } from "../types";

import AssetTypeTable from "../AssetTypeTable.vue";

defineOptions({ inheritAttrs: false });

defineProps<{
  filters: PlatformAssetFilters;
  platform: string;
}>();

const booleanText = ({ cellValue }: { cellValue: any }) =>
  cellValue ? "是" : "否";

const columns: PlatformAssetColumns = [
  {
    field: "assetName",
    title: "视频号",
    minWidth: 260,
    slots: { default: "assetName" },
  },
  {
    field: "assetId",
    title: "视频号 ID",
    width: 220,
    showOverflow: "tooltip",
  },
  {
    field: "authorizationStatus",
    title: "授权状态",
    width: 130,
    showOverflow: "tooltip",
  },
  {
    field: "authorizationScope",
    title: "授权范围",
    width: 140,
    showOverflow: "tooltip",
  },
  {
    field: "adAccount",
    title: "营销专用",
    width: 100,
    formatter: booleanText,
  },
  {
    field: "disabled",
    title: "可用状态",
    width: 100,
    formatter: ({ cellValue }: { cellValue: any }) =>
      cellValue ? "不可用" : "可用",
  },
  {
    field: "disableMessage",
    title: "禁用原因",
    width: 200,
    showOverflow: "tooltip",
  },
  {
    field: "labelNames",
    title: "本地标签",
    width: 220,
    slots: { default: "labels" },
  },
  {
    field: "actions",
    title: "操作",
    width: 140,
    fixed: "right",
    slots: { default: "actions" },
  },
];
</script>

<template>
  <AssetTypeTable
    v-bind="$attrs"
    asset-type="wechat_channels"
    :columns="columns"
    :filters="filters"
    :platform="platform"
  />
</template>
