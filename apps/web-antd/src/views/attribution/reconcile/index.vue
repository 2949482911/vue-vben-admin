<script lang="ts" setup name="AttributionReconcile">
import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AdReportResponse,
  ReportFilter,
} from '#/api/models/marketing';

import { computed, nextTick, ref, watch } from 'vue';

import { Page } from '@vben/common-ui';

import {
  Button,
  Card,
  Empty,
  Input,
  message,
  RangePicker,
  Select,
  Spin,
  Tag,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { reportApi } from '#/api/core/marketing';
import { attributionReconcileApi } from '#/api/core/attribution_reconcile';
import AppFilterCard from '#/components/app-filter-card/AppFilterCard.vue';
import AppPageHeader from '#/components/app-page-header/AppPageHeader.vue';

import { useAttributionProject } from '../composables/useAttributionProject';

type RawRow = Record<string, any>;

interface ReconcileItem {
  callbackSuccessCount: number;
  clickDiff: null | number;
  clickDiffRate: null | number;
  diffReasons: string[];
  eventCount: number;
  matchedCount: number;
  mediaClick: number;
  mediaCost: null | number;
  mediaShow: number;
  ourClick: number;
  ourExposure: number;
  platform: string;
  platformAccountId: string;
  showDiff: null | number;
  showDiffRate: null | number;
  statDate: string;
  unmatchedCount: number;
}

interface ReconcileSummary {
  callbackSuccessCount: number;
  clickDiffRate: null | number;
  eventCount: number;
  matchedCount: number;
  mediaClick: number;
  mediaCost: null | number;
  mediaShow: number;
  message: string;
  ourClick: number;
  ourExposure: number;
  showDiffRate: null | number;
  unmatchedCount: number;
}

interface ReconcileResponse {
  items: ReconcileItem[];
  summary: ReconcileSummary;
}

type ReconcileGridRow = ReconcileItem & { _rowKey: string };

const RECONCILE_MESSAGE =
  '实时对账完成：基于广告效果数据内置指标（媒体自报 vs 我方点击/曝光/归因/回传）';

const QUERY_METRIC_IDS = [
  '1993516807905984514',
  '1993522509600899074',
  '1993522892616351745',
  '2200000000000000101',
  '2200000000000000102',
  '2200000000000000103',
  '2200000000000000104',
  '2200000000000000105',
  '2200000000000000106',
  '2200000000000000107',
  '2200000000000000108',
  '2200000000000000001',
  '2200000000000000004',
];

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const PLATFORM_OPTIONS = [
  { label: 'Vivo', value: 'vivo' },
  { label: 'OPPO', value: 'oppo' },
  { label: '腾讯广告', value: 'tencent' },
  { label: '巨量引擎', value: 'bytedance' },
];

const PLATFORM_LABELS: Record<string, string> = {
  bytedance: '巨量引擎',
  oppo: 'OPPO',
  tencent: '腾讯广告',
  vivo: 'Vivo',
};

const DIFF_LEGEND = [
  {
    desc: '媒体点击未到链 / 点击丢失：媒体自报点击大于我方点击指标。',
    label: '媒体点击未到链 / 点击丢失',
    tone: 'warn',
  },
  {
    desc: '我方点击多于媒体自报：去重规则或统计口径不同（仅媒体有点击时对比）。',
    label: '我方点击多于媒体自报（去重/口径）',
    tone: 'purple',
  },
  {
    desc: '曝光未全量采集或曝光去重差异：媒体自报曝光大于我方曝光指标。',
    label: '曝光采集 / 去重差异',
    tone: 'blue',
  },
  {
    desc: '我方曝光多于媒体自报：去重或回传窗口差异（仅媒体有曝光时对比）。',
    label: '我方曝光多于媒体自报（窗口/去重）',
    tone: 'cyan',
  },
  {
    desc: '事件未匹配：身份未命中或超出归因窗口，未进入有效归因结果。',
    label: '事件未匹配（身份/窗口）',
    tone: 'orange',
  },
  {
    desc: '回传待处理 / 失败 / 扣量：已归因数量大于回传成功数量。',
    label: '回传待处理 / 失败 / 扣量',
    tone: 'red',
  },
  {
    desc: '未命中以上差异条件时展示。',
    label: '无明显差异',
    tone: 'green',
  },
];

const dateRange = ref<[string, string]>([
  dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
  dayjs().format('YYYY-MM-DD'),
]);
const platforms = ref<string[]>([]);
const platformAccountId = ref('');
const loading = ref(false);
const exportLoading = ref(false);
const queried = ref(false);
const response = ref<ReconcileResponse | null>(null);

const summary = computed<ReconcileSummary>(
  () =>
    response.value?.summary || {
      callbackSuccessCount: 0,
      clickDiffRate: null,
      eventCount: 0,
      matchedCount: 0,
      mediaClick: 0,
      mediaCost: null,
      mediaShow: 0,
      message: RECONCILE_MESSAGE,
      ourClick: 0,
      ourExposure: 0,
      showDiffRate: null,
      unmatchedCount: 0,
    },
);
const items = computed<ReconcileItem[]>(() => response.value?.items || []);
const gridRows = computed<ReconcileGridRow[]>(() =>
  items.value.map((item, index) => ({
    ...item,
    _rowKey: `${item.statDate ?? ''}-${item.platform ?? ''}-${item.platformAccountId ?? ''}-${index}`,
  })),
);
const pages = ref({ currentPage: 1, pageSize: 20 });
const totalPages = computed(() =>
  Math.max(1, Math.ceil(items.value.length / pages.value.pageSize)),
);
const emptyMessage = computed(() => {
  if (!projectId.value) return '请先选择项目';
  if (!queried.value) return '请选择日期范围等条件后点击查询';
  return '所选条件下暂无可对账数据，请确认项目已绑定媒体账户且日期范围内有数据回流';
});

function formatMoney(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num)
    ? `¥${num.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`
    : String(value);
}

