import type { PageRequestParams } from './core';

export type AttributionExperimentStatus =
  | 'DRAFT'
  | 'ENDED'
  | 'PAUSED'
  | 'RUNNING';
export type AttributionExperimentPrimaryMetric =
  | 'CONVERSION_RATE'
  | 'CONVERSION_VALUE';
export type AttributionExperimentType = 'HOLDOUT';

export type ExperimentGuardrailKey =
  | 'ATTR_MATCH_RATE'
  | 'CALLBACK_SUCCESS_RATE'
  | 'CONVERSION_RATE_LIFT'
  | 'CPA'
  | 'INCREMENTAL_ROAS'
  | 'ROAS'
  | 'VALUE_LIFT';

export type ExperimentGuardrailOperator = '!=' | '<' | '<=' | '=' | '>' | '>=' | string;
export type ExperimentGuardrailSeverity = 'BLOCK' | 'WARN' | string;

export interface ExperimentGuardrailRule {
  key: ExperimentGuardrailKey | string;
  operator: ExperimentGuardrailOperator;
  severity: ExperimentGuardrailSeverity;
  threshold: number | string;
  windowDays?: null | number;
}

export interface ExperimentGuardrailResult {
  currentValue?: null | number | string;
  key?: ExperimentGuardrailKey | null | string;
  message?: null | string;
  operator?: null | string;
  severity?: ExperimentGuardrailSeverity | null | string;
  status?: 'FAIL' | 'NOT_AVAILABLE' | 'PASS' | 'WARN' | string | null;
  threshold?: null | number | string;
}

export interface AttributionExperimentBindingItem {
  advertiserId?: null | string;
  campaignId?: null | string;
  createTime?: null | string;
  experimentId?: null | string;
  id: string;
  platform?: null | string;
  projectId?: null | string;
  status?: null | string;
  taskId?: null | string;
  taskName?: null | string;
  taskStatus?: null | string;
  taskType?: null | string;
}

export interface SaveAttributionExperimentBindingItem {
  advertiserId?: string;
  campaignId?: string;
  platform?: string;
  taskId: string;
  taskType: 'AI_HOSTING_TASK' | string;
}

export interface SaveAttributionExperimentBindingsRequest {
  bindings: SaveAttributionExperimentBindingItem[];
  experimentId: string;
}

export interface AttributionExperimentPageRequest extends PageRequestParams {
  experimentState?: AttributionExperimentStatus | string;
  projectId?: string;
}

export interface AttributionExperimentItem {
  audienceId?: null | string;
  audienceSyncTaskId?: null | number | string;
  audienceVersion?: null | number;
  campaignId?: null | string;
  createTime?: null | string;
  description?: null | string;
  endedAt?: null | string;
  endDate?: null | string;
  errorMessage?: null | string;
  experimentType?: AttributionExperimentType | string | null;
  gateEnabled?: boolean | null;
  guardrails?: ExperimentGuardrailRule[] | null;
  id: string;
  identityType?: null | string;
  minSampleConversions?: null | number;
  minSampleUsers?: null | number;
  name: string;
  platform?: null | string;
  platformAccountId?: null | string;
  primaryMetric?: AttributionExperimentPrimaryMetric | string | null;
  projectId?: null | string;
  splitRatio?: null | number | string;
  startDate?: null | string;
  startedAt?: null | string;
  status?: AttributionExperimentStatus | string | null;
  updateTime?: null | string;
}

export interface AttributionExperimentSaveRequest {
  audienceId: string;
  audienceVersion?: number;
  campaignId?: string;
  description?: string;
  endDate?: string;
  experimentType?: AttributionExperimentType | string;
  gateEnabled?: boolean;
  guardrails?: ExperimentGuardrailRule[];
  id?: string;
  identityType?: string;
  minSampleConversions?: number;
  minSampleUsers?: number;
  name: string;
  platform?: string;
  platformAccountId?: string;
  primaryMetric?: AttributionExperimentPrimaryMetric | string;
  projectId: string;
  splitRatio?: number;
  startDate?: string;
}

export interface AttributionExperimentPerformance {
  conclusion?: null | string;
  controlConversionRate?: null | number | string;
  controlConversionValue?: null | number | string;
  controlConvertedUsers?: null | number;
  controlUsers?: null | number;
  controlValuePerUser?: null | number | string;
  conversionRateLift?: null | number | string;
  conversionRatePValue?: null | number | string;
  conversionRateSignificant?: boolean | null;
  conversionRateZScore?: null | number | string;
  endDate?: null | string;
  experimentId?: null | string;
  guardrails?: ExperimentGuardrailResult[] | null;
  incrementalRoas?: null | number | string;
  incrementalValue?: null | number | string;
  mediaCost?: null | number | string;
  message?: null | string;
  sampleSufficient?: boolean | null;
  significanceLevel?: null | number | string;
  splitRatio?: null | number | string;
  startDate?: null | string;
  statisticalConclusion?: null | string;
  status?: null | string;
  treatmentConversionRate?: null | number | string;
  treatmentConversionValue?: null | number | string;
  treatmentConvertedUsers?: null | number;
  treatmentUsers?: null | number;
  treatmentValuePerUser?: null | number | string;
  valueLift?: null | number | string;
}
