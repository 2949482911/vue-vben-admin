<script setup lang="ts">
import type {
  TencentAdgroupData,
  TencentCampaignData,
  TencentConversionData,
  TencentConversionSelection,
  TencentCreation,
  TencentCreationData,
  TencentWechatChannelsConfigData
} from "./tencent";

import type { TargetedPackageTypeItem, TitlePackageItem } from "#/api/models";
import type { PageViewItem } from "#/api/models/assert";
import type {
  AccountInfo,
  AudienceConfigData,
  Material,
  MaterialData,
  MonitoringLinkConfigData,
  MonitoringLinkType,
  PageViewConfigData,
  ProductData,
  ProductSelection,
  Project,
  RuleConfiguration,
  RuleInfo,
  RuleOptions,
  TitlePackageConfigData
} from "#/views/marketing/creation/creation";

import { nextTick, ref, watch } from "vue";

import { useVbenDrawer, useVbenModal } from "@vben/common-ui";

import { message, Select } from "ant-design-vue";

import { Platform, SubType } from "#/constants/enums";
import BatchCreateLayout from "#/views/marketing/creation/components/batch_shell/BatchCreateLayout.vue";
import CreateStrategyGroup from "#/views/marketing/creation/components/createStrategyGroup.vue";
import Function from "#/views/marketing/creation/components/Function.vue";
import BatchTaskResultDrawer
  from "#/views/marketing/creation/components/result/BatchTaskResultDrawer.vue";
import Submit from "#/views/marketing/creation/components/submit/SubmitModal.vue";
import { RuleKey, RuleMethod } from "#/views/marketing/creation/creation_enums";
import TencentBaseTemplate
  from "#/views/marketing/creation/tencent/components/base/TencentBaseTemplate.vue";
import TencentProductSalesTemplate
  from "#/views/marketing/creation/tencent/components/product_sales/TencentProductSalesTemplate.vue";
import TencentPreviewArea
  from "#/views/marketing/creation/tencent/components/TencentPreviewArea.vue";
import TencentMiniGameTemplate
  from "#/views/marketing/creation/tencent/components/wechat_minigame/TencentMiniGameTemplate.vue";
import { TENCENT_MARKETING_TYPE } from "#/views/marketing/creation/tencent/enums";

import ConfigurationConfig from "../components/configurationArea.vue";
import {
  countWechatChannels,
  createEmptyCreativeComponents,
  createEmptyWechatChannelsConfig,
  getPreviewTableData,
  normalizeWechatChannelsConfig,
  TENCENT
} from "./tencent";


// 腾讯微信小游戏模板
const TencentMiniGameTemplateRef = ref();
// 腾讯商品销售模板（暴露表单默认值，切换模板时写入数据对象）
const TencentProductSalesTemplateRef = ref();

const adList = ref<Array<TencentCreationData>>([]);
// 策略组
const [CreateStrategyGroupModal, createStrategyGroupApi] = useVbenModal({
  connectedComponent: CreateStrategyGroup,
  onCancel() {
    createStrategyGroupApi.close();
  }
});

// 提交审核弹窗：内部上传配置区/预览表格 JSON 后调用创编任务提交接口
const [SubmitModal, submitApi] = useVbenModal({
  connectedComponent: Submit
});

// ==================== 批投任务结果跟踪 ====================
/** 当前正在执行的批投任务信息 */
const currentTask = ref<null | { platform: string; projectId: string; taskId: string; taskName: string }>(null);
/** 是否有进行中的任务（控制工具栏「查看任务进度」按钮显隐） */
const taskInProgress = ref(false);

/** 结果抽屉（内部复用创编任务详情面板，自己轮询任务状态） */
const [TaskResultDrawer, taskResultDrawerApi] = useVbenDrawer({
  connectedComponent: BatchTaskResultDrawer
});


function openResultDrawer() {
  if (!currentTask.value) return;
  taskResultDrawerApi.open();
}


/**
 * 提交成功回调 - 自动打开结果抽屉
 */
function handleTaskCreated(data: { taskId: string; taskName: string }) {
  currentTask.value = {
    platform: creationInfo.value.platform,
    projectId: creationInfo.value.project.projectId,
    taskId: data.taskId,
    taskName: data.taskName
  };
  taskInProgress.value = true;
  openResultDrawer();
}


/**
 * 查看任务进度（从工具栏按钮触发）
 */
function viewTaskProgress() {
  openResultDrawer();
}


/**
 * 任务完成回调（由结果抽屉 emit）
 * 按钮在任务完成后仍然显示（用户可能需要查看结果），但不再标记为进行中
 */
