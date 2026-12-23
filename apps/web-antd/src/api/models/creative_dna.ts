import type { PageRequestParams } from './core';

export interface CreativeDnaPageRequest extends PageRequestParams {
  materialId?: string;
  projectId: string;
}

export interface CreativeDnaProfileItem {
  confidence?: null | number | string;
  createTime?: null | string;
  dnaVersion?: null | number;
  extractorVersion?: null | string;
  fileMd5?: null | string;
  id: string;
  labelIds?: Array<number | string> | null;
  labelNames?: string[] | null;
  materialId?: null | string;
  materialName?: null | string;
  projectId?: null | string;
  source?: null | string;
  tags?: Record<string, any> | null;
  updateTime?: null | string;
}

export interface CreativeDnaSaveRequest {
  confidence?: number;
  extractorVersion?: string;
  labelIds?: string[];
  materialId: string;
  projectId: string;
  source?: string;
  tags?: Record<string, any>;
}

export interface CreativeDnaPerformanceRequest {
  dateTimeRange: string[];
  includeFuzzy?: boolean;
  projectId: string;
}

export interface CreativeDnaPerformanceSummary {
  coverageRate?: null | number | string;
  exactAttributedEvents?: null | number;
  exactEvents?: null | number;
  fuzzyEvents?: null | number;
  totalEvents?: null | number;
  unmatchedEvents?: null | number;
}

export interface CreativeDnaPerformanceItem {
  attributedCount?: null | number;
  attributionUserCount?: null | number;
  candidateCount?: null | number;
  conversionValue?: null | number | string;
  dnaVersion?: null | number;
  eventCount?: null | number;
  fileMd5?: null | string;
  labelIds?: Array<number | string> | null;
  labelNames?: string[] | null;
  localMaterialId?: null | string;
  matchLevel?: null | string;
  materialKey?: null | string;
  materialName?: null | string;
  platform?: null | string;
  platformMaterialId?: null | string;
  precision?: null | string;
  tags?: Record<string, any> | null;
  unmatchedCount?: null | number;
}

export interface CreativeDnaPerformanceResponse {
  items?: CreativeDnaPerformanceItem[];
  summary?: null | CreativeDnaPerformanceSummary;
}
