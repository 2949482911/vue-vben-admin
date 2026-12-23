import type {
  AlbumItem,
  CreateMaterialPushTaskRequest,
  PageViewItem, PushMaterialTaskItem, PushMaterialTaskProgressVO,
  PushTaskPageRequest
} from "#/api/models/assert";
import type { BatchOptions } from "#/api/models/core";
import type {
  AccountChildResponse,
  AdCompanyOptionsType,
  AdCreativeType,
  AdInvestmentType,
  AdManagementDetailType,
  AdManagementType,
  AdReportRequest,
  AdReportResponse,
  AdvertiserCostDetailType, AdvertiserCreateResultResponse,
  AdvertiserDeveloperBindRequest,
  AdvertiserItem,
  AdvertiserPageRequest,
  AppNameOptionsType,
  AuthAdvertiserRequest,
  CreateDeveloperRequest,
  CreateFolderParams,
  CreateLandingPage,
  CreateProjectRequest,
  CreateSystemMetric,
  DelLabelItemType,
  DelLandingPage,
  delTemplate,
  DelTitlePackType,
  DeveloperListResponse,
  DeveloperPageRequest,
  EditLabelItemType,
  EditPaletteParams,
  ExportAllDataType,
  FileInfo,
  GetCreationTaskType,
  GetLabelItemType,
  GetStrategyGropType,
  GetSubscribeType,
  GetTargetedPackageType,
  GetTitlePackType,
  ImportChildRequest,
  LandingPageQuery,
  MaterialListParams,
  MetricGroupPageRequest,
  MetricGroupType,
  MetricItem,
  MetricPageRequest,
  NewLabelItemType,
  NewTargetedPackageType,
  oppo_modelMetadata,
  oppo_regionalMetadata, OppoAppInfoListRequest, OppoConfigList,
  OppoH5TemplateFRequest, OppoSparkPageFRequest,
  PageResponse,
  PageResult,
  PlatformMatchRequest,
  ProjectPageRequest,
  PromotionUpdateRequest,
  ReportSubscriptionItem,
  ReportTemplate,
  StrategyGropType,
  SystemMetricPageRequest,
  TaskBatchCenterDetailItem,
  TaskBatchCenterDetailPageRequest,
  TaskBatchCenterItem,
  TaskBatchCenterListPageRequest,
  TaskBatchCenterProgressResponse,
  templateListType,
  TencentConversionItem,
  TencentConversionsRequest,
  TencentProductCatalogItem,
  TencentProductCatalogsRequest,
  TencentProductItem,
  TencentProductItemsRequest,
  TencentWechatChannelItem,
  TencentWechatChannelsRequest,
  TitlePackItem,
  UpdateAdvertiserRequest,
  UpdateDeveloperRequest,
  UpdateMetric,
  UpdateMetricGroupType,
  UpdateProjectRequest,
  UpdateReportTemplate,
  UpdateStrategyGropType,
  UpdateSubscribeType,
  VirtualLocationType,
  VivoSubmitType
} from "#/api/models/marketing";
import type { VivoQualification } from "#/api/models/vivo";

// @ts-ignore
import qs from "qs";

import { BaseApi } from "#/api/core/baseapi";
import { customRequest } from "#/api/customRequest";
import { requestClient } from "#/api/request";

/**
 * 开发者
 */
class DeveloperApi extends BaseApi {
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  fetchCreateDeveloper(params: CreateDeveloperRequest) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  fetchDeveloperList(params: DeveloperPageRequest) {
    return requestClient.get<DeveloperListResponse>(this.getServiceUrl("list"), { params });
  }

  fetchUpdateDeveloper(params: UpdateDeveloperRequest) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const developerApi = new DeveloperApi("/platform/developer");

/**
 * 账户
 */
class AdvertiserApi extends BaseApi {
  /**
   * 获取子账户
   * @param id
   */
  fetchAccountChild(id: string) {
    return requestClient.get<AccountChildResponse[]>(this.getServiceUrl("account_child"), {
      params: { id }
    });
  }

  /** 账户消耗详情-账户名字下拉 */
  fetchAdCompanyOptions(params: AdCompanyOptionsType) {
    return requestClient.get(this.getServiceUrl("advertiser_company"), { params });
  }

  /** 账户消耗详情-appName下拉 */
  fetchAdvertiserAppOptions(params: AppNameOptionsType) {
    return requestClient.get(this.getServiceUrl("app"), { params });
  }

  /** 账户消耗详情 */
  fetchAdvertiserCostDetail(data: AdvertiserCostDetailType) {
    return requestClient.post(this.getServiceUrl("advertiser_cost_detail"), data);
  }

