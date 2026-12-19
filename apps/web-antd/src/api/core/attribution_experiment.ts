import type {
  AttributionExperimentItem,
  AttributionExperimentPageRequest,
  AttributionExperimentPerformance,
  AttributionExperimentSaveRequest,
} from '#/api/models/attribution_experiment';
import type { PageResult } from '#/api/models/core';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

class AttributionExperimentApi extends BaseApi {
  fetchExperimentDetail(id: string) {
    return requestClient.get<AttributionExperimentItem>(
      this.getServiceUrl('experiment/detail'),
      { params: { id } },
    );
  }

  fetchExperimentList(params: AttributionExperimentPageRequest) {
    return requestClient.get<
      AttributionExperimentItem[] | PageResult<AttributionExperimentItem>
    >(this.getServiceUrl('experiment/list'), { params });
  }

  fetchExperimentPerformance(params: {
    endDate?: string;
    id: string;
    startDate?: string;
  }) {
    return requestClient.get<AttributionExperimentPerformance>(
      this.getServiceUrl('experiment/performance'),
      { params },
    );
  }

  saveExperiment(data: AttributionExperimentSaveRequest) {
    return requestClient.post<string>(
      this.getServiceUrl('experiment/save'),
      data,
    );
  }

  startExperiment(id: string) {
    return requestClient.post<AttributionExperimentItem>(
      this.getServiceUrl('experiment/start'),
      undefined,
      { params: { id } },
    );
  }

  pauseExperiment(id: string) {
    return requestClient.post<AttributionExperimentItem>(
      this.getServiceUrl('experiment/pause'),
      undefined,
      { params: { id } },
    );
  }

  endExperiment(id: string) {
    return requestClient.post<AttributionExperimentItem>(
      this.getServiceUrl('experiment/end'),
      undefined,
      { params: { id } },
    );
  }
}

export const attributionExperimentApi = new AttributionExperimentApi(
  '/platform/attribution',
);
