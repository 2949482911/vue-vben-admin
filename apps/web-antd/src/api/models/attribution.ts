import type { BaseItem, PageRequestParams } from '#/api/models/core';

export interface EventConfigPageRequest extends PageRequestParams {
  projectId: string;
  eventName?: string;
  eventDisplayName?: string;
  eventType?: string;
  eventCategory?: string;
  eventValueType?: string;
  eventValueRequired?: boolean;
  eventCountEnabled?: boolean;
  isCallbackEvent?: boolean;
  callbackEventType?: string;
  isAttributionEvent?: boolean;
  isSystem?: boolean;
  status?: number;
}

export type AttributionTemplateSourceType = 'CUSTOM' | 'SYSTEM' | 'TEMPLATE';

export interface EventTemplatePageRequest extends PageRequestParams {
  eventName?: string;
  eventDisplayName?: string;
  eventType?: string;
  eventCategory?: string;
}

export interface PropertyTemplatePageRequest extends PageRequestParams {
  name?: string;
  displayName?: string;
  type?: string;
  category?: string;
}

export interface AttributionTemplateStatus {
  initialized: boolean;
  eventTemplateCount: number;
  eventInstantiatedCount: number;
  eventUpdatableCount: number;
  attributeTemplateCount: number;
  attributeInstantiatedCount: number;
  attributeUpdatableCount: number;
}

export interface AttributionTemplateInitResult {
  eventCreated: number;
  eventSkipped: number;
  attributeCreated: number;
  attributeSkipped: number;
  sdkRemapped: number;
}

export interface AttributionTemplateSyncResult {
  eventUpdated: number;
  eventSkipped: number;
  attributeUpdated: number;
  attributeSkipped: number;
}

/**
 * 事件配置表
 */
export interface EventConfigItem extends BaseItem {
  projectId?: string;
  templateId?: null | string;
  templateVersion?: null | number;
  sourceType?: AttributionTemplateSourceType;
  latest?: boolean;
  eventName: string;
  eventDisplayName: string;
  // behavior 行为事件
  // property 属性事件
  eventType: string;
  // STANDARD/CUSTOM
  eventCategory: string;
  //
  eventValueType: string;
  eventValueRequired: boolean;
  eventCountEnabled: boolean;
  isCallbackEvent: boolean;
  callbackEventType: string;
  callbackPriority: number;
  isAttributionEvent: boolean;
  attributionWindowOverride: number;
  isSystem: boolean;
  sortOrder: number;
  version: number;
  boundStrategyCount: number;
  boundStrategyNames: string[];
  attributeIds: string[];
  attributes: EventAttributeItem[];
}

export interface EventConfigImpact {
  eventId: string;
  boundStrategyCount: number;
  projectCount: number;
}

export interface EventConfigBindingItem {
  id: string;
  projectId: string;
  projectName: string;
  name: string;
  env: AttributionEnv;
  accessType: AttributionAccessType;
  sdkEnabled: boolean;
}

export interface UpdateEventBindingsRequest {
  sdkAppIds: string[];
}

export interface EventAttributePageRequest extends PageRequestParams {
  projectId: string;
  name: string;
  displayName: string;
  type: string;
  category: string;
  isRequired?: boolean;
  isSystem?: boolean;
}

/**
 * 事件属性
 */
export interface EventAttributeItem extends BaseItem {
  projectId?: string;
  templateId?: null | string;
  templateVersion?: null | number;
  sourceType?: AttributionTemplateSourceType;
  latest?: boolean;
  version?: number;
  name: string;
  displayName: string;
  type: string;
  category: string;
  isRequired: boolean;
  defaultValue: string;
  validationRegex: string;
  isSystem: boolean;
}

/**
 * 创建事件
 */
export interface CreateEventConfigRequest {
  projectId: string;
  eventName: string;
  eventDisplayName: string;
  eventType: string;
  eventCategory: string;
  eventValueType: string;
  eventValueRequired: boolean;
  eventCountEnabled: boolean;
  // 关联的属性值ID列表（ID 统一字符串传递）
  attributeIds: string[];
  isCallbackEvent: boolean;
  callbackEventType: string;
  callbackPriority: number;
  isAttributionEvent: boolean;
  attributionWindowOverride: number;
  description: string;
}