function onTaskCompleted(_status: number) {
  // 无需额外处理：任务状态由结果抽屉内部轮询维护
}

/**
 * 腾讯平台的规则配置
 */
const tencentRuleConfiguration: RuleConfiguration = {
  project: {
    show: true,
    name: "营销单元",
    rules: "营销单元生成规则",
    countLabel: "每个账户指定营销单元数"
  },
  adGroup: {
    show: true,
    name: "动态创意",
    rules: "动态创意生成规则",
    countLabel: "每个营销单元指定动态创意数"
  },
  ad: {
    show: false, // 腾讯没有广告层级
    name: "广告",
    rules: "广告生成规则",
    countLabel: "每个动态创意指定广告数"
  },
  creative: {
    show: true,
    name: "创意",
    rules: "创意生成规则",
    countLabel: "每个动态创意指定创意数"
  }
};

/**
 * 腾讯平台的规则选项
 */
const tencentRuleOptions: RuleOptions = {
  projectRules: [
    { title: "根据定向包生成", desc: "营销单元数量与定向包数量相等", key: "targeting" },
    { title: "根据创意组生成", desc: "营销单元数量与创意组数量相等", key: "creative" },
    { title: "根据标题包生成", desc: "营销单元数量与标题包数量相等", key: "title" },
    { title: "指定数量", desc: "手动指定每个账户的营销单元数量", key: "custom" }
  ],
  adGroupRules: [
    { title: "根据定向包生成", desc: "动态创意数量与定向包数量相等", key: "targeting" },
    { title: "根据创意组生成", desc: "动态创意数量与创意组数量相等", key: "creative" },
    { title: "根据标题包生成", desc: "动态创意数量与标题包数量相等", key: "title" },
    { title: "指定数量", desc: "手动指定每个营销单元的动态创意数量", key: "custom" }
  ],
  adRules: [
    { title: "按创意组数", desc: "按创意组数生成广告", key: "creative" },
    { title: "按标题包数", desc: "按标题包数生成广告", key: "title" },
    { title: "指定数量", desc: "手动指定广告数量", key: "custom" }
  ],
  creativeRules: [
    { title: "无", desc: "无", key: "none" },
    { title: "根据创意组生成", desc: "创意数量与创意组数量相等", key: "creative_group" },
    { title: "指定数量", desc: "手动指定每个动态创意的创意数量", key: "custom" }
  ]
};

/**
 * 更新账户信息
 * @param accountInfo 账户信息
 */
function updateAccountInfo(accountInfo: Array<AccountInfo>) {
  creationInfo.value.accountInfo = accountInfo;
}

/**
 * 更新产品信息
 * @param project 产品信息
 */
function updateProject(project: Project) {
  creationInfo.value.project = project;
}

/**
 * 更新规则信息
 */
function updateRuleInfo(ruleInfo: RuleInfo) {
  creationInfo.value.ruleInfo = ruleInfo;
}


/**
 * 更新定向包
 */
function updateAudiencePackage(audienceConfigData: AudienceConfigData) {
  creationInfo.value.configData.audience = audienceConfigData;
}


/**
 * 更新监测链接
 */
function updateMonitoringLink(monitoringLink: MonitoringLinkConfigData) {
  creationInfo.value.configData.monitoringLink = monitoringLink;
}


/**
 * 更新商品（商品库）
 */
function updateProduct(productData: ProductData) {
  creationInfo.value.configData.product = productData;
}


/**
 * 更新落地页
 */
function updatePageView(pageView: PageViewConfigData) {
  creationInfo.value.configData.pageView = pageView;
}


/**
 * 更新视频号配置（统一/平均/分账户）
 */
function updateWechatChannelsConfig(config: TencentWechatChannelsConfigData) {
  creationInfo.value.configData.wechatChannelsConfig =
    normalizeWechatChannelsConfig(config);
}


/**
 * 更新推广计划
 */
function updateCampaign(campaign: TencentCampaignData) {
  Object.assign(creationInfo.value.configData.campaign, campaign);
}

/**
 * 推广单元
 * @param adgroup
 */
function updateAdgroup(adgroup: TencentAdgroupData) {
  Object.assign(creationInfo.value.configData.adgroup, adgroup);
}


/**
 * 素材
 * @param material
 */
function updateMaterial(material: MaterialData) {
  creationInfo.value.configData.material = material;
}


/**
 * 更新标题包
 * @param titlePackage
 */
function updateTitlePackage(titlePackage: TitlePackageConfigData) {
  creationInfo.value.configData.titlePackage = titlePackage;
}


/**
 * 预览数据生成
 * 点击生成预览即开启新一轮配置，清空上个任务进度信息并隐藏「查看任务进度」按钮
 */
