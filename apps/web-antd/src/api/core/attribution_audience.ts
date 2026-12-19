import type {
  AttributionAudienceItem,
  AttributionAudiencePageRequest,
  AttributionAudienceVersionItem,
  AudienceExportRequest,
  AudiencePreviewResponse,
  AudienceSaveRequest,
  AudienceTaskItem,
} from '#/api/models/attribution_audience';
import type { PageResult } from '#/api/models/core';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

class AttributionAudienceApi extends BaseApi {
  fetchAudienceDetail(id: string) {
    return requestClient.get<AttributionAudienceItem>(
      this.getServiceUrl('audience/detail'),
      { params: { id } },
    );
  }

  fetchAudienceList(params: AttributionAudiencePageRequest) {
    return requestClient.get<
      | AttributionAudienceItem[]
      | PageResult<AttributionAudienceItem>
    >(this.getServiceUrl('audience/list'), { params });
  }

  fetchAudienceVersions(audienceId: string) {
    return requestClient.get<AttributionAudienceVersionItem[]>(
      this.getServiceUrl('audience/versions'),
      { params: { audienceId } },
    );
  }

  previewAudience(data: { projectId: string; rule: AudienceSaveRequest['rule'] }) {
    return requestClient.post<AudiencePreviewResponse>(
      this.getServiceUrl('audience/preview'),
      data,
    );
  }

  saveAudience(data: AudienceSaveRequest) {
    return requestClient.post<string>(this.getServiceUrl('audience/save'), data);
  }

  exportAudience(data: AudienceExportRequest) {
    return requestClient.post<string>(this.getServiceUrl('audience/export'), data);
  }

  fetchAudienceTaskList(params: AttributionAudiencePageRequest) {
    return requestClient.get<AudienceTaskItem[] | PageResult<AudienceTaskItem>>(
      this.getServiceUrl('audience/task/list'),
      { params },
    );
  }

  fetchAudienceTaskDetail(taskId: string) {
    return requestClient.get<AudienceTaskItem>(
      this.getServiceUrl('audience/task/detail'),
      { params: { taskId } },
    );
  }
}

export const attributionAudienceApi = new AttributionAudienceApi(
  '/platform/attribution',
);