  /** 广告主List */
  fetchAdvertiserList(params: AdvertiserPageRequest) {
    return requestClient.get<PageResponse<AdvertiserItem>>(this.getServiceUrl("list"), { params });
  }

  /**
   * 获取授权链接
   * @param params
   */
  fetchAuthUrl(params: AuthAdvertiserRequest) {
    return requestClient.get(this.getServiceUrl("auth_url"), { params });
  }

  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 华为商店新增接口 */
  fetchCreateAdvertiser(params: AdvertiserDeveloperBindRequest) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  /** 广告主-获取下载模版 */
  fetchDownloadTemplate(params: AdCompanyOptionsType) {
    return requestClient.get(this.getServiceUrl("template"), { params });
  }

  /** 广告主-导出数据 */
  fetchExportAllData(params: ExportAllDataType) {
    return requestClient.get(this.getServiceUrl("export"), { params });
  }

  /**
   * 导入子账户
   * @param data
   */
  fetchImportChild(data: ImportChildRequest) {
    return requestClient.post(this.getServiceUrl("import_child"), data);
  }

  /** 广告主-导入Excel数据 */
  fetchImportData(data: FormData, platform: string) {
    // 拼接完整 URL
    // 直接使用 customRequest 发送，它会自动拼接 baseURL
    return customRequest.post(this.getServiceUrl("import"), data, {
      params: { platform }
      // 不需要手动设置 headers['Content-Type']，axios 会根据 data 类型自动设置
    });
  }

  /** 华为商店更新接口 */
  fetchUpdateAdvertiser(params: UpdateAdvertiserRequest) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const advertiserApi = new AdvertiserApi("/platform/advertiser");

class AdvertiserReportApi extends BaseApi {
  // 拉取历史数据
  fetchHistoryList(params: AdvertiserPageRequest) {
    return requestClient.get(this.getServiceUrl("list"), { params });
  }
}

export const advertiserReportApi = new AdvertiserReportApi("/platform/advertiser_report_task");

// 指标接口

class MetricApi extends BaseApi {
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  fetchCreateMetric(params: CreateSystemMetric) {
    return requestClient.post(this.getServiceUrl("create_metric"), params);
  }

  fetchCreateSystemMetric(params: CreateSystemMetric) {
    return requestClient.post(this.getServiceUrl("create_system_metric"), params);
  }

  /**
   * 获取查询指标列表
   */
  fetchMetric(params: MetricPageRequest) {
    return requestClient.get<MetricItem>(this.getServiceUrl("query_metric"), { params });
  }

  fetchSystemMetricList(params: SystemMetricPageRequest) {
    return requestClient.get<MetricItem>(this.getServiceUrl("system_metric_list"), {
      params
    });
  }

