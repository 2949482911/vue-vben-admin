import type {
  TargetedPackageTypeItem,
  TencentProductItem,
  TitlePackageItem,
} from '#/api/models';
import type { PageViewItem } from '#/api/models/assert';
import type {
  StdConfigData,
  StdCreation,
} from '#/views/marketing/creation/bytedance_std/bytedance';
import type { HuaWeiStoreCreation } from '#/views/marketing/creation/huawei_store/huawei_store';
import type {
  VivoConfigData,
  VivoCreation,
} from '#/views/marketing/creation/vivo/vivo';

import {
  AdGroupRuleKey,
  AdRuleKey,
  CampaignRuleKey,
  DistributionMode,
  Platform,
} from '#/constants/enums';

/**
 * 媒体基类
 */
export interface PlatformCreation<C> {
  platform: string;
  version: string;
  /** 媒体子类型，区分同平台下不同版本（如 vivo/vivo2.0、bytedance/bytedance_std） */
  subType?: string;
  accountInfo: Array<AccountInfo>;
  ruleInfo: RuleInfo;
  configData: C;
  project: Project;
  monitoringLink: MonitoringLinkType;
}

export interface MonitoringLinkType {
  clickLink: string;
  exposureLink: string;
  monitorLink: string;
  linkModeType: string;
  allocateType: string;
  ocpxTaskId: string;
}

/**
 * 项目
 */
export interface Project {
  projectId: string;
  projectName: string;
  packageName: string;
  icon: string;
  // 媒体APPID
  appId: string;
  // 腾讯落地页小程序原始ID（gh_ 开头）
  miniProgramId?: string;
  downloadUrl?: string;
}

export interface AccountInfo {
  localAdvertiserId: string;
  advertiserName: string;
}

// ==================== 抖音号配置（巨量通用） ====================

export type AwemeDistributionRule = 'ALL_SAME' | 'AVERAGE' | 'PER_ACCOUNT';

/**
 * 抖音号条目（存储在 Map 中）
 */
export interface AwemeMapping {
  awemeId: string;
  awemeName: string;
}

/**
 * 抖音号配置 —— 与标题包/落地页统一的 { config, data: Map } 模式
 *
 * Map key 语义：
 *   ALL_SAME / AVERAGE → key = '0'（全局抖音号池）
 *   PER_ACCOUNT        → key = advertiserId（账户抖音号池）
 */
export interface AwemeConfigData {
  config: { method: AwemeDistributionRule };
  data: Map<string, AwemeMapping[]>;
}

export interface RuleInfo {
  projectRuleKey: string;
  projectCount: number;
  adGroupRuleKey: string;
  adGroupCount: number;
  adRuleKey: string;
  adCount: number;
  // 创意生成规则
  creativeRuleKey: string;
  creativeCount: number;
}

export interface MaterialData {
  config: MaterialDataConfig;
  data: Map<string, Material[]>;
}

export interface MaterialDataConfig {
  method: string;
  /** 每个创意组视频素材上限 */
  videoMaxCount?: number;
  /** 每个创意组图片素材上限 */
  imageMaxCount?: number;
  /** 是否自动生成视频封面 */
  autoGenerateCover?: boolean;
  /** 视频是否同步主页 */
  videoSyncHomepage?: boolean;
}

// 素材
export interface Material {
  image: Array<LocalMaterialData>;
  video: Array<LocalMaterialData>;
  isExpanded: boolean;
  active: string;
  brandName: string;
}

// 本地素材data
export interface LocalMaterialData {
  name: string;
  url: string;
  localMaterialId: string;
}

// 广告搭建通用基础类
export interface Campaign {
  getName: () => string;
}

export interface Adgroup {
  getName: () => string;
}

export interface Promotion {
  getName: () => string;
}

/**
 * 规则层级配置接口
 * 定义每个规则层级的显示名称和是否显示
 */
export interface RuleLevelConfig {
  show: boolean; // 是否显示该层级
  name: string; // 该层级的显示名称
  rules: string; // 该层级的规则名称（如：营销单元生成规则）
  countLabel: string; // 该层级指定数量时的标签文字
}

/**
 * 规则配置接口
 * 定义整个规则配置的结构
 */
export interface RuleConfiguration {
  project: RuleLevelConfig; // 项目层级配置
  adGroup: RuleLevelConfig; // 广告组层级配置
  ad: RuleLevelConfig; // 广告层级配置
  creative: RuleLevelConfig; // 创意层级配置
}