export interface UpdateEventConfigRequest extends CreateEventConfigRequest {
  id: string;
}

export interface CreateEventTemplateRequest {
  eventName: string;
  eventDisplayName: string;
  eventType: string;
  eventCategory?: string;
  eventValueType?: string;
  eventValueRequired?: boolean;
  eventCountEnabled?: boolean;
  isCallbackEvent?: boolean;
  callbackEventType?: string;
  callbackPriority?: number;
  isAttributionEvent?: boolean;
  attributionWindowOverride?: null | number;
  attributeIds?: string[];
  description?: string;
  sortOrder?: number;
  isSystem?: boolean;
}

export interface CreateEventAttributeRequest {
  projectId: string;
  name: string;
  displayName: string;
  // 属性类型 STRING/NUMBER/BOOLEAN/DATE/JSON/MONEY
  type: string;
  // 分类 DEVICE/USER/EVENT/CUSTOM
  category: string;
  isRequired: boolean;
  defaultValue: string;
  isSystem: boolean;
  validationRegex: string;
}

export interface UpdateEventAttributeRequest extends CreateEventAttributeRequest {
  id: string;
}

export interface CreateEventAttributeTemplateRequest {
  name: string;
  displayName: string;
  type: string;
  category?: string;
  isRequired?: boolean;
  defaultValue?: string;
  validationRegex?: string;
  isSystem?: boolean;
}

/**
 * 归因配置表
 */
export interface AttributionConfigPageRequest extends PageRequestParams {
  name?: string;
  attributionModel?: string;
  isDefault?: boolean;
}

export interface AttributionConfigItem extends BaseItem {
  autoReplayEnabled?: boolean | null;
  autoReplayTriggers?: null | string[];
  callbackWindow: number;
  clickLookbackWindow: number;
  description: string;
  eventDisplayName: string;
  exposureLookbackWindow: number;
  idMatchPriority: any;
  ipLookbackWindow: number;
  isDefault: boolean;
  lateWindowDays?: null | number;
  multiTouchWeights?: any;
  name: string;
  replayWindowDays?: null | number;
  viewThroughChannelPolicy?: AttributionViewThroughChannelPolicy | null | string;
  viewThroughEnabled?: boolean | null;
  attributionModel: string;
  version: number;
}

export interface AttributionConfigVersionItem {
  attributionModel?: null | string;
  autoReplayEnabled?: null | boolean;
  autoReplayTriggers?: null | string[];
  callbackEvents?: null | any;
  callbackWindow?: null | number;
  clickLookbackWindow?: null | number;
  configId?: null | number | string;
  configVersion?: null | number;
  createTime?: null | string;
  exposureLookbackWindow?: null | number;
  id: number | string;
  idMatchPriority?: any;
  ipLookbackWindow?: null | number;
  isDefault?: null | boolean;
  lateWindowDays?: null | number;
  multiTouchWeights?: any;
  name?: null | string;
  replayWindowDays?: null | number;
  viewThroughChannelPolicy?: AttributionViewThroughChannelPolicy | null | string;
  viewThroughEnabled?: boolean | null;
}

export interface CreateAttributionConfigRequest {
  autoReplayEnabled?: boolean;
  autoReplayTriggers?: string[];
  lateWindowDays?: number;
  multiTouchWeights?: any;
  replayWindowDays?: number;
  viewThroughChannelPolicy?: AttributionViewThroughChannelPolicy | string;
  viewThroughEnabled?: boolean;
  name: string;
  attributionModel: string;
  clickLookbackWindow: number;
  exposureLookbackWindow: number;
  ipLookbackWindow: number;
  idMatchPriority: any;
  callbackWindow: number;
  isDefault: boolean;
}

export interface UpdateAttributionConfigRequest extends CreateAttributionConfigRequest {
  id: string;
}

/**
 * sdk config
 */
export interface SdkAppConfigListPageRequest extends PageRequestParams {
  projectId?: string;
  env?: AttributionEnv;
  accessType?: AttributionAccessType;
  status?: number;
}