  fetchUpdateMetric(params: UpdateMetric) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const metricApi = new MetricApi("/platform/metric");

// 指标类目
class MetricGroupApi extends BaseApi {
  fetchDelMetricGroupList(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  fetchGetMetricGroupList(params: MetricGroupPageRequest) {
    return requestClient.get(this.getServiceUrl("list"), { params });
  }

  fetchNewMetricGroupList(params: MetricGroupType) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  fetchUpdateMetricGroupList(params: UpdateMetricGroupType) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const metricGroupApi = new MetricGroupApi("/platform/metric_group");

/**
 * report data
 */
class ReportApi extends BaseApi {
  /** 广告效果数据-计划、广告、广告组、创意联动下拉 */
  fetchAdLinkage(params: PlatformMatchRequest) {
    return requestClient.post(this.getServiceUrl("stat_select"), params);
  }

  fetchAdReport(params: AdReportRequest) {
    return requestClient.post<AdReportResponse>(this.getServiceUrl("adreport"), params);
  }

  /** 素材报表 */
  fetchMaterialReport(
    params: AdReportRequest,
    config?: { skipErrorMessage?: boolean },
  ) {
    return requestClient.post<AdReportResponse>(
      this.getServiceUrl("material_report"),
      params,
      config,
    );
  }

  // 测试报表发送
  fetchTestReport(id: string) {
    return requestClient.get(this.getServiceUrl("test_scribe"), { params: { id } });
  }
}

export const reportApi = new ReportApi("/platform/report");

/**
 * project
 */

class ProjectApi extends BaseApi {
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  fetchCreateProject(data: CreateProjectRequest) {
    return requestClient.post(this.getServiceUrl("create_project"), data);
  }

  fetchProjectList(params: ProjectPageRequest) {
    return requestClient.get<PageResult>(this.getServiceUrl("list"), { params });
  }

  fetchUpdateProject(data: UpdateProjectRequest) {
    return requestClient.post(this.getServiceUrl("update_project"), data);
  }
}

export const projectApi = new ProjectApi("/platform/project");

/**
 * 报表保存模板
 */
class ReportTemplateApi extends BaseApi {
  fetchDelTemplate(params: delTemplate) {
    return requestClient.post(this.getServiceUrl("template_batch_options"), params);
  }

  fetchGetTemplateList(params: templateListType) {
    return requestClient.get(this.getServiceUrl("template_list"), { params });
  }

  fetchReportTemplate(params: ReportTemplate) {
    return requestClient.post(this.getServiceUrl("template_create"), params);
  }

  fetchUpdateTemplate(params: UpdateReportTemplate) {
    return requestClient.post(this.getServiceUrl("template_update"), params);
  }
}

export const reportTemplateApi = new ReportTemplateApi("/platform/report_configuration");

/**
 * 素材库
 */
class MaterialLibraryApi extends BaseApi {
  /** 创建文件夹*/
  fetchCreateFile(params: CreateFolderParams) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  /** 删除文件夹*/
  fetchDelFolder(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 目录树*/
  fetchDirectoryTreeList() {
    return requestClient.get<AlbumItem>(this.getServiceUrl("tree"));
  }

  /** 编辑文件夹*/
  fetchUpdateFile(params: CreateFolderParams) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const materialLibraryApi = new MaterialLibraryApi("/platform/album");

/**
 * 素材库
 */
class UploadEditApi extends BaseApi {
  /** 批量操作（删除、修改标签等）*/
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 删除素材*/
  fetchDelMaterials(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 编辑素材*/
  fetchEditMaterials(params: EditPaletteParams) {
    return requestClient.post(this.getServiceUrl(""), params);
  }

  /** 素材列表*/
  fetchMaterialList(params: MaterialListParams) {
    return requestClient.get(this.getServiceUrl("list"), {
      params,
      paramsSerializer(params) {
        return qs.stringify(params, { arrayFormat: "repeat" });
      } });
  }

  /** 上传素材*/
  fetchUploadMaterials(params: FileInfo) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }
}

export const uploadEditApi = new UploadEditApi("/platform/material");

/**
 * 素材库文件上传凭证
 */
class UploadCredentialsApi extends BaseApi {
  /** 上传凭证*/
  fetchEvidence() {
    return requestClient.get(this.getServiceUrl("sts_token"));
  }
}

export const uploadCredentialsApi = new UploadCredentialsApi("/platform/aliyun");

/**
 * 营销-资产-标题包
 */
class TitlePackApi extends BaseApi {
  /** 批量操作（删除、修改标签等）*/
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 标题包删除*/
  fetchDelTitlePack(params: DelTitlePackType) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 标题包查询*/
  fetchGetTitlePack(params: GetTitlePackType) {
    return requestClient.get(this.getServiceUrl("list"), { params });
  }

  /** 标题包修改*/
  fetchModifyTitlePack(params: TitlePackItem) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }

  /** 标题包新建*/
  fetchNewTitlePack(params: TitlePackItem) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }
}

export const titlePackApi = new TitlePackApi("/platform/titlePackage");

/**
 * 营销-资产-定向包
 */
class TargetedPackageApi extends BaseApi {
  /** 批量操作（删除、修改标签等）*/
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 定向包删除*/
  fetchDelTargetedPackage(params: DelTitlePackType) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 定向包查询*/
  fetchGetTitleTargetedPackage(params: GetTargetedPackageType) {
    return requestClient.get(this.getServiceUrl("list"), { params });
  }

  /** 定向包修改*/
  fetchModifyTargetedPackage(params: NewTargetedPackageType) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }

  /** 定向包新建*/
  fetchNewTargetedPackage(params: NewTargetedPackageType) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }
}

export const targetedPackageApi = new TargetedPackageApi("/platform/audience_package");

/**
 * 创编任务
 */
class CreationTaskApi extends BaseApi {
  /** 任务列表查询*/
  fetchGetCreationTaskList(params: GetCreationTaskType) {
    return requestClient.get(this.getServiceUrl("list"), { params });
  }

  /** 批投提交审核*/
  fetchVivoSubmitResult(params: { id: string }) {
    return requestClient.get<AdvertiserCreateResultResponse>(this.getServiceUrl("create_result"), { params });
  }

  /** 批投提交审核*/
  fetchVivoSubmitReview(params: VivoSubmitType) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }
}

export const creationTaskApi = new CreationTaskApi("/platform/advertisement_batch_create");

/**
 * 账户标签
 */
class AccountLabelApi extends BaseApi {
  /** 标签列表删除*/
  fetchBatchOptions(params: DelLabelItemType) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /** 标签列表查询*/
  fetchGetAccountLabelList(params: GetLabelItemType) {
    return requestClient.get(this.getServiceUrl("list"), { params });
  }