function formatCount(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : String(value);
}

function formatSigned(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  if (num === 0) return '0';
  return `${num > 0 ? '+' : ''}${num.toLocaleString('zh-CN')}`;
}

function formatRate(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? `${num.toFixed(2)}%` : String(value);
}

function platformLabel(value?: null | string) {
  if (!value) return '—';
  return PLATFORM_LABELS[String(value).toLowerCase()] || value;
}

function diffClass(value: unknown) {
  if (value === null || value === undefined || value === '') return 'diff-zero';
  const num = Number(value);
  if (!Number.isFinite(num) || num === 0) return 'diff-zero';
  return num > 0 ? 'diff-warn' : 'diff-info';
}

function reasonColor(reason: string) {
  if (reason.includes('无明显差异')) return 'green';
  if (reason.includes('回传')) return 'red';
  if (reason.includes('未匹配')) return 'orange';
  if (reason.includes('我方点击多于')) return 'purple';
  if (reason.includes('点击')) return 'gold';
  if (reason.includes('我方曝光多于')) return 'cyan';
  if (reason.includes('曝光')) return 'blue';
  return 'default';
}

function rowReasons(row: ReconcileItem) {
  return row.diffReasons?.length ? row.diffReasons : ['无明显差异'];
}

function metricValue(row: RawRow | undefined | null, key: string) {
  if (!row) return undefined;
  if (key in row) return row[key];
  const lowerKey = key.toLowerCase();
  const matched = Object.keys(row).find(
    (itemKey) => itemKey.toLowerCase() === lowerKey,
  );
  return matched ? row[matched] : undefined;
}

