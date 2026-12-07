import type {
  AttributionCallbackLog,
  AttributionCallbackQuery,
  AttributionCallbackSummary,
  AttributionProjectOption,
  AttributionResultDetail,
  AttributionResultItem,
  AttributionResultQuery,
  AttributionResultSummary,
  AttributionUnmatchedItem,
  AttributionUnmatchedQuery,
  AttributionUnmatchedSummary,
  SdkAppConfigItem,
} from '#/api/models/attribution';
import type { PageResult } from '#/api/models/core';

const PROJECTS: AttributionProjectOption[] = [
  { attributionEnabled: true, id: '2127100000000000001', name: '末班地铁' },
  { attributionEnabled: true, id: '2127100000000000002', name: '旭日剧院' },
  {
    attributionEnabled: false,
    id: '2127100000000000003',
    name: '旧项目（未开通）',
  },
];

const SDK_STRATEGIES: SdkAppConfigItem[] = [
  {
    accessType: 'app',
    attributionConfigId: 'cfg_001',
    attributionConfigName: '7 天点击归因',
    enabledEventIds: [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12',
    ],
    env: 'prod',
    eventConfigItems: [],
    id: 'sdk_strategy_1',
    name: 'APP 生产入口',
    packageName: 'com.terminal.subway',
    projectId: '2127100000000000001',
    projectName: '末班地铁',
    projectType: 'APP',
    sdkEnabled: true,
    sdkKey: 'sk_live_9f2a4d0c7b1e',
    appSecretConfigured: true,
    appSecretUpdatedAt: '2026-12-03 10:24:16',
    trackingLinkItems: [
      {
        name: '巨量-付费监测',
        channel: 'juliang',
        platform: 'bytedance',
        extraParams: [],
        callbackUrl: '',
        remark: '',
      },
      {
        name: '腾讯-注册监测',
        channel: 'tencent',
        platform: 'tencent',
        extraParams: [],
        callbackUrl: '',
        remark: '',
      },
    ],
  },
  {
    accessType: 'mini_program',
    attributionConfigId: 'cfg_002',
    attributionConfigName: '7 天点击 + IP 兜底',
    enabledEventIds: ['1', '2', '3', '4', '5', '6', '7', '8'],
    env: 'test',
    eventConfigItems: [],
    id: 'sdk_strategy_2',
    name: '小程序测试入口',
    packageName: 'wx4f3ca6d4c2407ccc',
    projectId: '2127100000000000001',
    projectName: '末班地铁',
    projectType: '小程序',
    sdkEnabled: true,
    sdkKey: 'sk_test_4c81b6e2a95f',
    appSecretConfigured: true,
    appSecretUpdatedAt: '2026-12-03 09:18:02',
    trackingLinkItems: [
      {
        name: '测试环境监测链接',
        channel: 'test',
        platform: 'vivo',
        extraParams: [],
        callbackUrl: '',
        remark: '',
      },
    ],
  },
  {
    accessType: 'landing_page',
    attributionConfigId: 'cfg_003',
    attributionConfigName: '30 天点击归因',
    enabledEventIds: ['1', '2', '3', '4', '5'],
    env: 'prod',
    eventConfigItems: [],
    id: 'sdk_strategy_3',
    name: '落地页生产入口',
    packageName: 'pages/smallTheater',
    projectId: '2127100000000000001',
    projectName: '末班地铁',
    projectType: '落地页',
    sdkEnabled: false,
    sdkKey: 'sk_live_1a3d8c5e0b7f',
    appSecretConfigured: false,
    appSecretUpdatedAt: null,
    trackingLinkItems: [
      {
        name: '落地页-JS SDK',
        channel: 'web',
        platform: 'bytedance',
        extraParams: [],
        callbackUrl: '',
        remark: '',
      },
      {
        name: '备用回传',
        channel: 'backup',
        platform: 'vivo',
        extraParams: [],
        callbackUrl: '',
        remark: '',
      },
      {
        name: '短剧落地页',
        channel: 'drama',
        platform: 'tencent',
        extraParams: [],
        callbackUrl: '',
        remark: '',
      },
    ],
  },
];

