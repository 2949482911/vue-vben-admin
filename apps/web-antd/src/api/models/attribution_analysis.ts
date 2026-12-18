export type AnalysisFieldType = 'attribution' | 'event' | 'properties';
export type AnalysisScope = 'EVENT' | 'USER';
export type AnalysisTimeGranularity = 'day' | 'hour' | 'month' | 'week';
export type AnalysisCompareMode = 'CUSTOM' | 'PREVIOUS_PERIOD' | 'YOY';
export type AnalysisUserScope = 'ALL' | 'ANONYMOUS' | 'ATTRIBUTED' | 'IDENTIFIED';

export interface AnalysisFieldRef {
  id: string;
  type: AnalysisFieldType;
}

export interface AnalysisFieldValue {
  field: AnalysisFieldRef;
  value: any;
}

export interface AnalysisFieldMeta {
  dataType: string;
  displayName: string;
  field: AnalysisFieldRef;
  filterable: boolean;
  groupable: boolean;
  key: string;
  operators: string[];
  scope: AnalysisScope;
}

export interface AnalysisMetricMeta {
  aggregation: string;
  displayName: string;
  key: string;
  kind: string;
  scope: AnalysisScope;
  unit?: null | string;
}

export interface AnalysisFilter {
  field: AnalysisFieldRef;
  operator: string;
  values: any[];
}

export interface AnalysisFilterGroup {
  filters: AnalysisFilter[];
  logic: 'AND' | 'OR';
}

export interface AnalysisDimension {
  field: AnalysisFieldRef;
  key: string;
  label: string;
}

export interface AnalysisOrderBy {
  field: string;
  type: 'asc' | 'desc';
}

export interface AnalysisCompare {
  confidence?: number;
  customRange?: string[];
  mode: AnalysisCompareMode | 'NONE';
}

export interface AnalysisMetricRequest {
  aggregation?: string;
  eventConfigIds?: string[];
  field?: AnalysisFieldRef;
  filters?: AnalysisFilter[];
  key: string;
  metricKey: string;
  name?: string;
}

export interface EventAnalysisRequest {
  compare?: AnalysisCompare;
  dateTimeRange: string[];
  debugSql?: boolean;
  dims?: AnalysisDimension[];
  eventConfigIds: string[];
  globalFilters?: AnalysisFilterGroup;
  metrics: AnalysisMetricRequest[];
  orderBy?: AnalysisOrderBy[];
  page?: number;
  pageSize?: number;
  projectId: string;
  timeGranularity?: AnalysisTimeGranularity;
}

export interface AnalysisColumn {
  dataType: string;
  key: string;
  label: string;
  role: string;
}

export interface AnalysisSeries {
  data: any[];
  name: string;
}

export interface AnalysisTrend {
  labels: string[];
  series: AnalysisSeries[];
}

export interface AnalysisCompareItem {
  baseline: any;
  baselineRate?: any;
  baselineSampleSize?: null | number;
  change: any;
  changeRate: any;
  ciHigh?: any;
  ciLow?: any;
  confidence?: null | number;
  current: any;
  currentRate?: any;
  method?: null | string;
  metricKey: string;
  metricName: string;
  pValue?: any;
  sampleSize?: null | number;
  significance?: null | string;
  significanceStatus?: null | string;
  unit?: null | string;
}

export interface AnalysisCompareResult {
  baselineRange: string[];
  currentRange: string[];
  items: AnalysisCompareItem[];
  mode: string;
}

export interface AnalysisQueryResponse {
  columns: AnalysisColumn[];
  compare?: AnalysisCompareResult | null;
  dataUpdatedAt?: null | string;
  queryId: string;
  rows: Array<Record<string, any>>;
  sql?: null | string;
  summary: Record<string, any>;
  trend: AnalysisTrend;
}