export interface SdkAppConfigItem extends BaseItem {
  projectId: string;
  projectName: string;
  projectType: string;
  packageName: string;
  name: string;
  env: AttributionEnv;
  accessType: AttributionAccessType;
  sdkKey: string;
  sdkEnabled: boolean;
  appSecretConfigured: boolean;
  appSecretUpdatedAt?: null | string;
  attributionConfigId: string;
  attributionConfigName: string;
  enabledEventIds: string[];
  eventConfigItems: EventConfigItem[];
  trackingLinkItems: TrackingLinkItem[];
}

export interface SdkTrackingLinkRequest {
  id?: string;
  name: string;
  channel: string;
  platform: string;
  extraParams: Array<Record<string, any>>;
  callbackUrl: string;
  remark: string;
}

export interface TrackingLinkItem extends BaseItem {
  name: string;
  channel: string;
  platform: string;
  extraParams: Array<Record<string, any>>;
  callbackUrl: string;
  remark: string;
  code?: null | string;
  sdkAppConfigId?: string;
  trackingUrl?: null | string;
  exposureUrl?: null | string;
  projectId?: string;
  projectName?: string;
  attributionConfigId?: string;
  attributionConfigName?: string;
}

export interface CreateSdkAppRequest {
  projectId: string;
  name: string;
  env: AttributionEnv;
  accessType: AttributionAccessType;
  sdkEnabled: boolean;
  attributionConfigId: string;
  enabledEventIds: string[];
  /** 更新时不传=不改，传空数组=清空，传列表=全量替换 */
  trackingLinks?: SdkTrackingLinkRequest[];
}

export interface UpdateSdkAppRequest extends CreateSdkAppRequest {
  id: string;
}

/* ==================== 归因查询（MVP-1） ==================== */

export type AttributionModel =
  | 'FIRST_CLICK'
  | 'J_SHAPED'
  | 'LAST_CLICK'
  | 'LINEAR'
  | 'POSITION'
  | 'TIME_DECAY';
export type AttributionMatchType = 'ID_MATCH' | 'IP_MATCH' | 'NO_MATCH';
export type AttributionBasis = 'CLICK' | 'EXPOSURE' | 'MULTI_TOUCH';
export type AttributionSourceType =
  | 'MMP'
  | 'NATURAL'
  | 'PLATFORM'
  | 'THIRD_PARTY';
export type AttributionViewThroughChannelPolicy =
  | 'CLICK_ONLY'
  | 'CLICK_OR_EXPOSURE';
export type AttributionEnv = 'prod' | 'test';
export type AttributionAccessType =
  | 'app'
  | 'landing_page'
  | 'mini_program'
  | 'server';

/** 回传状态：0 待回传 / 1 成功 / 2 失败 / 3 超窗 / 5 已扣量 */
export type AttributionCallbackStatus = 0 | 1 | 2 | 3 | 5;

export interface AttributionProjectOption {
  id: string;
  name: string;
  attributionEnabled: boolean;
}

export interface AttributionResultQuery extends PageRequestParams {
  isCurrent?: boolean;
  projectId: string;
  runId?: number | string;
  eventName?: string;
  campaignId?: string;
  adgroupId?: string;
  materialId?: string;
  attributionBasis?: AttributionBasis;
  attributionModel?: AttributionModel;
  matchType?: AttributionMatchType;
  callbackStatus?: AttributionCallbackStatus;
  startTime?: string;
  endTime?: string;
}

export interface AttributionTouchItem {
  adgroupId?: null | string;
  advertiserId?: null | string;
  campaignId?: null | string;
  creativeId?: null | string;
  credit?: null | number | string;
  materialId?: null | string;
  platform?: null | string;
  promotionId?: null | string;
  time?: null | string;
  touchId?: null | string;
  touchType?: 'CLICK' | 'EXPOSURE' | string | null;
}