const RESULTS: AttributionResultItem[] = [
  {
    adgroupId: '1836283940281740912',
    attributionModel: 'LAST_CLICK',
    callbackStatus: 1,
    campaignId: '1836283940281740001',
    clickId: 'clk_9f2a4d0c',
    confidence: 0.98,
    configName: '7 天点击归因',
    configVersion: 'v3',
    creativeId: 'cr_8721',
    eventId: '1928374655647382910',
    eventName: '付费成功',
    eventTime: '2026-12-03 10:42:18',
    eventType: 'PAY',
    eventValue: 68,
    matchDeviceId: 'click_id',
    matchType: 'ID_MATCH',
    materialId: 'mt_53ab',
    projectId: '2127100000000000001',
    promotionId: '1836283940281740501',
  },
  {
    adgroupId: '1836283940281740913',
    attributionModel: 'LAST_CLICK',
    callbackStatus: 0,
    campaignId: '1836283940281740002',
    clickId: 'clk_4c81b6e2',
    confidence: 0.91,
    configName: '7 天点击归因',
    configVersion: 'v3',
    creativeId: 'cr_8722',
    eventId: '1928374655647382911',
    eventName: '付费成功',
    eventTime: '2026-12-03 10:38:04',
    eventType: 'PAY',
    eventValue: 128,
    matchDeviceId: 'ip',
    matchType: 'IP_MATCH',
    materialId: 'mt_53ac',
    projectId: '2127100000000000001',
    promotionId: '1836283940281740502',
  },
  {
    adgroupId: '1836283940281740914',
    attributionModel: 'FIRST_CLICK',
    callbackStatus: 1,
    campaignId: '1836283940281740003',
    clickId: 'clk_1a3d8c5e',
    confidence: 0.87,
    configName: '7 天点击 + IP 兜底',
    configVersion: 'v2',
    creativeId: 'cr_8723',
    eventId: '1928374655647382912',
    eventName: '注册',
    eventTime: '2026-12-03 10:31:27',
    eventType: 'REGISTER',
    eventValue: 6,
    matchDeviceId: 'device_id',
    matchType: 'ID_MATCH',
    materialId: 'mt_53ad',
    projectId: '2127100000000000001',
    promotionId: '1836283940281740503',
  },
  {
    adgroupId: null,
    attributionModel: 'LAST_CLICK',
    callbackStatus: 2,
    campaignId: null,
    clickId: 'clk_7e1f90aa',
    confidence: 0.73,
    configName: '旧版点击归因',
    configVersion: null,
    creativeId: null,
    eventId: '1928374655647382913',
    eventName: '付费成功',
    eventTime: '2026-12-03 10:22:51',
    eventType: 'PAY',
    eventValue: 30,
    matchDeviceId: 'ip',
    matchType: 'IP_MATCH',
    materialId: null,
    projectId: '2127100000000000001',
    promotionId: null,
  },
  {
    adgroupId: '1836283940281740916',
    attributionModel: 'TIME_DECAY',
    callbackStatus: 1,
    campaignId: '1836283940281740005',
    clickId: 'clk_8b2c44d1',
    confidence: 0.96,
    configName: '7 天点击归因',
    configVersion: 'v3',
    creativeId: 'cr_8725',
    eventId: '1928374655647382914',
    eventName: '付费成功',
    eventTime: '2026-12-03 10:11:09',
    eventType: 'PAY',
    eventValue: 198,
    matchDeviceId: 'oaid',
    matchType: 'ID_MATCH',
    materialId: 'mt_53af',
    projectId: '2127100000000000001',
    promotionId: '1836283940281740505',
  },
];

const UNMATCHED: AttributionUnmatchedItem[] = [
  {
    candidateCount: 0,
    deviceMasked: 'a3f9***8c21',
    eventId: '1928374655647383910',
    eventName: '付费成功',
    eventTime: '2026-12-03 10:41:22',
    projectId: '2127100000000000001',
    reason: 'NO_CLICK',
  },
  {
    candidateCount: 1,
    deviceMasked: '7b2c***91de',
    eventId: '1928374655647383911',
    eventName: '注册',
    eventTime: '2026-12-03 10:37:19',
    projectId: '2127100000000000001',
    reason: 'OUT_OF_WINDOW',
  },
  {
    candidateCount: 3,
    deviceMasked: '9d1e***04aa',
    eventId: '1928374655647383912',
    eventName: '付费成功',
    eventTime: '2026-12-03 10:29:06',
    projectId: '2127100000000000001',
    reason: 'MULTI_CANDIDATE',
  },
  {
    candidateCount: 0,
    deviceMasked: null,
    eventId: '1928374655647383913',
    eventName: '次日留存',
    eventTime: '2026-12-03 10:16:44',
    projectId: '2127100000000000001',
    reason: 'ID_MISSING',
  },
  {
    candidateCount: 0,
    deviceMasked: '52bc***9f01',
    eventId: '1928374655647383914',
    eventName: '付费成功',
    eventTime: '2026-12-03 09:58:02',
    projectId: '2127100000000000001',
    reason: 'INVALID',
  },
  {
    candidateCount: 1,
    deviceMasked: 'e8f4***1b20',
    eventId: '1928374655647383915',
    eventName: '注册',
    eventTime: '2026-12-03 09:42:37',
    projectId: '2127100000000000001',
    reason: 'LATE_DROPPED',
  },
];

