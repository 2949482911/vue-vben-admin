import type { ProjectItem } from '#/api/models';
import type {
  ApplyAttributionCallbackTemplateRequest,
  ApplyAttributionCallbackTemplateResult,
  AttributionCallbackAdapter,
  AttributionCallbackAlertConfig,
  AttributionCallbackAlertRecord,
  AttributionCallbackAlertRecordQuery,
  AttributionCallbackConfigItem,
  AttributionCallbackItem,
  AttributionCallbackLogDetail,
  AttributionCallbackLogDetailQuery,
  AttributionCallbackLogExportRequest,
  AttributionCallbackLogItem,
  AttributionCallbackLogQuery,
  AttributionCallbackOpsSummary,
  AttributionCallbackQuery,
  AttributionCallbackSummary,
  AttributionCallbackTemplateItem,
  AttributionConfigItem,
  AttributionConfigVersionItem,
  AttributionConfigPageRequest,
  AttributionEventDetail,
  AttributionEventItem,
  AttributionExportRetryRequest,
  AttributionExportTask,
  AttributionEventQuery,
  AttributionQualityQuery,
  AttributionQualitySummary,
  AttributionRejectedDetail,
  AttributionRejectedItem,
  AttributionRejectedQuery,
  AttributionRejectedSummary,
  AttributionResultDetail,
  AttributionResultItem,
  AttributionResultQuery,
  AttributionResultSummary,
  AttributionReplayCompareResponse,
  AttributionReplayCreateResponse,
  AttributionReplayDetailQuery,
  AttributionReplayListQuery,
  AttributionReplayPreviewResponse,
  AttributionReplayRequest,
  AttributionReplayRunItem,
  AttributionTemplateInitResult,
  AttributionTemplateStatus,
  AttributionTemplateSyncResult,
  AttributionUnmatchedItem,
  AttributionUnmatchedQuery,
  AttributionUnmatchedSummary,
  CreateAttributionConfigRequest,
  CreateEventAttributeRequest,
  CreateEventAttributeTemplateRequest,
  CreateEventConfigRequest,
  CreateEventTemplateRequest,
  CreateSdkAppRequest,
  EventAttributeItem,
  EventAttributePageRequest,
  EventConfigBindingItem,
  EventConfigImpact,
  EventConfigItem,
  EventConfigPageRequest,
  EventTemplatePageRequest,
  PropertyTemplatePageRequest,
  SaveAttributionCallbackConfigRequest,
  SaveAttributionCallbackTemplateRequest,
  SdkAppConfigItem,
  SdkAppConfigListPageRequest,
  UpdateAttributionConfigRequest,
  UpdateEventAttributeRequest,
  UpdateEventBindingsRequest,
  UpdateEventConfigRequest,
  UpdateSdkAppRequest,
} from '#/api/models/attribution';
import type { BatchOptions, PageResult } from '#/api/models/core';

import { BaseApi } from '#/api/core/baseapi';
import { requestClient } from '#/api/request';

/**
 * 事件配置
 */
class EventConfigApi extends BaseApi {
  fetchBatchOptions(data: BatchOptions) {
    return requestClient.post(
      this.getServiceUrl('event_config/batch_options'),
      data,
    );
  }

  fetchCreateEventConfigRequest(data: CreateEventConfigRequest) {
    return requestClient.post(this.getServiceUrl('event_config/create'), data);
  }

  fetchDisableEvent(eventId: string) {
    return requestClient.post<EventConfigImpact>(
      this.getServiceUrl(`event_config/${encodeURIComponent(eventId)}/disable`),
    );
  }

  fetchEnableEvent(eventId: string) {
    return requestClient.post<EventConfigImpact>(
      this.getServiceUrl(`event_config/${encodeURIComponent(eventId)}/enable`),
    );
  }

  fetchEventBindings(eventId: string) {
    return requestClient.get<EventConfigBindingItem[]>(
      this.getServiceUrl(
        `event_config/${encodeURIComponent(eventId)}/bindings`,
      ),
    );
  }

  fetchEventImpact(eventId: string) {
    return requestClient.get<EventConfigImpact>(
      this.getServiceUrl(`event_config/${encodeURIComponent(eventId)}/impact`),
    );
  }

  fetchGetEventConfigList(params: EventConfigPageRequest) {
    return requestClient.get<EventConfigItem[]>(
      this.getServiceUrl('event_config/list'),
      {
        params,
      },
    );
  }

  fetchUpdateEventBindings(eventId: string, data: UpdateEventBindingsRequest) {
    return requestClient.put(
      this.getServiceUrl(
        `event_config/${encodeURIComponent(eventId)}/bindings`,
      ),
      data,
    );
  }

