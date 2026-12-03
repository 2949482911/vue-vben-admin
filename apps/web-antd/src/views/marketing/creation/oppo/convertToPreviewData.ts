import type {
  OppoAdgroup,
  OppoCampaign,
  OppoCreation,
  OppoCreationData,
  OppoPromotion,
} from './Oppo.types';

import type { TargetedPackageTypeItem } from '#/api/models';
import type { PageViewItem } from '#/api/models/assert';
import type { AccountTabData } from '#/views/marketing/creation/components/preview_area/previewAreaData';
import type {
  AccountInfo,
  Material,
} from '#/views/marketing/creation/creation';

import {
  AdGroupRuleKey,
  AdRuleKey,
  CampaignRuleKey,
  Platform,
} from '#/constants/enums';
import { renderProjectTitle } from '#/utils/customName';
import {
  getAudience,
  getDeepLink,
  getFlatTitleList,
  getLandingPage,
  getMaterial,
  getMonitoringLink,
  getRuleInfoAdCount,
  getRuleInfoAdCountGroup,
  getRuleInfoCampaignCount,
  getTitleCount,
} from '#/views/marketing/creation/creation';

import { getDeliveryModeLabel, getExtensionLabel } from './projectEnum';

/**
 * 获取预览表格数据（OPPO）
 * 按照规则配置生成 OppoCreationData[]
 */
