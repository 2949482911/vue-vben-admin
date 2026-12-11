import type {
  BehavioraPlatformPageRequest,
  CallbackClickReordItem,
  CallbackClickReordListItem,
  ClickMonitorResponse,
  ClickReordPageRequest,
  CreateBehavioraPlatformRequest,
  CreateEventSettlementRequest,
  CreateOcpxTaskRequest,
  CreatePlatformCallbackRequest,
  EventSettlementItem,
  EventSettlementPageRequest,
  OcpxBehavioracallbackRecordPageRequest,
  OcpxDataStatisticsRequest,
  OcpxExportEventClickRequest,
  OcpxReportMetricItem,
  OcpxTaskItem,
  OpcxTaskPageRequest,
  PlatformCallbackBehaviorTypeItem,
  PlatformcallbackItem,
  PlatformcallbackPageRequest,
  ReportAnalysisOcpxRequest,
  RePushRetryBehaviorCallbackType,
  SingleRePushRetryBehaviorCallbackType,
  TestCallbackRequest,
  UpdateBehavioraPlatformRequest,
  UpdateEventSettlementRequest,
  UpdateOcpxTaskRequest,
  UpdatePlatformCallbackRequest
} from "#/api/models";
import type { BatchOptions } from "#/api/models/core";
import type { BehavioraPlatformItem, ObtainUserActionSetId } from "#/api/models/ocpx";

import { BaseApi } from "#/api/core/baseapi";
import { requestClient } from "#/api/request";

class PlatformCallbackApi extends BaseApi {
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  /**
   * 获取回传媒体支持的转化事件类型
   */
  fetchPlatformCallbackBehaviorTypeItem(platform: string) {
    return requestClient.get<PlatformCallbackBehaviorTypeItem[]>(
      this.getServiceUrl("behavior_type_list"),
      {
        params: {
          platform
        }
      }
    );
  }

  fetchPlatformcallbackCreate(params: CreatePlatformCallbackRequest) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  fetchPlatformcallbackList(params: PlatformcallbackPageRequest) {
    return requestClient.get<PlatformcallbackItem[]>(this.getServiceUrl("list"), {
      params
    });
  }

  /**
   * 获取回传映射可用的媒体系统转化事件
   */
  fetchPlatformCallbackSystemBehaviorTypeItem(platform: string) {
    return requestClient.get<PlatformCallbackBehaviorTypeItem[]>(
      this.getServiceUrl("system_behavior_type_list"),
      {
        params: {
          platform
        }
      }
    );
  }

  fetchPlatformcallbackUpdate(params: UpdatePlatformCallbackRequest) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }

  /**
   * 回传媒体-新增-广点通获取user_action_set_id
   */
  fetchUserActionSetId(params: ObtainUserActionSetId) {
    return requestClient.post(this.getServiceUrl("tencent_user_action_set"), params);
  }
}

export const platformCallbackApi = new PlatformCallbackApi("/platform/platformcallback");

/**
 * 转化平台
 */
class BehavioraPlatformApi extends BaseApi {
  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  fetchBehavioraPlatformList(params: BehavioraPlatformPageRequest) {
    return requestClient.get<BehavioraPlatformItem[]>(this.getServiceUrl("list"), {
      params
    });
  }

  fetchCreateBehavioraPlatform(params: CreateBehavioraPlatformRequest) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  fetchUpdateBehavioraPlatform(params: UpdateBehavioraPlatformRequest) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const behavioraPlatformApi = new BehavioraPlatformApi("/platform/platformbehaviora");

/**
 * ocpx 任务
 */

class OcpxTaskApi extends BaseApi {
  // 点击记录批量回传
  fetchBatchClickRecordList(params: CallbackClickReordItem) {
    return requestClient.post(this.getServiceUrl("custom_behavior_callback"), params);
  }

  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  // 获取点击记录数据
  fetchClickRecordList(params: ClickReordPageRequest) {
    return requestClient.get(this.getServiceUrl("event_click_list"), { params });
  }

