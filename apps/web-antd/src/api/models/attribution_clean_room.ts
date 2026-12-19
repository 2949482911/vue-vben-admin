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
  id?: string;
  matchKeyTypes?: string[];
  name: string;
  partnerType?: string;
  projectId: string;
}

export interface CleanRoomQueryRequest {
  dateTimeRange?: [string, string];
  minK?: number;
  partnerId?: string;
  projectId: string;
  templateKey: string;
}

export type CleanRoomQueryRow = Record<string, unknown>;

export interface CleanRoomQueryResponse {
  auditId?: null | string;
  kThreshold?: null | number;
  message?: null | string;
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
