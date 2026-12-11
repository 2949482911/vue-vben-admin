import type { BaseItem, PageRequestParams } from "#/api/models/core";

// callback page request
export interface PlatformcallbackPageRequest extends PageRequestParams {
  name?: string;
  platform?: string;
}

// callback platform list
export interface PlatformcallbackItem extends BaseItem {
  name: string;
  platform: string;
  config: Map<string, any>;
  remark: string;
  behaviorType: string;
  behaviorTypeMoel: string;
  behaviorTypeName: string;
  onlyClick: boolean;
  hadClick: boolean;
  eventMappingRules?: Array<eventMappingType>;
}

export interface eventMappingType {
  behaviorPlatformId: string;
  behaviorPlatform: string;
  behaviorEventTypes: string[];
  callbackEventType: string;
}

export interface CreatePlatformCallbackRequest {
  name: string;
  platform: string;
  config: Map<string, any>;
  remark: string;
  onlyClick: boolean | number;
  advertiserId?: string;
  advertiserName?: string;
  eventMappingRules?: Array<eventMappingType>;
  eventSettlementId: string;
}

export interface UpdatePlatformCallbackRequest extends CreatePlatformCallbackRequest {
  id: string;
}

// 转化媒体配置
export interface BehavioraPlatformItem extends BaseItem {
  platform: string;
  name: string;
  config: Map<string, any>;
  remark: string;
  model: string;
  ocpxPlatformMatchList: Array<OcpxPlatformMatch>;
  filterBehavior: Array<string>;
  simulate: boolean | number;
  type: number;
  directLink: string;
  matchField?: number | string;
  simulateBehaviorType?: string;
}

// 转化匹配列表
export interface OcpxPlatformMatch extends BaseItem {
  platform: string;
  behavioraPlatformId: string;
  advertiserId: string;
  campaignId: string;
  adgroupId: string;
  promotionId: string;
  creativeId: string;
  behavioraPlatform: string;
  matchId: string;
  _isNew?: boolean;
}

export interface BehavioraPlatformPageRequest extends PageRequestParams {
  name?: string;
  platform?: string;
}

// 创建转化配置
export interface CreateBehavioraPlatformRequest {
  platform: string;
  name: string;
  model: string;
  config: Map<string, any>;
  ocpxPlatformMatches: Array<OcpxPlatformMatch>;
  matchField: string;
  remark: string;
  simulate: boolean;
}

// 编辑转化配置
export interface UpdateBehavioraPlatformRequest extends CreateBehavioraPlatformRequest {
  id: string;
}

// ocpx task

export interface OpcxTaskPageRequest extends PageRequestParams {
  name?: string;
  platform?: string;
}

export interface OcpxTaskItem extends BaseItem {
  name: string;
  platform: string;
  description: string;
  taskState: number;
  callbackRate: number;
  behavioraPlatformIds: Array<number>;
  platformCallbackIds: Array<number>;
  hadClick: boolean;
}

// ocpx task create request instance params
export interface CreateOcpxTaskRequest {
  platform: string;
  name: string;
  description: string;
  behavioraPlatformIds: Array<number>;
  taskState: number;
  callbackRate: number;
  platformCallbackIds: Array<number>;
}

export interface UpdateOcpxTaskRequest extends CreateOcpxTaskRequest {
  id: string;
}

/**
 * 点击练级
 */
export interface ClickMonitorResponse {
  url: string;
  name: string;
  ocpxTaskId: string;
  platformCallbackId: string;
  platform: string;
  behaviorCallbackUrls: Array<{
    url: string;
    platformBehaviorId: string;
    name: string;
    directLink: string;
  }>;
}

export interface OcpxBehavioracallbackRecordPageRequest extends PageRequestParams {
  taskId: string;
  platformCallbackId: string;
  behaviorPlatformId: string;
}

// ocpx 执行 任务记录
export interface OcpxBehavioracallbackRecordItem extends BaseItem {
  recordType: string;
  taskId: string;
  behaviorPlatformId: string;
  behaviorPlatformName: string;
  platformCallbackId: string;
  platformCallbackName: string;
  requestPrams: Map<string, any>;
  respCode: number;
  respMsg: string;
  respData: Map<string, any>;
  success: boolean;
  clickId: string;
  requestId: string;
  behaviorType: string;
}