  fetchCreateOcpxTask(params: CreateOcpxTaskRequest) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  /**
   * 获取转化回调记录
   * @param params
   */
  fetchOcpxBehavioracallbackRecordList(params: OcpxBehavioracallbackRecordPageRequest) {
    return requestClient.get(this.getServiceUrl("callback_record_list"), { params });
  }

  // 获取分析数据
  fetchOcpxDataAnalysis(params: ReportAnalysisOcpxRequest) {
    return requestClient.post(this.getServiceUrl("report_analysis_ocpx"), params);
  }

  // 获取统计数据
  fetchOcpxDataStatistics(params: OcpxDataStatisticsRequest) {
    return requestClient.post(this.getServiceUrl("report_ocpx_task"), params);
  }

  // 获取报表可用指标
  fetchOcpxReportMetrics() {
    return requestClient.get<OcpxReportMetricItem[]>(
      this.getServiceUrl("report_metrics")
    );
  }

  fetchOcpxTaskList(params: OpcxTaskPageRequest) {
    return requestClient.get<OcpxTaskItem[]>(this.getServiceUrl("list"), {
      params
    });
  }

  fetchOpcxExportEventClick(params: OcpxExportEventClickRequest) {
    return requestClient.get(this.getServiceUrl("export_event_click"), { params });
  }

  /**
   * 获取转化历史记录
   * @param params
   */
  fetchOxpcBehaviorRecordList(params: OcpxBehavioracallbackRecordPageRequest) {
    return requestClient.get(this.getServiceUrl("behavior_record_list"), { params });
  }

  // 获取回调记录数据
  fetchOxpcCallbackRecordList(params: CallbackClickReordListItem) {
    return requestClient.get(this.getServiceUrl("event_callback_list"), { params });
  }

  /** 回传记录详细信息*/
  fetchOxpcTransmissionRecord(params: SingleRePushRetryBehaviorCallbackType) {
    return requestClient.get(this.getServiceUrl("callback_record_detail"), { params });
  }

  fetchUpdateOcpxTask(params: UpdateOcpxTaskRequest) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }
}

export const ocpxTaskApi = new OcpxTaskApi("/platform/ocpxtask");

/**
 * 点击检测获取
 */
class ClickMonitorApi extends BaseApi {
  fetchGenClickUrl(taskId: string) {
    return requestClient.get<Array<ClickMonitorResponse>>(this.getServiceUrl("gen_click_url"), {
      params: { ocpxTaskId: taskId }
    });
  }

  /**
   * 重推转化回传
   * @param id
   */
  fetchRePushBehaviorCallback(params: SingleRePushRetryBehaviorCallbackType) {
    return requestClient.get(this.getServiceUrl("repush_behavior_callback"), { params });
  }

  /** 回传媒体批量重试*/
  fetchRePushRetryBehaviorCallback(params: RePushRetryBehaviorCallbackType) {
    return requestClient.post(this.getServiceUrl("batch_repush_behavior_callback"), params);
  }

  /**
   * 联调测试
   */
  fetchTestCallback(params: TestCallbackRequest) {
    return requestClient.get(this.getServiceUrl("test_callback"), { params });
  }
}

export const clickMonitorApi = new ClickMonitorApi("/platform/clickmonitor");


/**
 * 事件结算配置
 */


class EventSettlementApi extends BaseApi {

  fetchBatchOptions(params: BatchOptions) {
    return requestClient.post(this.getServiceUrl("batch_options"), params);
  }

  fetchEventSettlementCreate(params: CreateEventSettlementRequest) {
    return requestClient.post(this.getServiceUrl("create"), params);
  }

  fetchEventSettlementList(params: EventSettlementPageRequest) {
    return requestClient.get<EventSettlementItem[]>(this.getServiceUrl("list"), { params });
  }

  fetchEventSettlementUpdate(params: UpdateEventSettlementRequest) {
    return requestClient.post(this.getServiceUrl("update"), params);
  }

}

export const eventSettlementApi = new EventSettlementApi("/platform/event_settlement");
