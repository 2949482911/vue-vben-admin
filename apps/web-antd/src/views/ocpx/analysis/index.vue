<script setup lang="ts" name="OcpxAnalysisOverview">
import type { EchartsUIType } from '@vben/plugins/echarts';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { ReportAnalysisOcpxResponse } from '#/api/models';

import { computed, nextTick, onMounted, ref } from 'vue';

import { Loading, Page } from '@vben/common-ui';
import { $t } from '@vben/locales';
import { EchartsUI, useEcharts } from '@vben/plugins/echarts';

import {
  Button,
  Card,
  Empty,
  message,
  RangePicker,
  Segmented,
  Select,
  Tag,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { ocpxTaskApi } from '#/api';
import { PLATFORM } from '#/constants/locales';

type ViewMode = 'day' | 'task';

interface OverviewRow {
  [key: string]: any;
  _key: string;
  amount: number;
  clicks: number;
  conversions: number;
  date?: string;
  exposure?: number;
  platform: string;
  platformLabel: string;
  rate: null | number;
  taskId?: string;
  taskName?: string;
  taskType?: string;
  taskTypeLabel?: string;
  assessmentAmount?: number;
  completionRate?: number;
}

const EMPTY_RESPONSE: ReportAnalysisOcpxResponse = {
  assessmentAmount: 0,
  columns: [],
  cname: new Map<string, string>(),
  items: [],
  total: [],
  totalAmount: 0,
  totalEventCnt: 0,
};

const viewMode = ref<ViewMode>('day');
const taskScope = ref<'all' | 'running'>('running');
const dateRange = ref<[string, string]>([
  dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
  dayjs().format('YYYY-MM-DD'),
]);
const platforms = ref<string[]>([]);
const taskTypes = ref<string[]>([]);
const rows = ref<OverviewRow[]>([]);
const responseMeta = ref<ReportAnalysisOcpxResponse>({ ...EMPTY_RESPONSE });
const taskMap = ref(new Map<string, any>());
const loading = ref(false);

const taskTypeOptions = [
  { label: 'CPC', value: 'cpc' },
  { label: 'CPS', value: 'cps' },
  { label: 'CPA', value: 'cpa' },
];

const taskScopeOptions = [
  { label: '启用任务', value: 'running' },
  { label: '全部任务', value: 'all' },
];

const viewModeOptions = [
  { label: '日维度', value: 'day' },
  { label: 'OCPX 维度', value: 'task' },
];

const BASE_METRIC_KEYS = ['click_cnt', 'show_cnt', 'conversion_cnt'];
const DEFAULT_EXTRA_METRICS = ['active_cnt', 'register_cnt', 'pay_cnt'];
const selectedMetrics = ref<string[]>([...DEFAULT_EXTRA_METRICS]);
const metricCatalog = ref<
  Array<{ key: string; label: string; type: 'amount' | 'count' }>
>([]);
const metricCatalogLoaded = ref(false);

const metricLookup = computed(
  () => new Map(metricCatalog.value.map((item) => [item.key, item])),
);

const metricOptions = computed(() => {
  const counts = metricCatalog.value
    .filter((item) => item.type === 'count')
    .map((item) => ({ label: item.label, value: item.key }));
  const amounts = metricCatalog.value
    .filter((item) => item.type === 'amount')
    .map((item) => ({ label: item.label, value: item.key }));
  return [
    { label: '转化指标', options: counts },
    { label: '金额指标', options: amounts },
  ].filter((group) => group.options.length > 0);
});

const platformLabelMap = new Map(
  PLATFORM.map((item) => [String(item.value), item.label]),
);

const taskTypeLabelMap = new Map(
  taskTypeOptions.map((item) => [item.value, item.label]),
);

const platformOptions = PLATFORM.map((item) => ({
  label: item.label,
  value: String(item.value),
}));

const chartRef = ref<EchartsUIType>();
const { renderEcharts } = useEcharts(chartRef);

const isTaskView = computed(() => viewMode.value === 'task');

const totalClicks = computed(() =>
  rows.value.reduce((sum, row) => sum + row.clicks, 0),
);
const totalExposure = computed(() =>
  rows.value.reduce((sum, row) => sum + (row.exposure || 0), 0),
);
const totalConversions = computed(() =>
  rows.value.reduce((sum, row) => sum + row.conversions, 0),
);
const conversionRate = computed(() =>
  totalClicks.value > 0
    ? (totalConversions.value / totalClicks.value) * 100
    : 0,
);
const totalAmount = computed(() => {
  const responseAmount = Number(responseMeta.value.totalAmount || 0);
  if (responseAmount > 0) return responseAmount;
  return rows.value.reduce((sum, row) => sum + row.amount, 0);
});
const assessmentAmount = computed(
  () => Number(responseMeta.value.assessmentAmount || 0),
);
const completionRate = computed(() =>
  assessmentAmount.value > 0
    ? (totalAmount.value / assessmentAmount.value) * 100
    : 0,
);

const kpiCards = computed(() => [
  {
    label: $t('ocpx.analytics.totalClick'),
    value: formatInteger(totalClicks.value),
    hint: '日期范围内点击合计',
    tone: 'blue',
  },
  {
    label: $t('ocpx.analytics.totalExposureCount'),
    value: formatInteger(totalExposure.value),
    hint: '按媒体曝光数汇总',
    tone: 'indigo',
  },
  {
    label: '总转化',
    value: formatInteger(totalConversions.value),
    hint: '按转化数汇总',
    tone: 'violet',
  },
  {
    label: $t('ocpx.analytics.totalEventRate'),
    value: `${formatRate(conversionRate.value)}%`,
    hint: '转化数 / 点击数',
    tone: 'green',
  },
  {
    label: $t('ocpx.analytics.totalAmount'),
    value: `¥${formatAmount(totalAmount.value)}`,
    hint: '预估结算金额',
    tone: 'orange',
  },
  {
    label: $t('ocpx.analytics.assessmentAmount'),
    value: `¥${formatAmount(assessmentAmount.value)}`,
    hint: '任务考核总额',
    tone: 'slate',
  },
  {
    label: $t('ocpx.analytics.completionRate'),
    value: `${formatPercent(completionRate.value)}%`,
    hint: '预估结算 / 考核金额',
    tone:
      assessmentAmount.value === 0
        ? 'slate'
        : completionRate.value >= 100
          ? 'green'
          : 'rose',
  },
]);

const chartPoints = computed(() => {
  if (viewMode.value === 'day') {
    const byDate = new Map<
      string,
      { clicks: number; conversions: number }
    >();
    rows.value.forEach((row) => {
      const date = row.date || '';
      const point = byDate.get(date) || { clicks: 0, conversions: 0 };
      point.clicks += row.clicks;
      point.conversions += row.conversions;
      byDate.set(date, point);
    });
    const start = dayjs(dateRange.value[0]);
    const end = dayjs(dateRange.value[1]);
    const points: Array<{
      clicks: number;
      label: string;
      fullLabel: string;
      rate: null | number;
    }> = [];
    let cursor = start.startOf('day');
    while (cursor.isBefore(end.endOf('day')) || cursor.isSame(end, 'day')) {
      const key = cursor.format('YYYY-MM-DD');
      const value = byDate.get(key) || { clicks: 0, conversions: 0 };
      points.push({
        clicks: value.clicks,
        label: cursor.format('MM-DD'),
        fullLabel: key,
        rate:
          value.clicks > 0
            ? (value.conversions / value.clicks) * 100
            : null,
      });
      cursor = cursor.add(1, 'day');
    }
    return points;
  }

  return [...rows.value]
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 10)
    .map((row) => ({
      clicks: row.clicks,
      label: shortenText(row.taskName || row.taskId || '未命名任务', 10),
      fullLabel: row.taskName || row.taskId || '未命名任务',
      rate: row.rate,
    }));
});