export interface AttributionResultItem {
  eventId: string;
  eventName: string;
  eventType: string;
  eventTime: string;
  eventValue?: null | number;
  projectId: string;
  sdkAppId?: null | string;
  campaignId?: null | string;
  adgroupId?: null | string;
  promotionId?: null | string;
  creativeId?: null | string;
  materialId?: null | string;
  clickId?: null | string;
  exposureId?: null | string;
  attributionBasis?: AttributionBasis | null | string;
  attributionSource?: AttributionSourceType | null | string;
  touchPath?: AttributionTouchItem[] | null;
  matchType: AttributionMatchType;
  matchDeviceId?: null | string;
  confidence?: null | number;
  attributionType?: null | string;
  attributionScore?: null | number;
  attributionModel: AttributionModel;
  configVersion?: null | number | string;
  configName?: null | string;
  callbackStatus: AttributionCallbackStatus;
  callbackTime?: null | string;
  unmatchedReason?: null | string;
  isCurrent?: boolean;
  runId?: null | number | string;
  createTime?: null | string;
}

export interface AttributionResultSummary {
  eventCount: number;
  attributedCount: number;
  unmatchedCount: number;
  callbackSuccessCount: number;
  matchRate: number;
  eventValue: number;
  callbackSuccessRate: number;
}

export interface AttributionClickInfo {
  clickId: string;
  mediaClickId?: null | string;
  linkCode?: null | string;
  platform?: null | string;
  channel?: null | string;
  deviceMasked?: null | string;
  clickTime: string;
  campaignId?: null | string;
  adgroupId?: null | string;
  promotionId?: null | string;
  creativeId?: null | string;
  materialId?: null | string;
}

export interface AttributionMatchTrace {
  candidateCount: number;
  matchedClickId?: null | string;
  matchType: AttributionMatchType;
  matchDeviceId?: null | string;
  confidence?: null | number | string;
  reason?: null | string;
}

export interface AttributionResultConfig {
  attributionModel?: AttributionModel | null;
  autoReplayEnabled?: null | boolean;
  autoReplayTriggers?: null | string[];
  callbackEvents?: null | any;
  callbackWindow?: null | number;
  clickWindow?: null | number;
  configId?: null | string;
  configName?: null | string;
  configVersion?: null | number | string;
  exposureWindow?: null | number;
  idMatchPriority?: any;
  ipWindow?: null | number;
  lateWindowDays?: null | number;
  model?: AttributionModel | null;
  replayWindowDays?: null | number;
  snapshotAvailable?: null | boolean;
  viewThroughChannelPolicy?: AttributionViewThroughChannelPolicy | null | string;
  viewThroughEnabled?: boolean | null;
  multiTouchWeights?: any;
}

export type AttributionCallbackRetryState = 'DEAD' | 'RETRYING' | 'SUCCESS';

export interface AttributionCallbackLogItem {
  alertId?: null | string;
  alerted?: null | boolean;
  attempt: number;
  attributionEventName?: null | string;
  attributionResultId?: null | string;
  callbackContent?: null | string;
  callbackMode?: null | string;
  clickId?: null | string;
  conditionMatched?: null | boolean;
  conditionName?: null | string;
  configId?: null | string;
  createTime: string;
  deducted?: null | boolean;
  errorCode?: null | number | string;
  errorMsg?: null | string;
  eventId: string;
  httpStatus?: null | number;
  latencyMs?: null | number;
  maxAttempts?: null | number;
  mediaEventType?: null | string;
  nextRetryTime?: null | string;
  platform?: null | string;
  retryState?: AttributionCallbackRetryState | null;
  sdkAppId?: null | string;
  success: boolean;
  templateId?: null | string;
}

export interface AttributionCallbackLogDetail extends AttributionCallbackLogItem {
  requestBody?: null | string;
  requestUrl?: null | string;
  responseBody?: null | string;
}

export interface AttributionCallbackLogQuery extends PageRequestParams {
  alerted?: boolean;
  configId?: string;
  deducted?: boolean;
  endTime?: string;
  errorCode?: string;
  eventName?: string;
  mediaEventType?: string;
  platform?: string;
  projectId: string;
  retryState?: AttributionCallbackRetryState;
  startTime?: string;
  success?: boolean;
}

export type AttributionCallbackLogExportRequest = Omit<
  AttributionCallbackLogQuery,
  'page' | 'pageSize'
>;

