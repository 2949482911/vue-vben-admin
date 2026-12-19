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
  id: string;
  identityType?: null | string;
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
  id?: string;
  identityType?: string;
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
  endDate?: null | string;
  experimentId?: null | string;
  message?: null | string;
  sampleSufficient?: boolean | null;
  splitRatio?: null | number | string;
  startDate?: null | string;
  status?: null | string;
  treatmentConversionRate?: null | number | string;
  treatmentConversionValue?: null | number | string;
  treatmentConvertedUsers?: null | number;
  treatmentUsers?: null | number;
  treatmentValuePerUser?: null | number | string;
  valueLift?: null | number | string;
}
