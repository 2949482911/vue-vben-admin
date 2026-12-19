import type {
  CleanRoomLogListResponse,
  CleanRoomPageRequest,
  CleanRoomPartnerListResponse,
  CleanRoomQueryRequest,
  CleanRoomQueryResponse,
  CleanRoomTemplateItem,
  SaveCleanRoomPartnerRequest,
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
}

export const attributionCleanRoomApi = new AttributionCleanRoomApi(
  '/platform/attribution',
);