/**
 * 规则选项接口
 * 定义单个规则选项的数据结构
 */
export interface RuleOption {
  title: string; // 规则标题
  desc: string; // 规则描述
  key: string; // 规则键值
}

/**
 * 规则选项集合接口
 * 定义所有规则选项的集合
 */
export interface RuleOptions {
  projectRules: RuleOption[]; // 项目规则选项
  adGroupRules: RuleOption[]; // 广告组规则选项
  adRules: RuleOption[]; // 广告规则选项
  creativeRules: RuleOption[]; // 创意规则选项
}

/**
 * 表单字段配置接口
 * 定义单个表单字段的数据结构
 */
export interface FormFieldConfig {
  component: string; // 组件类型（如：Input、Select等）
  fieldName: string; // 字段名，对应实体字段
  label: string; // 字段label，用于显示
  rules?: string; // 校验规则（可选，如：required）
}

/**
 *根据规则获取计划个数
 * @param platform
 * @param creation
 * @param localMaterialIds
 */
export function getRuleInfoCampaignCount(
  platform: string,
  creation: PlatformCreation<any | StdConfigData | VivoConfigData>,
  localMaterialIds: Array<string>,
): number {
  if (platform === Platform.VIVO) {
    creation = creation as VivoCreation;
  }
  if (platform === Platform.BYTEDANCE) {
    creation = creation as StdCreation;
  }

  let method: string = DistributionMode.all;
  let campaignCount: number;

  const projectRuleKey: string = creation.ruleInfo.projectRuleKey;
  if (projectRuleKey === CampaignRuleKey.targeting) {
    method = creation.configData.audience?.audienceConfig
      ? creation.configData.audience?.audienceConfig.method
      : creation.configData.audience.config.method;
    campaignCount = getCampaignCount(
      method,
      creation.configData.audience?.data,
      localMaterialIds,
    );
  } else if (projectRuleKey === CampaignRuleKey.creative) {
    method = creation.configData.material?.config.method;
    campaignCount = getMaterialGroupCount(creation, localMaterialIds);
  } else if (projectRuleKey === CampaignRuleKey.title) {
    method = creation.configData.titlePackage?.titlePackageConfig
      ? creation.configData.titlePackage?.titlePackageConfig.method
      : creation.configData.titlePackage?.config.method;
    campaignCount = getCampaignCount(
      method,
      creation.configData.titlePackage?.data,
      localMaterialIds,
    );
  } else {
    campaignCount = creation.ruleInfo.projectCount || 0;
  }

  // 全部相同：每个账户都展开全量；平均分配已在 getCampaignCount 里按账户切片汇总
  if (method === DistributionMode.all) {
    return campaignCount * localMaterialIds.length;
  }
  return campaignCount;
}

/**
 * 根据项目配置获取广告组个数
 */
export function getRuleInfoAdCountGroup(
  platform: string,
  creation: PlatformCreation<any | VivoConfigData>,
  localMaterialIds: Array<string>,
): number {
  if (platform === Platform.VIVO) {
    creation = creation as VivoCreation;
  }
  if (platform === Platform.HUAWEI_STORE) {
    creation = creation as HuaWeiStoreCreation;
  }
  const adGroupRuleKey = creation.ruleInfo.adGroupRuleKey;
  if (adGroupRuleKey === AdGroupRuleKey.targeting) {
    return getCampaignCount(
      creation.configData.audience?.audienceConfig
        ? creation.configData.audience?.audienceConfig.method
        : creation.configData.audience?.config.method,
      creation.configData.audience?.data,
      localMaterialIds,
    );
  } else if (adGroupRuleKey === AdGroupRuleKey.creative) {
    return getMaterialGroupCount(creation, localMaterialIds);
  } else if (adGroupRuleKey === AdGroupRuleKey.title) {
    return getCampaignCount(
      creation.configData.titlePackage?.config.method,
      creation.configData.titlePackage?.data,
      localMaterialIds,
    );
  } else {
    return creation.ruleInfo.adGroupCount || 0;
  }
}

/**
 * 根据广告组配置获取广告个数
 */