const chartTitle = computed(() =>
  isTaskView.value ? 'OCPX 点击与转化率' : '每日点击与转化率',
);
const chartSubtitle = computed(() =>
  isTaskView.value
    ? '按 OCPX 任务汇总，展示点击量与转化率（取点击量 Top 10）'
    : '按日汇总点击量与转化率，转化率 = 转化数 / 点击数',
);

const rankTitle = computed(() =>
  isTaskView.value ? 'OCPX 转化排行' : '日期转化排行',
);
const rankSubtitle = computed(() =>
  isTaskView.value ? '按转化数排序' : '按日期转化数排序',
);
const rankRows = computed(() => {
  if (isTaskView.value) {
    return [...rows.value]
      .sort((a, b) => b.conversions - a.conversions)
      .slice(0, 5)
      .map((row) => ({
        label: row.taskName || row.taskId || '未命名任务',
        clicks: row.clicks,
        conversions: row.conversions,
        rate: row.rate,
      }));
  }

  const byDate = new Map<string, { clicks: number; conversions: number }>();
  rows.value.forEach((row) => {
    const key = row.date || '';
    const point = byDate.get(key) || { clicks: 0, conversions: 0 };
    point.clicks += row.clicks;
    point.conversions += row.conversions;
    byDate.set(key, point);
  });
  return [...byDate.entries()]
    .map(([date, value]) => ({
      label: date,
      clicks: value.clicks,
      conversions: value.conversions,
      rate:
        value.clicks > 0 ? (value.conversions / value.clicks) * 100 : null,
    }))
    .sort((a, b) => b.conversions - a.conversions)
    .slice(0, 5);
});
const rankMax = computed(() =>
  Math.max(1, ...rankRows.value.map((row) => row.conversions)),
);