function toNullableNumber(value: unknown): null | number {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function toNumber(value: unknown) {
  return toNullableNumber(value) ?? 0;
}

function toText(value: unknown) {
  return value === null || value === undefined ? '' : String(value);
}

function diffRate(media: number, ours: number): null | number {
  if (media <= 0) return null;
  return Number((((media - ours) * 100) / media).toFixed(4));
}

function buildDiffReasons(item: ReconcileItem) {
  const reasons: string[] = [];
  if (item.mediaClick > item.ourClick) {
    reasons.push(
      `媒体点击未到链/点击丢失（差 ${item.mediaClick - item.ourClick}）`,
    );
  } else if (item.ourClick > item.mediaClick && item.mediaClick > 0) {
    reasons.push('我方点击多于媒体自报（去重/统计口径差异）');
  }
  if (item.mediaShow > item.ourExposure && item.ourExposure > 0) {
    reasons.push(
      `曝光未全量采集或曝光去重差异（差 ${item.mediaShow - item.ourExposure}）`,
    );
  }
  if (item.ourExposure > item.mediaShow && item.mediaShow > 0) {
    reasons.push('我方曝光多于媒体自报（去重/回传窗口差异）');
  }
  if (item.unmatchedCount > 0) {
    reasons.push(
      `事件未匹配 ${item.unmatchedCount} 条（身份/窗口未命中）`,
    );
  }
  if (item.matchedCount > item.callbackSuccessCount) {
    reasons.push(
      `回传待处理/失败/扣量（已归因 ${item.matchedCount}，成功 ${item.callbackSuccessCount}）`,
    );
  }
  if (!reasons.length) {
    reasons.push('无明显差异');
  }
  return reasons;
}

function mapItem(raw: RawRow): ReconcileItem {
  const item: ReconcileItem = {
    callbackSuccessCount: toNumber(
      metricValue(raw, 'attr_callback_success_count'),
    ),
    clickDiff: toNullableNumber(metricValue(raw, 'attr_click_diff')),
    clickDiffRate: toNullableNumber(metricValue(raw, 'attr_click_diff_rate')),
    diffReasons: [],
    eventCount: toNumber(metricValue(raw, 'attr_event_count')),
    matchedCount: toNumber(metricValue(raw, 'attr_conversion_count')),
    mediaClick: toNumber(metricValue(raw, 'AdClick')),
    mediaCost: toNullableNumber(metricValue(raw, 'AdCost')),
    mediaShow: toNumber(metricValue(raw, 'AdShow')),
    ourClick: toNumber(metricValue(raw, 'attr_our_click_count')),
    ourExposure: toNumber(metricValue(raw, 'attr_our_exposure_count')),
    platform: toText(metricValue(raw, 'platform')),
    platformAccountId: toText(metricValue(raw, 'platform_account_id')),
    showDiff: toNullableNumber(metricValue(raw, 'attr_exposure_diff')),
    showDiffRate: toNullableNumber(
      metricValue(raw, 'attr_exposure_diff_rate'),
    ),
    statDate: toText(metricValue(raw, 'day')),
    unmatchedCount: toNumber(metricValue(raw, 'attr_unmatched_count')),
  };
  item.diffReasons = buildDiffReasons(item);
  return item;
}

function sumItems(
  rows: ReconcileItem[],
  getter: (item: ReconcileItem) => null | number,
) {
  return rows.reduce((total, item) => total + (getter(item) ?? 0), 0);
}

function mapSummary(raw: RawRow | undefined, rows: ReconcileItem[]): ReconcileSummary {
  const mediaShow = toNullableNumber(metricValue(raw, 'AdShow'));
  const ourExposure = toNullableNumber(
    metricValue(raw, 'attr_our_exposure_count'),
  );
  const mediaClick = toNullableNumber(metricValue(raw, 'AdClick'));
  const ourClick = toNullableNumber(metricValue(raw, 'attr_our_click_count'));
  const resolvedMediaShow = mediaShow ?? sumItems(rows, (item) => item.mediaShow);
  const resolvedOurExposure =
    ourExposure ?? sumItems(rows, (item) => item.ourExposure);
  const resolvedMediaClick =
    mediaClick ?? sumItems(rows, (item) => item.mediaClick);
  const resolvedOurClick = ourClick ?? sumItems(rows, (item) => item.ourClick);
  return {
    callbackSuccessCount:
      toNullableNumber(metricValue(raw, 'attr_callback_success_count')) ??
      sumItems(rows, (item) => item.callbackSuccessCount),
    clickDiffRate:
      toNullableNumber(metricValue(raw, 'attr_click_diff_rate')) ??
      diffRate(resolvedMediaClick, resolvedOurClick),
    eventCount:
      toNullableNumber(metricValue(raw, 'attr_event_count')) ??
      sumItems(rows, (item) => item.eventCount),
    matchedCount:
      toNullableNumber(metricValue(raw, 'attr_conversion_count')) ??
      sumItems(rows, (item) => item.matchedCount),
    mediaClick: resolvedMediaClick,
    mediaCost:
      toNullableNumber(metricValue(raw, 'AdCost')) ??
      sumItems(rows, (item) => item.mediaCost),
    mediaShow: resolvedMediaShow,
    message: RECONCILE_MESSAGE,
    ourClick: resolvedOurClick,
    ourExposure: resolvedOurExposure,
    showDiffRate:
      toNullableNumber(metricValue(raw, 'attr_exposure_diff_rate')) ??
      diffRate(resolvedMediaShow, resolvedOurExposure),
    unmatchedCount:
      toNullableNumber(metricValue(raw, 'attr_unmatched_count')) ??
      sumItems(rows, (item) => item.unmatchedCount),
  };
}

function mapResponse(res: AdReportResponse): ReconcileResponse {
  const rows = (res.items || []).map((raw) => mapItem(raw));
  return {
    items: rows,
    summary: mapSummary(res.summary?.[0], rows),
  };
}

const gridOptions: VxeGridProps<ReconcileGridRow> = {
  border: true,
  columnConfig: { resizable: true },
  data: [],
  height: 'auto',
  keepSource: true,
  pagerConfig: {
    currentPage: 1,
    enabled: true,
    pageSize: 20,
    pageSizes: [20, 50, 100],
    total: 0,
  },
  rowConfig: { isHover: true, keyField: '_rowKey' },
  showOverflow: false,
  stripe: true,
  columns: [
    {
      field: 'statDate',
      fixed: 'left',
      slots: { default: 'date' },
      title: '日期',
      width: 104,
    },
    {
      field: 'platform',
      fixed: 'left',
      slots: { default: 'platform' },
      title: '平台',
      width: 96,
    },
    {
      field: 'platformAccountId',
      fixed: 'left',
      slots: { default: 'account' },
      title: '账户',
      width: 160,
    },
    {
      align: 'right',
      field: 'mediaCost',
      headerAlign: 'right',
      slots: { default: 'money' },
      title: '媒体消耗',
      width: 120,
    },
    {
      align: 'right',
      field: 'mediaShow',
      headerAlign: 'right',
      slots: { default: 'mediaShow' },
      title: '媒体曝光',
      width: 96,
    },
    {
      align: 'right',
      field: 'ourExposure',
      headerAlign: 'right',
      slots: { default: 'ourExposure' },
      title: '我方曝光',
      width: 96,
    },
    {
      align: 'right',
      field: 'showDiff',
      headerAlign: 'right',
      slots: { default: 'showDiff' },
      title: '曝光差异 / 差异率',
      width: 128,
    },
    {
      align: 'right',
      field: 'mediaClick',
      headerAlign: 'right',
      slots: { default: 'mediaClick' },
      title: '媒体点击',
      width: 96,
    },
    {
      align: 'right',
      field: 'ourClick',
      headerAlign: 'right',
      slots: { default: 'ourClick' },
      title: '我方点击',
      width: 96,
    },
    {
      align: 'right',
      field: 'clickDiff',
      headerAlign: 'right',
      slots: { default: 'clickDiff' },
      title: '点击差异 / 差异率',
      width: 128,
    },
    {
      align: 'right',
      field: 'eventCount',
      headerAlign: 'right',
      slots: { default: 'eventCount' },
      title: '事件数',
      width: 88,
    },
    {
      align: 'right',
      field: 'matchedCount',
      headerAlign: 'right',
      slots: { default: 'matchedCount' },
      title: '匹配',
      width: 84,
    },
    {
      align: 'right',
      field: 'unmatchedCount',
      headerAlign: 'right',
      slots: { default: 'unmatchedCount' },
      title: '未匹配',
      width: 84,
    },
    {
      align: 'right',
      field: 'callbackSuccessCount',
      headerAlign: 'right',
      slots: { default: 'callbackSuccessCount' },
      title: '回传成功',
      width: 96,
    },
    {
      field: 'diffReasons',
      showOverflow: false,
      slots: { default: 'reasons' },
      title: '差异原因',
      width: 320,
    },
  ],
};

function refreshGridData() {
  const { currentPage, pageSize } = pages.value;
  const allRows = gridRows.value;
  gridApi.setGridOptions({
    data: allRows.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    ),
    pagerConfig: {
      currentPage,
      pageSize,
      pageSizes: [20, 50, 100],
      total: allRows.length,
    },
  });
}

