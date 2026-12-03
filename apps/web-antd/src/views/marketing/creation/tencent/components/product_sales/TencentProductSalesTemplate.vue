<script setup lang="ts" name="TencentProductSalesTemplate">
// 商品销售-商品库 投放模板
// 营销目的=商品销售，推广产品=商品库（外投商品），营销载体=页面跳转，落地页=微信小程序
// 对应 adgroups/add + dynamic_creatives/add 两个接口

import type {
  AudienceConfigData,
  MaterialData,
  PageViewConfigData,
  ProductData,
  TitlePackageConfigData,
} from '#/views/marketing/creation/creation';
import type {
  TencentAdgroupData,
  TencentCampaignData,
  TencentCreation,
  TencentWechatChannelsConfigData,
} from '#/views/marketing/creation/tencent/tencent';

import { markRaw } from 'vue';

import { Platform } from '#/constants/enums';
import AudiencePackageSelector from '#/views/marketing/creation/components/audience_package/AudiencePackageSelector.vue';
import CreativeGroupSelector from '#/views/marketing/creation/components/creative/CreativeGroupSelector.vue';
import {
  defineFormGroup,
  segmentedField,
  withSpan,
} from '#/views/marketing/creation/components/form_layout/schema';
import PageViewSelector from '#/views/marketing/creation/components/pageview/PageViewSelector.vue';
import TimeSelectionPeriod from '#/views/marketing/creation/components/timeSelectionPeriod/timeSelectionPeriod.vue';
import TitleSelector from '#/views/marketing/creation/components/title/TitleSelector.vue';
import {
  actionButtonField,
  brandField,
  floatingZoneField,
  labelField,
} from '#/views/marketing/creation/tencent/components/creative_components';
import TencentAdgroup from '#/views/marketing/creation/tencent/components/TencentAdgroup.vue';
import TencentCampaign from '#/views/marketing/creation/tencent/components/TencentCampaign.vue';
import TencentProductSelector from '#/views/marketing/creation/tencent/components/TencentProductSelector.vue';
import TencentWechatChannelsCard from '#/views/marketing/creation/tencent/components/TencentWechatChannelsCard.vue';
import {
  fieldLabelMap,
  Marketing_carrier_type,
  Tencent_auto_derived_creative_method_type_list,
  Tencent_bid_mode,
  Tencent_bid_scene,
  Tencent_configured_status,
  Tencent_cost_constraint_scene,
  Tencent_creative_delivery_mode,
  Tencent_dynamic_creative_type,
  Tencent_ecom_pkam_switch,
  Tencent_exploration_strategy,
  Tencent_marketing_goal,
  Tencent_marketing_sub_goal,
  Tencent_marketing_target_type,
  Tencent_priority_site_set,
  Tencent_search_expand_targeting_switch,
  Tencent_search_expansion_switch,
  Tencent_short_play_pay_type,
  Tencent_smart_targeting_mode,
  TencentOptimization_goal,
  Tencnet_site_set,
} from '#/views/marketing/creation/tencent/tencent_enums';

const { creationInfo } = defineProps({
  creationInfo: {
    type: Object as () => TencentCreation,
    default: () => {
      return {};
    },
  },
});

const emit = defineEmits([
  'update:campaign',
  'update:adgroup',
  'update:audiencePackage',
  'update:updateMaterial',
  'update:titlePackage',
  'update:product',
  'update:pageView',
  'update:wechatChannelsConfig',
]);

/**
 * update campaign
 */
function updateCampaign(campaign: TencentCampaignData) {
  emit('update:campaign', campaign);
}

/**
 * update adgroup
 */
function updateAdgroup(adgroup: TencentAdgroupData) {
  emit('update:adgroup', adgroup);
}

/**
 * 编辑定向包
 */
function updateAudiencePackage(audienceConfigData: AudienceConfigData) {
  emit('update:audiencePackage', audienceConfigData);
}