export function getRuleInfoAdCount(
  platform: string,
  creation: PlatformCreation<any | VivoConfigData>,
  localMaterialIds: Array<string>,
): number {
  if (platform === Platform.VIVO) {
    creation = creation as VivoCreation;
  }
  if (platform === Platform.HUAWEI_STORE) {
    creation = creation as HuaWeiStoreCreation;
  }
  const adRuleKey = creation.ruleInfo.adRuleKey;
  if (adRuleKey === AdRuleKey.creative) {
    return getMaterialGroupCount(creation, localMaterialIds);
  } else if (adRuleKey === AdRuleKey.title) {
    return getCampaignCount(
      creation.configData.titlePackage?.titlePackageConfig
        ? creation.configData.titlePackage?.titlePackageConfig.method
        : creation.configData.titlePackage?.config.method,
      creation.configData.titlePackage?.data,
      localMaterialIds,
    );
  } else {
    return creation.ruleInfo.adCount || 0;
  }
}

/**
 * 获取计划数量
 * @param method
 * @param data
 * @param advertiserIds
 */
export function getCampaignCount(
  method: string,
  data: Map<string, any[]>,
  advertiserIds: string[],
): number {
  // 平均分配在保存时已按账户切成切片，直接汇总所选账户的切片
  if (method === DistributionMode.avg) {
    return advertiserIds.reduce(
      (count, id) =>
        count + (data.get(id)?.length || data.get('0')?.length || 0),
      0,
    );
  }
  if (method === DistributionMode.all) {
    return data.get('0')?.length || 0;
  }
  let count: number = 0;
  advertiserIds.forEach((x) => {
    count += data.get(x)?.length || 0;
  });
  return count;
}

/**
 * 获取定向包
 * @param method
 * @param data
 * @param advertiserId
 * @param index
 */
export function getAudience(
  method: string,
  data: Map<string, Array<TargetedPackageTypeItem>>,
  advertiserId: string,
  index: number,
): TargetedPackageTypeItem {
  // all 走全局；account / avg 的账户切片都放在账户 key 下
  const dataList: Array<TargetedPackageTypeItem> =
    method === DistributionMode.all
      ? data.get('0') || []
      : data.get(advertiserId) || [];
  return <TargetedPackageTypeItem>dataList[index % dataList.length] || {};
}

/**
 * 商品选择结果：某个账户（「全部相同」时为 "0"）选中的商品库与商品
 */
export interface ProductSelection {
  /** 商品库 id，对应 marketing_asset_outer_spec.marketing_asset_outer_id */
  productCatalogId: string;
  /** 已选商品，其 product_outer_id 对应 marketing_asset_outer_spec.marketing_asset_outer_sub_id */
  products: Array<TencentProductItem>;
}

/**
 * 取当前账户/下标对应的商品库与商品
 * 取值规则与 getAudience 一致：全部相同时存在 "0" 键下，按账户分配时按账户 id 取
 */
export function getProduct(
  method: string,
  data: Map<string, ProductSelection>,
  advertiserId: string,
  index: number,
): { product: TencentProductItem | undefined; productCatalogId: string } {
  // 只有「按账户分配」才按账户取，其余（含 method 未配置）都走全部相同的 "0"
  const selection =
    method === DistributionMode.account
      ? data.get(advertiserId)
      : data.get('0');
  const products = selection?.products || [];
  return {
    product: products[index % products.length],
    productCatalogId: selection?.productCatalogId || '',
  };
}

/**
 * 层级位置：当前节点在同级中的下标与同级总数
 * 用于「平均分配」逐层均分素材（账户 → 项目/计划 → 广告组 → 广告）
 */
export interface LevelPosition {
  index: number;
  count: number;
}

/**
 * 是否为全局单份数据的分配方式（全账户复用 / 平均分配）
 * 这两种方式的数据都只存在 data 的 '0' 键下，只有「按账户分配」按账户ID存储
 */
export function isGlobalDistribution(method: string): boolean {
  return method === DistributionMode.all || method === DistributionMode.avg;
}

/**
 * 平均分配创意组：按账户数量连续切分
 * - 创意组 >= 账户：每账户按 ceil(组数/账户数) 取连续切片
 * - 创意组 < 账户：不足的账户轮询复用已有组，避免空账户
 */