const CALLBACKS: AttributionCallbackLog[] = [
  {
    callbackTime: '2026-12-03 10:42:20',
    code: 0,
    eventId: '1928374655647382910',
    eventName: '付费成功',
    httpStatus: 200,
    id: 'cb_1',
    maxRetry: 0,
    message: 'success',
    nextRetryTime: null,
    platform: '巨量引擎',
    requestId: 'req_9f2a',
    retryCount: 0,
    status: 1,
  },
  {
    callbackTime: '2026-12-03 10:39:11',
    code: 10_021,
    eventId: '1928374655647382911',
    eventName: '付费成功',
    httpStatus: 500,
    id: 'cb_2',
    maxRetry: 0,
    message: 'timeout',
    nextRetryTime: null,
    platform: '巨量引擎',
    requestId: 'req_4c81',
    retryCount: 0,
    status: 2,
  },
  {
    callbackTime: '2026-12-03 10:32:04',
    code: 0,
    eventId: '1928374655647382912',
    eventName: '注册',
    httpStatus: 200,
    id: 'cb_3',
    maxRetry: 0,
    message: 'ok',
    nextRetryTime: null,
    platform: '腾讯广告',
    requestId: 'req_1a3d',
    retryCount: 0,
    status: 1,
  },
  {
    callbackTime: '2026-12-03 10:24:18',
    code: 10_021,
    eventId: '1928374655647382913',
    eventName: '付费成功',
    httpStatus: 500,
    id: 'cb_4',
    maxRetry: 0,
    message: 'invalid signature',
    nextRetryTime: null,
    platform: '腾讯广告',
    requestId: 'req_7e1f',
    retryCount: 0,
    status: 2,
  },
  {
    callbackTime: '2026-12-03 10:17:40',
    code: 0,
    eventId: '1928374655647382914',
    eventName: '注册',
    httpStatus: 200,
    id: 'cb_5',
    maxRetry: 0,
    message: 'success',
    nextRetryTime: null,
    platform: 'vivo',
    requestId: 'req_8b2c',
    retryCount: 0,
    status: 1,
  },
  {
    callbackTime: '2026-12-03 10:09:52',
    code: null,
    eventId: '1928374655647382916',
    eventName: '付费成功',
    httpStatus: null,
    id: 'cb_6',
    maxRetry: 0,
    message: 'waiting',
    nextRetryTime: null,
    platform: 'OPPO',
    requestId: null,
    retryCount: 0,
    status: 0,
  },
];

function delay<T>(value: T, ms = 120): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function pageOf<T>(items: T[], page = 1, pageSize = 20): PageResult<T> {
  const current = Math.max(1, page || 1);
  const size = Math.max(1, pageSize || 20);
  const start = (current - 1) * size;
  return {
    items: items.slice(start, start + size),
    page: current,
    pageCount: Math.max(1, Math.ceil(items.length / size)),
    pageSize: size,
    total: items.length,
  };
}

function timeInRange(value: string, start?: string, end?: string) {
  if (start && value < start) return false;
  if (end && value > end) return false;
  return true;
}