  fetchTemplateEventList(params: EventTemplatePageRequest) {
    return requestClient.get<PageResult<EventConfigItem>>(
      this.getServiceUrl('template/event/list'),
      { params },
    );
  }

  fetchCreateTemplateEvent(data: CreateEventTemplateRequest) {
    return requestClient.post(
      this.getServiceUrl('template/event/create'),
      data,
    );
  }

  fetchTemplateInit(data: { projectId: string }) {
    return requestClient.post<AttributionTemplateInitResult>(
      this.getServiceUrl('template/init'),
      data,
    );
  }

  fetchTemplateStatus(projectId: string) {
    return requestClient.get<AttributionTemplateStatus>(
      this.getServiceUrl('template/status'),
      { params: { projectId } },
    );
  }

  fetchTemplateSync(data: { projectId: string }) {
    return requestClient.post<AttributionTemplateSyncResult>(
      this.getServiceUrl('template/sync'),
      data,
    );
  }

  fetchRestoreEvent(eventId: string, projectId: string) {
    return requestClient.post(
      this.getServiceUrl(
        `event_config/${encodeURIComponent(eventId)}/restore`,
      ),
      undefined,
      { params: { projectId } },
    );
  }

  fetchUpdateEventConfigRequest(data: UpdateEventConfigRequest) {
    return requestClient.post(this.getServiceUrl('event_config/update'), data);
  }
}

export const eventConfigApi: EventConfigApi = new EventConfigApi(
  '/platform/attribution',
);

/**
 * 事件属性
 */
class EventAttributeApi extends BaseApi {
  fetchAttributeList(params: EventAttributePageRequest) {
    return requestClient.get<EventAttributeItem[]>(
      this.getServiceUrl('properties/list'),
      {
        params,
      },
    );
  }

  fetchBatchOptionsVO(data: BatchOptions) {
    return requestClient.post(
      this.getServiceUrl('properties/batch_options'),
      data,
    );
  }

  fetchCreateEventAttributeRequest(data: CreateEventAttributeRequest) {
    return requestClient.post(this.getServiceUrl('properties/create'), data);
  }

  fetchUpdateEventAttributeRequest(data: UpdateEventAttributeRequest) {
    return requestClient.post(this.getServiceUrl('properties/update'), data);
  }

  fetchTemplatePropertyList(params: PropertyTemplatePageRequest) {
    return requestClient.get<PageResult<EventAttributeItem>>(
      this.getServiceUrl('template/property/list'),
      { params },
    );
  }

  fetchTemplatePropertyOptions() {
    return requestClient.get<EventAttributeItem[]>(
      this.getServiceUrl('template/property/options'),
    );
  }

  fetchCreateTemplateProperty(data: CreateEventAttributeTemplateRequest) {
    return requestClient.post(
      this.getServiceUrl('template/property/create'),
      data,
    );
  }

  fetchRestoreAttribute(attributeId: string, projectId: string) {
    return requestClient.post(
      this.getServiceUrl(
        `property/${encodeURIComponent(attributeId)}/restore`,
      ),
      undefined,
      { params: { projectId } },
    );
  }
}

export const eventAttributeApi: EventAttributeApi = new EventAttributeApi(
  '/platform/attribution',
);

/**
 * 归因配置模板
 */
class AttributionConfigApi extends BaseApi {
  fetchConfigVersions(configId: string) {
    return requestClient.get<AttributionConfigVersionItem[]>(
      this.getServiceUrl('config/versions'),
      { params: { configId } },
    );
  }

  fetchBatchOptions(data: BatchOptions) {
    return requestClient.post(this.getServiceUrl('config/batch_options'), data);
  }

  fetchConfigList(params: AttributionConfigPageRequest) {
    return requestClient.get<AttributionConfigItem[]>(
      this.getServiceUrl('config/list'),
      { params },
    );
  }

  fetchCreateAttributionConfigRequest(data: CreateAttributionConfigRequest) {
    return requestClient.post(this.getServiceUrl('config/create'), data);
  }

  fetchUpdateAttributionConfigRequest(data: UpdateAttributionConfigRequest) {
    return requestClient.post(this.getServiceUrl('config/update'), data);
  }
}

export const attributionConfigApi: AttributionConfigApi =
  new AttributionConfigApi('/platform/attribution');

/**
 * sdk config api
 */
class SdkConfigApi extends BaseApi {
  fetchAvailableProjects() {
    return requestClient.get<ProjectItem[]>(
      this.getServiceUrl('available_projects'),
    );
  }

  fetchBatchOptions(data: BatchOptions) {
    return requestClient.post(this.getServiceUrl('batch_options'), data);
  }

  fetchCreateSdkAppRequest(data: CreateSdkAppRequest) {
    return requestClient.post(this.getServiceUrl('create'), data);
  }