export interface AnalysisEventItem {
  adgroupId?: null | string;
  advertiserId?: null | string;
  anonymousId?: null | string;
  campaignId?: null | string;
  confidence?: null | string;
  context?: Record<string, any>;
  creativeId?: null | string;
  deviceId?: null | string;
  eventConfigId?: null | string;
  eventCount?: null | number;
  eventId: string;
  eventName?: null | string;
  eventTime?: null | string;
  eventValue?: any;
  matchType?: null | string;
  materialId?: null | string;
  oaid?: null | string;
  platform?: null | string;
  promotionId?: null | string;
  properties?: Record<string, any>;
  userId?: null | string;
  userUid?: null | string;
}

export interface AnalysisEventDetailResponse {
  items: AnalysisEventItem[];
  page: number;
  pageSize: number;
  total: number;
}

export interface UserAnalysisMetricRequest {
  aggregation?: string;
  field?: AnalysisFieldRef;
  key: string;
  metricKey: string;
  name?: string;
}

export interface UserRetentionInsightConfig {
  cohortUnit?: 'DAY';
  eventConfigIds?: string[];
  windows: number[];
}

export interface UserValueInsightConfig {
  amountField?: AnalysisFieldRef;
  eventConfigIds?: string[];
  highValueThreshold?: number;
}

export interface UserBehaviorInsightConfig {
  eventConfigIds?: string[];
  featureField?: AnalysisFieldRef;
  pageField?: AnalysisFieldRef;
  sessionGapMinutes?: number;
  topN?: number;
}

export interface UserProfileInsightConfig {
  fields?: AnalysisFieldRef[];
}

export interface UserAttributionInsightConfig {
  acquisition?: 'FIRST';
  conversionEventConfigIds?: string[];
  dims?: string[];
}

export interface UserAnalysisInsights {
  attribution?: UserAttributionInsightConfig;
  behavior?: UserBehaviorInsightConfig;
  profile?: UserProfileInsightConfig;
  retention?: UserRetentionInsightConfig;
  value?: UserValueInsightConfig;
}

export interface UserAnalysisRequest {
  compare?: AnalysisCompare;
  dateTimeRange: string[];
  debugSql?: boolean;
  dims?: AnalysisDimension[];
  insights?: UserAnalysisInsights;
  metrics: UserAnalysisMetricRequest[];
  orderBy?: AnalysisOrderBy[];
  page?: number;
  pageSize?: number;
  projectId: string;
  userFilters?: AnalysisFilter[];
  userScope?: AnalysisUserScope;
}

export interface UserActiveDaysBucket {
  days: number;
  userCount: number;
}

export interface UserDailyTrendItem {
  activeUsers: number;
  date: string;
  newUsers: number;
}

export interface UserActivityInsight {
  activeDaysDistribution?: UserActiveDaysBucket[];
  activeUserCount?: number;
  avgActiveDays?: number;
  avgEventsPerActiveDay?: number;
  avgSessionCount?: number;
  avgSessionDuration?: number;
  dailyTrend?: UserDailyTrendItem[];
  newUserCount?: number;
  returningUserCount?: number;
  silentUserCount?: number;
}

export interface UserRetentionWindowSummary {
  cohortUsers: number;
  insufficientData: boolean;
  rate: null | number;
  retainedUsers: number;
  window: number;
}

export interface UserRetentionCohortWindow {
  insufficientData: boolean;
  rate: null | number;
  retainedUsers: number;
}

export interface UserRetentionCohort {
  cohortDate: string;
  cohortUsers: number;
  windows: Record<string, UserRetentionCohortWindow>;
}

export interface UserRetentionInsight {
  cohorts?: UserRetentionCohort[];
  summary?: UserRetentionWindowSummary[];
  windows?: number[];
}

export interface UserValueTier {
  key: string;
  label: string;
  maxAmount?: null | number;
  minAmount?: null | number;
  rate?: null | number;
  rule?: string;
  userCount: number;
}