export function getAverageGroupSlice<T>(
  list: Array<T>,
  accountIndex: number,
  accountCount: number,
): Array<T> {
  if (list.length === 0 || accountCount <= 0) return [];
  if (accountCount === 1) return [...list];
  const size = Math.max(1, Math.ceil(list.length / accountCount));
  const start = accountIndex * size;
  if (start < list.length) {
    return list.slice(start, start + size);
  }
  return [list[accountIndex % list.length] as T];
}

/**
 * 获取创意组总数（按分配方式）
 * 平均分配时按该账户实际分到的创意组数量计算。
 */
export function getMaterialGroupCount(
  creation: PlatformCreation<any>,
  advertiserIds: Array<string>,
): number {
  const material = creation.configData.material;
  if (!material?.data) return 0;
  const method = material.config.method;
  if (method === DistributionMode.account) {
    return advertiserIds.reduce(
      (count, id) =>
        count +
        (material.data.get(id)?.length || material.data.get('0')?.length || 0),
      0,
    );
  }
  const groups = material.data.get('0') || [];
  if (method === DistributionMode.avg) {
    const accounts = creation.accountInfo || [];
    return advertiserIds.reduce((count, id) => {
      const index = accounts.findIndex(
        (account) => String(account.localAdvertiserId) === String(id),
      );
      const accountIndex = index !== -1 ? index : 0;
      return (
        count +
        getAverageGroupSlice(groups, accountIndex, Math.max(1, accounts.length))
          .length
      );
    }, 0);
  }
  return groups.length;
}

/**
 * 获取素材
 * @param method 分配方式
 * @param data 素材数据
 * @param advertiserId 账户ID
 * @param levels 各层级位置（账户 → 项目/计划 → 广告组 → 广告），平均分配时用于逐层均分
 * @param config 素材配置，按 videoMaxCount/imageMaxCount 截断每个创意组
 */
export function getMaterial(
  method: string,
  data: Map<string, Array<Material>>,
  advertiserId: string,
  levels: Array<LevelPosition> = [],
  config?: MaterialDataConfig,
): Array<Material> {
  if (method === DistributionMode.account) {
    const accountGroups = data.get(advertiserId);
    return applyMaterialLimits(
      accountGroups?.length ? accountGroups : data.get('0') || [],
      config,
    );
  }
  const dataList: Array<Material> = data.get('0') || [];
  // 平均分配：先按账户连续切分创意组，再在账户内循环
  if (method === DistributionMode.avg && levels.length > 0) {
    const accountLevel = levels[0];
    if (accountLevel) {
      return applyMaterialLimits(
        getAverageGroupSlice(dataList, accountLevel.index, accountLevel.count),
        config,
      );
    }
  }
  return applyMaterialLimits(dataList, config);
}

function normalizeMaterialLimit(value?: number): number {
  return value && value > 0 ? value : 5;
}

/**
 * 按 material.config 的素材上限截断每个创意组。
 * 后端批创不会二次截断，手工创编的 table.json 必须在这里收敛。
 */
function applyMaterialLimits(
  groups: Array<Material>,
  config?: MaterialDataConfig,
): Array<Material> {
  if (!config) {
    return groups;
  }
  const videoMax = normalizeMaterialLimit(config.videoMaxCount);
  const imageMax = normalizeMaterialLimit(config.imageMaxCount);
  return groups.map((group) => ({
    ...group,
    image: (group.image || []).slice(0, imageMax),
    video: (group.video || []).slice(0, videoMax),
  }));
}

/**
 * 获取单个标题包中的标题列表
 * 兼容新字段 titles（标题数组）与旧字段 title（单个标题）
 */
export function getTitleList(titlePackage: TitlePackageItem): string[] {
  if (Array.isArray(titlePackage?.titles) && titlePackage.titles.length > 0) {
    return titlePackage.titles;
  }
  return titlePackage?.title ? [titlePackage.title] : [];
}

/**
 * 获取指定分配方式下某账户展开后的全部标题（扁平列表）
 * 用于「按标题生成广告」时逐广告轮询取标题
 */
export function getFlatTitleList(
  method: string,
  data: Map<string, Array<TitlePackageItem>>,
  advertiserId: string,
): string[] {
  // all 走全局；account / avg 的账户切片都放在账户 key 下
  const dataList: Array<TitlePackageItem> =
    method === DistributionMode.all
      ? data.get('0') || []
      : data.get(advertiserId) || [];
  return dataList.flatMap((item) => getTitleList(item));
}

/**
 * 获取标题总数
 * 用于「按标题生成广告/项目/广告组」规则：按标题数量生成
 */
