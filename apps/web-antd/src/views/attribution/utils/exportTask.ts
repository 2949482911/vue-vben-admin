import type {
  AnalysisExportResponse,
} from '#/api/models/attribution_analysis';

import { message } from 'ant-design-vue';

export function notifyExportTask(
  response:
    | AnalysisExportResponse
    | { downloadCenterId?: null | string; message?: null | string; taskName?: null | string; taskState?: null | number; taskStateName?: null | string },
) {
  const name = response.taskName || response.downloadCenterId || '';
  if (Number(response.taskState) === 3) {
    message.error(
      `导出任务失败${response.message ? `：${response.message}` : ''}`,
    );
    return;
  }
  message.success(
    `导出任务已提交${name ? `：${name}` : ''}，可在下载中心查看并下载`,
  );
}