/**
 * 编辑商品
 */
function updateProduct(productData: ProductData) {
  emit('update:product', productData);
}

/**
 * 编辑落地页（微信小程序）
 */
function updatePageView(pageView: PageViewConfigData) {
  emit('update:pageView', pageView);
}

/**
 * 更新素材
 */
function updateMaterial(materialData: MaterialData) {
  emit('update:updateMaterial', materialData);
}

/**
 * 编辑标题包
 * @param titlePackage 标题包
 */
function updateTitlePackage(titlePackage: TitlePackageConfigData) {
  emit('update:titlePackage', titlePackage);
}

/**
 * 更新视频号配置（统一/平均/分账户）
 */
function updateWechatChannelsConfig(config: TencentWechatChannelsConfigData) {
  emit('update:wechatChannelsConfig', config);
}

/** 投放时段：48 * 7 位，全 1 表示全时段投放 */
const FULL_TIME_SERIES = '1'.repeat(336);

/** 商品销售场景默认投放版位（站点集合直投，不开智能版位） */
const DEFAULT_SITE_SET = [
  'SITE_SET_SEARCH_SCENE',
  'SITE_SET_CHANNELS',
  'SITE_SET_TENCENT_VIDEO',
  'SITE_SET_WECHAT_PLUGIN',
  'SITE_SET_KANDIAN',
  'SITE_SET_QQ_MUSIC_GAME',
  'SITE_SET_TENCENT_NEWS',
  'SITE_SET_MOBILE_UNION',
  'SITE_SET_WECHAT',
];

/** 出价类型：稳定拿量=手动出价(CUSTOM)，最大转化量投放=系统出价(SYSTEMATIC) */
const BID_TYPE_OPTIONS = [
  { label: '稳定拿量', value: 'SMART_BID_TYPE_CUSTOM' },
  { label: '最大转化量投放', value: 'SMART_BID_TYPE_SYSTEMATIC' },
];

