import type {
  AttributionCallbackAlertConfig,
  AttributionCallbackAlertRecordQuery,
  AttributionCallbackLogDetailQuery,
  AttributionCallbackLogExportRequest,
  AttributionCallbackLogQuery,
  AttributionCallbackQuery,
  AttributionEventQuery,
  AttributionProjectOption,
  AttributionReplayDetailQuery,
  AttributionReplayListQuery,
  AttributionReplayRequest,
  AttributionQualityQuery,
  AttributionRejectedQuery,
  AttributionResultDetail,
  AttributionResultItem,
  AttributionResultQuery,
  AttributionResultSummary,
  AttributionUnmatchedItem,
  AttributionUnmatchedQuery,
  AttributionUnmatchedSummary,
} from '#/api/models/attribution';
import type { PageResult } from '#/api/models/core';

import { attributionQueryApi } from '#/api/core/attribution';
import { projectApi } from '#/api/core/marketing';

import { attributionMockApi } from './mock/attributionMock';

function canFallback(error: any) {
  const status = error?.response?.status ?? error?.status;
  return !status || status >= 500;
}

async function withFallback<T>(
  label: string,
  real: () => Promise<T>,
  fallback: () => Promise<T>,
): Promise<T> {
  try {
    return await real();
  } catch (error) {
    if (!canFallback(error)) {
      throw error;
    }
    console.warn(
      `[attribution] ${label} 真实接口不可用，使用 mock 兜底`,
      error,
    );
    return fallback();
  }
}

function pickItems<T>(res: any): T[] {
  return (res?.items || res || []) as T[];
}

export const attributionDataApi = {
  async fetchProjectOptions(): Promise<AttributionProjectOption[]> {
    const fallback = () => attributionMockApi.fetchProjectOptions();
    try {
      const res = await projectApi.fetchProjectList({
        page: 1,
        pageSize: 9999,
        size: 9999,
      });
      return pickItems<any>(res).map((item) => ({
        attributionEnabled: true,
        id: String(item.id),
        name: item.name,
      }));
    } catch (error) {
      if (!canFallback(error)) {
        throw error;
      }
      console.warn('[attribution] 项目列表不可用，使用 mock 兜底', error);
      return fallback();
    }
  },

  fetchResultList: (params: AttributionResultQuery) =>
    withFallback<PageResult<AttributionResultItem>>(
      'result/list',
      () => attributionQueryApi.fetchResultList(params),
      () => attributionMockApi.fetchResultList(params),
    ),

  fetchResultSummary: (params: AttributionResultQuery) =>
    withFallback<AttributionResultSummary>(
      'result/summary',
      () => attributionQueryApi.fetchResultSummary(params),
      () => attributionMockApi.fetchResultSummary(params),
    ),

  fetchResultDetail: (eventId: string, projectId: string) =>
    withFallback<AttributionResultDetail>(
      `result/${eventId}`,
      () => attributionQueryApi.fetchResultDetail(eventId, projectId),
      () => attributionMockApi.fetchResultDetail(eventId),
    ),

  fetchUnmatchedList: (params: AttributionUnmatchedQuery) =>
    withFallback<PageResult<AttributionUnmatchedItem>>(
      'unmatched/list',
      () => attributionQueryApi.fetchUnmatchedList(params),
      () => attributionMockApi.fetchUnmatchedList(params),
    ),

  fetchUnmatchedSummary: (params: AttributionUnmatchedQuery) =>
    withFallback<AttributionUnmatchedSummary>(
      'unmatched/summary',
      () => attributionQueryApi.fetchUnmatchedSummary(params),
      () => attributionMockApi.fetchUnmatchedSummary(params),
    ),

  fetchEventList: (params: AttributionEventQuery) =>
    attributionQueryApi.fetchEventList(params),
  fetchEventDetail: (eventId: string, projectId: string) =>
    attributionQueryApi.fetchEventDetail(eventId, projectId),
  fetchRejectedList: (params: AttributionRejectedQuery) =>
    attributionQueryApi.fetchRejectedList(params),
  fetchRejectedDetail: (rejectId: string, projectId: string) =>
    attributionQueryApi.fetchRejectedDetail(rejectId, projectId),
  fetchRejectedSummary: (params: AttributionRejectedQuery) =>
    attributionQueryApi.fetchRejectedSummary(params),

  fetchCallbackList: (params: AttributionCallbackQuery) =>
    attributionQueryApi.fetchCallbackList(params),
  fetchCallbackSummary: (params: AttributionCallbackQuery) =>
    attributionQueryApi.fetchCallbackSummary(params),
  fetchQualitySummary: (params: AttributionQualityQuery) =>
    attributionQueryApi.fetchQualitySummary(params),

  fetchCallbackLogList: (params: AttributionCallbackLogQuery) =>
    attributionQueryApi.fetchCallbackLogList(params),
  fetchCallbackLogDetail: (params: AttributionCallbackLogDetailQuery) =>
    attributionQueryApi.fetchCallbackLogDetail(params),
  fetchCallbackOpsSummary: (params: {
    endTime?: string;
    projectId: string;
    startTime?: string;
  }) => attributionQueryApi.fetchCallbackOpsSummary(params),
  fetchCallbackAdapters: (projectId: string) =>
    attributionQueryApi.fetchCallbackAdapters({ projectId }),
  replayPreview: (data: AttributionReplayRequest) =>
    attributionQueryApi.replayPreview(data),
  replayCreate: (data: AttributionReplayRequest) =>
    attributionQueryApi.replayCreate(data),
  fetchReplayList: (params: AttributionReplayListQuery) =>
    attributionQueryApi.fetchReplayList(params),
  fetchReplayDetail: (params: AttributionReplayDetailQuery) =>
    attributionQueryApi.fetchReplayDetail(params),
  compareReplay: (params: { compareGroupId: string; projectId: string }) =>
    attributionQueryApi.compareReplay(params),
  fetchCallbackAlertConfig: (projectId: string) =>
    attributionQueryApi.fetchCallbackAlertConfig({ projectId }),
  saveCallbackAlertConfig: (data: AttributionCallbackAlertConfig) =>
    attributionQueryApi.saveCallbackAlertConfig(data),
  fetchCallbackAlertRecords: (params: AttributionCallbackAlertRecordQuery) =>
    attributionQueryApi.fetchCallbackAlertRecords(params),
  ackCallbackAlertRecord: (id: string) =>
    attributionQueryApi.ackCallbackAlertRecord({ id }),
  exportCallbackLogs: (data: AttributionCallbackLogExportRequest) =>
    attributionQueryApi.exportCallbackLogs(data),
  fetchResultExport: (data: AttributionResultQuery) =>
    attributionQueryApi.fetchResultExport(data),
  fetchUnmatchedExport: (data: AttributionUnmatchedQuery) =>
    attributionQueryApi.fetchUnmatchedExport(data),
  fetchEventExport: (data: AttributionEventQuery) =>
    attributionQueryApi.fetchEventExport(data),
  fetchRejectedExport: (data: AttributionRejectedQuery) =>
    attributionQueryApi.fetchRejectedExport(data),

  fetchSdkStrategies: attributionMockApi.fetchSdkStrategies,
};