function genPreviewTableData() {
  if (template.value === "product_sales") {
    const error = validateProductSales();
    if (error) {
      message.error(error);
      return;
    }
  }
  currentTask.value = null;
  taskInProgress.value = false;
  taskResultDrawerApi.close();
  adList.value = getPreviewTableData(creationInfo.value);
}


/**
 * 商品销售模板必填校验：商品、创意形式、小程序落地页缺一不可
 */
function validateProductSales(): string {
  const cfg = creationInfo.value.configData;
  if (!cfg.campaign.adgroup_name?.trim()) {
    return "请填写营销单元名字";
  }
  if (!cfg.campaign.marketing_asset_outer_spec?.marketing_target_type) {
    return "请选择商品类型";
  }
  if (!cfg.campaign.begin_date || !cfg.campaign.end_date) {
    return "请填写投放日期";
  }
  if (!Number(cfg.campaign.bid_amount)) {
    return "请填写出价";
  }

  // 转化可选：未选转化时直接使用营销单元的优化目标
  const missingGoal = creationInfo.value.accountInfo.filter((account) => {
    const selection = conversionOf(cfg.conversion, account.localAdvertiserId);
    return !(selection?.optimizationGoal || cfg.campaign.optimization_goal);
  });
  if (missingGoal.length > 0) {
    return `请为账户 [${missingGoal
      .map((account) => account.advertiserName)
      .join("、")}] 选择优化目标`;
  }

  // 转化自带深度优化目标时，必须补对应深度出价，否则 adgroups/add 会被媒体拒绝
  const missingDeepBid = creationInfo.value.accountInfo.find((account) => {
    const selection = conversionOf(cfg.conversion, account.localAdvertiserId);
    if (!selection) {
      return false;
    }
    return (
      (selection.deepBehaviorGoal && !(selection.deepBehaviorBid! > 0)) ||
      (selection.deepWorthGoal && !(selection.deepWorthRate! > 0)) ||
      (selection.deepWorthAdvancedGoal &&
        !(selection.deepWorthAdvancedRate! > 0)) ||
      (selection.deepBehaviorAdvancedGoal &&
        !(selection.deepBehaviorAdvancedBid! > 0))
    );
  });
  if (missingDeepBid) {
    return `请填写账户 [${missingDeepBid.advertiserName}] 的深度出价（该转化包含深度优化目标）`;
  }

  const products = valuesOf<ProductSelection>(cfg.product?.data).flatMap(
    (selection) => selection?.products ?? []
  );
  if (products.length === 0) {
    return "请选择投放商品（商品库 + 商品）";
  }

  const hasMaterial = valuesOf<Material[]>(cfg.material?.data)
    .flatMap((groups) => groups ?? [])
    .some((group) => (group.video?.length ?? 0) + (group.image?.length ?? 0) > 0);
  if (!hasMaterial) {
    return "请配置创意组素材";
  }

  const titles = valuesOf<TitlePackageItem[]>(cfg.titlePackage?.data)
    .flatMap((items) => items ?? [])
    .flatMap((item) => (item.titles?.length ? item.titles : [item.title]))
    .filter(Boolean);
  if (titles.length === 0) {
    return "请配置标题包";
  }

  if (!cfg.adgroup.creative_template_id?.trim()) {
    return "请填写创意形式 ID";
  }
  const landingPages = valuesOf<PageViewItem[]>(cfg.pageView?.data)
    .flatMap((items) => items ?? []);
  if (landingPages.length === 0) {
    return "请选择落地页";
  }
  const projectMiniProgramId = String(
    creationInfo.value.project.miniProgramId ?? ""
  ).trim();
  if (!projectMiniProgramId.startsWith("gh_")) {
    return "项目未配置落地页小程序 ID（gh_ 开头），请先在项目里补充";
  }
  const invalidLandingPage = landingPages.find(
    (page) => !String(page.config?.pageUrl ?? "").trim()
  );
  if (invalidLandingPage) {
    return `落地页 [${invalidLandingPage.name}] 需配置落地页地址`;
  }
  // 商品销售含视频号版位，必须使用新版本品牌形象（视频号主页）
  const wechatConfig = normalizeWechatChannelsConfig(
    cfg.wechatChannelsConfig
  );
  if (wechatConfig.config.method === "PER_ACCOUNT") {
    const missingChannels = creationInfo.value.accountInfo.filter(
      (account) =>
        (wechatConfig.data.get(account.localAdvertiserId)?.length ?? 0) === 0
    );
    if (missingChannels.length > 0) {
      return `请为账户 [${missingChannels
        .map((account) => account.advertiserName)
        .join("、")}] 配置视频号品牌`;
    }
  } else if (countWechatChannels(wechatConfig) === 0) {
    return "请配置视频号品牌（含视频号版位的商品销售必须配置新版本品牌形象）";
  }
  return "";
}