// 营销单元字段：默认值统一写在表单元素上（商品销售 + 页面跳转 + 微信小程序）
const campaignFormFields = [
  defineFormGroup('campaign-basic', '基础信息', [
    withSpan(
      {
        component: 'AdNameGen',
        fieldName: 'adgroup_name',
        label: '名字',
        rules: 'required',
      },
      6,
    ),
    withSpan(
      {
        component: 'Select',
        fieldName: 'marketing_target_type',
        componentProps: {
          options: Tencent_marketing_target_type,
        },
        defaultValue: 'MARKETING_TARGET_TYPE_FICTION',
        label: '商品类型',
        help: '商品库(外投商品)类型，会同时写入 marketing_asset_outer_spec',
        rules: 'required',
      },
      3,
    ),
    withSpan(
      {
        component: 'Select',
        fieldName: 'optimization_goal',
        componentProps: {
          options: TencentOptimization_goal,
          showSearch: true,
          optionFilterProp: 'label',
        },
        defaultValue: 'OPTIMIZATIONGOAL_APP_REGISTER',
        label: '优化目标',
        help: '未选择转化时直接按该优化目标提交（小说注册默认 APP_REGISTER）',
        rules: 'required',
      },
      3,
    ),
    withSpan(
      {
        component: 'DatePicker',
        fieldName: 'begin_date',
        componentProps: {
          format: 'YYYY-MM-DD',
          valueFormat: 'YYYY-MM-DD',
        },
        label: '开始投放日期',
        rules: 'required',
      },
      3,
    ),
    withSpan(
      {
        component: 'DatePicker',
        fieldName: 'end_date',
        componentProps: {
          format: 'YYYY-MM-DD',
          valueFormat: 'YYYY-MM-DD',
        },
        label: '结束投放日期',
        rules: 'required',
      },
      3,
    ),
    withSpan(
      {
        component: 'TimePicker',
        fieldName: 'first_day_begin_time',
        // antd 的时间组件只有配了 valueFormat 才接受字符串：
        // 不配的话 value 会被原样当成 dayjs 使用（dayjs.js 的 locale.format 会直接取
        // date.locale()），传 "00:00:00" 这种字符串就会抛错、整个表单渲染不出来
        componentProps: {
          format: 'HH:mm:ss',
          valueFormat: 'HH:mm:ss',
        },
        defaultValue: '00:00:00',
        label: '首日开始投放时间',
      },
      3,
    ),
    segmentedField({
      fieldName: 'configured_status',
      label: '广告状态',
      options: Tencent_configured_status,
      defaultValue: 'AD_STATUS_NORMAL',
      rules: 'required',
      span: 3,
    }),
    withSpan(
      {
        component: markRaw(TimeSelectionPeriod),
        fieldName: 'time_series',
        defaultValue: FULL_TIME_SERIES,
        label: '投放时段',
      },
      12,
      true,
    ),

    // 参与后台回显/提交，但不在表单展示
    withSpan(
      {
        component: 'Select',
        fieldName: 'marketing_goal',
        componentProps: {
          options: Tencent_marketing_goal,
        },
        defaultValue: 'MARKETING_GOAL_PRODUCT_SALES',
        label: '营销目的',
        rules: 'required',
        dependencies: {
          show: false,
          triggerFields: ['*'],
        },
      },
      3,
    ),
    withSpan(
      {
        component: 'Select',
        fieldName: 'marketing_sub_goal',
        componentProps: {
          options: Tencent_marketing_sub_goal,
        },
        defaultValue: 'MARKETING_SUB_GOAL_UNKNOWN',
        label: '二级营销目的',
        dependencies: {
          show: false,
          triggerFields: ['*'],
        },
      },
      3,
    ),
    withSpan(
      {
        component: 'Select',
        fieldName: 'marketing_carrier_type',
        componentProps: {
          options: Marketing_carrier_type,
        },
        defaultValue: 'MARKETING_CARRIER_TYPE_JUMP_PAGE',
        label: '营销载体',
        rules: 'required',
        dependencies: {
          show: false,
          triggerFields: ['*'],
        },
      },
      3,
    ),
  ]),

  defineFormGroup('campaign-bid', '出价与预算', [
    withSpan(
      {
        component: 'Select',
        fieldName: 'bid_mode',
        componentProps: {
          options: Tencent_bid_mode,
        },
        defaultValue: 'BID_MODE_OCPM',
        label: '出价方式',
        rules: 'required',
      },
      4,
    ),
    withSpan(
      {
        component: 'InputNumber',
        fieldName: 'bid_amount',
        label: '出价(分)',
        rules: 'required',
      },
      4,
    ),
    segmentedField({
      fieldName: 'smart_bid_type',
      label: '出价类型',
      options: BID_TYPE_OPTIONS,
      defaultValue: 'SMART_BID_TYPE_CUSTOM',
      span: 4,
    }),
    withSpan(
      {
        component: 'InputNumber',
        fieldName: 'daily_budget',
        label: '日预算(分)',
        help: '0 表示不限预算',
      },
      4,
    ),
    withSpan(
      {
        component: 'Switch',
        fieldName: 'auto_acquisition_enabled',
        label: '一键起量',
      },
      4,
    ),
    withSpan(
      {
        component: 'InputNumber',
        fieldName: 'auto_acquisition_budget',
        label: '一键起量预算',
        dependencies: {
          show: (val: any) => {
            return val.auto_acquisition_enabled;
          },
          triggerFields: ['auto_acquisition_enabled'],
        },
      },
      4,
    ),
    withSpan(
      {
        // 参与后台回显/提交，但不在表单展示；参考腾讯后台商品销售默认 UNKNOWN
        component: 'Select',
        fieldName: 'bid_scene',
        componentProps: {
          options: Tencent_bid_scene,
        },
        defaultValue: 'BID_SCENE_UNKNOWN',
        dependencies: {
          show: false,
          triggerFields: ['*'],
        },
      },
      4,
    ),
  ]),

  defineFormGroup('campaign-site', '版位与定向', [
    withSpan(
      {
        component: 'Switch',
        fieldName: 'automatic_site_enabled',
        defaultValue: true,
        label: '智能版位',
        help: '开启后 site_set 无需选择',
      },
      4,
    ),
    withSpan(
      {
        component: 'Select',
        fieldName: 'exploration_strategy',
        componentProps: {
          options: Tencent_exploration_strategy,
        },
        defaultValue: 'AUTOMATIC_EXPLORATION',
        label: '版位探索策略',
      },
      4,
    ),
    withSpan(
      {
        component: 'Select',
        fieldName: 'search_expand_targeting_switch',
        componentProps: {
          options: Tencent_search_expand_targeting_switch,
        },
        defaultValue: 'SEARCH_EXPAND_TARGETING_SWITCH_OPEN',
        label: '搜索扩量定向',
      },
      4,
    ),
    withSpan(
      {
        component: 'Select',
        fieldName: 'site_set',
        componentProps: {
          options: Tencnet_site_set,
          mode: 'multiple',
        },
        defaultValue: DEFAULT_SITE_SET,
        label: '投放版位',
        dependencies: {
          show: (val: any) => {
            return !val.automatic_site_enabled;
          },
          triggerFields: ['automatic_site_enabled'],
        },
      },
      8,
    ),
    withSpan(
      {
        component: 'Select',
        fieldName: 'priority_site_set',
        componentProps: {
          options: Tencent_priority_site_set,
          mode: 'multiple',
        },
        label: '优先探索版位',
        dependencies: {
          show: (val: any) => {
            return val.exploration_strategy === 'STEADY_EXPLORATION';
          },
          triggerFields: ['exploration_strategy'],
        },
      },
      8,
    ),
    segmentedField({
      fieldName: 'search_expansion_switch',
      label: '搜索扩量',
      options: Tencent_search_expansion_switch,
      defaultValue: 'SEARCH_EXPANSION_SWITCH_OPEN',
      span: 4,
    }),
    withSpan(
      {
        component: 'Select',
        fieldName: 'smart_targeting_mode',
        componentProps: {
          options: Tencent_smart_targeting_mode,
        },
        defaultValue: 'SMART_TARGETING_MANUAL',
        label: '智能定向',
      },
      4,
    ),
    segmentedField({
      fieldName: 'ecom_pkam_switch',
      label: '一方人群跑量加强',
      options: Tencent_ecom_pkam_switch,
      defaultValue: 'ECOM_PKAM_SWITCH_CLOSE',
      span: 4,
    }),
    withSpan(
      {
        component: 'Select',
        fieldName: 'cost_constraint_scene',
        componentProps: {
          options: Tencent_cost_constraint_scene,
        },
        defaultValue: 'COST_CONSTRAINT_SCENE_UNKNOWN',
        label: '成本控制场景',
      },
      4,
    ),
    segmentedField({
      fieldName: 'short_play_pay_type',
      label: '短剧付费类型',
      options: Tencent_short_play_pay_type,
      span: 4,
    }),
  ]),

  defineFormGroup(
    'campaign-advanced',
    '高级设置',
    [
      withSpan(
        {
          component: 'InputNumber',
          fieldName: 'sell_strategy_id',
          label: '售卖策略 id',
        },
        4,
      ),
      withSpan(
        {
          component: 'InputNumber',
          fieldName: 'feedback_id',
          label: '反馈 id',
        },
        4,
      ),
      withSpan(
        {
          component: 'Switch',
          fieldName: 'auto_derived_creative_enabled',
          label: '创意增强 MAX',
        },
        4,
      ),
      withSpan(
        {
          component: 'Switch',
          fieldName: 'auto_derived_landing_page_switch',
          label: '自动衍生落地页',
        },
        4,
      ),
      withSpan(
        {
          component: 'Switch',
          fieldName: 'flow_optimization_enabled',
          label: '流量优化',
        },
        4,
      ),
      withSpan(
        {
          component: 'Switch',
          fieldName: 'live_recommend_strategy_enabled',
          label: '直播推荐策略',
        },
        4,
      ),
      withSpan(
        {
          component: 'Select',
          fieldName: 'auto_derived_creative_method_type_list',
          componentProps: {
            options: Tencent_auto_derived_creative_method_type_list,
            mode: 'multiple',
          },
          defaultValue: ['AUTO_DERIVED_CREATIVE_METHOD_TYPE_UNKNOWN'],
          label: '创意增强 MAX 偏好设置列表',
          dependencies: {
            show: (val: any) => {
              return val.auto_derived_creative_enabled;
            },
            triggerFields: ['auto_derived_creative_enabled'],
          },
        },
        12,
      ),
    ],
    { collapsible: true, defaultCollapsed: true },
  ),
];