  /** 标签列表修改*/
  fetchModifyAccountLabel(params: EditLabelItemType) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }

  /** 标签列表新建*/
  fetchNewAccountLabel(params: NewLabelItemType) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }
}

export const accountLabelApi = new AccountLabelApi("/platform/advertiser_tag");

/**
 * 营销-创编-Vivo营销-广告主-广告投放资质ID
 */
class AdInvestmentApi extends BaseApi {
  /** 广告创意类型下拉*/
  fetchCreativeType(params: AdCreativeType) {
    return requestClient.post(this.getServiceUrl("position_creative_type"), params);
  }

  /** 广告投放资质ID下拉*/
  fetchGetAdInvestment(params: AdInvestmentType) {
    return requestClient.post<Array<VivoQualification>>(this.getServiceUrl("qualification"), params);
  }

  /** 投放虚拟位置下拉*/
  fetchVirtualLocation(params: VirtualLocationType) {
    return requestClient.post(this.getServiceUrl("virtual_position"), params);
  }
}

export const adInvestmentApi = new AdInvestmentApi("/platform/vivo_advertisement");

/**
 * 营销-创编-Vivo营销-策略组
 */
class StrategyGropApi extends BaseApi {
  fetchBatchStrategyGrop(params: delTemplate) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  fetchGetStrategyGrop(params: GetStrategyGropType) {
    return requestClient.get(this.getServiceUrl("list"), { params });
  }

  fetchNewStrategyGrop(params: StrategyGropType) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  fetchUpdateStrategyGrop(params: UpdateStrategyGropType) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const strategyGropApi = new StrategyGropApi("/platform/advertisement_batch/strategy/group");

// 报表订阅
class SubscribeApi extends BaseApi {
  fetchBatchSubscribe(params: delTemplate) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  fetchGetSubscribe(params: GetSubscribeType) {
    return requestClient.get(this.getServiceUrl("list"), { params });
  }

  fetchNewSubscribe(params: ReportSubscriptionItem) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  fetchUpdateSubscribe(params: UpdateSubscribeType) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const subscribeApi = new SubscribeApi("/platform/report_subscribe");

/**
 * 营销-资产-定向包
 */
class LoadingPageApi extends BaseApi {
  // 批量操作（删除、修改标签等）
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  // 创建
  fetchCreateLoadingPage(params: CreateLandingPage) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  // 删除
  fetchDelLoadingPage(params: DelLandingPage) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  // 查询
  fetchGetLoadingPage(params: LandingPageQuery) {
    return requestClient.get<PageViewItem>(this.getServiceUrl("list"), { params });
  }

  // 编辑
  fetchUpdateLoadingPage(params: CreateLandingPage) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const loadingPageApi = new LoadingPageApi("/platform/loading_page");

/**
 * 营销-创编-渠道包
 */
class ChannelPageApi extends BaseApi {
  // 查询
  fetchChannelPage(params: AdInvestmentType) {
    return requestClient.post(this.getServiceUrl("ad_channel_page"), params);
  }
}

export const channelPageApi = new ChannelPageApi("/platform/vivo_advertisement");

/**
 * 营销-创编-广告管理
 */
class AdManagementApi extends BaseApi {
  // 广告导出
  fetchAdExport(params: AdManagementType) {
    return requestClient.post(this.getServiceUrl("export"), params);
  }

  // 查询详情
  fetchAdManagementDetail(params: AdManagementDetailType) {
    return requestClient.post(this.getServiceUrl("detail"), params);
  }

  // 查询列表
  fetchAdManagementList(params: AdManagementType) {
    return requestClient.post(this.getServiceUrl("list"), params);
  }

  // 创建批量操作任务（异步执行，返回批次ID）
  fetchCreateBatch(params: PromotionUpdateRequest) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }
}

export const aManagementApi = new AdManagementApi("/platform/promotion");

/**
 * 营销-资产-oppo定向包
 */
class oppoAdvertisement extends BaseApi {
  /**
   * 落地页H5模板
   * @param data
   */
  fetchH5Template(data: OppoH5TemplateFRequest) {
    return requestClient.post(this.getServiceUrl("h5_template"), data)
  }

  // 地区元数据
  fetchOppoAdvertisement(params: oppo_regionalMetadata) {
    return requestClient.post(this.getServiceUrl("area_info"), params);
  }