async function syncGridData(resetPage = true) {
  if (resetPage) {
    pages.value.currentPage = 1;
  }
  await nextTick();
  refreshGridData();
  gridApi.grid?.recalculate();
}

const gridEvents = {
  pageChange({
    currentPage,
    pageSize,
  }: {
    currentPage: number;
    pageSize: number;
  }) {
    const pageSizeChanged = pages.value.pageSize !== pageSize;
    pages.value.pageSize = pageSize;
    pages.value.currentPage = pageSizeChanged ? 1 : currentPage;
    refreshGridData();
  },
};

const [Grid, gridApi] = useVbenVxeGrid({
  gridEvents,
  gridOptions,
});

async function runQuery() {
  if (loading.value) return;
  if (!projectId.value) {
    message.warning('请先选择项目');
    return;
  }
  if (!dateRange.value || !dateRange.value[0] || !dateRange.value[1]) {
    message.warning('请选择日期范围');
    return;
  }
  if (dateRange.value[0] > dateRange.value[1]) {
    message.warning('开始日期不能晚于结束日期');
    return;
  }
  loading.value = true;
  try {
    const filters: ReportFilter[] = [
      { field: 'projectId', operator: 1, values: [projectId.value] },
    ];
    if (platforms.value.length) {
      filters.push({
        field: 'platform',
        operator: 1,
        values: [...platforms.value],
      });
    }
    const account = platformAccountId.value.trim();
    if (account) {
      filters.push({
        field: 'platform_account_id',
        operator: 1,
        values: [account],
      });
    }
    const result = await reportApi.fetchAdReport({
      dateTimeRange: [dateRange.value[0], dateRange.value[1]],
      decimalPoint: 4,
      dims: ['day', 'platform', 'platform_account_id'],
      filters,
      needCname: false,
      queryMetric: [...QUERY_METRIC_IDS],
    });
    const mapped = mapResponse(result);
    response.value = mapped;
    queried.value = true;
    if (mapped.items.length) {
      await syncGridData(true);
    } else {
      pages.value.currentPage = 1;
    }
  } catch {
    response.value = null;
    pages.value.currentPage = 1;
    queried.value = true;
  } finally {
    loading.value = false;
  }
}