/** 兼容 Map / 复用策略组后 JSON 反序列化出来的普通对象 */
function valuesOf<T>(data?: Map<string, T> | null | Record<string, T>): T[] {
  if (!data) {
    return [];
  }
  return data instanceof Map ? [...data.values()] : Object.values(data);
}


/** 取账户已选转化（兼容 Map / 普通对象） */
function conversionOf(
  conversion: TencentConversionData | undefined,
  accountId: string
): TencentConversionSelection | undefined {
  const data = conversion?.data;
  if (!data) {
    return undefined;
  }
  return data instanceof Map
    ? data.get(accountId)
    : (data as unknown as Record<string, TencentConversionSelection>)[accountId];
}


/**
 * 提交审核
 */
function submitCreateBatch() {
  if (template.value === "product_sales") {
    const error = validateProductSales();
    if (error) {
      message.error(error);
      return;
    }
  }
  if (adList.value.length === 0) {
    message.error("请先配置预览区数据");
    return;
  }
  submitApi.open();
}


/**
 * 保存策略组
 */
function createStrategyGroup() {
  createStrategyGroupApi.setData(creationInfo.value);
  createStrategyGroupApi.open();
}

/**
 * 模板选择
 */
const template = ref<string>("wechat_mini_game");

async function initCreationInfo() {
  creationInfo.value = {
    monitoringLink: {
      clickLink: "",
      exposureLink: "",
      monitorLink: "",
      linkModeType: "",
      allocateType: "",
      ocpxTaskId: ""
    },
    accountInfo: [],
    configData: {
      campaign: {
        adgroup_id: 0,
        additional_product_spec: {
          product_catalog_id: "",
          product_outer_id: ""
        },
        adgroup_name: "",
        adx_realtime_type: "",
        aoi_optimization_strategy: {
          aoi_id_list: [], aoi_optimization_strategy_enabled: false
        },
        auto_acquisition_budget: 0,
        auto_acquisition_enabled: false,
        auto_derived_creative_enabled: false,
        auto_derived_creative_preference: {
          auto_derived_creative_method_type_list: []
        },
        auto_derived_landing_page_switch: false,
        automatic_site_enabled: false,
        begin_date: "",
        bid_amount: 0,
        bid_mode: "",
        bid_scene: "",
        cloud_union_spec: {
          expected_roi: 0, roi_goal: ""
        },
        configured_status: "AD_STATUS_NORMAL",
        conversion_id: "",
        cost_constraint_scene: "",
        custom_cost_cap: 0,
        custom_cost_roi_cap: 0,
        daily_budget: 0,
        dca_spec: {
          recommend_method_ids: [], set_id: ""
        },
        deep_conversion_behavior_advanced_bid: 0,
        deep_conversion_behavior_bid: 0,
        deep_conversion_spec: {
          deep_conversion_behavior_advanced_spec: {
            bid_amount: 0, goal: ""

          },
          deep_conversion_behavior_spec: {
            bid_amount: 0, goal: ""

          },
          deep_conversion_type: "",
          deep_conversion_worth_advanced_spec: {
            expected_roi: 0, goal: ""
          },
          deep_conversion_worth_spec: {
            expected_roi: 0, goal: ""
          }
        },
        deep_conversion_worth_advanced_rate: 0,
        deep_conversion_worth_rate: 0,
        dsp_id: 0,
        dynamic_ad_type: "",
        ecom_pkam_switch: "",
        enable_steady_exploration: false,
        end_date: "",
        exploration_strategy: "",
        feedback_id: 0,
        first_day_begin_time: "",
        flow_optimization_enabled: false,
        forward_link_assist: "",
        live_recommend_strategy_enabled: false,
        marketing_asset_id: 0,
        marketing_asset_outer_spec: {
          marketing_asset_outer_id: "",
          marketing_asset_outer_name: "",
          marketing_asset_outer_sub_id: "",
          marketing_target_type: ""
        },
        marketing_carrier_detail: {
          marketing_carrier_id: "", marketing_carrier_name: "", marketing_sub_carrier_id: ""
        },
        marketing_carrier_type: "",
        marketing_goal: "",
        marketing_sub_goal: "",
        material_package_id: 0,
        mpa_spec: {
          product_catalog_id: "",
          product_series_id: "",
          recommend_method_ids: []
        },
        optimization_goal: "",
        poi_list: [],
        priority_site_set: [],
        rta_id: 0,
        rta_target_id: "",
        scene_spec: {
          display_scene: [],
          exclude_mobile_union: [],
          exclude_union_position_package: [],
          mobile_union: [],
          mobile_union_category: [],
          pc_scene: [],
          qbsearch_scene: [],
          tencent_news: [],
          union_position_package: [],
          wechat_channels_scene: [],
          wechat_position: [],
          wechat_scene: {
            mini_program_and_mini_game: [],
            official_account_media_category: [],
            pay_scene: []
          },
          wechat_search_scene: []
        },
        search_expand_targeting_switch: "",
        search_expansion_switch: "",
        sell_strategy_id: 0,
        short_play_pay_type: "",
        site_set: [],
        smart_bid_type: "",
        smart_cost_cap: 0,
        smart_coupon_mode: "",
        smart_targeting_mode: "",
        time_series: "",
        user_action_sets: []
      },
      adgroup: {
        adgroup_id: 0,
        auto_derived_program_creative_switch: false,
        click_tracking_url: "",
        configured_status: "",
        creative_components: createEmptyCreativeComponents(),
        creative_template_id: "",
        delivery_mode: "",
        dynamic_creative_name: "",
        dynamic_creative_type: "",
        impression_tracking_url: "",
        page_track_url: "",
        program_creative_info_switch: false,
        program_creative_info: {
          bid_mode: "",
          derive_version: "",
          material_derive_id: 0,
          material_derive_info: {
            derive_data_list: [],
            original_adcreative_template_id_list: [],
            original_cover_image_id: "",
            original_material_id_list: []
          }

        },
        site_set_validate_model: ""
      },
      material: {
        config: {
          method: RuleMethod.ALL
        },
        data: new Map<string, Material[]>()
      },
      audience: {
        config: {
          method: RuleMethod.ALL
        },
        data: new Map<string, Array<TargetedPackageTypeItem>>()
      },
      titlePackage: {
        config: {
          method: RuleMethod.ALL
        },
        data: new Map<string, Array<TitlePackageItem>>()
      },
      monitoringLink: {
        config: {
          method: RuleMethod.ALL
        },
        linkType: RuleMethod.MANUAL,
        data: new Map<string, Array<MonitoringLinkType>>()
      },
      product: {
        config: {
          method: RuleMethod.ALL
        },
        data: new Map<string, ProductSelection>()
      },
      conversion: {
        config: {
          method: RuleMethod.ACCOUNT
        },
        data: new Map<string, TencentConversionSelection>()
      },
      pageView: {
        config: {
          method: RuleMethod.ALL
        },
        data: new Map<string, PageViewItem[]>()
      },
      wechatChannelsConfig: createEmptyWechatChannelsConfig()
    },
    configurationConfig: {
      platform: Platform.TENCENT,
      subType: SubType.TENCENT
    },
    platform: Platform.TENCENT,
    subType: SubType.TENCENT,
    project: {
      appId: "",
      downloadUrl: "",
      projectId: "",
      projectName: "",
      icon: "",
      packageName: ""
    },
    ruleInfo: {
      projectRuleKey: RuleKey.TARGET,
      projectCount: 1,
      adGroupRuleKey: RuleKey.TARGET,
      adGroupCount: 1,
      adRuleKey: RuleKey.CREATIVE,
      adCount: 1,
      creativeRuleKey: RuleKey.CREATIVE_GROUP,
      creativeCount: 1
    },
    version: TENCENT
  };
}