const tableTitle = computed(() =>
  isTaskView.value ? 'OCPX 明细' : '每日明细',
);

function metricMeta(key: string) {
  return (
    metricLookup.value.get(key) || {
      key,
      label: key,
      type: key.endsWith('_amount') ? 'amount' : 'count',
    }
  );
}

const extraCountColumns = computed(() =>
  selectedMetrics.value
    .map(metricMeta)
    .filter((item) => item.type === 'count')
    .map((item) => ({
      field: `metric_${item.key}`,
      title: item.label,
      width: 115,
      align: 'right',
      sortable: true,
      formatter: ({ cellValue }: any) => formatInteger(cellValue),
    })),
);

const extraAmountColumns = computed(() =>
  selectedMetrics.value
    .map(metricMeta)
    .filter((item) => item.type === 'amount')
    .map((item) => ({
      field: `metric_${item.key}`,
      title: item.label,
      width: 135,
      align: 'right',
      sortable: true,
      formatter: ({ cellValue }: any) => `¥${formatAmount(cellValue)}`,
    })),
);

const dayColumns = computed(() => [
  { field: 'date', title: '日期', width: 120, fixed: 'left', sortable: true },
  {
    field: 'platformLabel',
    title: '媒体',
    width: 110,
  },
  {
    field: 'clicks',
    title: '点击数',
    width: 120,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => formatInteger(cellValue),
  },
  {
    field: 'exposure',
    title: '曝光数',
    width: 120,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => formatInteger(cellValue),
  },
  {
    field: 'conversions',
    title: '转化数',
    width: 110,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => formatInteger(cellValue),
  },
  ...extraCountColumns.value,
  {
    field: 'rate',
    title: '转化率',
    width: 110,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => formatRateValue(cellValue),
  },
  ...extraAmountColumns.value,
  {
    field: 'amount',
    title: '预估结算',
    width: 140,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => `¥${formatAmount(cellValue)}`,
  },
]);

const taskColumns = computed(() => [
  {
    field: 'taskName',
    title: 'OCPX 任务',
    minWidth: 260,
    fixed: 'left',
    showOverflow: true,
  },
  {
    field: 'platformLabel',
    title: '媒体',
    width: 100,
    formatter: ({ cellValue }: any) => cellValue || '—',
  },
  {
    field: 'taskTypeLabel',
    title: '任务类型',
    width: 100,
    formatter: ({ cellValue }: any) => cellValue || '—',
  },
  {
    field: 'clicks',
    title: '点击数',
    width: 115,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => formatInteger(cellValue),
  },
  {
    field: 'exposure',
    title: '曝光数',
    width: 115,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => formatInteger(cellValue),
  },
  {
    field: 'conversions',
    title: '转化数',
    width: 105,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => formatInteger(cellValue),
  },
  ...extraCountColumns.value,
  {
    field: 'rate',
    title: '转化率',
    width: 105,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => formatRateValue(cellValue),
  },
  ...extraAmountColumns.value,
  {
    field: 'amount',
    title: '预估结算',
    width: 135,
    align: 'right',
    sortable: true,
    formatter: ({ cellValue }: any) => `¥${formatAmount(cellValue)}`,
  },
  {
    field: 'assessmentAmount',
    title: '考核金额',
    width: 130,
    align: 'right',
    formatter: ({ cellValue, row }: any) =>
      row.assessmentAmount ? `¥${formatAmount(cellValue)}` : '—',
  },
  {
    field: 'completionRate',
    title: '完成比',
    width: 105,
    align: 'right',
    formatter: ({ row }: any) =>
      row.assessmentAmount ? `${formatPercent(row.completionRate)}%` : '—',
  },
]);

const gridOptions: VxeGridProps = {
  border: true,
  height: 'auto',
  showFooter: true,
  toolbarConfig: {
    custom: true,
    export: true,
    refresh: false,
    zoom: true,
  },
  exportConfig: {
    filename: 'OCPX经营总览',
    types: ['csv', 'xlsx'],
    modes: ['all'],
    original: true,
  },
  scrollX: { enabled: true, gt: 6 },
  pagerConfig: { enabled: false },
  rowConfig: {
    isHover: true,
    useKey: true,
    keyField: '_key',
  },
  columns: dayColumns.value as any,
  data: [],
  footerData: [],
};