function resetFilters() {
  dateRange.value = [
    dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
    dayjs().format('YYYY-MM-DD'),
  ];
  platforms.value = [];
  platformAccountId.value = '';
  void runQuery();
}

async function onExportClick() {
  if (exportLoading.value) return;
  if (!projectId.value) {
    message.warning('请先选择项目');
    return;
  }
  if (!dateRange.value || !dateRange.value[0] || !dateRange.value[1]) {
    message.warning('请选择日期范围');
    return;
  }
  if (dateRange.value[0] > dateRange.value[1]) {
    message.warning('开始日期不能晚于结束日期');
    return;
  }
  if (platforms.value.length > 1) {
    message.warning('导出接口当前仅支持单个平台筛选，请只选择一个平台或清空平台后重试');
    return;
  }
  exportLoading.value = true;
  try {
    const result = await attributionReconcileApi.exportReconcile({
      dateTimeRange: [dateRange.value[0], dateRange.value[1]],
      platform: platforms.value[0] || undefined,
      platformAccountId: platformAccountId.value.trim() || undefined,
      projectId: projectId.value,
    });
    const downloadCenterId = result?.downloadCenterId
      ? `，下载中心 ID：${result.downloadCenterId}`
      : '';
    if (Number(result?.taskState) === 3) {
      message.error(
        `导出任务提交失败${result?.message ? `：${result.message}` : ''}`,
      );
      return;
    }
    message.success(`导出任务已提交，请前往下载中心查看（Excel）${downloadCenterId}`);
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    exportLoading.value = false;
  }
}

watch(
  projectId,
  (pid) => {
    response.value = null;
    queried.value = false;
    pages.value.currentPage = 1;
    if (pid) {
      void runQuery();
    }
  },
  { immediate: true },
);

void loadProjectOptions();
</script>

