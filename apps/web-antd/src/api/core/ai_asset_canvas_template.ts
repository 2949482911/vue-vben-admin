import type {
  CanvasTemplateRecord,
  CanvasTemplateSaveRequest,
} from '#/api/models/ai_asset_canvas_template';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

/**
 * 画布共享模板库 API。
 *
 * 链路位置：短剧画布 → 模板库侧栏 → 本客户端。
 * 后端前缀：/platform/ai_asset/v2/canvas-template（非微服务模式下 BaseApi 会去掉 /platform）。
 */
class AiAssetCanvasTemplateApi extends BaseApi {
  deleteTemplate(templateId: number | string): Promise<boolean> {
    return requestClient.post<boolean>(
      this.getServiceUrl(`${templateId}/delete`),
      {},
      { skipErrorMessage: true },
    );
  }

  fetchTemplates(novelId: number | string): Promise<CanvasTemplateRecord[]> {
    return requestClient.get<CanvasTemplateRecord[]>(
      this.getServiceUrl('list'),
      { params: { novelId }, skipErrorMessage: true },
    );
  }

  saveTemplate(
    data: CanvasTemplateSaveRequest,
  ): Promise<CanvasTemplateRecord> {
    return requestClient.post<CanvasTemplateRecord>(
      this.getServiceUrl('save'),
      data,
      { skipErrorMessage: true },
    );
  }
}

export const aiAssetCanvasTemplateApi: AiAssetCanvasTemplateApi =
  new AiAssetCanvasTemplateApi('/platform/ai_asset/v2/canvas-template');
