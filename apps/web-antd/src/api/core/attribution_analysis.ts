import type {
  AnalysisEventDetailResponse,
  AnalysisEventDiagnosticRequest,
  AnalysisEventDiagnosticResponse,
  AnalysisExportRequest,
  AnalysisExportResponse,
  AnalysisFieldMeta,
  AnalysisFieldValue,
  AnalysisMetricMeta,
  AnalysisQueryResponse,
  AnalysisScope,
  AnalysisUserListResponse,
  EventAnalysisRequest,
  UserAnalysisRequest,
  UserAnalysisResponse,
  UserDetailRequest,
  UserDetailResponse,
} from '#/api/models/attribution_analysis';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

class AttributionAnalysisApi extends BaseApi {
  fetchAttributionFields(scope: 'EVENT' | 'USER' = 'EVENT') {
    return requestClient.get<AnalysisFieldMeta[]>(
      this.getServiceUrl('attribution_fields'),
      { params: { scope } },
    );
  }

  fetchEventDiagnostic(data: AnalysisEventDiagnosticRequest) {
    return requestClient.post<AnalysisEventDiagnosticResponse>(
      this.getServiceUrl('event/diagnostic'),
      data,
    );
  }

  fetchMetrics(type: AnalysisScope) {
    return requestClient.get<AnalysisMetricMeta[]>(
      this.getServiceUrl('metrics'),
      { params: { type } },
    );
  }

  queryEvent(data: EventAnalysisRequest) {
    return requestClient.post<AnalysisQueryResponse>(
      this.getServiceUrl('event/query'),
      data,
    );
  }

  fetchEventDetail(data: {
    groupKey: AnalysisFieldValue[];
    page?: number;
    pageSize?: number;
    queryId: string;
  }) {
    return requestClient.post<AnalysisEventDetailResponse>(
      this.getServiceUrl('event/detail'),
      data,
    );
  }

  queryUser(data: UserAnalysisRequest) {
    return requestClient.post<UserAnalysisResponse>(
      this.getServiceUrl('user/query'),
      data,
    );
  }

  fetchUserList(data: {
    page?: number;
    pageSize?: number;
    queryId: string;
    segmentKey?: AnalysisFieldValue[];
  }) {
    return requestClient.post<AnalysisUserListResponse>(
      this.getServiceUrl('user/list'),
      data,
    );
  }

  fetchUserDetail(data: UserDetailRequest) {
    return requestClient.post<UserDetailResponse>(
      this.getServiceUrl('user/detail'),
      data,
      { skipErrorMessage: true },
    );
  }

  exportResult(data: AnalysisExportRequest) {
    return requestClient.post<AnalysisExportResponse>(
      this.getServiceUrl('export'),
      data,
    );
  }

  exportCompare(data: AnalysisExportRequest) {
    return requestClient.post<AnalysisExportResponse>(
      this.getServiceUrl('compare/export'),
      data,
    );
  }
}

export const attributionAnalysisApi = new AttributionAnalysisApi(
  '/platform/attribution/analysis',
);
