import type { PageResult } from './core';

export type AttributionSourceType =
  | 'MMP'
  | 'NATURAL'
  | 'PLATFORM'
  | 'THIRD_PARTY';

export type AttributionSourceDedupKey =
  | 'CLICK_ID'
  | 'EVENT_ID'
  | 'REQUEST_ID'
  | 'USER_UID';

export interface AttributionSourceRuleItem {
  createTime?: null | string;
  dedupKey?: AttributionSourceDedupKey | null | string;
  dedupWindowHours?: null | number;
  id: string;
  name: string;
  priority?: null | number;
  projectId?: null | string;
  sourceType: AttributionSourceType | string;
  status?: null | number;
  updateTime?: null | string;
}

export interface SaveAttributionSourceRuleRequest {
  dedupKey?: AttributionSourceDedupKey | string;
  dedupWindowHours?: number;
  id?: string;
  name: string;
  priority?: number;
  projectId: string;
  sourceType: AttributionSourceType | string;
  status?: number;
}

export interface SourceEvidenceIngestItem {
  clickId?: string;
  confidence?: number;
  eventId?: number;
  evidenceTime?: string;
  requestId?: string;
  userUid?: number;
}

export interface SourceEvidenceIngestRequest {
  events: SourceEvidenceIngestItem[];
  projectId: string;
  sourceName?: string;
  sourceType: 'MMP' | 'THIRD_PARTY' | string;
}

export interface SourceEvidenceIngestResult {
  insertedCount?: null | number;
  projectId?: null | string;
  receivedCount?: null | number;
  sourceType?: null | string;
}

export interface SourceEvidenceItem {
  clickId?: null | string;
  confidence?: null | number | string;
  createTime?: null | string;
  eventId?: null | string;
  evidenceTime?: null | string;
  projectId?: null | string;
  requestId?: null | string;
  sourceName?: null | string;
  sourceType?: null | string;
  userUid?: null | string;
}

export type AttributionSourceRuleListResponse =
  | AttributionSourceRuleItem[]
  | PageResult<AttributionSourceRuleItem>;

export type SourceEvidenceListResponse =
  | PageResult<SourceEvidenceItem>
  | SourceEvidenceItem[];
