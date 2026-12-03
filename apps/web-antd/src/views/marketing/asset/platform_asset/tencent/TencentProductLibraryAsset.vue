<script setup lang="ts">
import type { PlatformAssetColumns, PlatformAssetFilters } from "../types";

import AssetTypeTable from "../AssetTypeTable.vue";

defineOptions({ inheritAttrs: false });

defineProps<{
  filters: PlatformAssetFilters;
  platform: string;
}>();

const columns: PlatformAssetColumns = [
  {
    field: "assetName",
    title: "商品库",
    minWidth: 260,
    slots: { default: "assetName" },
  },
  {
    field: "assetId",
    title: "商品库 ID",
    width: 190,
    showOverflow: "tooltip",
  },
  {
    field: "productCatalogType",
    title: "商品库类型",
    width: 150,
    showOverflow: "tooltip",
  },
  {
    field: "productCatalogVertical",
    title: "行业类型",
    width: 150,
    showOverflow: "tooltip",
  },
  {
    field: "productCatalogStatus",
    title: "商品库状态",
    width: 140,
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
    asset-type="product_library"
    :columns="columns"
    :filters="filters"
    :platform="platform"
  />
</template>
