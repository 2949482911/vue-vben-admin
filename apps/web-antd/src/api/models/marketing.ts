import type { BaseItem, PageRequestParams } from "#/api/models/core";
import type { RuleType } from "#/constants/enums";

import { type PlatformCreation } from "#/views/marketing/creation/creation";

/**
 * 账户请求
 */
export interface AdvertiserPageRequest extends PageRequestParams {
  advertiserId?: string;
  advertiserName?: string;
  putStatus?: number;
  platform?: string;
  putStatue?: number;
  advertiserRole: Array<string>;
  projectId?: string;
}

/**
 * 账户列表
 */
export interface AdvertiserItem extends BaseItem {
  platform: string;
  advertiserId: string;
  advertiserName: string;
  roleType: string;
  remark: string;
  advertiserRole: string;
  advertiserRoleName?: string;
  platformRemark: string;
  putStatue: number;
  platformStatus: string;
  balance: number;
  dailyBudget: number;
  companyName: string;
  putStatus: number;
  projectId: string;
  platformAuditState: string;
  config: Map<string, any>;
  customer?: "";
  saleId?: "";
  tagId: string;
  tagIds?: Array<number | string>;
  tagNames?: string[];
  accessToken: string;
  hourlyState: number;
  tagName: string;
  authStatus: number;
  authStatusName: string;
}

// 拉取历史列表
export interface HistoryItem extends BaseItem {
  taskType: string;
  source: string;
  localAdvertiserId: string;
  startTime: string;
  endTime: string;
  taskStatus: number;
  retry: number;
  taskStartTime: string;
  taskEndTime: string;
}

export interface CreateAdvertiserRequest {
}

export interface UpdateAdvertiserRequest extends AdvertiserDeveloperBindRequest {
  id: string;
  putStatue: number;
  remark: string;
  projectId: string;
  companyName: string;
}

// 返回的子账户列表
export interface AccountChildResponse {
  advertiserId: string;
  advertiserName: string;
  exist: boolean;
}

// 导入子账户
export interface ImportChildRequest {
  id: string;
  advertiserIds: Array<string>;
  /** 后端允许为空，仅在选择项目时校验项目是否存在 */
  projectId?: string;
}

/**
 * 账户授权请求iD
 */
export interface AuthAdvertiserRequest {
  platform: string;
  developerId?: string;
  /** 授权账号类型，仅腾讯需要：ACCOUNT_TYPE_QQ / ACCOUNT_TYPE_WECHAT */
  accountType?: string;
  /**
   * 腾讯实名认证令牌(user_token)授权标识，非空即获取该授权地址
   * （后端 PlatformAdvertiserAuthUrlRequest#isTencentUserAuth）
   */
  subType?: string;
  /** userToken 授权指定的账户主键（platform_advertiser.id），仅 subType 非空时必填 */
  advertiserId?: string;
}

/**
 * 开发者
 */

export interface DeveloperPageRequest extends PageRequestParams {
  platform?: string;
  name?: string;
  status?: number;
}

export interface DeveloperItem extends BaseItem {
  platform: string;
  name: string;
  apiKey: string;
  apiSecret: string;
  remark: string;
  authCount: string;
}

export interface CreateDeveloperRequest {
  platform: string;
  name: string;
  apiKey: string;
  apiSecret: string;
  remark: string;
}

export interface UpdateDeveloperRequest extends CreateDeveloperRequest {
  id: string;
}

// 报表

export interface CreateSystemMetric {
  id?: string;
  ename: string;
  cname: string;
  reportType: string;
  description: string;
  metricType: number;
  formula: string;
  tags: Array<number>;
  platformMetricMap: Array<PlatformMetricMap>;
  implMethod: string;
}

export interface UpdateMetric extends CreateSystemMetric {
  id: string;
}

export interface SystemMetricPageRequest extends PageRequestParams {
  ename: string;
  cname: string;
}

export interface MetricPageRequest {
  metricGroupId?: string;
  reportType?: string;
}

export interface MetricItem extends BaseItem {
  ename: string;
  cname: string;
  description: string;
  metricType: number;
  formula: string;
  tags: Array<number>;
  platformMetricMap: Array<Map<string, any>>;
  calculateLogic: Array<string>;
  implMethod: string;
  isSystem: boolean;
  isCustom: boolean;
  calculateSort: number;
  reportType: string;
  sort: number;
  platform: string;
  metricGroupName: string;

}