export interface AttributionCallbackLogDetailQuery {
  clickId?: string;
  createTime?: string;
  eventId: string;
  projectId: string;
}

export interface AttributionCallbackOpsSummary {
  alertedCount: number;
  deductedCount: number;
  deadCount: number;
  retryingCount: number;
  successCount: number;
  successRate: number;
  totalRequests: number;
}

export interface AttributionCallbackAdapter {
  capabilities?: null | string[];
  description?: null | string;
  lastSuccessTime?: null | string;
  platform: string;
  platformName?: null | string;
  status: 'CONNECTED' | 'NOT_CONNECTED' | 'PENDING';
  successRate24h?: null | number;
}

export type AttributionCallbackAlertRuleType =
  | 'CHANNEL_ERROR'
  | 'CONSECUTIVE_FAILURE'
  | 'MAX_RETRY_DEAD';

export type AttributionCallbackAlertStatus =
  | 'HANDLED'
  | 'NOTIFIED'
  | 'PENDING'
  | 'RECOVERED';

export interface AttributionCallbackAlertRuleParams {
  consecutiveFailures?: number;
  failureRatePercent?: number;
  windowMinutes?: number;
}

export interface AttributionCallbackAlertRule {
  enabled: boolean;
  params?: AttributionCallbackAlertRuleParams;
  ruleType: AttributionCallbackAlertRuleType;
}

export interface AttributionCallbackAlertConfig {
  channels: {
    dingtalk: boolean;
    email: boolean;
    feishu: boolean;
  };
  dingtalkWebhooks?: string[];
  emailRecipients?: string[];
  feishuWebhooks?: string[];
  projectId?: string;
  rules: AttributionCallbackAlertRule[];
}

export interface AttributionCallbackAlertRecord {
  alertContent?: null | string;
  createdAt?: null | string;
  eventId?: null | string;
  handledAt?: null | string;
  id: string;
  platform?: null | string;
  ruleName?: null | string;
  ruleType?: AttributionCallbackAlertRuleType | string;
  status: AttributionCallbackAlertStatus;
  suggestion?: null | string;
}

export interface AttributionCallbackAlertRecordQuery {
  page: number;
  pageSize?: number;
  projectId: string;
  ruleType?: AttributionCallbackAlertRuleType;
  status?: AttributionCallbackAlertStatus;
}

export interface AttributionExportTask {
  downloadCenterId?: null | string;
  errorCode?: null | string;
  maxRetry?: null | number;
  message?: null | string;
  querySummary?: null | string;
  retryCount?: null | number;
  retryable?: null | boolean;
  taskKind?: null | string;
  taskName?: null | string;
  taskState?: null | number;
  taskStateName?: null | string;
}

export interface AttributionExportRetryRequest {
  downloadCenterId: string;
}

export interface AttributionResultHistoryItem {
  adgroupId?: null | string;
  attributionModel?: null | string;
  attributionTime?: null | string;
  callbackStatus?: null | number;
  campaignId?: null | string;
  clickId?: null | string;
  configVersion?: null | number | string;
  creativeId?: null | string;
  eventValue?: null | number | string;
  isCurrent?: null | boolean;
  matchType?: null | string;
  materialId?: null | string;
  promotionId?: null | string;
  resultId?: null | number | string;
  runId?: null | number | string;
  timeDiffSeconds?: null | number;
}

export interface AttributionResultDetail {
  history?: AttributionResultHistoryItem[];
  event: AttributionResultItem;
  click?: AttributionClickInfo | null;
  matchTrace: AttributionMatchTrace;
  config?: AttributionResultConfig | null;
  callbackLogs: AttributionCallbackLogItem[];
}

export interface AttributionUnmatchedQuery extends PageRequestParams {
  projectId: string;
  eventName?: string;
  campaignId?: string;
  adgroupId?: string;
  materialId?: string;
  attributionModel?: AttributionModel;
  matchType?: AttributionMatchType;
  callbackStatus?: AttributionCallbackStatus;
  startTime?: string;
  endTime?: string;
}

