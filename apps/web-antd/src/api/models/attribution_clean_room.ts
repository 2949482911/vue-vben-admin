import type { PageRequestParams, PageResult } from './core';

export interface CleanRoomTemplateItem {
  defaultMinK?: null | number;
  description?: null | string;
  name?: null | string;
  requireDateRange?: boolean | null;
  templateKey: string;
}

export interface CleanRoomPartnerItem {
  createTime?: null | string;
  description?: null | string;
  hasSecret?: boolean | null;
  hashAlgo?: null | string;
  id: string;
  matchKeyTypes?: null | string[];
  name: string;
  partnerType?: null | string;
  projectId?: null | string;
  updateTime?: null | string;
}

export interface CleanRoomPageRequest extends Partial<PageRequestParams> {
  projectId?: string;
}

export interface SaveCleanRoomPartnerRequest {
  description?: string;
  hashAlgo?: string;
  hashSecret?: string;
  id?: string;
  matchKeyTypes?: string[];
  name: string;
  partnerType?: string;
  projectId: string;
}

export interface CleanRoomQueryRequest {
  dateTimeRange?: [string, string];
  matchKeyType?: string;
  minK?: number;
  partnerId?: string;
  projectId: string;
  templateKey: string;
}

export interface CleanRoomHashImportRequest {
  hashes: string[];
  matchKeyType: string;
  partnerId: string;
  projectId: string;
  replace?: boolean;
  sourceTag?: string;
}

export interface CleanRoomHashImportResult {
  insertedCount?: null | number;
  matchKeyType?: null | string;
  partnerId?: null | string;
  receivedCount?: null | number;
  replaced?: boolean | null;
}

export interface CleanRoomHashSummaryItem {
  hashCount?: null | number;
  matchKeyType?: null | string;
  partnerId?: null | string;
}

export interface OpenApiClientItem {
  clientKey?: null | string;
  clientSecret?: null | string;
  createTime?: null | string;
  dailyQuota?: null | number;
  id: string;
  name: string;
  projectId?: null | string;
  rateLimitPerMinute?: null | number;
  scopes?: null | string[];
  status?: null | number;
  updateTime?: null | string;
  usedCount?: null | number;
  usedDay?: null | string;
}

export interface SaveOpenApiClientRequest {
  dailyQuota?: number;
  id?: string;
  name: string;
  projectId?: string;
  rateLimitPerMinute?: number;
  scopes?: string[];
  status?: number;
}

export type CleanRoomQueryRow = Record<string, unknown>;

export interface CleanRoomQueryResponse {
  auditId?: null | string;
  kThreshold?: null | number;
  message?: null | string;
  queryState?: null | string;
  rows?: CleanRoomQueryRow[] | null;
  suppressed?: boolean | null;
  templateKey?: null | string;
}

export interface CleanRoomQueryLogItem {
  createTime?: null | string;
  errorMessage?: null | string;
  id: string;
  kThreshold?: null | number;
  partnerId?: null | string;
  projectId?: null | string;
  queryState?: null | string;
  requestParams?: null | Record<string, unknown>;
  resultRowCount?: null | number;
  suppressed?: boolean | null;
  templateKey?: null | string;
}

export type CleanRoomPartnerListResponse =
  | CleanRoomPartnerItem[]
  | PageResult<CleanRoomPartnerItem>;

export type CleanRoomLogListResponse =
  | CleanRoomQueryLogItem[]
  | PageResult<CleanRoomQueryLogItem>;

export type CleanRoomHashSummaryResponse =
  | CleanRoomHashSummaryItem[]
  | PageResult<CleanRoomHashSummaryItem>;

export type OpenApiClientListResponse =
  | OpenApiClientItem[]
  | PageResult<OpenApiClientItem>;
