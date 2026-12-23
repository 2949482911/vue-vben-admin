import type { AttributionExportTask } from '#/api/models/attribution';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

export interface ReconcileExportRequest {
  dateTimeRange: [string, string];
  platform?: string;
  platformAccountId?: string;
  projectId: string;
}

class AttributionReconcileApi extends BaseApi {
  exportReconcile(data: ReconcileExportRequest) {
    return requestClient.post<AttributionExportTask>(
      this.getServiceUrl('reconcile/export'),
      data,
    );
  }
}

export const attributionReconcileApi = new AttributionReconcileApi(
  '/platform/attribution',
);