export interface UserValueInsight {
  activityTiers?: UserValueTier[];
  arppu?: null | number;
  arpu?: null | number;
  configured?: boolean;
  payerCount?: number;
  payingRate?: null | number;
  tiers?: UserValueTier[];
  totalAmount?: null | number;
}

export interface UserBehaviorItem {
  eventConfigId?: string;
  eventCount: number;
  eventName?: string;
  key?: string;
  label?: string;
  rate?: null | number;
  userCount: number;
}

export interface UserHourBucket {
  eventCount: number;
  hour: number;
}

export interface UserBehaviorInsight {
  avgActiveDays?: number;
  avgEventsPerUser?: number;
  featureUsage?: UserBehaviorItem[];
  hourDistribution?: UserHourBucket[];
  topEvents?: UserBehaviorItem[];
  topPages?: UserBehaviorItem[];
}

export interface UserAttributionRow {
  attributedUserCount?: number;
  campaignId?: null | string;
  channel?: null | string;
  conversionUserCount?: number;
  creativeId?: null | string;
  platform?: null | string;
  rate?: null | number;
  userCount: number;
}

export interface UserAttributionInsight {
  dimensions?: string[];
  rows?: UserAttributionRow[];
}

export interface UserProfileValue {
  rate?: null | number;
  userCount: number;
  value: any;
}

export interface UserProfileDistribution {
  coverage?: null | number;
  displayName: string;
  field: string;
  values?: UserProfileValue[];
}

export interface UserProfileInsight {
  fields?: UserProfileDistribution[];
}

export interface UserIdentityCoverage {
  identityType: string;
  rate: number;
  userCount: number;
}

export interface UserProfileCompleteness {
  coveredUserCount: number;
  displayName: string;
  field: string;
  rate: number;
}

export interface UserAnalysisResponse {
  activity?: null | UserActivityInsight;
  attribution?: null | UserAttributionInsight;
  behavior?: null | UserBehaviorInsight;
  compare?: AnalysisCompareResult | null;
  dataUpdatedAt?: null | string;
  identityCoverage: UserIdentityCoverage[];
  profile?: null | UserProfileInsight;
  profileCompleteness: UserProfileCompleteness[];
  queryId: string;
  retention?: null | UserRetentionInsight;
  segments: Array<Record<string, any>>;
  sql?: null | string;
  summary: Record<string, any>;
  value?: null | UserValueInsight;
}

export interface AnalysisUserAttribution {
  campaignId?: null | string;
  channel?: null | string;
  creativeId?: null | string;
  platform?: null | string;
}

export interface AnalysisUserTopEvent {
  eventCount: number;
  eventName: string;
}

export interface AnalysisUserItem {
  activeDays?: null | number;
  activityTier?: null | string;
  anonymousId?: null | string;
  attribution?: null | AnalysisUserAttribution;
  displayName?: null | string;
  eventCount?: null | number;
  firstSeen?: null | string;
  identityTypes: string[];
  lastEventName?: null | string;
  lastPage?: null | string;
  lastSeen?: null | string;
  payAmount?: null | number;
  properties?: Record<string, any>;
  sessions?: null | number;
  topEvents?: AnalysisUserTopEvent[];
  userId?: null | string;
  userKey?: null | string;
  userUid: string;
  valueTier?: null | string;
}

export interface UserDetailRequest {
  dateTimeRange: string[];
  insights?: Pick<UserAnalysisInsights, 'value'>;
  projectId: string;
  recentEventSize?: number;
  userUid: string;
}

export interface UserDetailIdentity {
  type: string;
  value: string;
}

export interface UserDetailProfile {
  displayName?: null | string;
  identities?: UserDetailIdentity[];
  properties?: Record<string, any>;
  userUid: string;
}

export interface UserDetailSummary {
  activeDays?: null | number;
  avgSessionDuration?: null | number;
  eventCount?: null | number;
  firstSeen?: null | string;
  lastSeen?: null | string;
  sessions?: null | number;
}