export function getPreviewTableData(
  creationInfo: OppoCreation,
): OppoCreationData[] {
  const adList: OppoCreationData[] = [];

  creationInfo.accountInfo.forEach((account, accountIdx) => {
    const advertiserId = account.localAdvertiserId;

    const tableData: OppoCreationData = {
      advertiserId,
      campaignList: [],
      getCampaignCount(): number {
        return this.campaignList.length;
      },
      getAdGroupCount(): number {
        let count = 0;
        this.campaignList.forEach((campaign) => {
          count += campaign.adGroupList.length;
        });
        return count;
      },
      getAdCount(): number {
        let count = 0;
        this.campaignList.forEach((campaign) => {
          campaign.adGroupList.forEach((adgroup) => {
            count += adgroup.promotionList.length;
          });
        });
        return count;
      },
    };

    // 获取各层级数量（按标题生成时，对应层级数量 = 标题总数）
    const titlePackageConfig = creationInfo.configData.titlePackage;

    const campaignCount =
      creationInfo.ruleInfo.projectRuleKey === CampaignRuleKey.title
        ? getTitleCount(
            titlePackageConfig.config.method,
            titlePackageConfig.data,
            [advertiserId],
          )
        : getRuleInfoCampaignCount(Platform.OPPO, creationInfo, [advertiserId]);

    const adGroupCount =
      creationInfo.ruleInfo.adGroupRuleKey === AdGroupRuleKey.title
        ? getTitleCount(
            titlePackageConfig.config.method,
            titlePackageConfig.data,
            [advertiserId],
          )
        : getRuleInfoAdCountGroup(Platform.OPPO, creationInfo, [advertiserId]);

    const adCount =
      creationInfo.ruleInfo.adRuleKey === AdRuleKey.title
        ? getTitleCount(
            titlePackageConfig.config.method,
            titlePackageConfig.data,
            [advertiserId],
          )
        : getRuleInfoAdCount(Platform.OPPO, creationInfo, [advertiserId]);

    // 该账户展开后的全部标题（扁平列表），逐广告轮询取标题
    const flatTitles = getFlatTitleList(
      titlePackageConfig.config.method,
      titlePackageConfig.data,
      advertiserId,
    );

    // 广告组/广告全局下标：跨计划累计，避免内层下标从 0 重置导致名字重复
    let adGroupGlobalIdx = 0;

    // 遍历生成计划
    for (let campaignIdx = 0; campaignIdx < campaignCount; campaignIdx++) {
      const adGroupList: OppoAdgroup[] = [];

      // 遍历生成广告组（下标与外层关联：全局序号）
      for (let adGroupIdx = 0; adGroupIdx < adGroupCount; adGroupIdx++) {
        const globalAdGroupIdx = adGroupGlobalIdx + adGroupIdx;

        // 获取定向包
        const audience: TargetedPackageTypeItem = getAudience(
          creationInfo.configData.audience.config.method,
          creationInfo.configData.audience.data,
          advertiserId,
          globalAdGroupIdx,
        );

        // 落地页
        const pageView: PageViewItem = getLandingPage(
          creationInfo.configData.landingPage.config.method,
          creationInfo.configData.landingPage.data,
          advertiserId,
          globalAdGroupIdx,
        );

        const adgroupData = creationInfo.configData.adgroup;

        const adgroup: OppoAdgroup = {
          getName(): string {
            return this.adGroupName;
          },
          // OPPO 广告组字段
          planId: '',
          adGroupName: renderProjectTitle(
            adgroupData.adGroupName,
            globalAdGroupIdx,
            creationInfo.project.projectName,
          ),
          pageUrl: pageView.id ? pageView.config.pageUrl : '',
          extensionType: creationInfo.configData.campaign.extensionType,
          extensionFlow: adgroupData.extensionFlow,
          flowScene: adgroupData.flowScene,
          dayLimit: adgroupData.dayLimit,
          beginTime: adgroupData.beginTime,
          endTime: adgroupData.endTime,
          billingType: adgroupData.billingType,
          adSearchPremiumKwSaveDTOList:
            adgroupData.adSearchPremiumKwSaveDTOList || [],
          appId: creationInfo.project.appId,
          autoOpenFlag: adgroupData.autoOpenFlag,
          deepOcpcPrice: adgroupData.deepOcpcPrice,
          deepOcpcType: adgroupData.deepOcpcType,
          deepUrl: adgroupData.deepUrl,
          instantAppId: adgroupData.instantAppId,
          instantAppUrl: adgroupData.instantAppUrl,
          ocpcOptmType: adgroupData.ocpcOptmType,
          ocpcPrice: adgroupData.ocpcPrice * 100,
          ocpcType: adgroupData.ocpcType,
          pageId: adgroupData.pageType === 9 ? '0' : adgroupData.pageId,
          pageType: adgroupData.pageType,
          price: Number(adgroupData.price) * 100 || 0,
          smartExpandType: adgroupData.smartExpandType,
          // 媒体定向的ID
          targetId: audience.mediaId || '',
          timeLimit: adgroupData.timeLimit,
          timeSet: adgroupData.timeSet,
          linkDeskFlag: adgroupData.linkDeskFlag,
          appletType: adgroupData.appletType,
          kwOcpcPrice: adgroupData.kwOcpcPrice,
          kwDeepOcpcPrice: adgroupData.kwDeepOcpcPrice,
          kwTargetROI: adgroupData.kwTargetROI,
          channelPkgId: adgroupData.channelPkgId,
          defaultSecondStage: adgroupData.defaultSecondStage,
          targetROI: adgroupData.targetROI,
          adsDpaProductDTO: adgroupData.adsDpaProductDTO,
          advertiseType: adgroupData.advertiseType,
          pushAppPageType: adgroupData.pushAppPageType,
          ocpxOptimizeSwitch: adgroupData.ocpxOptimizeSwitch,
          ocpxOptimizeType: adgroupData.ocpxOptimizeType,
          extJson: adgroupData.extJson,
          appletId: adgroupData.appletId,
          appletPath: adgroupData.appletPath,
          marketingObjectiveDTO: adgroupData.marketingObjectiveDTO,
          promotionList: [],
        };

        // 遍历生成广告（下标与广告组全局序号关联）
        for (let adIdx = 0; adIdx < adCount; adIdx++) {
          const globalAdIdx = globalAdGroupIdx * adCount + adIdx;

          // 获取素材（平均分配时按 账户 → 计划 → 广告组 → 广告 逐层均分）
          const materialList: Material[] = getMaterial(
            creationInfo.configData.material.config.method,
            creationInfo.configData.material.data,
            advertiserId,
            [
              { index: accountIdx, count: creationInfo.accountInfo.length },
              { index: campaignIdx, count: campaignCount },
              { index: adGroupIdx, count: adGroupCount },
              { index: adIdx, count: adCount },
            ],
            creationInfo.configData.material.config,
          );

          // 按全局广告序号轮询取标题
          const title = flatTitles[globalAdIdx % flatTitles.length] ?? '';

          // 获取落地页
          const landingPageItem = getLandingPage(
            creationInfo.configData.landingPage.config.method,
            creationInfo.configData.landingPage.data,
            advertiserId,
            globalAdIdx,
          );

          // 获取监测链接
          const monitoringLink = getMonitoringLink(
            creationInfo.configData.monitoringLink.config.method,
            creationInfo.configData.monitoringLink.data,
            advertiserId,
            globalAdIdx,
          );

          // 获取 deepLink
          const deepLink = getDeepLink(
            creationInfo.configData.deepLinkList.deepLinkConfig.method,
            creationInfo.configData.deepLinkList.data,
            advertiserId,
          );

          //

          const promotionData = creationInfo.configData.promotion;

          // 素材ID
          const materialIdsList: Array<string> = [];
          materialList.forEach((x) => {
            if (x.image) {
              materialIdsList.push(
                ...x.image.map((img) => img.localMaterialId),
              );
            }
            if (x.video) {
              materialIdsList.push(
                ...x.video.map((img) => img.localMaterialId),
              );
            }
          });

          const promotion = {
            exposeEndUrl: '',
            playBeginUrl: '',
            playEndUrl: '',
            status: 0,
            videoBgImgId: '',
            videoMatIds: '',
            materialIdsList,
            getName(): string {
              return this.adName;
            },
            // OPPO 广告字段
            adGroupId: '',
            adName: renderProjectTitle(
              promotionData.adName,
              globalAdIdx,
              creationInfo.project.projectName,
            ),
            globalSpecId: promotionData.globalSpecId,
            adSource: promotionData.adSource,
            brandLogoImgId: promotionData.brandLogoImgId,
            // brandName: title,
            // buttonTxt: title,
            copywriter: title,
            copywriterId: promotionData.copywriterId,
            downloadUrl: promotionData.downloadUrl,
            dynamicCr: promotionData.dynamicCr,
            exposeUrl: monitoringLink.exposureLink,
            videoImgId: promotionData.videoImgId,
            imgMatIds: promotionData.imgMatIds,
            clickUrl: monitoringLink.clickLink,
            pageUrlName: landingPageItem?.name || '',
            deepLink,
          } as OppoPromotion;
          adgroup.promotionList.push(promotion);
        }

        // 外层累计本计划的广告组数，保证下一个计划的广告组/广告下标连续
        adGroupGlobalIdx++;
        adGroupList.push(adgroup);
      }

      const campaign: OppoCampaign = {
        getName(): string {
          return '';
        },
        // OPPO 计划字段
        planName: renderProjectTitle(
          creationInfo.configData.campaign.planName,
          campaignIdx,
          creationInfo.project.projectName,
        ),
        extensionType: creationInfo.configData.campaign.extensionType,
        dayLimit: creationInfo.configData.campaign.dayLimit,
        dayBudget: creationInfo.configData.campaign.dayBudget,
        deliveryMode: creationInfo.configData.campaign.deliveryMode,
        adGroupList,
      };

      tableData.campaignList.push(campaign);
    }

    adList.push(tableData);
  });

  return adList;
}