async function updateTemplate(changeVal: string) {
  template.value = changeVal;
  // 切模板只重置模板内的创编配置：项目/账户/规则/监测链接属于工作台公共配置，
  // 不保留的话界面上还显示着已选项，但 creationInfo 已被清空，保存出来的策略组会缺项目账户
  const { accountInfo, monitoringLink, project, ruleInfo } = creationInfo.value;
  await initCreationInfo();
  creationInfo.value.accountInfo = accountInfo;
  creationInfo.value.monitoringLink = monitoringLink;
  creationInfo.value.project = project;
  creationInfo.value.ruleInfo = ruleInfo;
  // 模板组件是 v-if 挂载的，先等一次渲染，否则下面 ref 还是空的
  await nextTick();

  if (changeVal === "wechat_mini_game") {
    creationInfo.value.configData.campaign = TencentMiniGameTemplateRef.value.campaign;
    creationInfo.value.configData.adgroup = TencentMiniGameTemplateRef.value.adgroup;
  }

  // 商品销售模板的默认值写在表单元素上，挂载后统一收集一次写入数据对象
  if (changeVal === "product_sales") {
    const productSales = TencentProductSalesTemplateRef.value;
    Object.assign(
      creationInfo.value.configData.campaign,
      productSales?.campaignDefaults ?? {}
    );
    Object.assign(
      creationInfo.value.configData.adgroup,
      productSales?.adgroupDefaults ?? {}
    );
  }
  creationInfo.value.configurationConfig.template = changeVal;
}