export interface AttributionUnmatchedItem {
  eventId: string;
  eventName: string;
  eventType?: string;
  eventTime: string;
  projectId: string;
  reason:
    | 'ID_MISSING'
    | 'INVALID'
    | 'LATE_DROPPED'
    | 'MULTI_CANDIDATE'
    | 'NO_CLICK'
    | 'OUT_OF_WINDOW';
  candidateCount: number;
  deviceMasked?: null | string;
}

export interface AttributionUnmatchedSummary {
  reasonCounts: Record<string, number>;
  total: number;
}

export interface AttributionCallbackQuery extends PageRequestParams {
  projectId: string;
  eventName?: string;
  callbackStatus?: AttributionCallbackStatus;
  /** 兼容旧 mock */
  platform?: string;
  /** 兼容旧 mock */
  status?: AttributionCallbackStatus;
  startTime?: string;
  endTime?: string;
}

export interface AttributionCallbackItem extends AttributionResultItem {
  callbackCount: number;
}

export interface AttributionCallbackSummary {
  total: number;
  success: number;
  failed: number;
  pending: number;
  expired: number;
  deducted?: number;
  successRate: number;
  /** 兼容旧 mock */
  outOfWindow?: number;
}

export interface AttributionQualityQuery {
  projectId: string;
  eventName?: string;
  campaignId?: string;
  adgroupId?: string;
  materialId?: string;
  attributionModel?: AttributionModel;
  matchType?: AttributionMatchType;
  callbackStatus?: AttributionCallbackStatus;
  startTime?: string;
  endTime?: string;
}

export interface AttributionQualitySummary {
  eventCount: number;
  attributedCount: number;
  unmatchedCount: number;
  callbackSuccessCount: number;
  matchRate: number;
  callbackSuccessRate: number;
  eventValue: number;
  avgClickToEventSeconds: number;
  unmatchedReasonCounts: Record<string, number>;
}

/* ==================== 阶段 3：再归因 / 重算批次 ==================== */

export type AttributionReplayTriggerType =
  | 'CONFIG_CHANGE'
  | 'LATE_CLICK'
  | 'MANUAL_REPLAY'
  | 'MODEL_CHANGE';

export type AttributionReplayRunState =
  | 'FAILED'
  | 'PARTIAL'
  | 'PENDING'
  | 'RUNNING'
  | 'SUCCESS';

export interface AttributionReplayRequest {
  attributionModel?: string;
  attributionModels?: string[];
  configId?: number | string;
  configVersion?: number;
  dateTimeRange: [string, string] | string[];
  eventConfigIds?: string[];
  projectId: string;
  reason?: string;
  triggerType?: AttributionReplayTriggerType;
}

export interface AttributionReplayPreviewResponse {
  attributionEventCount?: null | number;
  canReplay?: boolean;
  eventCount?: null | number;
  message?: null | string;
}

export interface AttributionReplayCreateResponse {
  compareGroupId?: null | string;
  message?: null | string;
  runId?: null | number | string;
  runState?: null | string;
  runs?: AttributionReplayCompareRunItem[] | null;
}

export interface AttributionReplayCompareRunItem {
  attributedCount?: null | number;
  attributedValue?: null | number | string;
  attributionModel?: null | string;
  changedEvents?: null | number;
  changes?: AttributionReplayChangeItem[] | null;
  clickCount?: null | number;
  compareGroupId?: null | string;
  configVersion?: null | number;
  createdAt?: null | string;
  errorMessage?: null | string;
  eventCount?: null | number;
  eventValue?: null | number | string;
  exposureCount?: null | number;
  finishedAt?: null | string;
  matchRate?: null | string;
  multiTouchCount?: null | number;
  processedEvents?: null | number;
  projectId?: null | string;
  runId?: null | number | string;
  runState?: AttributionReplayRunState | string | null;
  startedAt?: null | string;
  totalEvents?: null | number;
  unmatchedCount?: null | number;
}

export interface AttributionReplayCompareResponse {
  compareGroupId?: null | string;
  dateTimeRange?: string[] | null;
  eventConfigIds?: string[] | null;
  projectId?: null | string;
  runs?: AttributionReplayCompareRunItem[] | null;
  scopeSummary?: null | string;
}