<template>
  <Page auto-content-height content-class="p-5">
    <div class="reconcile-page">
      <AppPageHeader
        description="复用广告效果数据内置指标实时对比媒体自报消耗 / 点击 / 曝光与我方点击 / 曝光 / 归因事件 / 回传结果；不维护独立对账接口、不对账事实表与日快照。"
        title="媒体对账"
      >
        <template #actions>
        </template>
      </AppPageHeader>

      <AppFilterCard>
        <div class="filter-row">
          <Select
            v-model:value="projectId"
            :options="projectSelectOptions"
            class="project-select"
            option-filter-prop="label"
            placeholder="选择项目"
            show-search
          />
          <RangePicker
            v-model:value="dateRange"
            :allow-clear="false"
            class="date-range"
            value-format="YYYY-MM-DD"
          />
          <Select
            v-model:value="platforms"
            :options="PLATFORM_OPTIONS"
            allow-clear
            class="platform-select"
            mode="multiple"
            max-tag-count="responsive"
            option-filter-prop="label"
            placeholder="全部平台（可多选/搜索）"
            show-search
          />
          <Input
            v-model:value="platformAccountId"
            allow-clear
            class="account-input"
            placeholder="媒体账户 ID（选填）"
            @press-enter="runQuery"
          />
          <Button :loading="loading" type="primary" @click="runQuery">查询</Button>
          <Button @click="resetFilters">重置</Button>
          <Button :loading="exportLoading" @click="onExportClick">
            导出对账（Excel）
          </Button>
        </div>
      </AppFilterCard>

      <Spin :spinning="loading">
        <div v-if="items.length > 0" class="result-body">
          <div class="summary-banner info">
            <strong>对账口径</strong>
            <span>{{ summary.message }}</span>
          </div>

          <div class="summary-grid">
            <div class="summary-card cost">
              <span class="card-label">媒体消耗</span>
              <strong>{{ formatMoney(summary.mediaCost) }}</strong>
              <small>媒体自报消耗汇总</small>
            </div>
            <div class="summary-card click">
              <span class="card-label">点击对比（媒体 vs 我方）</span>
              <strong>{{ formatCount(summary.mediaClick) }} vs {{ formatCount(summary.ourClick) }}</strong>
              <small>点击差异率 {{ formatRate(summary.clickDiffRate) }}</small>
            </div>
            <div class="summary-card exposure">
              <span class="card-label">曝光对比（媒体 vs 我方）</span>
              <strong>{{ formatCount(summary.mediaShow) }} vs {{ formatCount(summary.ourExposure) }}</strong>
              <small>曝光差异率 {{ formatRate(summary.showDiffRate) }}</small>
            </div>
            <div class="summary-card event">
              <span class="card-label">归因事件 / 匹配 / 未匹配</span>
              <strong>{{ formatCount(summary.eventCount) }}</strong>
              <small>
                匹配 {{ formatCount(summary.matchedCount) }} · 未匹配
                {{ formatCount(summary.unmatchedCount) }}
              </small>
            </div>
            <div class="summary-card callback">
              <span class="card-label">回传成功</span>
              <strong>{{ formatCount(summary.callbackSuccessCount) }}</strong>
              <small>已归因 {{ formatCount(summary.matchedCount) }}，差值见回传待处理/失败/扣量</small>
            </div>
          </div>

          <Card :bordered="false" class="table-card">
            <div class="table-head">
              <div>
                <strong>对账明细</strong>
                <span>
                  按 日期 + 平台 + 账户 聚合，共 {{ items.length }} 条记录，当前第
                  {{ pages.currentPage }} / {{ totalPages }} 页
                </span>
              </div>
              <div class="table-tip">
                差异值口径：媒体自报 − 我方采集；差异率 = 差异值 / 媒体自报 × 100%
              </div>
            </div>
            <div class="reconcile-grid">
              <Grid>
                <template #date="{ row }">
                  <span class="date-cell">{{ row.statDate || '—' }}</span>
                </template>
                <template #platform="{ row }">
                  {{ platformLabel(row.platform) }}
                </template>
                <template #account="{ row }">
                  <span class="mono">{{ row.platformAccountId || '—' }}</span>
                </template>
                <template #money="{ row }">
                  {{ formatMoney(row.mediaCost) }}
                </template>
                <template #mediaShow="{ row }">
                  {{ formatCount(row.mediaShow) }}
                </template>
                <template #ourExposure="{ row }">
                  {{ formatCount(row.ourExposure) }}
                </template>
                <template #showDiff="{ row }">
                  <div class="diff-cell">
                    <span :class="diffClass(row.showDiff)">
                      {{ formatSigned(row.showDiff) }}
                    </span>
                    <span class="rate-sub">{{ formatRate(row.showDiffRate) }}</span>
                  </div>
                </template>
                <template #mediaClick="{ row }">
                  {{ formatCount(row.mediaClick) }}
                </template>
                <template #ourClick="{ row }">
                  {{ formatCount(row.ourClick) }}
                </template>
                <template #clickDiff="{ row }">
                  <div class="diff-cell">
                    <span :class="diffClass(row.clickDiff)">
                      {{ formatSigned(row.clickDiff) }}
                    </span>
                    <span class="rate-sub">{{ formatRate(row.clickDiffRate) }}</span>
                  </div>
                </template>
                <template #eventCount="{ row }">
                  {{ formatCount(row.eventCount) }}
                </template>
                <template #matchedCount="{ row }">
                  {{ formatCount(row.matchedCount) }}
                </template>
                <template #unmatchedCount="{ row }">
                  <span :class="Number(row.unmatchedCount || 0) > 0 ? 'diff-warn' : ''">
                    {{ formatCount(row.unmatchedCount) }}
                  </span>
                </template>
                <template #callbackSuccessCount="{ row }">
                  {{ formatCount(row.callbackSuccessCount) }}
                </template>
                <template #reasons="{ row }">
                  <div class="reason-tags">
                    <Tag
                      v-for="reason in rowReasons(row)"
                      :key="reason"
                      :color="reasonColor(reason)"
                      class="reason-tag"
                    >
                      {{ reason }}
                    </Tag>
                  </div>
                </template>
              </Grid>
            </div>
          </Card>
        </div>

        <Card v-else :bordered="false" class="empty-card">
          <Empty :image-style="{ height: '64px' }" :description="emptyMessage" />
          <div class="empty-guide">
            <strong>没有可对账数据时请检查</strong>
            <ul>
              <li>当前项目下是否已绑定对应媒体账户，且账户在可见数据范围内；</li>
              <li>所选日期范围内媒体报表、我方点击 / 曝光、归因事件与回传数据是否已回流；</li>
              <li>平台支持多选/搜索（vivo / oppo / tencent / bytedance），可清空平台与账户筛选后重试。</li>
            </ul>
            <p>对账复用广告效果数据内置指标实时聚合，不维护独立对账接口、不生成对账事实表或日快照；导出复用下载中心（Excel）异步任务。</p>
          </div>
        </Card>
      </Spin>

      <Card :bordered="false" class="legend-card">
        <div class="legend-head">
          <strong>差异原因说明</strong>
          <span>广告效果数据内置指标实时聚合：媒体自报 vs 我方点击 / 曝光 / 归因 / 回传</span>
        </div>
        <div class="legend-grid">
          <div v-for="item in DIFF_LEGEND" :key="item.label" class="legend-item">
            <span :class="['legend-dot', `tone-${item.tone}`]"></span>
            <div>
              <b>{{ item.label }}</b>
              <p>{{ item.desc }}</p>
            </div>
          </div>
        </div>
        <div class="legend-foot">
          说明：媒体消耗 / 曝光 / 点击直接取媒体自报，我方点击 / 曝光 / 归因事件 / 回传成功取广告效果数据内置指标；点击 / 曝光差异率在媒体自报为 0 或空时返回空并显示“—”；不对账事实表/日快照，不维护独立对账接口，不复制第二份归因数据。
        </div>
      </Card>
    </div>
  </Page>