/**
 * 复用策略
 * @param tencentCreation
 */
function updateReuse(tencentCreation: TencentCreation) {
  if (tencentCreation.configData) {
    const config = tencentCreation.configData;
    // 1. 恢复 material.data
    if (config.material && !(config.material.data instanceof Map)) {
      config.material.data = new Map(Object.entries(config.material.data || {}));
    }

    // 2. 恢复 audience.data
    if (config.audience && !(config.audience.data instanceof Map)) {
      config.audience.data = new Map(Object.entries(config.audience.data || {}));
    }

    // 3. 恢复 titlePackage.data
    if (config.titlePackage && !(config.titlePackage.data instanceof Map)) {
      config.titlePackage.data = new Map(Object.entries(config.titlePackage.data || {}));
    }

    // 4. 恢复 pageView.data
    // if (config.pageView && !(config.pageView.data instanceof Map)) {
    //   config.pageView.data = new Map(Object.entries(config.pageView.data || {}));
    // }

    // 5. 恢复 monitoringLink.data
    if (config.monitoringLink && !(config.monitoringLink.data instanceof Map)) {
      config.monitoringLink.data = new Map(Object.entries(config.monitoringLink.data || {}));
    }

    // 6. 恢复 product.data
    if (config.product && !(config.product.data instanceof Map)) {
      config.product.data = new Map(Object.entries(config.product.data || {}));
    }

    // 7. 恢复 conversion.data
    if (config.conversion && !(config.conversion.data instanceof Map)) {
      config.conversion.data = new Map(Object.entries(config.conversion.data || {}));
    }

    // 8. 恢复 pageView.data
    if (config.pageView && !(config.pageView.data instanceof Map)) {
      config.pageView.data = new Map(Object.entries(config.pageView.data || {}));
    }

    // 9. 老策略组没有商品/转化/落地页配置，补默认值
    if (!config.product) {
      config.product = {
        config: { method: RuleMethod.ALL },
        data: new Map()
      };
    }
    if (!config.conversion) {
      config.conversion = {
        config: { method: RuleMethod.ACCOUNT },
        data: new Map()
      };
    }
    if (!config.pageView) {
      config.pageView = {
        config: { method: RuleMethod.ALL },
        data: new Map()
      };
    }

    // 视频号：旧策略组只有一个品牌 ID，迁移成统一配置；新数据统一走 creationInfo
    const legacyChannelId = String(
      (config.adgroup as any)?.wechat_channels_username ?? ""
    ).trim();
    if (!config.wechatChannelsConfig) {
      config.wechatChannelsConfig = legacyChannelId
        ? {
            config: { method: "ALL_SAME" },
            data: new Map([
              [
                "0",
                [{ channelId: legacyChannelId, channelName: legacyChannelId }]
              ]
            ])
          }
        : createEmptyWechatChannelsConfig();
    } else {
      config.wechatChannelsConfig = normalizeWechatChannelsConfig(
        config.wechatChannelsConfig
      );
    }
    delete (config.adgroup as any)?.wechat_channels_username;
  }
  creationInfo.value = tencentCreation;
  // 复用后切回策略组里保存的模板，否则工作台还停留在当前模板、模板下拉也回显不上
  if (tencentCreation.configurationConfig?.template) {
    template.value = tencentCreation.configurationConfig.template;
  }
}