export interface AttributionReplayChangeItem {
  eventId?: null | number | string;
  eventName?: null | string;
  newCallbackStatus?: null | number | string;
  newCampaignId?: null | string;
  newClickId?: null | string;
  newEventValue?: null | number | string;
  newMatchType?: null | string;
  newResultId?: null | number | string;
  newRunId?: null | number | string;
  oldCallbackStatus?: null | number | string;
  oldCampaignId?: null | string;
  oldClickId?: null | string;
  oldEventValue?: null | number | string;
  oldMatchType?: null | string;
  oldResultId?: null | number | string;
  oldRunId?: null | number | string;
}

export interface AttributionReplayRunItem {
  attributionConfigId?: null | number | string;
  attributionModel?: null | string;
  changedEvents?: null | number;
  compareGroupId?: null | string;
  configVersion?: null | number;
  createdAt?: null | string;
  createUsername?: null | string;
  dateTimeRange?: null | string[] | string;
  errorMessage?: null | string;
  eventConfigIds?: null | string[];
  finishedAt?: null | string;
  processedEvents?: null | number;
  projectId?: null | number | string;
  runId?: null | number | string;
  runState?: AttributionReplayRunState | string | null;
  runType?: null | string;
  scopeSummary?: null | string;
  startedAt?: null | string;
  totalEvents?: null | number;
  triggerType?: null | string;
  changes?: AttributionReplayChangeItem[];
}

export interface AttributionReplayListQuery extends PageRequestParams {
  compareGroupId?: string;
  projectId: string;
  runState?: AttributionReplayRunState;
  runType?: string;
}

export interface AttributionReplayDetailQuery {
  projectId: string;
  runId: number | string;
}

/* ==================== 事件中心 / 上报诊断（M1.5 P0） ==================== */

export type AttributionEventStatus = 0 | 1 | 2 | 3 | 4 | 5;

export type AttributionRejectReasonCode =
  | 'EVENT_DISABLED'
  | 'EVENT_NOT_ENABLED'
  | 'EVENT_NOT_REGISTERED'
  | 'INVALID_PARAM'
  | 'INVALID_SIGNATURE'
  | 'SCHEMA_INVALID'
  | 'SDK_APP_NOT_FOUND';

export interface AttributionEventQuery extends PageRequestParams {
  projectId: string;
  eventName?: string;
  eventType?: string;
  attributionStatus?: AttributionEventStatus;
  sdkAppId?: string;
  isTest?: boolean;
  startTime?: string;
  endTime?: string;
}

export interface AttributionEventItem {
  eventId: string;
  eventName: string;
  eventType: string;
  eventCategory: string;
  eventTime: string;
  serverTime: string;
  projectId: string;
  sdkAppId: string;
  userUid?: null | string;
  userKey?: null | string;
  userId?: null | string;
  resolvedUserId?: null | string;
  userName?: null | string;
  anonymousId?: null | string;
  deviceMasked?: null | string;
  oaidMasked?: null | string;
  ip?: null | string;
  platform?: null | string;
  eventValue?: null | number;
  eventCount?: null | number;
  attributionStatus: AttributionEventStatus;
  isAttributionEvent: boolean;
  clientEventId?: null | string;
  isTest: boolean;
  createTime: string;
}

export interface AttributionEventDetail {
  event: AttributionEventItem;
  properties?: null | Record<string, any>;
  contextJson?: null | Record<string, any>;
  rawJson?: null | Record<string, any>;
  result?: AttributionResultItem | null;
  click?: AttributionClickInfo | null;
  matchTrace?: AttributionMatchTrace | null;
  config?: AttributionResultConfig | null;
}

export interface AttributionRejectedQuery extends PageRequestParams {
  projectId: string;
  eventName?: string;
  reasonCode?: AttributionRejectReasonCode;
  replayable?: boolean;
  startTime?: string;
  endTime?: string;
}

export interface AttributionRejectedItem {
  rejectId: string;
  projectId: string;
  sdkAppId: string;
  env: string;
  eventName: string;
  eventType: string;
  eventTime: string;
  userId?: null | string;
  anonymousId?: null | string;
  deviceMasked?: null | string;
  oaidMasked?: null | string;
  ip?: null | string;
  platform?: null | string;
  clientEventId?: null | string;
  reasonCode: AttributionRejectReasonCode;
  errorMessage?: null | string;
  replayStatus: number;
  replayCount: number;
  replayable: boolean;
  createTime: string;
}