export interface PlatformMetricMap {
  platform: string;
  metricName: string;
}

// 报表数据响应（结构与后端 AdReportResponse 一致）
export interface AdReportResponse {
  /** 数据列，顺序为「维度列 + 伴随名称列 + 指标列」 */
  columns: Array<string>;
  /** 字段名 -> 中文名映射 */
  cname: Record<string, string>;
  /** 本次参与聚合的维度 */
  dims: Array<string>;
  /** 明细行 */
  items: Array<Record<string, any>>;
  /** 合计行，前端取第 0 项 */
  summary: Array<Record<string, any>>;
}

/**
 * project request/response/page class
 */

export interface ProjectPageRequest extends PageRequestParams {
  name?: string;
  projectType?: number;
  packageName?: string;
  size?: number;
}

export interface ProjectItem extends BaseItem {
  name: string;
  projectType: string;
  packageName: string;
  description: string;
  icon: string;
  miniProgramId: string;
  appId: string;
  downloadUrl: string;
}

export interface CreateProjectRequest {
  id?: string;
  name: string;
  projectType: string;
  packageName: string;
  description: string;
  icon: string;
  miniProgramId: string;
  appId: string;
  downloadUrl: string;
}

export interface UpdateProjectRequest extends CreateProjectRequest {
  id: string;
}

export interface ReportFilter {
  field: string;
  operator: number;
  values: string[];
}

export interface AdReportRequest {
  /** 时间范围 */
  dateTimeRange: string[];
  /** 维度 */
  dims: string[];
  /** 查询指标 */
  queryMetric: string[];
  /** 平台 */
  platform?: ReportFilter[];
  /** 账户名字 */
  filters?: ReportFilter[];
  decimalPoint?: number;
  /** 是否返回字段中文名映射 */
  needCname?: boolean;
  /** 是否返回全部指标（含未查询指标） */
  needAllMetric?: boolean;
}

export interface ReportTemplate {
  name: string;
  type: string;
  remark: string;
  template: Record<string, any>;
}

export interface UpdateReportTemplate extends ReportTemplate {
  id: string;
}

/** 搜索的数据传给子组件用来保存模板*/
export interface searchDataFilter {
  advertiserId: string[];
  dims: string[];
  platform: string[];
  projectId: string;
  queryMetric: string[];
  dateTimeRange?: [string, string];
  campaign_id?: string[];
  adgroup_id?: string[];
  promotion_id?: string[];
  creative_id?: string[];
  decimalPoint: number;
  /** 列顺序（field 数组，按用户调整后的顺序排列） */
  columnOrder?: string[];
}

/** 模板列表数据类型*/
export interface templateListType {
  page: number;
  pageSize: number;
  name?: string;
  type?: string;
}

/** 删除模板列表数据类型*/
export interface delTemplate {
  targetIds: string[];
  type: string;
  values: Record<string, any>;
}

/** 模板列表数据每项类型*/
export interface TemplateDto {
  id: string;
  mainId: string;
  name: string;
  type: string;
  status: number;
  del: number;
  orgId: string;
  orgCode: string;
  createdBy: string;
  createUsername: string;
  createTime: string;
  updatedBy: string;
  updateUsername: string;
  updateTime: string;
  remark: null | string;
  template: Record<string, any>;
}

// 素材库

/** 目录树*/
export interface FolderItem {
  /** 子节点 */
  children: FolderItem[];
  /** 创建时间 */
  createTime: string;
  /** 创建人名称 */
  createUsername: string;
  /** 创建人 ID */
  createdBy: string;
  /** 当前节点 ID */
  id: string;
  /** 层级 */
  level: number;
  /** 文件夹名称 */
  name: string;
  /** 父级 ID */
  parentId: string;
  /** 备注 */
  remark: string;
  /** 根节点 ID */
  rootId: string;
  /** 状态：1 启用 / 0 禁用 */
  status: number;
  /** 更新时间 */
  updateTime: string;
  /** 更新人名称 */
  updateUsername: string;
  /** 更新人 ID */
  updatedBy: string;
}

/** 创建文件夹和编辑文件夹的type */
export interface CreateFolderParams {
  id?: string;
  name: string;
  parentId?: string;
  remark?: string;
}