const creationInfo = ref<TencentCreation>({
  // 待取消分配
  monitoringLink: {
    clickLink: "",
    exposureLink: "",
    monitorLink: "",
    linkModeType: "",
    allocateType: "",
    ocpxTaskId: ""
  },
  accountInfo: [],
  configData: {
    campaign: {
      adgroup_id: 0,
      additional_product_spec: {
        product_catalog_id: "",
        product_outer_id: ""
      },
      adgroup_name: "",
      adx_realtime_type: "",
      aoi_optimization_strategy: {
        aoi_id_list: [], aoi_optimization_strategy_enabled: false
      },
      auto_acquisition_budget: 0,
      auto_acquisition_enabled: false,
      auto_derived_creative_enabled: false,
      auto_derived_creative_preference: {
        auto_derived_creative_method_type_list: []
      },
      auto_derived_landing_page_switch: false,
      automatic_site_enabled: false,
      begin_date: "",
      bid_amount: 0,
      bid_mode: "",
      bid_scene: "",
      cloud_union_spec: {
        expected_roi: 0, roi_goal: ""
      },
      configured_status: "",
      conversion_id: "",
      cost_constraint_scene: "",
      custom_cost_cap: 0,
      custom_cost_roi_cap: 0,
      daily_budget: 0,
      dca_spec: {
        recommend_method_ids: [], set_id: ""
      },
      deep_conversion_behavior_advanced_bid: 0,
      deep_conversion_behavior_bid: 0,
      deep_conversion_spec: {
        deep_conversion_behavior_advanced_spec: {
          bid_amount: 0, goal: ""

        },
        deep_conversion_behavior_spec: {
          bid_amount: 0, goal: ""

        },
        deep_conversion_type: "",
        deep_conversion_worth_advanced_spec: {
          expected_roi: 0, goal: ""
        },
        deep_conversion_worth_spec: {
          expected_roi: 0, goal: ""
        }
      },
      deep_conversion_worth_advanced_rate: 0,
      deep_conversion_worth_rate: 0,
      dsp_id: 0,
      dynamic_ad_type: "",
      ecom_pkam_switch: "",
      enable_steady_exploration: false,
      end_date: "",
      exploration_strategy: "",
      feedback_id: 0,
      first_day_begin_time: "",
      flow_optimization_enabled: false,
      forward_link_assist: "",
      live_recommend_strategy_enabled: false,
      marketing_asset_id: 0,
      marketing_asset_outer_spec: {
        marketing_asset_outer_id: "",
        marketing_asset_outer_name: "",
        marketing_asset_outer_sub_id: "",
        marketing_target_type: ""
      },
      marketing_carrier_detail: {
        marketing_carrier_id: "", marketing_carrier_name: "", marketing_sub_carrier_id: ""
      },
      marketing_carrier_type: "",
      marketing_goal: "",
      marketing_sub_goal: "",
      material_package_id: 0,
      mpa_spec: {
        product_catalog_id: "",
        product_series_id: "",
        recommend_method_ids: []
      },
      optimization_goal: "",
      poi_list: [],
      priority_site_set: [],
      rta_id: 0,
      rta_target_id: "",
      scene_spec: {
        display_scene: [],
        exclude_mobile_union: [],
        exclude_union_position_package: [],
        mobile_union: [],
        mobile_union_category: [],
        pc_scene: [],
        qbsearch_scene: [],
        tencent_news: [],
        union_position_package: [],
        wechat_channels_scene: [],
        wechat_position: [],
        wechat_scene: {
          mini_program_and_mini_game: [],
          official_account_media_category: [],
          pay_scene: []
        },
        wechat_search_scene: []
      },
      search_expand_targeting_switch: "",
      search_expansion_switch: "",
      sell_strategy_id: 0,
      short_play_pay_type: "",
      site_set: [],
      smart_bid_type: "",
      smart_cost_cap: 0,
      smart_coupon_mode: "",
      smart_targeting_mode: "",
      time_series: "",
      user_action_sets: []
    },
    adgroup: {
      adgroup_id: 0,
      auto_derived_program_creative_switch: false,
      click_tracking_url: "",
      configured_status: "",
      creative_components: createEmptyCreativeComponents(),
      creative_template_id: "",
      delivery_mode: "",
      dynamic_creative_name: "",
      dynamic_creative_type: "",
      impression_tracking_url: "",
      page_track_url: "",
      program_creative_info_switch: false,
      program_creative_info: {
        bid_mode: "",
        derive_version: "",
        material_derive_id: 0,
        material_derive_info: {
          derive_data_list: [],
          original_adcreative_template_id_list: [],
          original_cover_image_id: "",
          original_material_id_list: []
        }

      },
      site_set_validate_model: ""
    },
    material: {
      config: {
        method: RuleMethod.ALL
      },
      data: new Map<string, Material[]>()
    },
    audience: {
      config: {
        method: RuleMethod.ALL
      },
      data: new Map<string, Array<TargetedPackageTypeItem>>()
    },
    titlePackage: {
      config: {
        method: RuleMethod.ALL
      },
      data: new Map<string, Array<TitlePackageItem>>()
    },
    monitoringLink: {
      config: {
        method: RuleMethod.ALL
      },
      linkType: RuleMethod.MANUAL,
      data: new Map<string, Array<MonitoringLinkType>>()
    },
    product: {
      config: {
        method: RuleMethod.ALL
      },
      data: new Map<string, ProductSelection>()
    },
    conversion: {
      config: {
        method: RuleMethod.ACCOUNT
      },
      data: new Map<string, TencentConversionSelection>()
    },
    pageView: {
      config: {
        method: RuleMethod.ALL
      },
      data: new Map<string, PageViewItem[]>()
    },
    wechatChannelsConfig: createEmptyWechatChannelsConfig()
  },
  configurationConfig: {
    platform: Platform.TENCENT,
    subType: SubType.TENCENT,
    template: "wechat_mini_game"
  },
  platform: Platform.TENCENT,
  subType: SubType.TENCENT,
  project: {
    projectId: "",
    projectName: "",
    icon: "",
    packageName: "",
    appId: ""
  },
  ruleInfo: {
    projectRuleKey: RuleKey.TARGET,
    projectCount: 1,
    adGroupRuleKey: RuleKey.TARGET,
    adGroupCount: 1,
    adRuleKey: RuleKey.CREATIVE,
    adCount: 1,
    creativeRuleKey: RuleKey.CREATIVE_GROUP,
    creativeCount: 1
  },
  version: TENCENT
});