</template>

<style scoped lang="scss">
.reconcile-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 100%;
}

.page-head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: hsl(var(--foreground));
  }

  p {
    max-width: 860px;
    margin: 4px 0 0;
    font-size: 11.5px;
    line-height: 1.6;
    color: hsl(var(--muted-foreground));
  }
}

.page-actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

.reconcile-notice {
  padding: 9px 12px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.filter-card,
.table-card,
.empty-card,
.legend-card {
  border: 1px solid hsl(var(--border));
}

.filter-card :deep(.ant-card-body) {
  padding: 11px 13px;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.project-select {
  width: 190px;
}

.date-range {
  width: 250px;
}

.platform-select {
  width: 235px;
}

.account-input {
  width: 185px;
}

.result-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.summary-banner {
  display: flex;
  gap: 8px;
  align-items: baseline;
  padding: 9px 12px;
  font-size: 11px;
  line-height: 1.55;
  border-radius: 8px;

  strong {
    flex: none;
    font-size: 11.5px;
  }
}

.summary-banner.info {
  color: hsl(210 65% 38%);
  background: hsl(210 65% 48% / 8%);
  border: 1px solid hsl(210 65% 48% / 22%);
}

.summary-banner.warn {
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
}

.summary-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  padding: 11px 12px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 10px;

  .card-label {
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }

  strong {
    overflow: hidden;
    font-size: 17px;
    font-weight: 650;
    color: hsl(var(--foreground));
    text-overflow: ellipsis;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  small {
    font-size: 10.5px;
    line-height: 1.45;
    color: hsl(var(--muted-foreground));
  }

  &.cost {
    background: hsl(210 75% 56% / 7%);
    border-color: hsl(210 75% 56% / 22%);
  }

  &.click {
    background: hsl(265 60% 55% / 7%);
    border-color: hsl(265 60% 55% / 22%);
  }

  &.exposure {
    background: hsl(190 65% 45% / 7%);
    border-color: hsl(190 65% 45% / 22%);
  }

  &.event {
    background: hsl(32 95% 50% / 8%);
    border-color: hsl(32 95% 50% / 24%);
  }

  &.callback {
    background: hsl(152 57% 36% / 8%);
    border-color: hsl(152 57% 36% / 22%);
  }
}

.table-card :deep(.ant-card-body) {
  padding: 12px;
}

.table-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;

  strong {
    font-size: 13px;
    color: hsl(var(--foreground));
  }

  span {
    margin-left: 8px;
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }

  .table-tip {
    margin-left: 0;
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }
}

.reconcile-grid {
  height: 640px;
  min-height: 420px;
  overflow: hidden;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;

  :deep(.vxe-grid) {
    font-size: 11px;
  }

  :deep(.vxe-body--row.row--stripe) {
    background: hsl(var(--muted) / 18%);
  }
}

.date-cell {
  font-variant-numeric: tabular-nums;
}

.diff-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-end;
  line-height: 1.35;
}