export interface AttributionRejectedDetail {
  reject: AttributionRejectedItem;
  rawJson?: null | Record<string, any>;
}

export interface AttributionRejectedSummary {
  reasonCounts: Record<string, number>;
  total: number;
}

/* ---------------- 归因回传配置 / 模板 ---------------- */

export type AttributionCallbackRatioMode = 'ALL' | 'CYCLE' | 'NONE' | 'RANDOM';
export type AttributionCallbackValueMode = 'COUNT_ONLY' | 'ORIGINAL';
export type AttributionCallbackLogic = 'AND' | 'OR';

export interface AttributionCallbackFilter {
  field: string;
  operator: string;
  value?: any;
  value2?: any;
  windowHours?: number;
}

export interface AttributionCallbackRatio {
  mode: AttributionCallbackRatioMode;
  randomPercent?: number;
  cycleSize?: number;
  cycleCount?: number;
  valueMode?: AttributionCallbackValueMode;
}

export interface AttributionCallbackConditionGroup {
  name: string;
  enabled: boolean;
  logic: AttributionCallbackLogic;
  filters: AttributionCallbackFilter[];
  ratio: AttributionCallbackRatio;
  callbackContent?: AttributionCallbackValueMode | null;
  remark?: string;
}

export interface AttributionCallbackEventMapping {
  eventConfigId?: null | string;
  eventName: string;
  eventDisplayName?: null | string;
  mediaEventType: string;
  mediaEventName?: null | string;
}

export interface AttributionCallbackConfigItem {
  id: string;
  projectId: string;
  templateId?: null | string;
  templateVersion?: null | number;
  name: string;
  mediaType: string;
  advertiserId?: null | string;
  eventMappings: AttributionCallbackEventMapping[];
  callbackContent: AttributionCallbackValueMode;
  priority: number;
  callbackWindowDays?: null | number;
  version: number;
  status: number;
  conditions?: AttributionCallbackConditionGroup[] | null;
  defaultRatio?: AttributionCallbackRatio | null;
  remark?: null | string;
  createTime?: string;
  updateTime?: string;
}

export interface SaveAttributionCallbackConfigRequest {
  id?: null | string;
  projectId: string;
  name: string;
  mediaType: string;
  advertiserId?: null | string;
  eventMappings: AttributionCallbackEventMapping[];
  callbackContent?: AttributionCallbackValueMode;
  priority?: number;
  callbackWindowDays?: null | number;
  conditions?: AttributionCallbackConditionGroup[];
  defaultRatio?: AttributionCallbackRatio;
  credential?: Record<string, any>;
  remark?: string;
  status?: number;
}

export interface AttributionCallbackTemplateItem {
  id: string;
  name: string;
  category?: null | string;
  productName?: null | string;
  mediaType: string;
  eventMappings: AttributionCallbackEventMapping[];
  callbackContent?: AttributionCallbackValueMode | null;
  conditions?: AttributionCallbackConditionGroup[] | null;
  defaultRatio?: AttributionCallbackRatio | null;
  remark?: null | string;
  sortOrder?: number;
  builtIn: boolean;
  version: number;
  createTime?: string;
}

export interface ApplyAttributionCallbackTemplateRequest {
  templateIds: string[];
  projectId: string;
  advertiserId?: string;
  credential?: Record<string, any>;
  status?: number;
}

export interface ApplyAttributionCallbackTemplateResult {
  appliedCount?: number;
  createdConfigIds?: string[];
}

export interface SaveAttributionCallbackTemplateRequest {
  id?: null | string;
  name: string;
  category?: string;
  productName?: string;
  mediaType: string;
  eventMappings: AttributionCallbackEventMapping[];
  callbackContent?: AttributionCallbackValueMode;
  conditions?: AttributionCallbackConditionGroup[];
  defaultRatio?: AttributionCallbackRatio;
  remark?: string;
  sortOrder?: number;
}
