import type { AccountTabData } from "#/views/marketing/creation/components/preview_area/previewAreaData";
import type { AccountInfo } from "#/views/marketing/creation/creation";
import type {
  TencentCampaign,
  TencentCreationData,
  TencentCreativeComponent
} from "#/views/marketing/creation/tencent/tencent";

import {
  getConfiguredStatusLabel,
  getCreativeDeliveryModeLabel,
  getDynamicCreativeTypeLabel,
  getMarketingGoalLabel,
  getMarketingSubGoalLabel,
  getOptimizationGoalLabel,
} from "./tencent_enums";


/**
 * 将 getPreviewTableData 生成的数据转换为 PreviewArea 需要的格式
 */
export function convertToPreviewData(adList: TencentCreationData[], accountInfo: AccountInfo[]): AccountTabData[] {
  return adList.map(item => {
    // 找到账户名称
    const account = accountInfo.find(a => a.localAdvertiserId === item.advertiserId);

    // 扁平化两层嵌套数据（campaign 和 adgroup）
    const flattenedRows = flattenData(item.campaignList);

    return {
      advertiserId: item.advertiserId,
      advertiserName: account?.advertiserName || "",
      campaignCount: item.getCampaignCount(),
      adgroupCount: item.getAdGroupCount(),
      promotionCount: 0, // 腾讯没有广告层级
      flattenedRows
    };
  });
}

/**
 * 将两层嵌套数据扁平化
 * 腾讯只有两个层级：campaign（计划）和 adgroup（广告组）
 */
function flattenData(campaignList: TencentCampaign[]): any[] {
  const rows: any[] = [];

  campaignList.forEach((campaign, cIdx) => {
    campaign.adGroupList.forEach((adgroup, gIdx) => {
      rows.push({
        // 合并标识ID
        rowCampaignId: `c_${cIdx}`,
        rowGroupId: `c_${cIdx}_g_${gIdx}`,

        // 计划层级字段
        campaignName: campaign.adgroup_name,
        marketingGoal: getMarketingGoalLabel(campaign.marketing_goal),
        marketingSubGoal: getMarketingSubGoalLabel(campaign.marketing_sub_goal),
        beginDate: campaign.begin_date,
        endDate: campaign.end_date,
        dailyBudget: campaign.daily_budget,
        bidAmount: campaign.bid_amount,
        optimizationGoal: getOptimizationGoalLabel(campaign.optimization_goal),
        configuredStatus: getConfiguredStatusLabel(campaign.configured_status),
        conversionName: campaign.conversion_name || "",
        productName: campaign.marketing_asset_outer_spec?.marketing_asset_outer_name
          || campaign.marketing_asset_outer_spec?.marketing_asset_outer_sub_id
          || "",

        // 广告组层级字段
        adgroupName: adgroup.dynamic_creative_name,
        creativeTemplateId: adgroup.creative_template_id,
        deliveryMode: getCreativeDeliveryModeLabel(adgroup.delivery_mode),
        dynamicCreativeType: getDynamicCreativeTypeLabel(adgroup.dynamic_creative_type),
        miniProgram: adgroup.mini_program_id && adgroup.mini_program_path
          ? `${adgroup.mini_program_id} ${adgroup.mini_program_path}`
          : "",
        impressionTrackingUrl: adgroup.impression_tracking_url,
        clickTrackingUrl: adgroup.click_tracking_url,

        // 创意组件详细信息（平铺展示）
        imageInfo: formatCreativeComponents(adgroup.creative_components, 'image'),
        videoInfo: formatCreativeComponents(adgroup.creative_components, 'video'),
        titleInfo: formatCreativeComponents(adgroup.creative_components, 'title')
      });
    });
  });

  return rows;
}

/**
 * 格式化创意组件信息为平铺文本
 * creative_components 是对象（struct）：以组件类型为 key，取到的数组里才是各个组件
 * @param creativeComponents 创意组件集合
 * @param type 类型：image、video、title
 */
function formatCreativeComponents(
  creativeComponents: TencentCreativeComponent | undefined,
  type: 'image' | 'title' | 'video'
): string {
  const items = creativeComponents?.[type] || [];
  if (items.length === 0) {
    return '';
  }

  if (type === 'title') {
    // 标题：提取文本内容
    return items
      .map((item) => item.value?.get?.('content') || '')
      .filter(Boolean)
      .join('\n');
  }

  // 图片或视频：显示个数
  const typeName = type === 'image' ? '图片' : '视频';
  return `${typeName} ${items.length}个`;
}