  fetchSdkConfigDetail(appId: string) {
    return requestClient.get<SdkAppConfigItem>(this.getServiceUrl('detail'), {
      params: { appId },
    });
  }

  fetchSdkConfigList(params: SdkAppConfigListPageRequest) {
    return requestClient.get<SdkAppConfigItem[]>(this.getServiceUrl('list'), {
      params,
    });
  }

  fetchUpdateSdkAppRequest(data: UpdateSdkAppRequest) {
    return requestClient.post(this.getServiceUrl('update'), data);
  }

  regenerateAppSecret(appId: string) {
    return requestClient.post<string>(
      this.getServiceUrl('regenerate_secret'),
      undefined,
      {
        params: { appId },
      },
    );
  }

  regenerateSdkKey(appId: string) {
    return requestClient.post<string>(
      this.getServiceUrl('regenerate_key'),
      undefined,
      {
        params: { appId },
      },
    );
  }
}

export const sdkConfigApi = new SdkConfigApi('/platform/attribution_app');

/**
 * 归因数据查询
 */
class AttributionQueryApi extends BaseApi {

  replayPreview(data: AttributionReplayRequest) {
    return requestClient.post<AttributionReplayPreviewResponse>(
      this.getServiceUrl('replay/preview'),
      data,
    );
  }

  replayCreate(data: AttributionReplayRequest) {
    return requestClient.post<AttributionReplayCreateResponse>(
      this.getServiceUrl('replay/create'),
      data,
    );
  }

  fetchReplayList(params: AttributionReplayListQuery) {
    return requestClient.get<PageResult<AttributionReplayRunItem>>(
      this.getServiceUrl('replay/list'),
      { params },
    );
  }

  fetchReplayDetail(params: AttributionReplayDetailQuery) {
    return requestClient.get<AttributionReplayRunItem>(
      this.getServiceUrl('replay/detail'),
      { params },
    );
  }

  compareReplay(params: { compareGroupId: string; projectId: string }) {
    return requestClient.get<AttributionReplayCompareResponse>(
      this.getServiceUrl('replay/compare'),
      { params },
    );
  }

  fetchCallbackOpsSummary(params: {
    endTime?: string;
    projectId: string;
    startTime?: string;
  }) {
    return requestClient.get<AttributionCallbackOpsSummary>(
      this.getServiceUrl('callback/ops/summary'),
      { params },
    );
  }

  fetchCallbackAdapters(params: { projectId: string }) {
    return requestClient.get<AttributionCallbackAdapter[]>(
      this.getServiceUrl('callback/adapter/list'),
      { params },
    );
  }

  fetchCallbackAlertConfig(params: { projectId: string }) {
    return requestClient.get<AttributionCallbackAlertConfig>(
      this.getServiceUrl('callback/alert/config'),
      { params },
    );
  }

  saveCallbackAlertConfig(data: AttributionCallbackAlertConfig) {
    return requestClient.post<AttributionCallbackAlertConfig>(
      this.getServiceUrl('callback/alert/config/save'),
      data,
    );
  }

  fetchCallbackAlertRecords(params: AttributionCallbackAlertRecordQuery) {
    return requestClient.get<PageResult<AttributionCallbackAlertRecord>>(
      this.getServiceUrl('callback/alert/records'),
      { params },
    );
  }

  ackCallbackAlertRecord(data: { id: string }) {
    return requestClient.post<AttributionCallbackAlertRecord>(
      this.getServiceUrl('callback/alert/records/ack'),
      data,
    );
  }

  exportCallbackLogs(data: AttributionCallbackLogExportRequest) {
    return requestClient.post<AttributionExportTask>(
      this.getServiceUrl('callback/log/export'),
      data,
    );
  }

  fetchCallbackLogDetail(params: AttributionCallbackLogDetailQuery) {
    return requestClient.get<AttributionCallbackLogDetail>(
      this.getServiceUrl('callback/log/detail'),
      { params },
    );
  }

  fetchCallbackLogList(params: AttributionCallbackLogQuery) {
    return requestClient.get<PageResult<AttributionCallbackLogItem>>(
      this.getServiceUrl('callback/log/list'),
      { params },
    );
  }

  fetchCallbackList(params: AttributionCallbackQuery) {
    return requestClient.get<PageResult<AttributionCallbackItem>>(
      this.getServiceUrl('callback/list'),
      { params },
    );
  }

  fetchCallbackSummary(params: AttributionCallbackQuery) {
    return requestClient.get<AttributionCallbackSummary>(
      this.getServiceUrl('callback/summary'),
      { params },
    );
  }