/** 素材列表数据类型 */
export interface MaterialListParams {
  name?: string;
  albumId?: string;
  type?: number; // 类型 1 图片 2 视频 3 音频
  pageSize: number;
  page: number;
  needAlbum?: boolean; // 是否需要文件夹
  fileMd5?: Array<string>; // 文件MD5
  format?: number; // 格式 1 横版 2 竖版
  aspectXy?: Array<string>; // 宽高比
  aspectRatio?: Array<string>; //
  timeRange?: Array<string>; //  时间范围查询
  /** 标签ID筛选 */
  tagIds?: Array<number | string>;
}

/** 上传素材 */
export interface FileInfo extends BaseItem {
  /** 名称 */
  name: string;
  /** 相册 ID */
  albumId: string;
  /** 文件 MD5 */
  fileMd5: string;
  /** 文件大小（字节） */
  fileSize: number;
  /** 文件地址 */
  fileUrl: string;
  /** 缩略图地址 */
  thumbnailUrl: string;
  /** 图片高度 */
  height: number;
  /** 图片宽度 */
  width: number;
  /** 标签ID数组（platform_advertiser_tag.id） */
  labelIds?: Array<number | string>;
}

/** 编辑素材 */
export interface EditPaletteParams {
  id: string;
  name: string;
  albumId: string;
}

/** 全部文件 */
export interface AllFilesParams {
  name?: string;
  albumId?: string;
}

/** 临时凭证 */
export interface voucherParams {
  accessKeyId: string;
  accessKeySecret: string;
  expiration: string;
  securityToken: string;
}

/** 广告主新增开发者下拉 */
export interface DeveloperItems {
  id: string;
  name: string;
  platform: string;
  apiKey: string;
  apiSecret: string;
  status: number;
  isSystem: number;
  authCount: string;
  remark: string;
  createTime: string;
  updateTime: string;
  createdBy: string;
  updatedBy: string;
  createUsername: string;
  updateUsername: string;
}