// 监听数据变化
watch(() => creationInfo, (_) => {
  resetCreationInfo();
}, { immediate: true, deep: true });


function resetCreationInfo() {
  if (adList.value.length > 0) {
    adList.value = [];
    message.warn("配置已更新,预览区已重置");
  }
}

</script>

<template>
  <BatchCreateLayout>
    <template #config>
      <ConfigurationConfig
        compact
        :rule-info="creationInfo.ruleInfo"
        :configuration-config="creationInfo.configurationConfig"
        :account-info="creationInfo.accountInfo"
        :project="creationInfo.project"
        :rule-configuration="tencentRuleConfiguration"
        :rule-options="tencentRuleOptions"
        @update:account-info="updateAccountInfo"
        @update:product-info="updateProject"
        @update:rule-info="updateRuleInfo"
        @update:reuse="updateReuse"
      >
        <template #field-extra>
          <div class="field template-field">
            <span class="field-label">模板</span>
            <Select
              class="template-select"
              :options="TENCENT_MARKETING_TYPE"
              :value="template"
              @change="(val) => updateTemplate(String(val))"
            />
          </div>
        </template>
      </ConfigurationConfig>
    </template>

    <template #workbench>
      <TencentBaseTemplate
        v-if="template === 'base_template'"
        :creation-info="creationInfo"
        @update:title-package="updateTitlePackage"
        @update:update-material="updateMaterial"
        @update:campaign="updateCampaign"
        @update:adgroup="updateAdgroup"
        @update:audience-package="updateAudiencePackage"
      />

      <TencentMiniGameTemplate
        v-else-if="template === 'wechat_mini_game'"
        ref="TencentMiniGameTemplateRef"
        :creation-info="creationInfo"
        @update:title-package="updateTitlePackage"
        @update:update-material="updateMaterial"
        @update:campaign="updateCampaign"
        @update:adgroup="updateAdgroup"
        @update:audience-package="updateAudiencePackage"
      />

      <TencentProductSalesTemplate
        v-else-if="template === 'product_sales'"
        ref="TencentProductSalesTemplateRef"
        :creation-info="creationInfo"
        @update:title-package="updateTitlePackage"
        @update:update-material="updateMaterial"
        @update:campaign="updateCampaign"
        @update:adgroup="updateAdgroup"
        @update:audience-package="updateAudiencePackage"
        @update:product="updateProduct"
        @update:page-view="updatePageView"
        @update:wechat-channels-config="updateWechatChannelsConfig"
      />
    </template>

    <template #actions>
      <Function
        :account-info="creationInfo.accountInfo"
        :monitoring-link="creationInfo.configData.monitoringLink"
        :task-in-progress="taskInProgress"
        @update:monitoring-link="updateMonitoringLink"
        @save:create-strategy-group="createStrategyGroup"
        @gen:ad-list="genPreviewTableData"
        @submit:create-batch="submitCreateBatch"
        @view:task-progress="viewTaskProgress"
      />
    </template>

    <template #preview>
      <TencentPreviewArea
        fill
        :ad-list="adList"
        :account-info="creationInfo.accountInfo"
      />
    </template>

    <CreateStrategyGroupModal />

    <SubmitModal
      :creation-info="creationInfo"
      :ad-list="adList"
      @result:get-creation-task="handleTaskCreated"
    />

    <!-- 批投任务执行结果抽屉（内部复用创编任务详情面板） -->
    <TaskResultDrawer :task="currentTask" @task-completed="onTaskCompleted" />
  </BatchCreateLayout>
</template>

<style scoped lang="scss">
.template-select {
  width: 180px;
}
</style>