/**
 * 将 getPreviewTableData 生成的数据转换为 PreviewArea 需要的格式
 */
export function convertToPreviewData(
  adList: OppoCreationData[],
  accountInfo: AccountInfo[],
): AccountTabData[] {
  return adList.map((item) => {
    const account = accountInfo.find(
      (a) => a.localAdvertiserId === item.advertiserId,
    );

    const flattenedRows = flattenData(item.campaignList);

    return {
      advertiserId: item.advertiserId,
      advertiserName: account?.advertiserName || '',
      campaignCount: item.getCampaignCount(),
      adgroupCount: item.getAdGroupCount(),
      promotionCount: item.getAdCount(),
      flattenedRows,
    };
  });
}

/**
 * 将四层嵌套数据扁平化（计划 → 广告组 → 广告 → 创意）
 */
function flattenData(campaignList: OppoCampaign[]): any[] {
  const rows: any[] = [];
  campaignList.forEach((campaign, cIdx) => {
    campaign.adGroupList.forEach((adgroup, gIdx) => {
      adgroup.promotionList.forEach((promotion, pIdx) => {
        rows.push({
          // 合并标识ID
          rowCampaignId: `c_${cIdx}`,
          rowGroupId: `c_${cIdx}_g_${gIdx}`,
          rowPromoId: `c_${cIdx}_g_${gIdx}_p_${pIdx}`,

          // 计划层级字段
          campaignName: campaign.planName,
          campaignAdType: getExtensionLabel(campaign.extensionType),
          dayLimit: campaign.dayLimit,
          campaignBudget: campaign.dayBudget,
          deliveryMode: getDeliveryModeLabel(campaign.deliveryMode),

          // 广告组层级字段
          adgroupName: adgroup.adGroupName,
          groupPrice: adgroup.price / 100,
          groupOcpxPrice: adgroup.ocpcPrice / 100 || 0,
          groupStartDate: adgroup.beginTime,
          groupEndDate: adgroup.endTime,
          // 广告层级字段
          promotionName: promotion.adName,
          pageUrl: adgroup.pageUrl,
          pageUrlName: promotion.pageUrlName || '',
          deepLink: promotion.deepLink || '',
          viewMonitorUrl: promotion.exposeUrl,
          clickMonitorUrl: promotion.clickUrl,
          // 创意层级字段
          displayMaterialInfo: `素材${promotion.materialIdsList.length}个`,
        });
      });
    });
  });
  return rows;
}