.rate-sub {
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.diff-warn {
  font-weight: 600;
  color: hsl(24 90% 46%);
}

.diff-info {
  font-weight: 600;
  color: hsl(265 60% 52%);
}

.diff-zero {
  color: hsl(var(--muted-foreground));
}

.reason-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: flex-start;
  line-height: 1.5;
  white-space: normal;
}

.reason-tag {
  height: auto;
  padding: 1px 6px;
  margin-inline-end: 0;
  font-size: 10.5px;
  line-height: 1.5;
  white-space: normal;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
}

.empty-card :deep(.ant-card-body) {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 30px 16px;
}

.empty-guide {
  width: 100%;
  max-width: 640px;
  padding: 11px 13px;
  margin-top: 14px;
  font-size: 11px;
  line-height: 1.65;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 25%);
  border-radius: 8px;

  strong {
    color: hsl(var(--foreground));
  }

  ul {
    padding-left: 18px;
    margin: 5px 0;
  }

  p {
    margin: 0;
    font-size: 10.5px;
  }
}

.legend-card :deep(.ant-card-body) {
  padding: 12px;
}

.legend-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;

  strong {
    font-size: 12px;
    color: hsl(var(--foreground));
  }

  span {
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }
}

.legend-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 14px;
}

.legend-item {
  display: flex;
  gap: 7px;
  align-items: flex-start;

  b {
    display: block;
    font-size: 11px;
    font-weight: 550;
    color: hsl(var(--foreground));
  }

  p {
    margin: 2px 0 0;
    font-size: 10.5px;
    line-height: 1.5;
    color: hsl(var(--muted-foreground));
  }
}

.legend-dot {
  flex: none;
  width: 8px;
  height: 8px;
  margin-top: 4px;
  border-radius: 50%;
}

.tone-warn,
.tone-orange {
  background: hsl(24 90% 52%);
}

.tone-purple {
  background: hsl(265 60% 55%);
}

.tone-blue {
  background: hsl(210 75% 56%);
}

.tone-cyan {
  background: hsl(190 65% 45%);
}

.tone-red {
  background: hsl(0 75% 55%);
}

.tone-green {
  background: hsl(152 57% 40%);
}

.legend-foot {
  padding-top: 9px;
  margin-top: 10px;
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
  border-top: 1px dashed hsl(var(--border));
}

@media (max-width: 1280px) {
  .summary-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .legend-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .page-head {
    flex-direction: column;
  }

  .summary-grid,
  .legend-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
