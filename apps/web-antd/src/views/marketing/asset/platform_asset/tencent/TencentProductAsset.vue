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

const priceText = ({ cellValue }: { cellValue: any }) => {
  if (cellValue === null || cellValue === undefined || cellValue === "") {
    return "—";
  }
  const price = Number(cellValue);
  return Number.isNaN(price) ? String(cellValue) : price.toFixed(2);
};

const columns: PlatformAssetColumns = [
  {
    field: "assetName",
    title: "商品",
    minWidth: 280,
    slots: { default: "assetName" },
  },
  {
    field: "assetId",
    title: "商品 ID",
    width: 190,
    showOverflow: "tooltip",
  },
  {
    field: "productCatalogId",
    title: "商品库 ID",
    width: 170,
    showOverflow: "tooltip",
  },
  {
    field: "price",
    title: "价格",
    width: 110,
    formatter: priceText,
  },
  {
    field: "brandName",
    title: "品牌",
    width: 140,
    showOverflow: "tooltip",
  },
  {
    field: "firstCategoryName",
    title: "一级类目",
    width: 150,
    showOverflow: "tooltip",
  },
  {
    field: "video",
    title: "视频商品",
    width: 100,
    formatter: booleanText,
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
    asset-type="product"
    :columns="columns"
    :filters="filters"
    :platform="platform"
  />
</template>