export const attributionMockApi = {
  fetchCallbackLogs(params: AttributionCallbackQuery) {
    const keyword = params.eventName?.trim();
    const rows = CALLBACKS.filter(
      (item) =>
        item.eventId &&
        (!params.status || item.status === params.status) &&
        (!params.platform || item.platform === params.platform) &&
        (!keyword || item.eventName.includes(keyword)) &&
        timeInRange(item.callbackTime, params.startTime, params.endTime),
    );
    return delay(pageOf(rows, params.page, params.pageSize));
  },

  fetchCallbackSummary(params: AttributionCallbackQuery) {
    const keyword = params.eventName?.trim();
    const rows = CALLBACKS.filter(
      (item) =>
        (!params.platform || item.platform === params.platform) &&
        (!keyword || item.eventName.includes(keyword)) &&
        timeInRange(item.callbackTime, params.startTime, params.endTime),
    );
    const summary: AttributionCallbackSummary = {
      expired: rows.filter((item) => item.status === 3).length,
      failed: rows.filter((item) => item.status === 2).length,
      outOfWindow: rows.filter((item) => item.status === 3).length,
      pending: rows.filter((item) => item.status === 0).length,
      success: rows.filter((item) => item.status === 1).length,
      successRate:
        rows.length > 0
          ? rows.filter((item) => item.status === 1).length / rows.length
          : 0,
      total: rows.length,
    };
    return delay(summary);
  },

  fetchProjectOptions() {
    return delay(PROJECTS.filter((item) => item.attributionEnabled));
  },

  fetchSdkStrategies(projectId: string) {
    return delay(SDK_STRATEGIES.filter((item) => item.projectId === projectId));
  },

  fetchResultDetail(eventId: string) {
    const event = RESULTS.find((item) => item.eventId === eventId);
    if (!event) {
      return Promise.reject(new Error('归因结果不存在'));
    }
    const detail: AttributionResultDetail = {
      callbackLogs: CALLBACKS.filter((item) => item.eventId === eventId),
      click: event.clickId
        ? {
            adgroupId: event.adgroupId,
            campaignId: event.campaignId,
            clickId: event.clickId,
            clickTime: event.eventTime,
            creativeId: event.creativeId,
            materialId: event.materialId,
            promotionId: event.promotionId,
          }
        : null,
      config: {
        callbackWindow: 30,
        clickWindow: 7,
        configId: 'cfg_001',
        configName: event.configName,
        configVersion: event.configVersion,
        ipWindow: 1,
        model: event.attributionModel,
      },
      event,
      matchTrace: {
        candidateCount: 2,
        confidence: event.confidence,
        matchDeviceId: event.matchDeviceId,
        matchType: event.matchType,
        matchedClickId: event.clickId,
        reason: null,
      },
    };
    return delay(detail);
  },

  fetchResultList(params: AttributionResultQuery) {
    const keyword = params.eventName?.trim();
    const rows = RESULTS.filter(
      (item) =>
        item.projectId === params.projectId &&
        (!keyword || item.eventName.includes(keyword)) &&
        (!params.campaignId || item.campaignId === params.campaignId) &&
        (!params.adgroupId || item.adgroupId === params.adgroupId) &&
        (!params.materialId || item.materialId === params.materialId) &&
        (!params.attributionModel ||
          item.attributionModel === params.attributionModel) &&
        (params.callbackStatus === undefined ||
          item.callbackStatus === params.callbackStatus) &&
        timeInRange(item.eventTime, params.startTime, params.endTime),
    );
    return delay(pageOf(rows, params.page, params.pageSize));
  },

  fetchResultSummary(params: AttributionResultQuery) {
    const rows = RESULTS.filter((item) => item.projectId === params.projectId);
    const attributed = rows.length;
    const eventValue = rows.reduce(
      (sum, item) => sum + (item.eventValue ?? 0),
      0,
    );
    const success = rows.filter((item) => item.callbackStatus === 1).length;
    const summary: AttributionResultSummary = {
      attributedCount: attributed,
      callbackSuccessCount: success,
      callbackSuccessRate: rows.length > 0 ? (success / rows.length) * 100 : 0,
      eventCount: attributed,
      eventValue,
      matchRate: rows.length > 0 ? 100 : 0,
      unmatchedCount: 0,
    };
    return delay(summary);
  },

  fetchUnmatchedList(params: AttributionUnmatchedQuery) {
    const keyword = params.eventName?.trim();
    const rows = UNMATCHED.filter(
      (item) =>
        item.projectId === params.projectId &&
        (!keyword || item.eventName.includes(keyword)) &&
        timeInRange(item.eventTime, params.startTime, params.endTime),
    );
    return delay(pageOf(rows, params.page, params.pageSize));
  },

  fetchUnmatchedSummary(params: AttributionUnmatchedQuery) {
    const rows = UNMATCHED.filter(
      (item) => item.projectId === params.projectId,
    );
    const reasonCounts: Record<string, number> = {};
    rows.forEach((item) => {
      reasonCounts[item.reason] = (reasonCounts[item.reason] ?? 0) + 1;
    });
    const summary: AttributionUnmatchedSummary = {
      reasonCounts,
      total: rows.length,
    };
    return delay(summary);
  },
};