export function getTitleCount(
  method: string,
  data: Map<string, Array<TitlePackageItem>>,
  advertiserIds: string[],
): number {
  if (method === DistributionMode.avg) {
    return advertiserIds.reduce(
      (count, id) => count + getFlatTitleList(method, data, id).length,
      0,
    );
  }
  if (method === DistributionMode.all) {
    return getFlatTitleList(method, data, '0').length;
  }
  let count = 0;
  advertiserIds.forEach((id) => {
    count += getFlatTitleList(method, data, id).length;
  });
  return count;
}

/**
 * 获取deepLink链接
 * @param method
 * @param data
 * @param advertiserId
 */
export function getDeepLink(
  method: string,
  data: Map<string, Array<string>>,
  advertiserId: string,
): string {
  // 1. 确定查找的 Key
  // 如果是全部相同模式，固定查找 '0'；否则查找传入的广告主 ID
  const key = method === DistributionMode.all ? '0' : String(advertiserId);

  // 2. 兼容性取值
  let dataList: string[] | undefined;

  // 检查 data 是否为 Map（是否有 get 方法）
  if (data instanceof Map || typeof (data as any).get === 'function') {
    dataList = data.get(key);
  } else {
    // 如果是普通对象，直接用 key 取值
    dataList = (data as Record<string, string[]>)[key];
  }

  // 3. 安全返回第一个值
  return Array.isArray(dataList) && dataList.length > 0
    ? String(dataList[0])
    : '';
}

/**
 * 获取落地页
 * @param method
 * @param data
 * @param advertiserId
 */
export function getLandingPage(
  method: string,
  data: Map<string, Array<PageViewItem>>,
  advertiserId: string,
  index: number = 0,
): PageViewItem {
  // all 走全局；account / avg 的账户切片都放在账户 key 下
  const dataList: Array<PageViewItem> =
    method === DistributionMode.all
      ? data.get('0') || []
      : data.get(advertiserId) || [];
  if (method === DistributionMode.avg && dataList.length > 0) {
    return <PageViewItem>dataList[index % dataList.length];
  }
  return <PageViewItem>dataList[0] || {};
}

/**
 * 获取监测链接
 * @param method 分配方式
 * @param data 监测链接数据
 * @param advertiserId 账户ID
 * @param index 索引
 */
export function getMonitoringLink(
  method: string,
  data: Map<string, Array<MonitoringLinkType>>,
  advertiserId: string,
  index: number,
): MonitoringLinkType {
  const dataList: Array<MonitoringLinkType> =
    method === DistributionMode.all
      ? data.get('0') || []
      : data.get(advertiserId) || [];
  return (
    dataList[index % dataList.length] || {
      clickLink: '',
      exposureLink: '',
      monitorLink: '',
      linkModeType: '',
      allocateType: '',
      ocpxTaskId: '',
    }
  );
}

/**
 * 生成规则判断
 */
export interface MethodConfig {
  method: string;
}

/**
 * ConfigurationConfig
 * 配置区配置对象
 */
export interface ConfigurationConfig {
  platform: string;
  template?: string;
  /** 媒体子类型，创编策略组按此过滤 */
  subType?: string;
  /** 是否展示子类型查询/列；仅同平台存在多子类型（如 vivo/巨量）时才需要，默认不展示 */
  showSubType?: boolean;
}

/**
 * 定向包配置
 */
export interface AudienceConfigData {
  config: MethodConfig;
  data: Map<string, Array<TargetedPackageTypeItem>>;
}

/**
 * 标题包配置
 */
export interface TitlePackageConfigData {
  config: MethodConfig;
  data: Map<string, Array<TitlePackageItem>>;
}

/**
 * 商品（商品库）配置
 * 与素材/标题包一致：method 决定「全部相同」还是「按账户分配」，data 的 key 为账户 id（全部相同时为 "0"）
 */
export interface ProductData {
  config: MethodConfig;
  data: Map<string, ProductSelection>;
}

/**
 * 落地页配置
 */
export interface PageViewConfigData {
  config: MethodConfig;
  data: Map<string, Array<PageViewItem>>;
}

/**
 * 监测链接配置
 *
 */
export interface MonitoringLinkConfigData {
  config: MethodConfig;
  linkType: string;
  data: Map<string, Array<MonitoringLinkType>>;
}