// 卡片回显字段
const campaignShowLabel: Record<string, string> = {
  adgroup_name: '营销单元名字',
  marketing_goal: '营销目的',
  marketing_carrier_type: '营销载体',
  marketing_asset_outer_id: '商品库 id',
  optimization_goal: '优化目标',
  begin_date: '开始时间',
  end_date: '结束时间',
  bid_mode: '出价方式',
  bid_amount: '出价(分)',
  daily_budget: '日预算(分)',
  smart_bid_type: '出价类型',
};

// 动态创意字段：默认值统一写在表单元素上（场景化创意内联取值见 description / 小程序等字段）
const adgroupFormFields = [
  defineFormGroup('creative-basic', '基础信息', [
    withSpan(
      {
        component: 'AdNameGen',
        fieldName: 'dynamic_creative_name',
        label: '动态创意名称',
        rules: 'required',
      },
      6,
    ),
    withSpan(
      {
        component: 'Input',
        fieldName: 'creative_template_id',
        label: '创意形式 ID',
        rules: 'required',
        help: '由腾讯运营分配，决定可用创意组件和文案长度',
      },
      3,
    ),
    segmentedField({
      fieldName: 'configured_status',
      label: '状态',
      options: Tencent_configured_status,
      defaultValue: 'AD_STATUS_NORMAL',
      span: 3,
    }),
    segmentedField({
      fieldName: 'delivery_mode',
      label: '投放模式',
      options: Tencent_creative_delivery_mode,
      defaultValue: 'DELIVERY_MODE_COMPONENT',
      span: 6,
    }),
    segmentedField({
      fieldName: 'dynamic_creative_type',
      label: '动态创意类型',
      options: Tencent_dynamic_creative_type,
      defaultValue: 'DYNAMIC_CREATIVE_TYPE_PROGRAM',
      span: 6,
    }),
  ]),

  defineFormGroup('creative-content', '创意内容', [
    withSpan(
      {
        component: 'Input',
        fieldName: 'description_content',
        label: '创意描述（选填）',
        help: '对应 creative_components.description，不填则创意无描述文案',
      },
      12,
    ),
  ]),

  defineFormGroup(
    'creative-components',
    '创意组件（选填）',
    [
      withSpan(
        brandField(() => creationInfo.accountInfo),
        12,
        true,
      ),
      withSpan(
        actionButtonField(() => creationInfo.accountInfo),
        12,
        true,
      ),
      withSpan(
        labelField(() => creationInfo.accountInfo),
        12,
        true,
      ),
      withSpan(
        floatingZoneField(() => creationInfo.accountInfo),
        12,
        true,
      ),
    ],
    { collapsible: true, defaultCollapsed: true },
  ),
];

