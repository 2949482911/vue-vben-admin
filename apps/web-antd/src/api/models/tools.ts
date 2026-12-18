import type { BaseItem } from '#/api/models/core';
/** 穿山甲商品查询 */
export interface CreateSystemMetric {
  page: number;
  pageSize: number;
  appId: string;
  appSecret: string;
  title: string;
  priceMin: number;
  priceMax: number;
  sellNumMin: number;
  sellNumMax: number;
  searchType: number;
  orderType: number;
  cosFeeMin: number;
  cosFeeMax: number;
  cosRatioMin: number;
  cosRatioMax: number;
  activityId: number;
}

/** 穿山甲商品列表 */
export interface ProductPangolinItem {
  activity_id: number;
  cos_fee: number;
  cos_ratio: number;
  coupon_price: string;
  cover: string;
  detail_url: string;
  ext: string;
  first_cid: string;
  in_stock: boolean;
  is_kol_product: boolean;
  limit_min_sale: boolean;
  post_free: boolean;
  price: string;
  product_id: string;
  sales: string;
  second_cid: string;
  shop_id: string;
  shop_name: string;
  third_cid: string;
  title: string;
}

/** 工具-下载中心列表 */
export interface DownloadCenterItem extends BaseItem {
  bizProjectId?: null | number | string;
  downloadUrl: string;
  errorCode?: null | string;
  maxRetry?: null | number;
  message?: null | string;
  name: string;
  querySummary?: null | string;
  requestSnapshot?: null | string;
  retryCount?: null | number;
  retryable?: null | boolean;
  taskKind?: null | string;
  taskState: number;
  taskStateName?: null | string;
  type: string;
  typeName?: null | string;
}
/** 工具-下载中心列表-查询参数 */
export interface GetDownloadCenterItem extends BaseItem {
  name: string;
  type: string;
  taskState: string;
  createUsername: string;
}
// 工具-导出RTA数据
export interface ExportRTADataItem {
  timeRange: string[];
  toMediaType: string;
  fromMediaType: string;
  type: string;
}