const [Grid, gridApi] = useVbenVxeGrid({ gridOptions });

function formatInteger(value: any) {
  const number = toNumber(value);
  return number.toLocaleString('zh-CN');
}

function formatAmount(value: any) {
  return toNumber(value).toLocaleString('zh-CN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
}

function formatRate(value: any) {
  return toNumber(value).toFixed(4);
}

function formatPercent(value: any) {
  return toNumber(value).toFixed(2);
}

function formatRateValue(value: any) {
  if (value === null || value === undefined || value === '') return '—';
  return `${formatRate(value)}%`;
}

function toNumber(value: any) {
  if (value === null || value === undefined || value === '') return 0;
  const number = Number(String(value).replaceAll(',', ''));
  return Number.isFinite(number) ? number : 0;
}

function shortenText(value: string, length: number) {
  return value.length > length
    ? `${value.slice(0, length)}…`
    : value;
}

function platformLabel(platform?: string) {
  return platform ? platformLabelMap.get(platform) || platform : '—';
}

function sumAmount(item: Record<string, any>) {
  return Object.entries(item).reduce((sum, [key, value]) => {
    if (key.endsWith('金额') && key !== '考核金额') {
      return sum + toNumber(value);
    }
    return sum;
  }, 0);
}

function settlementAmountOf(item: Record<string, any>) {
  const explicit = toNumber(
    item['预估结算'] ?? item['结算金额'] ?? item.conversion_amount,
  );
  return explicit || sumAmount(item);
}

function metricValuesOf(item: Record<string, any>) {
  const values: Record<string, number> = {};
  selectedMetrics.value.forEach((key) => {
    const meta = metricMeta(key);
    values[`metric_${key}`] = toNumber(item[meta.label] ?? item[key]);
  });
  return values;
}

function normalizeDayRows(items: any[]): OverviewRow[] {
  return items.map((item, index) => {
    const clicks = toNumber(item['点击数']);
    const conversions = toNumber(item['转化数']);
    const platform = String(item['媒体'] || '');
    return {
      _key: `day-${item['日期'] || index}-${platform}-${index}`,
      amount: settlementAmountOf(item),
      clicks,
      conversions,
      date: String(item['日期'] || ''),
      exposure: toNumber(item['曝光数'] ?? item.show_cnt),
      platform,
      platformLabel: platformLabel(platform),
      rate: clicks > 0 ? (conversions / clicks) * 100 : null,
      ...metricValuesOf(item),
    };
  });
}

function normalizeTaskRows(items: any[]): OverviewRow[] {
  return items.map((item, index) => {
    const taskId = String(item['推广活动'] || '');
    const task = taskMap.value.get(taskId);
    const clicks = toNumber(item['点击数']);
    const conversions = toNumber(item['转化数']);
    const platform = String(item['媒体'] || task?.platform || '');
    const assessment = toNumber(
      item['考核金额'] ?? item.ocpx_assessment_amount ?? task?.assessmentAmount,
    );
    const amount = settlementAmountOf(item);
    return {
      _key: `task-${taskId || index}-${platform}`,
      amount,
      assessmentAmount: assessment,
      clicks,
      completionRate: assessment > 0 ? (amount / assessment) * 100 : 0,
      conversions,
      exposure: toNumber(item['曝光数'] ?? item.show_cnt),
      platform,
      platformLabel: platformLabel(platform),
      rate: clicks > 0 ? (conversions / clicks) * 100 : null,
      taskId,
      taskName:
        item['推广活动名称'] ||
        item.ocpx_task_name ||
        task?.name ||
        taskId ||
        '未命名任务',
      taskType: task?.taskType,
      taskTypeLabel:
        taskTypeLabelMap.get(task?.taskType) || task?.taskType || '—',
      ...metricValuesOf(item),
    };
  });
}

async function loadMetricCatalog() {
  try {
    const res = (await ocpxTaskApi.fetchOcpxReportMetrics()) || [];
    const hiddenKeys = new Set([...BASE_METRIC_KEYS, 'conversion_amount']);
    const catalog: Array<{
      key: string;
      label: string;
      type: 'amount' | 'count';
    }> = res
      .filter((item) => !hiddenKeys.has(item.value))
      .map((item) => ({
        key: item.value,
        label: item.label,
        type: (item.type === 'AMOUNT' ? 'amount' : 'count') as
          | 'amount'
          | 'count',
      }));
    if (catalog.length === 0) return;
    metricCatalog.value = catalog;
    metricCatalogLoaded.value = true;
    const available = new Set(catalog.map((item) => item.key));
    const validSelected = selectedMetrics.value.filter((key) =>
      available.has(key),
    );
    selectedMetrics.value =
      validSelected.length > 0
        ? validSelected
        : DEFAULT_EXTRA_METRICS.filter((key) => available.has(key));
  } catch {
    // 指标目录失败时回退到首屏全量报表返回的 cname
  }
}

async function loadTasks() {
  try {
    const res = (await ocpxTaskApi.fetchOcpxTaskList({
      page: 1,
      pageSize: 2000,
    })) as unknown as any[] | { items?: any[] };
    const items = Array.isArray(res) ? res : (res.items ?? []);
    taskMap.value = new Map(
      items.map((item) => [String(item.id), item]),
    );
  } catch {
    taskMap.value = new Map();
  }
}

function updateTable() {
  if (isTaskView.value) {
    gridApi.setGridOptions({
      columns: taskColumns.value as any,
      data: rows.value,
      footerData: [buildTaskFooter()],
    });
    return;
  }
  gridApi.setGridOptions({
    columns: dayColumns.value as any,
    data: rows.value,
    footerData: [buildDayFooter()],
  });
}

function metricFooterValues() {
  const values: Record<string, string> = {};
  selectedMetrics.value.forEach((key) => {
    const meta = metricMeta(key);
    const total = rows.value.reduce(
      (sum, row) => sum + toNumber(row[`metric_${key}`]),
      0,
    );
    values[`metric_${key}`] =
      meta.type === 'amount'
        ? `¥${formatAmount(total)}`
        : formatInteger(total);
  });
  return values;
}

function buildDayFooter() {
  return {
    amount: `¥${formatAmount(totalAmount.value)}`,
    clicks: formatInteger(totalClicks.value),
    conversions: formatInteger(totalConversions.value),
    date: '合计',
    exposure: formatInteger(totalExposure.value),
    platformLabel: '—',
    rate: `${formatRate(conversionRate.value)}%`,
    ...metricFooterValues(),
  };
}

function buildTaskFooter() {
  const taskAssessment = rows.value.reduce(
    (sum, row) => sum + (row.assessmentAmount || 0),
    0,
  );
  const taskCompletion =
    taskAssessment > 0 ? (totalAmount.value / taskAssessment) * 100 : 0;
  return {
    amount: `¥${formatAmount(totalAmount.value)}`,
    assessmentAmount: taskAssessment
      ? `¥${formatAmount(taskAssessment)}`
      : '—',
    clicks: formatInteger(totalClicks.value),
    completionRate: taskAssessment
      ? `${formatPercent(taskCompletion)}%`
      : '—',
    conversions: formatInteger(totalConversions.value),
    exposure: formatInteger(totalExposure.value),
    platformLabel: '—',
    rate: `${formatRate(conversionRate.value)}%`,
    taskName: '合计',
    taskTypeLabel: '—',
    ...metricFooterValues(),
  };
}

async function renderTrendChart() {
  await nextTick();
  const points = chartPoints.value;
  const labels = points.map((point) => point.label);
  const clicks = points.map((point) => point.clicks);
  const rates = points.map((point) => point.rate);
  renderEcharts({
    color: ['#4f7cff', '#12b76a'],
    dataZoom:
      labels.length > 12
        ? [
            { type: 'inside', start: 0, end: 100 },
            { bottom: 4, height: 12, type: 'slider' },
          ]
        : [],
    grid: {
      bottom: labels.length > 12 ? 42 : 28,
      containLabel: true,
      left: 18,
      right: 22,
      top: 42,
    },
    legend: {
      data: ['点击', '转化率'],
      right: 72,
      top: 0,
    },
    series: [
      {
        barMaxWidth: 28,
        data: clicks,
        itemStyle: { borderRadius: [4, 4, 0, 0] },
        name: '点击',
        type: 'bar',
      },
      {
        data: rates,
        itemStyle: { color: '#12b76a' },
        lineStyle: { width: 2 },
        name: '转化率',
        smooth: true,
        symbolSize: 6,
        type: 'line',
        yAxisIndex: 1,
      },
    ],
    tooltip: {
      formatter: (params: any[]) => {
        const title = params[0]?.axisValue || '';
        const clickValue =
          params.find((item) => item.seriesName === '点击')?.value || 0;
        const rateValue = params.find(
          (item) => item.seriesName === '转化率',
        )?.value;
        return `${title}<br/>点击：${formatInteger(clickValue)}<br/>转化率：${formatRateValue(rateValue)}`;
      },
      trigger: 'axis',
    },
    xAxis: {
      axisLabel: {
        interval: 0,
        rotate: isTaskView.value ? 28 : 0,
      },
      axisTick: { show: false },
      boundaryGap: true,
      data: labels,
      type: 'category',
    },
    yAxis: [
      {
        axisLabel: { formatter: (value: any) => formatInteger(value) },
        name: '点击',
        splitLine: { lineStyle: { type: 'dashed' } },
        type: 'value',
      },
      {
        axisLabel: { formatter: '{value}%' },
        splitLine: { show: false },
        type: 'value',
      },
    ],
  } as any);
}

function collectMetricCatalog(cname: Record<string, string> | undefined) {
  if (metricCatalogLoaded.value || !cname) return;
  const baseKeys = new Set([...BASE_METRIC_KEYS, 'conversion_amount']);
  const catalog: Array<{
    key: string;
    label: string;
    type: 'amount' | 'count';
  }> = Object.entries(cname)
    .filter(
      ([key]) =>
        (key.endsWith('_cnt') || key.endsWith('_amount')) &&
        !baseKeys.has(key),
    )
    .map(([key, label]) => ({
      key,
      label,
      type: (key.endsWith('_amount') ? 'amount' : 'count') as
        | 'amount'
        | 'count',
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'));
  if (catalog.length === 0) return;
  metricCatalog.value = catalog;
  metricCatalogLoaded.value = true;
  const available = new Set(catalog.map((item) => item.key));
  const validSelected = selectedMetrics.value.filter((key) =>
    available.has(key),
  );
  selectedMetrics.value =
    validSelected.length > 0
      ? validSelected
      : DEFAULT_EXTRA_METRICS.filter((key) => available.has(key));
}

let metricSearchTimer: ReturnType<typeof setTimeout> | undefined;

function onMetricsChange() {
  clearTimeout(metricSearchTimer);
  metricSearchTimer = setTimeout(() => {
    void handleSearch();
  }, 250);
}

async function handleSearch() {
  loading.value = true;
  try {
    const dimensions =
      viewMode.value === 'task'
        ? ['ocpx_task_id', 'platform']
        : ['day', 'platform'];
    const metrics = metricCatalogLoaded.value
      ? [...BASE_METRIC_KEYS, ...selectedMetrics.value]
      : undefined;
    const response = await ocpxTaskApi.fetchOcpxDataAnalysis({
      dateList: dateRange.value,
      dimensions,
      metrics,
      needAllOcpxTask: taskScope.value === 'all',
      platforms: platforms.value,
      taskType: taskTypes.value,
    });
    responseMeta.value = response || { ...EMPTY_RESPONSE };
    collectMetricCatalog(
      (response?.cname || {}) as unknown as Record<string, string>,
    );
    const items = response?.items || [];
    rows.value =
      viewMode.value === 'task'
        ? normalizeTaskRows(items)
        : normalizeDayRows(items);
    updateTable();
    await renderTrendChart();
  } catch (error) {
    const detail = (error as any)?.message || '';
    if (!detail.includes('没有数据')) {
      message.error(detail || 'OCPX 数据加载失败');
    }
    responseMeta.value = { ...EMPTY_RESPONSE };
    rows.value = [];
    updateTable();
    await renderTrendChart();
  } finally {
    loading.value = false;
  }
}

function handleDateRangeChange(dates: any) {
  if (dates && dates.length === 2) {
    dateRange.value = [
      dayjs(dates[0]).format('YYYY-MM-DD'),
      dayjs(dates[1]).format('YYYY-MM-DD'),
    ];
  }
}

function handleReset() {
  dateRange.value = [
    dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
    dayjs().format('YYYY-MM-DD'),
  ];
  platforms.value = [];
  taskTypes.value = [];
  taskScope.value = 'running';
  viewMode.value = 'day';
  selectedMetrics.value = [...DEFAULT_EXTRA_METRICS];
  void handleSearch();
}

onMounted(async () => {
  await Promise.all([loadTasks(), loadMetricCatalog()]);
  await handleSearch();
});
</script>

<template>
  <Page auto-content-height>
    <Loading :spinning="loading" class="h-full min-h-0">
      <div class="ocpx-overview">
        <Card :bordered="false" class="report-filter-card">
          <div class="report-heading">
            <div>
              <h1>OCPX 经营总览</h1>
              <p>点击、转化率与结算的报表视图，可按日或按 OCPX 任务查看。</p>
            </div>
            <Segmented
              v-model:value="viewMode"
              :options="viewModeOptions"
              @change="handleSearch"
            />
          </div>

          <div class="report-filters">
            <div class="filter-field">
              <label>{{ $t('ocpx.analytics.dateRange') }}</label>
              <RangePicker
                :value="[dayjs(dateRange[0]), dayjs(dateRange[1])]"
                :allow-clear="false"
                format="YYYY-MM-DD"
                @change="handleDateRangeChange"
              />
            </div>
            <div class="filter-field">
              <label>{{ $t('ocpx.ocpx_task.columns.platform') }}</label>
              <Select
                v-model:value="platforms"
                :options="platformOptions"
                allow-clear
                mode="multiple"
                option-filter-prop="label"
                placeholder="全部平台"
                show-search
              />
            </div>
            <div class="filter-field">
              <label>{{ $t('ocpx.ocpx_task.columns.taskType') }}</label>
              <Select
                v-model:value="taskTypes"
                :options="taskTypeOptions"
                allow-clear
                mode="multiple"
                placeholder="全部类型"
              />
            </div>
            <div class="filter-field">
              <label>任务范围</label>
              <Select
                v-model:value="taskScope"
                :options="taskScopeOptions"
                placeholder="启用任务"
              />
            </div>
            <div class="filter-actions">
              <Button type="primary" @click="handleSearch">查询</Button>
              <Button @click="handleReset">重置</Button>
            </div>
          </div>
        </Card>

        <div class="kpi-grid">
          <div
            v-for="card in kpiCards"
            :key="card.label"
            class="kpi-card"
            :class="`kpi-${card.tone}`"
          >
            <span class="kpi-label">{{ card.label }}</span>
            <strong class="kpi-value">{{ card.value }}</strong>
            <em class="kpi-hint">{{ card.hint }}</em>
          </div>
        </div>

        <div class="report-main">
          <Card :bordered="false" class="report-chart-card">
            <div class="section-heading">
              <div>
                <h2>{{ chartTitle }}</h2>
                <p>{{ chartSubtitle }}</p>
              </div>
              <Tag color="blue">{{ isTaskView ? 'OCPX 维度' : '日维度' }}</Tag>
            </div>
            <div class="chart-wrap">
              <EchartsUI ref="chartRef" class="chart-canvas" />
              <div v-if="rows.length === 0" class="chart-empty">
                当前筛选条件下暂无数据
              </div>
            </div>
          </Card>

          <Card :bordered="false" class="report-rank-card">
            <div class="section-heading">
              <div>
                <h2>{{ rankTitle }}</h2>
                <p>{{ rankSubtitle }}</p>
              </div>
            </div>
            <Empty
              v-if="rankRows.length === 0"
              :image-style="{ height: '48px' }"
              description="暂无数据"
            />
            <div v-else class="rank-list">
              <div
                v-for="(row, index) in rankRows"
                :key="`${row.label}-${index}`"
                class="rank-item"
              >
                <span class="rank-index" :class="{ 'is-top': index < 3 }">
                  {{ index + 1 }}
                </span>
                <div class="rank-main">
                  <div class="rank-name" :title="row.label">
                    {{ row.label }}
                  </div>
                  <div class="rank-meta">
                    点击 {{ formatInteger(row.clicks) }} · 转化
                    {{ formatInteger(row.conversions) }} ·
                    {{ formatRateValue(row.rate) }}
                  </div>
                  <div class="rank-bar">
                    <span
                      :style="{
                        width: `${Math.max(
                          row.conversions > 0 ? 4 : 0,
                          (row.conversions / rankMax) * 100,
                        )}%`,
                      }"
                    ></span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        <Card :bordered="false" class="report-table-card">
          <div class="section-heading">
            <div>
              <h2>{{ tableTitle }}</h2>
              <p>
                {{
                  isTaskView
                    ? '按 OCPX 任务汇总，点击量与转化率直接影响投放判断。'
                    : '按日期与媒体汇总，快速查看每日点击和转化表现。'
                }}
              </p>
            </div>
            <div class="table-heading-actions">
              <span class="metric-picker-label">明细指标</span>
              <Select
                v-model:value="selectedMetrics"
                :options="metricOptions"
                :max-tag-count="3"
                allow-clear
                class="metric-picker"
                mode="multiple"
                option-filter-prop="label"
                placeholder="选择明细指标"
                show-search
                @change="onMetricsChange"
              />
              <Tag>{{ rows.length }} 条</Tag>
            </div>
          </div>
          <Grid />
        </Card>
      </div>
    </Loading>
  </Page>
</template>

<style scoped lang="scss">
.ocpx-overview {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.report-filter-card,
.report-chart-card,
.report-rank-card,
.report-table-card {
  border: 1px solid hsl(var(--border));
  border-radius: 12px;
  box-shadow: 0 1px 2px rgb(16 24 40 / 4%);
}

.report-filter-card,
.kpi-grid,
.report-main {
  flex: none;
}

.report-filter-card :deep(.ant-card-body) {
  padding: 14px 18px;
}

.report-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}

.report-heading h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.report-heading p {
  margin: 5px 0 0;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.report-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: flex-end;
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 160px;
}

.filter-field:first-child {
  min-width: 260px;
}

.filter-field > label {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.filter-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 12px;
}

.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 92px;
  padding: 13px 16px;
  border: 1px solid transparent;
  border-radius: 12px;
}

.kpi-label {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.kpi-value {
  font-size: 22px;
  font-weight: 650;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

.kpi-hint {
  font-size: 11px;
  font-style: normal;
  color: hsl(var(--muted-foreground));
}

.kpi-blue {
  background: hsl(214 90% 97%);
  border-color: hsl(214 90% 90%);
}

.kpi-blue .kpi-value {
  color: #2456c7;
}

.kpi-indigo {
  background: hsl(230 80% 97%);
  border-color: hsl(230 80% 91%);
}

.kpi-indigo .kpi-value {
  color: #3538cd;
}

.kpi-violet {
  background: hsl(262 80% 97%);
  border-color: hsl(262 80% 91%);
}

.kpi-violet .kpi-value {
  color: #6941c6;
}

.kpi-green {
  background: hsl(152 55% 96%);
  border-color: hsl(152 55% 88%);
}

.kpi-green .kpi-value {
  color: #067647;
}

.kpi-orange {
  background: hsl(32 100% 96%);
  border-color: hsl(32 100% 88%);
}

.kpi-orange .kpi-value {
  color: #b54708;
}

.kpi-slate {
  background: hsl(210 20% 97%);
  border-color: hsl(210 20% 90%);
}

.kpi-slate .kpi-value {
  color: #344054;
}

.kpi-rose {
  background: hsl(350 90% 97%);
  border-color: hsl(350 90% 90%);
}

.kpi-rose .kpi-value {
  color: #b42318;
}

.report-main {
  display: grid;
  flex: 0 1 360px;
  grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
  gap: 12px;
  min-height: 256px;
  max-height: 400px;
}

.report-chart-card,
.report-rank-card {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.report-chart-card :deep(.ant-card-body),
.report-rank-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 14px 18px;
  overflow: hidden;
}

.report-rank-card :deep(.ant-card-body) {
  overflow-y: auto;
}

.report-table-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.report-table-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 12px 18px 16px;
  overflow: hidden;
}

.report-table-card :deep(.vxe-grid) {
  flex: 1;
  min-height: 0;
}

.section-heading {
  flex: none;
  display: flex;
  gap: 10px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 10px;
}

.section-heading h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.section-heading p {
  margin: 4px 0 0;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.table-heading-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

.metric-picker-label {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.metric-picker {
  width: 340px;
  max-width: 46vw;
}

.chart-wrap {
  position: relative;
  flex: 1;
  min-height: 210px;
}

.chart-canvas {
  height: 100% !important;
}

.chart-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  pointer-events: none;
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.rank-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.rank-index {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-top: 1px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 45%);
  border-radius: 6px;
}

.rank-index.is-top {
  color: #fff;
  background: hsl(var(--primary));
}

.rank-main {
  flex: 1;
  min-width: 0;
}

.rank-name {
  overflow: hidden;
  font-size: 12px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-meta {
  margin-top: 2px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.rank-bar {
  height: 4px;
  margin-top: 6px;
  overflow: hidden;
  background: hsl(var(--muted) / 55%);
  border-radius: 999px;
}

.rank-bar span {
  display: block;
  height: 100%;
  background: hsl(var(--primary));
  border-radius: 999px;
}

.report-table-card :deep(.vxe-toolbar) {
  padding: 0 0 8px;
}

@media (max-width: 1280px) {
  .ocpx-overview {
    overflow-y: auto;
  }

  .kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .report-main {
    flex: none;
    max-height: none;
  }

  .report-chart-card {
    min-height: 300px;
  }

  .report-rank-card {
    min-height: 260px;
  }

  .report-table-card {
    min-height: 360px;
  }
}

@media (max-width: 1000px) {
  .kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1100px) {
  .report-main {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 720px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .filter-field:first-child {
    min-width: 100%;
  }
}
</style>