  retryExport(data: AttributionExportRetryRequest) {
    return requestClient.post<AttributionExportTask>(
      this.getServiceUrl('export/retry'),
      data,
    );
  }

  fetchEventExport(data: AttributionEventQuery) {
    return requestClient.post<AttributionExportTask>(
      this.getServiceUrl('event/export'),
      data,
    );
  }

  fetchEventDetail(eventId: string, projectId: string) {
    return requestClient.get<AttributionEventDetail>(
      this.getServiceUrl(`event/${encodeURIComponent(eventId)}`),
      { params: { projectId } },
    );
  }

  fetchEventList(params: AttributionEventQuery) {
    return requestClient.get<PageResult<AttributionEventItem>>(
      this.getServiceUrl('event/list'),
      { params },
    );
  }

  fetchQualitySummary(params: AttributionQualityQuery) {
    return requestClient.get<AttributionQualitySummary>(
      this.getServiceUrl('quality/summary'),
      { params },
    );
  }

  fetchRejectedExport(data: AttributionRejectedQuery) {
    return requestClient.post<AttributionExportTask>(
      this.getServiceUrl('event/rejected/export'),
      data,
    );
  }

  fetchRejectedDetail(rejectId: string, projectId: string) {
    return requestClient.get<AttributionRejectedDetail>(
      this.getServiceUrl(`event/rejected/${encodeURIComponent(rejectId)}`),
      { params: { projectId } },
    );
  }

  fetchRejectedList(params: AttributionRejectedQuery) {
    return requestClient.get<PageResult<AttributionRejectedItem>>(
      this.getServiceUrl('event/rejected'),
      { params },
    );
  }

  fetchRejectedSummary(params: AttributionRejectedQuery) {
    return requestClient.get<AttributionRejectedSummary>(
      this.getServiceUrl('event/rejected/summary'),
      { params },
    );
  }

  fetchResultExport(data: AttributionResultQuery) {
    return requestClient.post<AttributionExportTask>(
      this.getServiceUrl('result/export'),
      data,
    );
  }

  fetchResultDetail(eventId: string, projectId: string) {
    return requestClient.get<AttributionResultDetail>(
      this.getServiceUrl(`result/${encodeURIComponent(eventId)}`),
      { params: { projectId } },
    );
  }

  fetchResultList(params: AttributionResultQuery) {
    return requestClient.get<PageResult<AttributionResultItem>>(
      this.getServiceUrl('result/list'),
      { params },
    );
  }

  fetchResultSummary(params: AttributionResultQuery) {
    return requestClient.get<AttributionResultSummary>(
      this.getServiceUrl('result/summary'),
      { params },
    );
  }

  fetchUnmatchedExport(data: AttributionUnmatchedQuery) {
    return requestClient.post<AttributionExportTask>(
      this.getServiceUrl('unmatched/export'),
      data,
    );
  }

  fetchUnmatchedList(params: AttributionUnmatchedQuery) {
    return requestClient.get<PageResult<AttributionUnmatchedItem>>(
      this.getServiceUrl('unmatched/list'),
      { params },
    );
  }

  fetchUnmatchedSummary(params: AttributionUnmatchedQuery) {
    return requestClient.get<AttributionUnmatchedSummary>(
      this.getServiceUrl('unmatched/summary'),
      { params },
    );
  }
}

export const attributionQueryApi = new AttributionQueryApi(
  '/platform/attribution',
);

/**
 * 归因回传配置 / 模板
 */
class AttributionCallbackConfigApi extends BaseApi {
  applyTemplate(data: ApplyAttributionCallbackTemplateRequest) {
    return requestClient.post<ApplyAttributionCallbackTemplateResult>(
      this.getServiceUrl('callback_config/apply_template'),
      data,
    );
  }

  deleteTemplate(id: string) {
    return requestClient.post(this.getServiceUrl('callback_template/delete'), {
      id,
    });
  }

  fetchConfigList(params: { mediaType?: string; projectId: string }) {
    return requestClient.get<AttributionCallbackConfigItem[]>(
      this.getServiceUrl('callback_config/list'),
      { params },
    );
  }

  fetchTemplateList(params?: { mediaType?: string }) {
    return requestClient.get<AttributionCallbackTemplateItem[]>(
      this.getServiceUrl('callback_template/list'),
      { params },
    );
  }

  saveConfig(data: SaveAttributionCallbackConfigRequest) {
    return requestClient.post(
      this.getServiceUrl('callback_config/save'),
      data,
    );
  }

  saveTemplate(data: SaveAttributionCallbackTemplateRequest) {
    return requestClient.post(
      this.getServiceUrl('callback_template/save'),
      data,
    );
  }
}

export const attributionCallbackConfigApi = new AttributionCallbackConfigApi(
  '/platform/attribution',
);
