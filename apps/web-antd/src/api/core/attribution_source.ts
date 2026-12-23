import type {
  AttributionSourceRuleListResponse,
  SaveAttributionSourceRuleRequest,
  SourceEvidenceIngestRequest,
  SourceEvidenceIngestResult,
  SourceEvidenceListResponse,
} from '#/api/models/attribution_source';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

class AttributionSourceApi extends BaseApi {
  fetchRuleList(params: { projectId: string }) {
    return requestClient.get<AttributionSourceRuleListResponse>(
      this.getServiceUrl('source/rules/list'),
      { params },
    );
  }

  saveRule(data: SaveAttributionSourceRuleRequest) {
    return requestClient.post<Record<string, unknown>>(
      this.getServiceUrl('source/rules/save'),
      data,
    );
  }

  ingestEvidence(data: SourceEvidenceIngestRequest) {
    return requestClient.post<SourceEvidenceIngestResult>(
      this.getServiceUrl('source/evidence/ingest'),
      data,
    );
  }

  fetchEvidenceList(params: {
    eventId?: string;
    projectId: string;
    sourceType?: string;
  }) {
    return requestClient.get<SourceEvidenceListResponse>(
      this.getServiceUrl('source/evidence/list'),
      { params },
    );
  }
}

export const attributionSourceApi = new AttributionSourceApi(
  '/platform/attribution',
);