// 转化请求记录
export interface OcpxBehaviorRecordItem extends BaseItem {
  taskId: string;
  behavioraPlatformId: string;
  behavioraPlatformName: string;
  platformCallbackId: string;
  platformCallbackName: string;
  clickId: string;
  requestId: string;
  respCode: number;
  respMsg: string;
  respData: Map<string, any>;
  requestSuccess: boolean;
}

/**
 * 回传媒体事件类型
 */
export interface PlatformCallbackBehaviorTypeItem {
  label: string;
  value: string;
}

/**
 * 回调测试
 */
export interface TestCallbackRequest {
  ocpxTaskId: string;
  platformCallbackId: string;
  behaviorType: string;
}

export interface RePushRePushRetryBehaviorCallbackItem {
  taskId: string;
  platformCallbackId: string;
  behaviorPlatformId: string;
}

// 单个重试
export interface SingleRePushRetryBehaviorCallbackType extends RePushRePushRetryBehaviorCallbackItem {
  requestId: string;
}

// 批量重试
export interface RePushRetryBehaviorCallbackType extends RePushRePushRetryBehaviorCallbackItem {
  requestId: string[];
}

export interface OcpxExportEventClickRequest {
  taskId: string;
  startDate: string;
  endDate: string;
  reportName: string;
}

export interface OcpxDataStatisticsRequest {
  timeList: string[];
  taskId: string;
  behaviorPlatformId: string;
  platformCallbackId: string;
  dims: string[];
}

export interface dayDataItem {
  callback_count: string;
  click_count: string;
  conversion_rate: number;
  day: string;
}

export interface ClickReordItem {
  platformCallbackName: string;
  platformCallbackId: string;
  advertiserId: string;
  requestId: string;
  clickId: string;
  adgroupId: string;
  taskId: string;
  createTime: string;
}

export interface ClickReordPageRequest extends PageRequestParams {
  taskId: string;
  platformCallbackId: string;
  requestId: string;
  clickId: string;
  adgroupId: string;
}

export interface CallbackClickReordItem {
  behaviorPlatformId: string;
  platformCallbackId: string;
  requestIds: string[];
  behaviorType: string;
  taskId: string;
}

export interface CallbackClickReordListItem extends PageRequestParams {
  behaviorPlatformId: string;
  taskId: number;
  callbackStatus: number;
  eventType: string;
  createTime: string;
}

export interface OcpxCallbackRecordItem {
  recordType: string;
  behaviorPlatformId: string;
  taskId: number;
  callbackStatus: number;
  eventType: string;
  createTime: string;
  requestId: string;
}

export interface ObtainUserActionSetId {
  platform: string;
  advertiserId: string;
  type: string;
  typeValue: string;
}


/**
 * 事件结算
 */

export interface EventSettlementPageRequest extends PageRequestParams {
  name?: string;
  platform?: string;
}

export interface EventSettlementItem extends BaseItem {
  name: string;
  platform: string;
  remark: string;
  settlementsRule: Array<{
    event: string;
    price: number;
    eventName: string;
  }>;
}


export interface CreateEventSettlementRequest {
  name: string;
  platform: string;
  remark: string;
  settlementsRule: Array<{
    event: string;
    price: number;
    eventName: string;
  }>;
}

export interface UpdateEventSettlementRequest
  extends CreateEventSettlementRequest {
  id: string;
}


/**
 * ocpx 报表分析
 */
export interface ReportAnalysisOcpxRequest {
  dateList: Array<string>;
  dimensions: Array<string>;
  metrics?: Array<string>;
  platforms: Array<string>;
  taskType: Array<string>;
  needAllOcpxTask?: boolean;
}


/**
 * ocpx 报表指标目录
 */
export interface OcpxReportMetricItem {
  label: string;
  value: string;
  type: 'AMOUNT' | 'COUNT';
  group: string;
}

/**
 * ocpx 数据返回
 */
export interface ReportAnalysisOcpxResponse {
  items: Array<Map<string, any>>;
  total: Array<Map<string, any>>;
  columns: Array<string>;
  totalAmount: Number;
  totalEventCnt: number;
  assessmentAmount: number,
  cname: Map<string, string>;
}