export interface DeveloperListResponse {
  items: DeveloperItems[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

/** 华为商店 */
export interface AdvertiserDeveloperBindRequest {
  platform: string;
  advertiserId: string;
  advertiserName: string;
  developerId: string;
  config: Record<string, any>;
  advertiserRole: string;
  putStatus: number;
  projectId: string;
  remark: string;
  companyName: string;
  customer?: string;
  saleId?: string;
  apiId?: string;
  apiKey?: string;
}

export interface PageResult {
  items: [];
  total: number;
  page: number;
  pageSize: number;
}

/** 账户消耗详情 */
export interface AdvertiserCostDetailType {
  // page: number;
  // pageSize: number;
  platform: string;
  dateTime: [string, string];
  dims: string[];
  advertiserId: string[];
  huwaweiAppIdList: string[];
  developerId: string[];
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

/** 账户消耗详情-appName下拉请求接口类型 */
export interface AppNameOptionsType {
  platform: string;
  developerId?: string;
}

/** 广告效果数据-广告联动下拉 */
export interface PlatformMatchRequest {
  platform: string;
  type: string;
  platformAccountIds: string[];
  campaignIds?: string[];
  groupIds?: string[];
  promotionIds?: string[];
}

export interface ImportDataType {
  platform: string;
  files: FormData;
}

/** 账户消耗详情-账户名字下拉请求接口类型 */
export interface AdCompanyOptionsType {
  platform: string;
}

export interface ExportAllDataType {
  platform?: string;
  advertiserId?: string;
  advertiserName?: string;
  advertiserRole?: string;
  putStatue?: number;
  projectId?: string;
  parentId?: string;
  ids?: string;
  hourlyState?: number;
}

/** 营销-资产-标题包查询 */
export interface GetTitlePackType {
  platform?: string;
  title?: string;
  projectId?: string;
  page: number;
  pageSize: number;
}

/** 营销-资产-标题包删除 */
export interface DelTitlePackType {
  targetIds: string[];
  type: string;
}

/** 营销-资产-标题包新建/修改 */
export interface TitlePackItem {
  id?: string;
  title: string;
  platform: string;
  projectId: string;
  titles: string[];
}

/** 营销-资产-定向包查询 */
export interface GetTargetedPackageType {
  platform?: string;
  name?: string;
  platformAdvertiserId?: string;
  page: number;
  pageSize: number;
}

/** 营销-资产-定向包新建 */
export interface NewTargetedPackageType {
  localAdvertiserId?: string;
  name: string;
  platform?: string;
  platformAdvertiserId?: string;
  remark?: string;
  /** 标签ID数组（platform_advertiser_tag.id） */
  labelIds?: Array<number | string>;
  config?: {
    sexList?: string[];
    ageList?: string[];
    interestSet?: string[];
    installedApp?: number;
    androidVersionSet?: string;
    phonePriceSet?: string;
    network?: number;
    phoneSeriesSet?: string;
    networkOperatorSet?: string;
    region?: {
      regionCodeList?: string[];
      stayType?: number;
    };
    installBehavior?: {
      period?: number;
      behavior?: number;
    };
    startBehavior?: {
      period?: number;
      behavior?: number;
    };
  };
}

/** 定向包类型 */
export interface TargetedPackageTypeItem extends BaseItem {
  id: string;
  name: string;
  platform: string;
  platformAdvertiserId: string;
  config: object;
  remark: string;
  // 定向类型: package=定向包, normal=常规定向
  type?: string;
  // 媒体ID
  mediaId: string;
}

/** 标题包类型 */
export interface TitlePackageItem extends BaseItem {
  projectName: string;
  title: string;
  createdBy: string;
  platform: string;
  projectId: string;
  updatedBy: string;
  advertiserName: string;
  titles: string[];
  config: any;
}

/** 创编任务-查询任务列表 */
export interface GetCreationTaskType extends PageRequestParams {
  platform?: string;
  name?: string;
  taskStatus?: number;
  projectId?: string;
}

/** 创编任务列表数据结构 */
export interface CreationTaskItem extends BaseItem {
  platform?: string;
  name?: string;
  projectId?: string;
  ruleType?: RuleType;
  commitAdvertiserCount?: number;
  commitCampaignCount?: number;
  successCampaignCount?: number;
  commitAdGroupCount?: number;
  successAdGroupCount?: number;
  commitPromotionCount?: number;
  successPromotionCount?: number;
  commitCreativeCount?: number;
  successCreativeCount?: number;
  startTime?: string;
  endTime?: string;
  taskStatus?: number;
}

/**
 * 任务中心-列表请求参数
 */
export interface TaskBatchCenterListPageRequest extends PageRequestParams {
  /** 任务名称模糊搜索 */
  name?: string;
  /** 操作类型 */
  optionType?: string;
  /** 任务状态: 1待处理 2处理中 3已完成 4失败 */
  taskStatus?: number;
}

/**
 * 任务中心-详情请求参数
 */
export interface TaskBatchCenterDetailPageRequest extends PageRequestParams {
  /** 主任务ID */
  taskId: number;
}

/**
 * 任务中心-任务列表项
 */
export interface TaskBatchCenterItem extends BaseItem {
  /** 任务名称 */
  name?: string;
  /** 操作类型 */
  optionType?: string;
  /** 提交数量 */
  totalCount?: number;
  /** 成功数量 */
  successCount?: number;
  /** 失败数量 */
  failedCount?: number;
  /** 待处理数量 */
  pendingCount?: number;
  /** 任务状态: 1待处理 2处理中 3已完成 4失败 */
  taskStatus?: number;
  /** 任务状态名称 */
  taskStatusName?: string;
  /** 进度百分比 */
  progressPercent?: number;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
}

/**
 * 任务中心-任务详情项
 */
export interface TaskBatchCenterDetailItem {
  /** 资产批次：资产类型（character / scene） */
  assetId?: number | string;
  assetType?: string;
  id?: number;
  /** 任务类型 */
  optionType: string;
  /** 媒体 */
  platform: string;
  /** 该批次结果码，0 成功 */
  code?: number;
  /** 结果信息，失败时为媒体返回的原因 */
  message?: string;
  /** 媒体请求ID */
  requestId?: string;
  /** 目标ID数组 */
  targetIds?: string[];
  /** 请求参数 */
  requestParams?: Record<string, any>;
  /** 执行结果: SUCCESS/FAILED */
  result: string;
  /** 记录时间 */
  createTime?: string;
}

/**
 * 任务中心-任务进度详情（主表 + 子表明细）
 */
export interface TaskBatchCenterProgressResponse {
  /** 任务ID */
  taskId?: number;
  /** 媒体 */
  platform?: string;
  /** 任务名称 */
  name?: string;
  /** 操作类型 */
  optionType?: string;
  /** 任务状态: 1待处理 2处理中 3已完成 4失败 */
  taskStatus?: number;
  /** 任务状态名称 */
  taskStatusName?: string;
  /** 提交数量 */
  totalCount?: number;
  /** 成功数量 */
  successCount?: number;
  /** 失败数量 */
  failedCount?: number;
  /** 待处理数量 */
  pendingCount?: number;
  /** 已处理数量（资产补图批次使用） */
  processedCount?: number;
  /** 进度百分比 */
  progressPercent?: number;
  /** 任务失败原因 */
  errorMsg?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 明细列表 */
  items?: TaskBatchCenterDetailItem[];
}

// 账户标签
export interface LabelItem extends BaseItem {
  name?: string;
  remark?: string;
}

/** 账户标签-查询任务列表 */
export interface GetLabelItemType extends PageRequestParams {
  name?: string;
}

/** 账户标签-新增任务列表 */
export interface NewLabelItemType {
  name?: string;
  remark?: string;
}

/** 账户标签-编辑任务列表 */
export interface EditLabelItemType {
  id: string;
  name?: string;
  remark?: string;
}

/** 营销-资产-标题包删除 */
export interface DelLabelItemType {
  targetIds: string[];
  type: string;
}

/** 营销-创编-Vivo营销-广告主-广告投放资质ID */
export interface AdInvestmentType {
  advertiserId: string[];
}

/** 营销-创编-Vivo营销-广告创意素材组-广告创意类型 */
export interface AdCreativeType {
  advertiserId: string[];
  displayType: number;
  adType: number;
  mediaType: number;
  positionType: number;
  genType: number;
}

/** 营销-创编-Vivo营销-广告创意素材组-投放虚拟位置 */
export interface VirtualLocationType {
  advertiserId: string[];
  normId: number;
  displayType: number;
  adType: number;
  mediaType: number;
}

/** 营销-创编-Vivo营销-提交审核 */
export interface VivoSubmitType {
  name: string;
  platform: string;
  projectId: string;
  ruleType: string;
  version: string;
  fullParamsData: string;
  configArea: string;
  // 附加参数
  extraParams: any;
}

/** 营销-创编-Vivo营销-策略组 */
export interface StrategyGropType<T = any> extends BaseItem {
  name: string;
  platform: string;
  projectId: string;
  config: string;
  configObj: PlatformCreation<T>;
  version: string;
  /** 媒体子类型，区分同平台下不同版本（如 vivo/vivo2.0、bytedance/bytedance_std） */
  subType?: string;
  /** 策略组标签 ID 数组 */
  labelIds?: Array<number | string>;
  /** 策略组标签名称（列表返回） */
  labelNames?: string[];
}

export interface GetStrategyGropType extends PageRequestParams {
  name: string;
  platform: string;
  projectId: string;
  subType?: string;
  /** 策略组标签 ID（可选） */
  labelId?: string;
}

export interface UpdateStrategyGropType extends StrategyGropType {
  id: string;
}

export interface MetricGroupType extends BaseItem {
  name: string;
  description: string;
  isChecked?: boolean;
}

export interface MetricGroupPageRequest extends BaseItem {
  name: string;
}

export interface UpdateMetricGroupType extends MetricGroupType {
  id: string;
}

export interface pushConfigType {
  pushMethod: number;
  emailAddress: string;
}

export interface ReportSubscriptionItem {
  name: string;
  type: string;
  queryMetric: string[];
  status: number;
  config: searchDataFilter;
  subscribeDateTimeRange: [string, string];
  pushConfig: Record<string, string[]>[];
  sendDateTime: string[];
  weeks: number[];
  days: number[];
  dayRange: number;
}

export interface UpdateSubscribeType extends ReportSubscriptionItem {
  id: string;
}

/** 腾讯商品库查询请求：多账户取交集 */
export interface TencentProductCatalogsRequest {
  /** 账户 id 列表（本地广告主 id） */
  advertiserId: string[];
  catalogId?: number;
  catalogName?: string;
}

/** 腾讯商品库 */
export interface TencentProductCatalogItem {
  product_catalog_id: number;
  product_catalog_name: string;
  /** 商品库类型，见枚举 product_catalog_type */
  product_catalog_type: string;
  /** 商品库行业类型，见枚举 product_catalog_vertical */
  product_catalog_vertical: string;
  /** 商品库状态，见枚举 product_catalog_status */
  product_catalog_status: string;
}

/** 腾讯商品查询请求：多账户取交集 */
export interface TencentProductItemsRequest {
  advertiserId: string[];
  productCatalogId: number;
}

/** 腾讯商品 */
export interface TencentProductItem {
  /** 客户商品 id，即 marketing_asset_outer_spec.marketing_asset_outer_sub_id（商品库 id 见 product_catalog_id） */
  product_outer_id: string;
  product_name: string;
  product_short_name: string;
  product_image_url: string;
  /** 商品日常售价 */
  price: number;
  first_category_id?: number;
  first_category_name?: string;
  second_category_id?: number;
  second_category_name?: string;
  third_category_id?: number;
  third_category_name?: string;
  fourth_category_id?: number;
  fourth_category_name?: string;
  brand_name?: string;
  brand_id?: number;
  description?: string;
  custom_data?: string;
  is_video?: boolean;
  data_source?: string;
  /** 爆量分 */
  product_select_score?: number;
}

/** 腾讯转化(conversion_id)查询请求 */
export interface TencentConversionsRequest {
  /** 账户 id 列表（本地广告主 id），返回项会带 localAdvertiserId 以便按账户分组 */
  advertiserId: string[];
}

/** 腾讯转化，对应 conversions/get 返回项 */
export interface TencentConversionItem {
  /** 属于哪个本地广告主（后端按请求账户回填） */
  localAdvertiserId?: string;
  conversion_id: number;
  conversion_name: string;
  /** 优化目标，adgroups/add 的 optimization_goal 要与之保持一致 */
  optimization_goal: string;
  deep_behavior_optimization_goal?: string;
  deep_worth_optimization_goal?: string;
  deep_worth_advanced_goal?: string;
  deep_behavior_advanced_goal?: string;
  access_type?: string;
  claim_type?: string;
  access_status?: string;
  create_source_type?: string;
  conversion_scene?: string;
  site_set_enable?: boolean;
  is_deleted?: boolean;
}

/** 腾讯视频号列表查询：多账户取交集 */
export interface TencentWechatChannelsRequest {
  /** 本地广告主 id 列表 */
  advertiserId: string[];
  /** 视频号使用场景，投视频号版位创意传 WECHAT_CHANNELS_ACCOUNT_SECNE_FEEDS_CREATIVE */
  scene?: string;
  /** 视频号名称，模糊匹配 */
  accountName?: string;
  /** 互选视频 id，仅 FEEDS_CREATIVE 场景使用 */
  videoId?: string;
}

/** 腾讯视频号资产/可投放视频号 */
export interface TencentWechatChannelItem {
  wechat_channels_account_id: string;
  wechat_channels_account_name: string;
  wechat_channels_account_icon?: string;
  authorization_type?: string;
  authorization_scope?: string;
  authorization_sub_scope?: string;
  authorization_status?: string;
  is_blocked?: boolean;
  is_private?: boolean;
  is_ad_acct?: boolean;
  is_disable?: boolean;
  disable_message?: string;
  created_time?: number;
  last_modified_time?: number;
}

export interface GetSubscribeType extends PageRequestParams {
  name: string;
  type: string;
}

// 落地页-查询
export interface LandingPageQuery {
  platform: string;
  name: string;
}

// 落地页-创建
export interface CreateLandingPage extends LandingPageQuery {
  id?: string;
  config: {
    pageUrl: string;
    /** 巨量 IAP 落地页地址 */
    pageUrlIap?: string;
    /** 巨量 IAA 落地页地址 */
    pageUrlIaa?: string;
  };
  /** 标签ID数组（platform_advertiser_tag.id） */
  labelIds?: Array<number | string>;
}

// 落地页-删除
export interface DelLandingPage {
  targetIds: string[];
  type: string;
}

// 落地页-item
export interface LandingPageData extends BaseItem {
  platform: string;
  name: string;
  config: {
    pageUrl: string;
    /** 巨量 IAP 落地页地址 */
    pageUrlIap?: string;
    /** 巨量 IAA 落地页地址 */
    pageUrlIaa?: string;
  };
  /** 标签ID数组（platform_advertiser_tag.id） */
  labelIds?: Array<number | string>;
}

export interface AdManagementType {
  page?: number;
  pageSize?: number;
  level: string;
  filters?: ReportFilter[];
}

export interface AdManagementDetailType {
  targetId: string;
  platform: string;
  level: string;
}

export interface CampaignItem {
  advertiserId: string;
  campaignCreateTime: string;
  campaignId: string;
  campaignName: string;
  deleted: number;
  platform: string;
  state: number;
}

export interface AdGroupItem {
  adgroupCreateTime: string;
  adgroupId: string;
  adgroupName: string;
  advertiserId: string;
  campaignId: string;
  deleted: number;
  endDate: string;
  platform: string;
  price: number;
  startDate: string;
  state: number;
}

export interface PromotionItem {
  adgroupId: string;
  advertiserId: string;
  campaignId: string;
  deleted: number;
  platform: string;
  promotionCreateTime: string;
  promotionId: string;
  promotionName: string;
  state: number;
}

/**
 * 广告批量操作-条目
 */
export interface PromotionUpdateItemRequest {
  /** 广告主ID */
  advertiserId: string;
  /** 平台 */
  platform: string;
  /** 层级: campaign/adgroup/promotion */
  level?: string;
  /** 目标参数数组，根据实际操作传递不同字段 */
  target: Record<string, any>[];
}

/**
 * 广告批量操作-请求参数
 */
export interface PromotionUpdateRequest {
  /** 任务名称（任务中心展示用） */
  name?: string;
  /** 操作类型: campaign_batch_start/delete_campaign/delete_promotion/update_project_status/update_project_budget/update_project_roi */
  optionType: string;
  /** 更新项 */
  items: PromotionUpdateItemRequest[];
  /**
   *
   */
}

export interface Vivo_campaignDetailItem extends public_campaignDetailItem {
  activityId: number;
  adType: string;
  campaignType: number;
  conversionMonitorType: number;
  dailyBudget: number;
  dailyBudgetState: number;
  mediaType: number;
  optimizeFlag: number;
  pauseState: number;
  pauseTime: string;
  promotionType: number;
}

export interface Oppo_campaignDetailItem extends public_campaignDetailItem {
  budgetLimit: number;
  campaign_update_time: string;
  deliveryMode: number;
  deliveryModeName: string;
  pacingStatus: number;
  showStatus: number;
  showStatusName: string;
  state: number;
  statusName: string;
  subShowStatusName: string;
}

export interface public_campaignDetailItem {
  advertiserId: string;
  campaignCreateTime: string;
  campaignId: number;
  campaignName: string;
  deleted: number;
  update_ut: string;
}

export interface oppo_regionalMetadata {
  queryType: number;
  areaIds?: string;
  advertiserId: string[];
}

export interface oppo_modelMetadata {
  advertiserId: string[];
}


// 推广配置查询
export interface OppoConfigList {
  type?: string;
  extensionType?: number;
  extensionFlow?: number;
  flowScene?: number;
  advertiserId: Array<string>;
}

export interface PhoneSeriesItem {
  id: number;
  name: string;
  parentId: null | number;
  width: null | number;
  height: null | number;
  series: null | string;
  fseries: null | string;
}

export interface IndustryTag {
  comments: string;
  delStatus: number;
  id: number;
  level: number;
  name: string;
  pid: number;
}

export interface UnionAppsTag {
  id: string;
  name: string;
  platform: string;
  platformName: string;
}

export interface WeatherShowListType {
  weatherCode: string;
  weatherName: string;
}


export interface OppoAppInfoListRequest{

}


/**
 * 查询建站落地页
 */
export interface OppoSparkPageFRequest {
  pageUrl: string;
  pageType: number;
  appId: string;

}


/**
 * 落地页查询
 */
export interface OppoH5TemplateFRequest{
  extensionFlow: number;
  flowScene: number;
  tid: number;
  extensionType: number;
}


/**
 *
 */
export interface AdvertiserCreateResultResponse {
  taskState: number;
  taskStateName: string;
  id: string;
  commitAdvertiserCount: number;
  commitCampaignCount: number;
  successCampaignCount: number;
  commitAdGroupCount: number;
  successAdGroupCount: number;
  commitPromotionCount: number;
  successPromotionCount: number;
  commitCreativeCount: number;
  successCreativeCount: number;
  campaignResp: Record<string, any>;
  adGroupResp: Record<string, any>;
  promotionResp: Record<string, any>;
  creativeResp: Record<string, any>;
}
