import type {
  CreativeDnaPageRequest,
  CreativeDnaPerformanceRequest,
  CreativeDnaPerformanceResponse,
  CreativeDnaProfileItem,
  CreativeDnaSaveRequest,
} from '#/api/models/creative_dna';
import type { PageResult } from '#/api/models/core';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

class CreativeDnaApi extends BaseApi {
  fetchCreativeDnaDetail(params: {
    id?: string;
    materialId?: string;
    projectId?: string;
  }) {
    return requestClient.get<CreativeDnaProfileItem>(
      this.getServiceUrl('creative_dna/detail'),
      { params, skipErrorMessage: true },
    );
  }

  fetchCreativeDnaList(params: CreativeDnaPageRequest) {
    return requestClient.get<
      CreativeDnaProfileItem[] | PageResult<CreativeDnaProfileItem>
    >(this.getServiceUrl('creative_dna/list'), { params });
  }

  fetchCreativeDnaPerformance(data: CreativeDnaPerformanceRequest) {
    return requestClient.post<CreativeDnaPerformanceResponse>(
      this.getServiceUrl('creative_dna/performance'),
      data,
    );
  }

  saveCreativeDna(data: CreativeDnaSaveRequest) {
    return requestClient.post<string>(
      this.getServiceUrl('creative_dna/save'),
      data,
    );
  }
}

export const creativeDnaApi = new CreativeDnaApi('/platform/attribution');