export interface UserDetailValue {
  payAmount?: null | number;
  payCount?: number;
  valueTier?: null | string;
}

export interface UserDetailAttribution {
  campaignId?: null | string;
  channel?: null | string;
  clickTime?: null | string;
  creativeId?: null | string;
  eventName?: null | string;
  platform?: null | string;
}

export interface UserDetailEvent {
  eventId: string;
  eventName: string;
  eventTime: string;
  eventValue?: any;
  pageUrl?: null | string;
  properties?: Record<string, any>;
}

export interface UserDetailDailyActivity {
  active: boolean;
  date: string;
  eventCount: number;
}

export interface UserDetailPageItem {
  eventCount: number;
  pageUrl: string;
}

export interface UserDetailResponse {
  attribution?: null | UserDetailAttribution;
  dailyActivity?: UserDetailDailyActivity[];
  profile: UserDetailProfile;
  recentEvents?: UserDetailEvent[];
  summary?: null | UserDetailSummary;
  topEvents?: AnalysisUserTopEvent[];
  topPages?: UserDetailPageItem[];
  value?: null | UserDetailValue;
}

export interface AnalysisUserListResponse {
  items: AnalysisUserItem[];
  page: number;
  pageSize: number;
  total: number;
}

export type AnalysisExportScope =
  | 'COMPARE'
  | 'GROUP'
  | 'SEGMENTS'
  | 'SUMMARY'
  | 'TREND'
  | 'USERS';

export interface AnalysisExportResponse {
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

export interface AnalysisExportRequest {
  format?: string;
  queryId: string;
  scope?: AnalysisExportScope;
}


/* ---------------- 第二阶段：事件分析质量诊断 ---------------- */

export interface AnalysisEventDiagnosticRequest {
  anomalyDimension?: 'DEVICE' | 'IP';
  anomalyLimit?: number;
  granularity?: 'DAY';
  queryId: string;
  reasonSource?: 'REJECTED' | 'UNMATCHED';
}

export interface AnalysisEventDiagnosticSummary {
  callbackSuccessRate?: null | number;
  clickToEventAvgSeconds?: null | number;
  clickToEventP50Seconds?: null | number;
  clickToEventP90Seconds?: null | number;
  clickToEventSampleSize?: null | number;
  duplicateCount?: null | number;
  duplicateDataReady?: boolean;
  duplicateRate?: null | number;
  matchRate?: null | number;
  unmatchedRate?: null | number;
}

export interface AnalysisEventDiagnosticAnomalyItem {
  eventCount?: null | number;
  eventTypeCount?: null | number;
  firstSeenTime?: null | string;
  identifierType?: null | string;
  lastSeenTime?: null | string;
  maskedId?: null | string;
  riskTags?: null | string[];
  userCount?: null | number;
}

export interface AnalysisEventDiagnosticAnomaly {
  dimension?: 'DEVICE' | 'IP';
  items?: AnalysisEventDiagnosticAnomalyItem[];
  thresholds?: null | {
    eventCount?: null | number;
    userCount?: null | number;
  };
}

export interface AnalysisEventDiagnosticReasonSeries {
  data?: Array<null | number>;
  key?: null | string;
  name?: null | string;
}

export interface AnalysisEventDiagnosticReasonTrend {
  granularity?: null | string;
  labels?: string[];
  series?: AnalysisEventDiagnosticReasonSeries[];
  source?: 'REJECTED' | 'UNMATCHED' | string;
}

export interface AnalysisEventDiagnosticResponse {
  anomaly?: null | AnalysisEventDiagnosticAnomaly;
  dataUpdatedAt?: null | string;
  queryId?: null | string;
  reasonTrend?: null | AnalysisEventDiagnosticReasonTrend;
  summary?: null | AnalysisEventDiagnosticSummary;
}