const adgroupShowLabel: Record<string, string> = {
  dynamic_creative_name: '动态创意名称',
  creative_template_id: '创意形式 ID',
  delivery_mode: '投放模式',
  dynamic_creative_type: '动态创意类型',
  description_content: '创意描述',
  configured_status: '状态',
};

/**
 * 从表单字段收集 defaultValue，模板切换时由 index.vue 写入 creationInfo。
 * 抽屉回显走 formApi.setValues(campaign)，campaign 里的空字符串会盖掉 schema 默认值，
 * 默认值必须在模板挂载时就落到数据对象里，否则不打开抽屉直接生成预览会缺默认值。
 */
function collectDefaults(fields: any[]): Record<string, any> {
  const defaults: Record<string, any> = {};
  fields.forEach((field) => {
    if (field?.type === 'group') {
      Object.assign(defaults, collectDefaults(field.children ?? []));
      return;
    }
    if (field?.fieldName && field.defaultValue !== undefined) {
      defaults[field.fieldName] = JSON.parse(
        JSON.stringify(field.defaultValue),
      );
    }
  });
  return defaults;
}

defineExpose({
  campaignDefaults: collectDefaults(campaignFormFields),
  adgroupDefaults: collectDefaults(adgroupFormFields),
});
</script>

<template>
  <div class="tencent-product-sales-template">
    <div class="panes batch-config-panes">
      <div class="pane">
        <TencentCampaign
          :form-fields="campaignFormFields"
          :campaign-show-label="campaignShowLabel"
          :campaign="creationInfo?.configData.campaign"
          :field-label-map="fieldLabelMap"
          @update:campaign="updateCampaign"
        />
      </div>
      <div class="pane">
        <TencentAdgroup
          :form-fields="adgroupFormFields"
          :adgroup-show-label="adgroupShowLabel"
          :adgroup="creationInfo?.configData.adgroup"
          :field-label-map="fieldLabelMap"
          @update:adgroup="updateAdgroup"
        />
      </div>
      <div class="pane">
        <TencentWechatChannelsCard
          :account-info="creationInfo.accountInfo"
          :wechat-channels-config="creationInfo.configData.wechatChannelsConfig"
          @update:wechat-channels-config="updateWechatChannelsConfig"
        />
      </div>
      <div class="pane">
        <TencentProductSelector
          :product="creationInfo?.configData.product"
          :account-info="creationInfo.accountInfo"
          @update:product="updateProduct"
        />
      </div>

      <div class="pane">
        <CreativeGroupSelector
          :account-info="creationInfo.accountInfo"
          :material="creationInfo.configData.material"
          @update:material="updateMaterial"
        />
      </div>
      <div class="pane">
        <AudiencePackageSelector
          :audience="creationInfo?.configData.audience"
          :account-info="creationInfo.accountInfo"
          :platform="Platform.TENCENT"
          @update:audience="updateAudiencePackage"
        />
      </div>
      <div class="pane">
        <PageViewSelector
          :page-view="creationInfo?.configData.pageView"
          :account-info="creationInfo.accountInfo"
          :platform="Platform.TENCENT"
          @update:page-view="updatePageView"
        />
      </div>
      <div class="pane">
        <TitleSelector
          :title-package="creationInfo.configData.titlePackage"
          :account-info="creationInfo.accountInfo"
          :platform="Platform.TENCENT"
          @update:title-package="updateTitlePackage"
        />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.tencent-product-sales-template {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
}

.panes {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  // 8 个面板（营销单元/动态创意/视频号/商品/创意组/定向包/落地页/标题包）按三列排布
  grid-auto-rows: minmax(0, 1fr);
  gap: 16px;
  min-height: 0;
}

.pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  min-height: 0;

  :deep(.ant-card) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  :deep(.ant-card-body) {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  :deep(.ant-card-head),
  :deep(.ant-card-actions) {
    flex: none;
  }
}

@media (max-width: 1400px) {
  .panes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .panes {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: auto;
    overflow-y: auto;
  }
}
</style>
