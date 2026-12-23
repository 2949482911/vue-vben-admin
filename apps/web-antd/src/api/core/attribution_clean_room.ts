import type {
  CleanRoomHashImportRequest,
  CleanRoomHashImportResult,
  CleanRoomHashSummaryResponse,
  CleanRoomLogListResponse,
  CleanRoomPageRequest,
  CleanRoomPartnerListResponse,
  CleanRoomQueryRequest,
  CleanRoomQueryResponse,
  CleanRoomTemplateItem,
  OpenApiClientItem,
  OpenApiClientListResponse,
  SaveCleanRoomPartnerRequest,
  SaveOpenApiClientRequest,
} from '#/api/models/attribution_clean_room';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

class AttributionCleanRoomApi extends BaseApi {
  fetchTemplates() {
    return requestClient.get<CleanRoomTemplateItem[]>(
      this.getServiceUrl('clean_room/templates'),
    );
  }

  fetchPartnerList(params: CleanRoomPageRequest) {
    return requestClient.get<CleanRoomPartnerListResponse>(
      this.getServiceUrl('clean_room/partners/list'),
      { params },
    );
  }

  savePartner(data: SaveCleanRoomPartnerRequest) {
    return requestClient.post<string>(
      this.getServiceUrl('clean_room/partners/save'),
      data,
    );
  }

  query(data: CleanRoomQueryRequest) {
    return requestClient.post<CleanRoomQueryResponse>(
      this.getServiceUrl('clean_room/query'),
      data,
    );
  }

  fetchLogList(params: CleanRoomPageRequest) {
    return requestClient.get<CleanRoomLogListResponse>(
      this.getServiceUrl('clean_room/logs/list'),
      { params },
    );
  }

  importPartnerHashes(data: CleanRoomHashImportRequest) {
    return requestClient.post<CleanRoomHashImportResult>(
      this.getServiceUrl('clean_room/partners/hashes/import'),
      data,
    );
  }

  fetchPartnerHashSummary(params: { partnerId?: string; projectId?: string }) {
    return requestClient.get<CleanRoomHashSummaryResponse>(
      this.getServiceUrl('clean_room/partners/hashes/summary'),
      { params },
    );
  }

  fetchOpenApiClientList(params: { projectId?: string }) {
    return requestClient.get<OpenApiClientListResponse>(
      this.getServiceUrl('open_api/clients/list'),
      { params },
    );
  }

  saveOpenApiClient(data: SaveOpenApiClientRequest) {
    return requestClient.post<OpenApiClientItem>(
      this.getServiceUrl('open_api/clients/save'),
      data,
    );
  }

  regenerateOpenApiSecret(id: string) {
    return requestClient.post<OpenApiClientItem>(
      this.getServiceUrl('open_api/clients/regenerate_secret'),
      undefined,
      { params: { id } },
    );
  }
}

export const attributionCleanRoomApi = new AttributionCleanRoomApi(
  '/platform/attribution',
);
