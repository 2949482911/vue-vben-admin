import type {
  StoryboardBatchActiveResult,
  StoryboardBatchProgressResult,
  StoryboardBatchSubmitRequest,
  StoryboardBatchSubmitResult,
} from '#/api/models/ai_asset';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

/**
 * AI 资产批量任务 API（画布批量执行复用分镜批次）。
 * 后端前缀：/platform/ai_asset/v2/batch。
 */
class AiAssetBatchApi extends BaseApi {
  fetchActive(
    episodeId: number | string,
    target: 'keyframe' | 'video',
  ): Promise<null | StoryboardBatchActiveResult> {
    return requestClient.get<null | StoryboardBatchActiveResult>(
      this.getServiceUrl('active'),
      { params: { episodeId, target }, skipErrorMessage: true },
    );
  }

  fetchProgress(
    taskId: number | string,
    page = 1,
    pageSize = 50,
  ): Promise<StoryboardBatchProgressResult> {
    return requestClient.get<StoryboardBatchProgressResult>(
      this.getServiceUrl('progress'),
      {
        params: { page, pageSize, taskId },
        skipErrorMessage: true,
      },
    );
  }

  submit(
    data: StoryboardBatchSubmitRequest,
  ): Promise<StoryboardBatchSubmitResult> {
    return requestClient.post<StoryboardBatchSubmitResult>(
      this.getServiceUrl('submit'),
      data,
      { skipErrorMessage: true },
    );
  }
}

export const aiAssetBatchApi: AiAssetBatchApi = new AiAssetBatchApi(
  '/platform/ai_asset/v2/batch',
);