  /**
   * 获取app应用列表
   * @param data
   */
  fetchOppoAppInfoList(data: OppoAppInfoListRequest) {
    return requestClient.post(this.getServiceUrl("app_info"), data)
  }

  /**
   * 获取推广配置
   * @param data
   */
  fetchOppoConfigList(data: OppoConfigList) {
    return requestClient.post(this.getServiceUrl("config_list"), data)
  }

  // 兴趣标签
  fetchOppoInterestTag(params: oppo_modelMetadata) {
    return requestClient.post(this.getServiceUrl("interest_tag"), params);
  }

  // 机型元数据
  fetchOppoMetadata(params: oppo_modelMetadata) {
    return requestClient.post(this.getServiceUrl("metadata"), params);
  }

  // 应用已安装元数据
  fetchOppoMetadataApp(params: oppo_modelMetadata) {
    return requestClient.post(this.getServiceUrl("metadata_app"), params);
  }

  // 联盟AppId\联盟App反向
  fetchOppoMetadataUapp(params: oppo_modelMetadata) {
    return requestClient.post(this.getServiceUrl("metadata_uapp"), params);
  }

  /**
   * 落地页
   */
  fetchOppoSparkPage(data: OppoSparkPageFRequest) {
    return requestClient.post(this.getServiceUrl("spark_page"), data)
  }
}

export const oppo_advertisementApi = new oppoAdvertisement("/platform/oppo_advertisement");


// 素材推送的sdk

class MaterialPushApi extends BaseApi {
  /**
   * create material push request
   * @param data
   */
  fetchMaterialPush(data: CreateMaterialPushTaskRequest) {
    return requestClient.post(this.getServiceUrl("create"),data );
  }


  /**
   * 查询任务执行进度
   * @param taskId
   */
  fetchMaterialPushProgress(taskId: string) {
    return requestClient.get<PushMaterialTaskProgressVO>(this.getServiceUrl("progress"),{
      params: {
        taskId
      }
    })
  }


  fetchMaterialPushTaskList(params: PushTaskPageRequest ) {
    return requestClient.get<PushMaterialTaskItem[]>(this.getServiceUrl("list"), {
      params
    })
  }
}


export const materialPushApi: MaterialPushApi = new MaterialPushApi('/platform/material_push');

/**
 * 营销-任务中心
 */
class TaskCenterApi extends BaseApi {
  /** 任务中心详情列表（分页，需传主任务taskId）*/
  fetchGetTaskBatchCenterDetailList(params: TaskBatchCenterDetailPageRequest) {
    return requestClient.get<TaskBatchCenterDetailItem[]>(this.getServiceUrl("detail"), { params });
  }

  /** 任务中心列表（分页）*/
  fetchGetTaskBatchCenterList(params: TaskBatchCenterListPageRequest) {
    return requestClient.get<TaskBatchCenterItem[]>(this.getServiceUrl("list"), { params });
  }

  /** 任务进度详情（主表 + 子表明细）*/
  fetchGetTaskProgress(taskId: number | string) {
    return requestClient.get<TaskBatchCenterProgressResponse>(this.getServiceUrl("progress"), {
      params: { taskId }
    });
  }
}

export const taskCenterApi = new TaskCenterApi("/platform/task_center");


/**
 * 营销-腾讯广告工具接口
 * 对应后端 TencentAdvertisementApi（@RequestMapping("tencent_advertisement")）
 */
class TencentAdvertisementApi extends BaseApi {
  /** 获取转化归因（conversions/get），多账户合并返回，每项带 localAdvertiserId */
  fetchConversions(params: TencentConversionsRequest) {
    return requestClient.post<TencentConversionItem[]>(
      this.getServiceUrl("conversions"),
      params
    );
  }

  /** 获取商品库，多账户取交集 */
  fetchProductCatalogs(params: TencentProductCatalogsRequest) {
    return requestClient.post<TencentProductCatalogItem[]>(
      this.getServiceUrl("product_catalogs"),
      params
    );
  }

  /** 获取商品库下的商品，多账户取交集 */
  fetchProductItems(params: TencentProductItemsRequest) {
    return requestClient.post<TencentProductItem[]>(
      this.getServiceUrl("product_items"),
      params
    );
  }

  /** 获取可投放的视频号（wechat_channels_accounts/get），多账户取交集 */
  fetchWechatChannelsAccounts(params: TencentWechatChannelsRequest) {
    return requestClient.post<TencentWechatChannelItem[]>(
      this.getServiceUrl("wechat_channels_accounts"),
      params
    );
  }
}

export const tencentAdvertisementApi = new TencentAdvertisementApi("/platform/tencent_advertisement");
