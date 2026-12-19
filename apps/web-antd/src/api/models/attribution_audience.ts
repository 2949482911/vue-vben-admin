import type { AnalysisFilter } from './attribution_analysis';
import type { PageRequestParams } from './core';

export type AudienceAction = 'EXCLUDE' | 'INCLUDE' | 'LOOKALIKE';
export type AudienceIdentityType =
  | 'android_id'
  | 'android_id_md5'
  | 'caid'
  | 'device_id'
  | 'idfa'
  | 'idfa_md5'
  | 'imei'
  | 'imei_md5'
  | 'oaid'
  | 'oaid_md5';
export type AudienceRefreshPolicy = 'DAILY' | 'MANUAL';
export type AudienceTaskState = 'FAILED' | 'PENDING' | 'READY' | 'RUNNING';
export type AudienceUserScope =
  | 'ALL'
  | 'ANONYMOUS'
  | 'ATTRIBUTED'
  | 'IDENTIFIED';

export type AudienceRuleMode = 'MANUAL' | 'TEMPLATE';

export interface AudienceRule {
  dateTimeRange?: [string, string] | string[];
  holdoutRatio?: number;
  mode?: AudienceRuleMode;
  resolvedUserAnalysis?: any;
  templateId?: string;
  templateName?: null | string;
  userAnalysis: {
    dateTimeRange: [string, string] | string[];
    projectId: string;
    userFilters?: AnalysisFilter[];
    userScope?: AudienceUserScope;
  };
}

export interface AttributionAudiencePageRequest extends PageRequestParams {
  audienceId?: string;
  name?: string;
  projectId?: string;
  status?: number;
}

export interface AttributionAudienceItem {
  coverageCount?: null | number;
  createTime?: null | string;
  currentVersion?: null | number;
  description?: null | string;
  id: string;
  name: string;
  privacyThreshold?: null | number;
  projectId: string;
  refreshPolicy?: AudienceRefreshPolicy | null | string;
  rule?: AudienceRule | null;
  status?: null | number;
  updateTime?: null | string;
  versions?: AttributionAudienceVersionItem[];
}

export interface AttributionAudienceVersionItem {
  audienceId?: null | string;
  coverageCount?: null | number;
  createTime?: null | string;
  id: string;
  rule?: AudienceRule | null;
  ruleSummary?: null | string;
  status?: null | number;
  version?: null | number;
}

export interface AudiencePreviewResponse {
  canExport?: boolean;
  message?: null | string;
  userCount?: null | number;
}

export interface AudienceSaveRequest {
  description?: string;
  id?: string;
  name: string;
  privacyThreshold?: number;
  projectId: string;
  refreshPolicy?: AudienceRefreshPolicy | string;
  rule: AudienceRule;
}

export interface AudienceExportRequest {
  action: AudienceAction;
  audienceId: string;
  holdoutRatio?: number;
  identityType: AudienceIdentityType | string;
  platform: string;
  platformAccountId?: string;
  projectId: string;
  version?: number;
}

export interface AudienceTaskItem {
  action?: null | string;
  audienceId?: null | string;
  audienceVersion?: null | number;
  checksum?: null | string;
  controlCount?: null | number;
  controlOssPath?: null | string;
  createTime?: null | string;
  errorMessage?: null | string;
  expireAt?: null | string;
  holdoutRatio?: null | number | string;
  id: string;
  identityType?: null | string;
  mediaAudienceId?: null | string;
  platform?: null | string;
  platformAccountId?: null | string;
  projectId?: null | string;
  taskState: AudienceTaskState | string;
  treatmentCount?: null | number;
  treatmentOssPath?: null | string;
}
