<script lang="ts" setup name="AttributionEventAnalysis">
import type { ECOption, EchartsUIType } from '@vben/plugins/echarts';
import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AnalysisCompareItem,
  AnalysisEventDetailResponse,
  AnalysisFieldMeta,
  AnalysisFieldRef,
  AnalysisFilter,
  AnalysisMetricMeta,
  AnalysisQueryResponse,
} from '#/api/models/attribution_analysis';
import type {
  EventAttributeItem,
  EventConfigItem,
} from '#/api/models/attribution';

import { computed, nextTick, onMounted, ref } from 'vue';

import { Page, useVbenDrawer, useVbenModal } from '@vben/common-ui';
import { EchartsUI, useEcharts } from '@vben/plugins/echarts';

import {
  Button,
  Card,
  Drawer,
  Empty,
  List,
  message,
  RangePicker,
  Segmented,
  Select,
  Tag,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { attributionAnalysisApi } from '#/api/core/attribution_analysis';
import {
  eventAttributeApi,
  eventConfigApi,
} from '#/api/core/attribution';
import { projectApi } from '#/api/core/marketing';
import type { TemplateDto } from '#/api/models';
import ReportTemplateListDrawer from '#/views/marketing/report/components/ReportTemplateListDrawer.vue';
import ReportTemplateSaveModal from '#/views/marketing/report/components/ReportTemplateSaveModal.vue';

import AnalysisCompareCards from '../components/AnalysisCompareCards.vue';
import AnalysisDimensionRows from '../components/AnalysisDimensionRows.vue';
import AnalysisFilterRows from '../components/AnalysisFilterRows.vue';

interface EventMetricDraft {
  aggregation: string;
  eventConfigId?: string;
  field?: AnalysisFieldRef;
  filters: AnalysisFilter[];
  key: string;
  metaKey: string;
  name: string;
  targetType: 'event' | 'property';
}

const projects = ref<Array<{ label: string; value: string }>>([]);
const projectId = ref('');
const events = ref<EventConfigItem[]>([]);
const fields = ref<AnalysisFieldMeta[]>([]);
const sourceLoading = ref(false);
const querying = ref(false);
const result = ref<AnalysisQueryResponse | null>(null);

const dateRange = ref<[string, string]>([
  dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
  dayjs().format('YYYY-MM-DD'),
]);
const granularity = ref<'day' | 'hour' | 'month' | 'week'>('day');
const compareMode = ref<'CUSTOM' | 'NONE' | 'PREVIOUS_PERIOD' | 'YOY'>(
  'PREVIOUS_PERIOD',
);
const customCompareRange = ref<[string, string]>();
const metrics = ref<EventMetricDraft[]>([]);
const globalFilters = ref<AnalysisFilter[]>([]);
const globalLogic = ref<'AND' | 'OR'>('AND');
const dims = ref<Array<{ field: any; key: string; label: string }>>([]);

const detailOpen = ref(false);
const detailLoading = ref(false);
const detail = ref<AnalysisEventDetailResponse | null>(null);
const templateData = ref<Record<string, any>>({});

const [SaveTemplateModal, saveTemplateModalApi] = useVbenModal({
  connectedComponent: ReportTemplateSaveModal,
});
const [TemplateDrawer, templateDrawerApi] = useVbenDrawer({
  connectedComponent: ReportTemplateListDrawer,
});

const chartRef = ref<EchartsUIType>();
const { renderEcharts } = useEcharts(chartRef);
const chartMode = ref<'compare' | 'funnel' | 'pie' | 'trend'>('trend');

const chartModeOptions: Array<{
  label: string;
  value: 'compare' | 'funnel' | 'pie' | 'trend';
}> = [
  { label: '趋势', value: 'trend' },
  { label: '对比', value: 'compare' },
  { label: '占比', value: 'pie' },
  { label: '漏斗', value: 'funnel' },
];

function setChartMode(value: 'compare' | 'funnel' | 'pie' | 'trend') {
  chartMode.value = value;
  void nextTick(() => renderChart());
}

const compareItems = computed(() => result.value?.compare?.items || []);

const compareModeOptions = [
  { label: '不对比', value: 'NONE' },
  { label: '环比上一周期', value: 'PREVIOUS_PERIOD' },
  { label: '同比去年同期', value: 'YOY' },
  { label: '自定义基线', value: 'CUSTOM' },
];

const granularityOptions = [
  { label: '按天', value: 'day' },
  { label: '按周', value: 'week' },
  { label: '按月', value: 'month' },
  { label: '按小时', value: 'hour' },
];

const eventOptions = computed(() =>
  events.value.map((event) => ({
    label: `${event.eventDisplayName || event.eventName} (${event.eventName})`,
    value: String(event.id),
  })),
);

const EVENT_METRICS: AnalysisMetricMeta[] = [
  { aggregation: 'COUNT', displayName: '总次数', key: 'event_total_count', kind: 'ATOMIC', scope: 'EVENT', unit: 'NUMBER' },
  { aggregation: 'COUNT_DISTINCT', displayName: '去重用户数', key: 'event_distinct_users', kind: 'ATOMIC', scope: 'EVENT', unit: 'NUMBER' },
  { aggregation: 'COUNT_PER_USER', displayName: '人均次数', key: 'event_avg_times_per_user', kind: 'DERIVED', scope: 'EVENT', unit: 'NUMBER' },
  { aggregation: 'SUM', displayName: '事件值 SUM', key: 'event_value_sum', kind: 'ATOMIC', scope: 'EVENT', unit: 'NUMBER' },
  { aggregation: 'AVG', displayName: '事件值 AVG', key: 'event_value_avg', kind: 'ATOMIC', scope: 'EVENT', unit: 'NUMBER' },
  { aggregation: 'P50', displayName: '事件值 P50', key: 'event_value_p50', kind: 'ATOMIC', scope: 'EVENT', unit: 'NUMBER' },
  { aggregation: 'P90', displayName: '事件值 P90', key: 'event_value_p90', kind: 'ATOMIC', scope: 'EVENT', unit: 'NUMBER' },
];

const OPERATORS_BY_TYPE: Record<string, string[]> = {
  DATE: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'BETWEEN', 'IS_NULL', 'IS_NOT_NULL'],
  NUMBER: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'BETWEEN', 'IN', 'NOT_IN', 'IS_NULL', 'IS_NOT_NULL'],
  STRING: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'IN', 'NOT_IN', 'CONTAINS', 'IS_NULL', 'IS_NOT_NULL'],
};

function fieldOption(
  type: 'event' | 'properties',
  id: string,
  displayName: string,
  scope: 'EVENT' | 'USER',
  dataType = 'STRING',
  groupable = true,
): AnalysisFieldMeta {
  return {
    dataType,
    displayName,
    field: { id, type },
    filterable: true,
    groupable,
    key: `${type}:${id}`,
    operators: OPERATORS_BY_TYPE[dataType] || OPERATORS_BY_TYPE.STRING!,
    scope,
  };
}

function eventFieldOptions(eventItems: EventConfigItem[]) {
  return eventItems.map((event) =>
    fieldOption(
      'event',
      String(event.id),
      event.eventDisplayName || event.eventName,
      'EVENT',
      'NUMBER',
    ),
  );
}

function propertyFields(attributes: EventAttributeItem[]) {
  return attributes.map((attr) => {
    const category = (attr.category || 'EVENT').toUpperCase();
    const scope = category === 'USER' || category === 'DEVICE' ? 'USER' : 'EVENT';
    const dataType = ['DATE', 'NUMBER'].includes(String(attr.type).toUpperCase())
      ? String(attr.type).toUpperCase()
      : 'STRING';
    return fieldOption(
      'properties',
      String(attr.id),
      attr.displayName || attr.name,
      scope,
      dataType,
    );
  });
}

const metricOptions = computed(() =>
  EVENT_METRICS.map((metric) => ({
    label: metric.displayName,
    value: metric.key,
  })),
);

const PROPERTY_METRIC_KEYS = new Set([
  'event_value_avg',
  'event_value_p50',
  'event_value_p90',
  'event_value_sum',
]);

const propertyMetricOptions = computed(() =>
  EVENT_METRICS.filter((metric) => PROPERTY_METRIC_KEYS.has(metric.key)).map(
    (metric) => ({
      label: metric.displayName,
      value: metric.key,
    }),
  ),
);

const metricMetaMap = computed(() => {
  const map = new Map<string, AnalysisMetricMeta>();
  for (const metric of EVENT_METRICS) {
    map.set(metric.key, metric);
  }
  return map;
});

const filterFields = computed(() =>
  fields.value.filter((field) => field.filterable),
);
const dimensionFields = computed(() =>
  fields.value.filter((field) => field.groupable),
);
const eventPropertyFields = computed(() =>
  fields.value.filter(
    (field) => field.field.type === 'properties' && field.scope === 'EVENT',
  ),
);
const numericEventPropertyFields = computed(() =>
  eventPropertyFields.value.filter((field) => field.dataType === 'NUMBER'),
);
const numericEventPropertyOptions = computed(() =>
  numericEventPropertyFields.value.map((field) => ({
    label: field.displayName,
    value: field.key,
  })),
);

function propertyFieldKey(field?: AnalysisFieldRef) {
  return field ? `${field.type}:${field.id}` : undefined;
}

function onMetricPropertyChange(index: number, key?: string) {
  const field = fields.value.find((item) => item.key === key)?.field;
  metrics.value = metrics.value.map((metric, idx) =>
    idx === index ? { ...metric, field } : metric,
  );
}

function onMetricTargetChange(index: number, targetType: 'event' | 'property') {
  const current = metrics.value[index];
  if (!current) return;
  const metric =
    targetType === 'property'
      ? EVENT_METRICS.find((item) => item.key === current.metaKey && PROPERTY_METRIC_KEYS.has(item.key)) ||
        EVENT_METRICS.find((item) => item.key === 'event_value_sum')
      : EVENT_METRICS[0];
  if (!metric) return;
  const field =
    targetType === 'property'
      ? current.field || numericEventPropertyFields.value[0]?.field
      : undefined;
  metrics.value = metrics.value.map((item, idx) =>
    idx === index
      ? {
          ...fromMeta(metric, index, item.eventConfigId, targetType, field),
          filters: item.filters,
        }
      : item,
  );
}
const compareModeLabels: Record<string, string> = {
  CUSTOM: '对比自定义基线',
  NONE: '未开启对比',
  PREVIOUS_PERIOD: '环比上一周期',
  YOY: '对比去年同期',
};
const compareModeLabel = computed(
  () => compareModeLabels[compareMode.value] || '对比上一周期',
);

const summaryCards = computed(() => {
  if (!result.value) return [];
  const labelMap = new Map<string, string>();
  for (const column of result.value.columns) {
    if (column.role === 'METRIC') {
      labelMap.set(column.key, column.label);
    }
  }
  for (const metric of metrics.value) {
    if (!labelMap.has(metric.key)) labelMap.set(metric.key, metric.name);
  }
  const compareMap = new Map(
    compareItems.value.map((item) => [item.metricKey, item]),
  );
  return Object.entries(result.value.summary).map(([key, value]) => ({
    compare: compareMap.get(key),
    key,
    label: labelMap.get(key) || key,
    value: formatValue(value),
  }));
});

function summaryChangeText(item?: AnalysisCompareItem) {
  if (!item || item.changeRate === null || item.changeRate === undefined) {
    return '—';
  }
  const number = Number(item.changeRate);
  if (!Number.isFinite(number)) return String(item.changeRate);
  const suffix =
    item.currentRate !== null && item.currentRate !== undefined ? 'pp' : '%';
  return `${number > 0 ? '+' : ''}${number.toFixed(2)}${suffix}`;
}

const chartMetricLabels = computed(() => {
  const map = new Map<string, string>();
  for (const metric of metrics.value) {
    map.set(metric.key, metric.name);
  }
  for (const column of result.value?.columns || []) {
    if (column.role === 'METRIC') {
      map.set(column.key, column.label);
    }
  }
  for (const item of compareItems.value) {
    if (item.metricName) {
      map.set(item.metricKey, item.metricName);
    }
  }
  return map;
});

function metricChartName(metric: { key: string; name: string }) {
  return chartMetricLabels.value.get(metric.key) || metric.name;
}

const gridOptions: VxeGridProps<Record<string, any>> = {
  border: true,
  height: '100%',
  rowConfig: { isHover: true },
  showOverflow: true,
  pagerConfig: { enabled: false },
  columns: [],
  data: [],
};

const [Grid, gridApi] = useVbenVxeGrid({
  gridOptions,
  gridEvents: {
    cellClick: ({ row }: { row: Record<string, any> }) => {
      void openDetail(row);
    },
  },
});

function metricKey(metaKey: string, index: number) {
  return `${metaKey}_${index + 1}`;
}

function fromMeta(
  metric: AnalysisMetricMeta,
  index: number,
  eventConfigId?: string,
  targetType: 'event' | 'property' = 'event',
  field?: AnalysisFieldRef,
): EventMetricDraft {
  return {
    aggregation: metric.aggregation,
    eventConfigId,
    field,
    filters: [],
    key: metricKey(metric.key, index),
    metaKey: metric.key,
    name: metric.displayName,
    targetType,
  };
}

function pickList<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

async function loadProjects() {
  const response = (await projectApi.fetchProjectList({
    page: 1,
    pageSize: 9999,
    size: 9999,
  })) as any;
  const items = response?.items || response || [];
  projects.value = items.map((item: any) => ({
    label: item.name,
    value: String(item.id),
  }));
  if (!projectId.value && projects.value[0]) {
    projectId.value = projects.value[0].value;
  }
}

async function loadSources() {
  if (!projectId.value) return;
  sourceLoading.value = true;
  try {
    const [eventResponse, attributeResponse] = await Promise.all([
      eventConfigApi.fetchGetEventConfigList({
        page: 1,
        pageSize: 9999,
        projectId: projectId.value,
      }),
      eventAttributeApi.fetchAttributeList({
        category: '',
        displayName: '',
        name: '',
        page: 1,
        pageSize: 9999,
        projectId: projectId.value,
        type: '',
      }),
    ]);
    events.value = pickList<EventConfigItem>(eventResponse);
    fields.value = [
      ...eventFieldOptions(events.value),
      ...propertyFields(pickList<EventAttributeItem>(attributeResponse)),
    ];
    metrics.value = [
      fromMeta(
        EVENT_METRICS[0]!,
        0,
        events.value[0] ? String(events.value[0].id) : undefined,
        'event',
      ),
    ];
    globalFilters.value = [];
    dims.value = [];
    result.value = null;
    detail.value = null;
  } finally {
    sourceLoading.value = false;
  }
}

function onProjectChange() {
  void loadSources();
}

function onMetricEventChange(index: number, eventConfigId: string) {
  metrics.value = metrics.value.map((metric, idx) =>
    idx === index ? { ...metric, eventConfigId } : metric,
  );
}

function onMetricMetaChange(index: number, metaKey: string) {
  const metric = metricMetaMap.value.get(metaKey);
  if (!metric) return;
  metrics.value = metrics.value.map((item, idx) =>
    idx === index
      ? {
          ...fromMeta(
            metric,
            index,
            item.eventConfigId,
            item.targetType,
            item.field,
          ),
          filters: item.filters,
        }
      : item,
  );
}

function addMetric() {
  const used = new Set(metrics.value.map((metric) => metric.metaKey));
  const metric =
    EVENT_METRICS.find((item) => !used.has(item.key)) || EVENT_METRICS[0];
  if (!metric) return;
  const eventConfigId =
    metrics.value[metrics.value.length - 1]?.eventConfigId ||
    (events.value[0] ? String(events.value[0].id) : undefined);
  metrics.value = [
    ...metrics.value,
    fromMeta(metric, metrics.value.length, eventConfigId, 'event'),
  ];
}

function removeMetric(index: number) {
  metrics.value = metrics.value.filter((_, idx) => idx !== index).map((metric, idx) => ({
    ...metric,
    key: metricKey(metric.metaKey, idx),
  }));
}

function resetFilters() {
  globalFilters.value = [];
  globalLogic.value = 'AND';
  dims.value = [];
  compareMode.value = 'PREVIOUS_PERIOD';
  customCompareRange.value = undefined;
}

function buildCompare() {
  if (compareMode.value === 'NONE') return undefined;
  if (compareMode.value === 'CUSTOM') {
    if (!customCompareRange.value) {
      throw new Error('请选择自定义对比区间');
    }
    return {
      confidence: 0.95,
      customRange: [...customCompareRange.value],
      mode: 'CUSTOM' as const,
    };
  }
  return {
    confidence: 0.95,
    mode: compareMode.value,
  };
}

function buildRequest() {
  if (!dateRange.value?.[0] || !dateRange.value?.[1]) {
    throw new Error('请选择时间范围');
  }
  if (metrics.value.length === 0) {
    throw new Error('请至少选择一个指标');
  }
  if (metrics.value.some((metric) => !metric.eventConfigId)) {
    throw new Error('请为每个指标选择分析事件');
  }
  if (
    metrics.value.some(
      (metric) => metric.targetType === 'property' && !metric.field,
    )
  ) {
    throw new Error('属性指标需要选择分析属性');
  }
  const requestEventIds = [
    ...new Set(
      metrics.value
        .map((metric) => metric.eventConfigId)
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  return {
    compare: buildCompare(),
    dateTimeRange: [...dateRange.value],
    dims: dims.value,
    eventConfigIds: requestEventIds,
    globalFilters: globalFilters.value.length
      ? { filters: globalFilters.value, logic: globalLogic.value }
      : undefined,
    metrics: metrics.value.map((metric) => ({
      aggregation: metric.aggregation,
      eventConfigIds: metric.eventConfigId ? [metric.eventConfigId] : [],
      field: metric.field,
      filters: metric.filters,
      key: metric.key,
      metricKey: metric.metaKey,
      name: metric.name,
    })),
    page: 1,
    pageSize: 200,
    projectId: projectId.value,
    timeGranularity: granularity.value,
  };
}

async function runQuery() {
  let request;
  try {
    request = buildRequest();
  } catch (error: any) {
    message.warning(error.message);
    return;
  }
  querying.value = true;
  try {
    result.value = await attributionAnalysisApi.queryEvent(request);
    message.success('分析完成');
    await nextTick();
    renderChart();
    updateGrid();
  } finally {
    querying.value = false;
  }
}

function buildTemplateData() {
  return JSON.parse(
    JSON.stringify({
      compareMode: compareMode.value,
      customCompareRange: customCompareRange.value,
      dims: dims.value,
      globalFilters: globalFilters.value,
      globalLogic: globalLogic.value,
      metrics: metrics.value,
      projectId: projectId.value,
      timeGranularity: granularity.value,
    }),
  );
}

function openSaveTemplate() {
  templateData.value = buildTemplateData();
  saveTemplateModalApi.setData({});
  saveTemplateModalApi.open();
}

async function handleUseTemplate(row: TemplateDto) {
  const config = (row.template || {}) as Record<string, any>;
  const targetProject = String(config.projectId || projectId.value);
  if (targetProject && targetProject !== projectId.value) {
    projectId.value = targetProject;
    await loadSources();
  }
  metrics.value = (config.metrics || []).map(
    (metric: any, index: number) => ({
      aggregation: metric.aggregation || 'COUNT',
      eventConfigId: metric.eventConfigId,
      field: metric.field,
      filters: (metric.filters || []).map((filter: any) => ({ ...filter })),
      key: metric.key || metricKey(metric.metaKey || 'event_total_count', index),
      metaKey: metric.metaKey || metric.metricKey || 'event_total_count',
      name: metric.name || '指标',
      targetType: metric.targetType || 'event',
    }),
  );
  globalFilters.value = (config.globalFilters || []).map((filter: any) => ({
    ...filter,
  }));
  globalLogic.value = config.globalLogic || 'AND';
  dims.value = (config.dims || []).map((dim: any) => ({ ...dim }));
  granularity.value = config.timeGranularity || 'day';
  compareMode.value = config.compareMode || 'PREVIOUS_PERIOD';
  customCompareRange.value =
    Array.isArray(config.customCompareRange) &&
    config.customCompareRange.length >= 2
      ? [
          String(config.customCompareRange[0]),
          String(config.customCompareRange[1]),
        ]
      : undefined;
  await runQuery();
}

function themeColor(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value ? `hsl(${value})` : fallback;
}

function renderEmptyChart(messageText: string) {
  renderEcharts({
    graphic: {
      left: 'center',
      style: {
        fill: themeColor('--muted-foreground', 'inherit'),
        fontSize: 12,
        text: messageText,
      },
      top: 'middle',
      type: 'text',
    },
  } as ECOption);
}

function renderChart() {
  if (!result.value) return;
  if (chartMode.value === 'trend') {
    renderTrendChart();
  } else if (chartMode.value === 'compare') {
    renderCompareChart();
  } else if (chartMode.value === 'pie') {
    renderPieChart();
  } else {
    renderFunnelChart();
  }
}

function renderTrendChart() {
  if (!result.value?.trend?.labels?.length) {
    renderEmptyChart('当前查询未返回趋势数据');
    return;
  }
  let labels = result.value.trend.labels;
  let seriesData = result.value.trend.series.map((item) =>
    item.data.map((value) => Number(value) || 0),
  );
  if (granularity.value === 'day' && dateRange.value?.[0] && dateRange.value?.[1]) {
    const days: string[] = [];
    let cursor = dayjs(dateRange.value[0]);
    const end = dayjs(dateRange.value[1]);
    while (!cursor.isAfter(end) && days.length <= 90) {
      days.push(cursor.format('YYYY-MM-DD'));
      cursor = cursor.add(1, 'day');
    }
    if (days.length) {
      const sourceLabels = labels.map((label) => String(label).slice(0, 10));
      seriesData = seriesData.map((data) => {
        const map = new Map(sourceLabels.map((label, index) => [label, data[index]]));
        return days.map((day) => Number(map.get(day)) || 0);
      });
      labels = days;
    }
  }
  const series = result.value.trend.series.map((item, index) => ({
    areaStyle: index === 0 ? { opacity: 0.08 } : undefined,
    data: seriesData[index],
    name: item.name,
    showSymbol: true,
    smooth: true,
    type: 'line' as const,
  }));
  renderEcharts({
    grid: { bottom: 36, left: 48, right: 20, top: 34 },
    legend: { top: 0 },
    series,
    tooltip: { trigger: 'axis' },
    xAxis: { boundaryGap: false, data: labels, type: 'category' },
    yAxis: { type: 'value' },
  });
}

function renderCompareChart() {
  const items = result.value?.compare?.items || [];
  if (!items.length) {
    renderEmptyChart('当前未开启周期对比或对比无数据');
    return;
  }
  renderEcharts({
    grid: { bottom: 56, left: 52, right: 20, top: 34 },
    legend: { top: 0 },
    series: [
      {
        barMaxWidth: 24,
        data: items.map((item) => Number(item.current) || 0),
        name: '当前周期',
        type: 'bar',
      },
      {
        barMaxWidth: 24,
        data: items.map((item) => Number(item.baseline) || 0),
        name: '基线周期',
        type: 'bar',
      },
    ],
    tooltip: { trigger: 'axis' },
    xAxis: {
      axisLabel: {
        formatter: (value: string) =>
          value.length > 12 ? `${value.slice(0, 12)}…` : value,
        interval: 0,
        rotate: items.length > 5 ? 20 : 0,
      },
      data: items.map((item) => item.metricName),
      type: 'category',
    },
    yAxis: { type: 'value' },
  });
}

function toNumber(value: unknown) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function metricValue(key: string) {
  if (!result.value) return 0;
  const summaryValue = toNumber(result.value.summary[key]);
  if (summaryValue !== null) return summaryValue;
  const compareValue = toNumber(
    result.value.compare?.items.find((item) => item.metricKey === key)?.current,
  );
  if (compareValue !== null) return compareValue;
  return result.value.rows.reduce(
    (sum, row) => sum + (toNumber(row[key]) || 0),
    0,
  );
}

function renderPieChart() {
  if (!result.value) return;
  const firstDim = dims.value[0];
  let data: Array<{ name: string; value: number }> = [];
  const metricsWithData = metrics.value.filter((metric) =>
    result.value?.rows.some((row) => (Number(row[metric.key]) || 0) > 0),
  );
  const pieMetric = firstDim ? (metricsWithData[0] ?? metrics.value[0]) : metrics.value[0];
  if (pieMetric && firstDim && result.value.rows.length) {
    data = result.value.rows
      .slice(0, 10)
      .map((row) => ({
        name: String(row[firstDim.key] ?? '—'),
        value: Number(row[pieMetric.key]) || 0,
      }))
      .filter((item) => item.value > 0);
  }
  if (!data.length) {
    data = metrics.value
      .map((metric) => ({
        name: metricChartName(metric),
        value: metricValue(metric.key),
      }))
      .filter((item) => item.value > 0);
  }
  if (!data.length) {
    renderEmptyChart('暂无可用于占比分析的数据');
    return;
  }
  renderEcharts({
    legend: { bottom: 0 },
    series: [
      {
        center: ['50%', '46%'],
        data,
        label: { formatter: '{b}\n{d}%' },
        radius: ['38%', '68%'],
        type: 'pie',
      },
    ],
    tooltip: { trigger: 'item' },
  } as ECOption);
}

function renderFunnelChart() {
  if (!result.value) return;
  const data = metrics.value
    .map((metric) => ({
      name: metricChartName(metric),
      value: metricValue(metric.key),
    }))
    .filter((item) => item.value > 0);
  if (!data.length) {
    renderEmptyChart('暂无可用于漏斗分析的数据');
    return;
  }
  const maxValue = Math.max(...data.map((item) => item.value));
  renderEcharts({
    animation: false,
    series: [
      {
        bottom: 20,
        data,
        funnelAlign: 'center',
        gap: 2,
        label: { formatter: '{b}: {c}', position: 'inside', show: true },
        left: '10%',
        max: maxValue,
        min: 0,
        name: '指标漏斗',
        sort: 'none',
        top: 24,
        type: 'funnel',
        width: '80%',
      },
    ],
    tooltip: { trigger: 'item' },
  } as ECOption);
}

function updateGrid() {
  if (!result.value) return;
  const columns = result.value.columns.map((column) => {
    const fieldLabel =
      fields.value.find((field) => field.key === column.key)?.displayName ||
      column.label;
    return {
      align: column.role === 'METRIC' ? ('right' as const) : ('left' as const),
      field: column.key,
      minWidth: column.role === 'DIMENSION' ? 180 : 150,
      title:
        column.role === 'DIMENSION' ? fieldLabel : column.label,
    };
  });
  gridApi.setGridOptions({ columns, data: result.value.rows });
}

async function openDetail(row: Record<string, any>) {
  if (!result.value?.queryId) return;
  const groupKey = dims.value.map((dim) => ({
    field: dim.field,
    value: row[dim.key],
  }));
  detailOpen.value = true;
  detailLoading.value = true;
  try {
    detail.value = await attributionAnalysisApi.fetchEventDetail({
      groupKey,
      page: 1,
      pageSize: 50,
      queryId: result.value.queryId,
    });
  } finally {
    detailLoading.value = false;
  }
}

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  if (Number.isFinite(number) && `${value}`.trim() !== '') {
    return number.toLocaleString('zh-CN', {
      maximumFractionDigits: 2,
    });
  }
  return String(value);
}

function downloadBase64(contentBase64: string, fileName: string) {
  const binary = atob(contentBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName || 'analysis.csv';
  link.click();
  URL.revokeObjectURL(url);
}

async function exportResult() {
  if (!result.value) return;
  const response = await attributionAnalysisApi.exportResult({
    format: 'CSV',
    queryId: result.value.queryId,
    scope: 'GROUP',
  });
  downloadBase64(response.contentBase64, response.fileName);
}

async function exportCompare() {
  if (!result.value?.compare) return;
  const response = await attributionAnalysisApi.exportCompare({
    format: 'CSV',
    queryId: result.value.queryId,
    scope: 'SUMMARY',
  });
  downloadBase64(response.contentBase64, response.fileName);
}

onMounted(async () => {
  await loadProjects();
  await loadSources();
});
</script>

<template>
  <Page auto-content-height content-class="h-full overflow-hidden p-3">
    <div class="analysis-page">
      <Card :bordered="false" class="toolbar-card">
        <div class="toolbar-row">
          <Select
            v-model:value="projectId"
            :loading="sourceLoading"
            :options="projects"
            class="project-select"
            placeholder="选择项目"
            show-search
            @change="onProjectChange"
          />
          <RangePicker
            v-model:value="dateRange"
            :allow-clear="false"
            value-format="YYYY-MM-DD"
          />
          <Segmented v-model:value="granularity" :options="granularityOptions" />
          <Select
            v-model:value="compareMode"
            :options="compareModeOptions"
            class="compare-select"
          />
          <RangePicker
            v-if="compareMode === 'CUSTOM'"
            v-model:value="customCompareRange"
            value-format="YYYY-MM-DD"
          />
          <div class="toolbar-spacer"></div>
          <Button :loading="querying" type="primary" @click="runQuery">
            开始分析
          </Button>
          <Button :disabled="!result" @click="openSaveTemplate">
            保存模板
          </Button>
          <Button @click="templateDrawerApi.open()">选择模板</Button>
          <Button :disabled="!result" @click="exportResult">导出</Button>
        </div>
      </Card>

      <div class="analysis-layout">
        <Card :bordered="false" class="config-card">
          <template #title>
            <div class="config-title">
              <span>分析配置</span>
              <Tag color="blue">{{ metrics.length }} 个指标</Tag>
            </div>
          </template>
          <div class="config-scroll">
            <section class="config-section">
              <div class="section-head">
                <strong>指标配置</strong>
                <span>{{ metrics.length }} 个</span>
              </div>
              <List
                v-if="metrics.length"
                :data-source="metrics"
                :split="false"
                class="metric-scroll"
                size="small"
              >
                <template #renderItem="{ item: metric, index }">
                  <List.Item class="metric-list-item">
                    <Card :bordered="false" class="metric-card" size="small">
                      <div class="metric-card-header">
                        <span :class="['metric-order', `tint-${index % 4}`]">
                          {{ index + 1 }}
                        </span>
                        <Segmented
                          :options="[
                            { label: '事件', value: 'event' },
                            { label: '属性', value: 'property' },
                          ]"
                          :value="metric.targetType"
                          class="metric-target-switch"
                          size="small"
                          @change="(value) => onMetricTargetChange(index, value as 'event' | 'property')"
                        />
                        <Button
                          danger
                          size="small"
                          type="text"
                          @click="removeMetric(index)"
                        >
                          ×
                        </Button>
                      </div>
                      <div class="metric-head">
                        <Select
                          :options="
                            metric.targetType === 'property'
                              ? propertyMetricOptions
                              : metricOptions
                          "
                          :value="metric.metaKey"
                          class="metric-select"
                          @change="(value) => onMetricMetaChange(index, String(value))"
                        />
                      </div>
                      <div class="metric-event-row">
                        <span>
                          {{ metric.targetType === 'property' ? '事件范围' : '事件' }}
                        </span>
                        <Select
                          :options="eventOptions"
                          :value="metric.eventConfigId"
                          class="metric-event-select"
                          option-filter-prop="label"
                          placeholder="选择事件"
                          show-search
                          size="small"
                          @change="(value) => onMetricEventChange(index, String(value))"
                        />
                      </div>
                      <div
                        v-if="metric.targetType === 'property'"
                        class="metric-event-row"
                      >
                        <span>属性</span>
                        <Select
                          :options="numericEventPropertyOptions"
                          :value="propertyFieldKey(metric.field)"
                          class="metric-event-select"
                          option-filter-prop="label"
                          placeholder="选择数值属性"
                          show-search
                          size="small"
                          @change="(value) => onMetricPropertyChange(index, value ? String(value) : undefined)"
                        />
                      </div>
                      <div class="metric-meta">
                        {{ metric.aggregation }}
                      </div>
                      <div class="metric-filter-area">
                        <AnalysisFilterRows
                          v-model="metric.filters"
                          :fields="filterFields"
                        />
                      </div>
                    </Card>
                  </List.Item>
                </template>
              </List>
              <div v-else class="section-empty">暂无指标，请添加指标</div>
              <Button block size="small" type="dashed" @click="addMetric">
                + 添加指标
              </Button>
            </section>

            <section class="config-section">
              <div class="section-head">
                <strong>全局筛选</strong>
                <Select
                  v-model:value="globalLogic"
                  :options="[
                    { label: 'AND', value: 'AND' },
                    { label: 'OR', value: 'OR' },
                  ]"
                  size="small"
                  style="width: 76px"
                />
              </div>
              <AnalysisFilterRows
                v-model="globalFilters"
                :fields="filterFields"
              />
            </section>

            <section class="config-section">
              <div class="section-head">
                <strong>分组维度</strong>
                <span>{{ dims.length }} 个</span>
              </div>
              <AnalysisDimensionRows
                v-model="dims"
                :fields="dimensionFields"
              />
            </section>
          </div>
          <div class="config-footer">
            <Button @click="resetFilters">重置</Button>
            <Button :loading="querying" type="primary" @click="runQuery">
              开始分析
            </Button>
          </div>
        </Card>

        <div class="result-column">
          <Card
            v-if="!result"
            :bordered="false"
            class="result-card default-result-card"
            title="分析结果"
          >
            <Empty
              :image-style="{ height: '64px' }"
              description="左侧选择项目和事件、配置指标后，点击“开始分析”查看结果"
            />
          </Card>
          <Card
            v-if="result"
            :bordered="false"
            class="result-card"
            title="分析结果"
          >
            <template #extra>
              <span class="muted">
                更新于 {{ result.dataUpdatedAt || '—' }}
              </span>
            </template>
            <div v-if="summaryCards.length" class="summary-grid">
              <div
                v-for="(item, index) in summaryCards"
                :key="item.key"
                :class="['summary-item', `tint-${index % 4}`]"
              >
                <span>{{ item.label }}</span>
                <strong>{{ item.value }}</strong>
                <div
                  v-if="item.compare"
                  class="summary-change"
                  :class="
                    (Number(item.compare.changeRate) || 0) >= 0 ? 'up' : 'down'
                  "
                >
                  <span>
                    {{ (Number(item.compare.changeRate) || 0) >= 0 ? '↑' : '↓' }}
                    {{ summaryChangeText(item.compare) }}
                  </span>
                  <span class="summary-change-label">
                    {{ compareModeLabel }}
                  </span>
                </div>
                <div v-else class="summary-change none">
                  暂无对比
                </div>
              </div>
            </div>
            <Empty v-else description="暂无汇总数据" />
          </Card>

          <Card
            v-if="result"
            :bordered="false"
            class="result-card"
            title="图表分析"
          >
            <template #extra>
              <div class="chart-mode-tabs">
                <button
                  v-for="option in chartModeOptions"
                  :key="option.value"
                  :class="{ active: chartMode === option.value }"
                  @click="setChartMode(option.value)"
                >
                  {{ option.label }}
                </button>
              </div>
            </template>
            <EchartsUI ref="chartRef" class="chart-canvas" />
          </Card>

          <Card
            v-if="result && compareItems.length"
            :bordered="false"
            class="result-card"
          >
            <template #title>
              <div class="card-title-row">
                <span>周期对比</span>
                <Tag color="blue">
                  {{ result.compare?.currentRange?.join(' ~ ') }} vs
                  {{ result.compare?.baselineRange?.join(' ~ ') }}
                </Tag>
              </div>
            </template>
            <template #extra>
              <Button size="small" @click="exportCompare">导出对比</Button>
            </template>
            <AnalysisCompareCards :items="compareItems" />
          </Card>

          <Card
            v-if="result"
            :bordered="false"
            class="result-card result-grid-card"
            title="分组明细"
          >
            <template #extra>
              <span class="muted">
                共 {{ result.rows.length }} 组 · 点击行查看事件明细
              </span>
            </template>
            <Grid />
          </Card>
        </div>
      </div>
    </div>

    <Drawer
      v-model:open="detailOpen"
      :width="760"
      title="事件明细"
    >
      <div v-if="detailLoading" class="detail-loading">加载中…</div>
      <template v-else>
        <div class="detail-summary">
          共 {{ detail?.total ?? 0 }} 条事件，当前展示前
          {{ detail?.items?.length ?? 0 }} 条
        </div>
        <div v-if="(detail?.items?.length ?? 0) > 0" class="event-list">
          <div
            v-for="item in detail?.items || []"
            :key="item.eventId"
            class="event-card"
          >
            <div class="event-head">
              <strong>{{ item.eventName || '—' }}</strong>
              <span class="mono">{{ item.eventId }}</span>
              <span class="event-time">{{ item.eventTime }}</span>
            </div>
            <div class="event-meta">
              <span>用户 {{ item.userUid || item.userId || item.anonymousId || '—' }}</span>
              <span>事件值 {{ formatValue(item.eventValue) }}</span>
              <span>次数 {{ item.eventCount ?? '—' }}</span>
            </div>
            <pre v-if="item.properties && Object.keys(item.properties).length" class="event-props">{{
              JSON.stringify(item.properties, null, 2)
            }}</pre>
          </div>
        </div>
        <Empty v-else description="暂无事件明细" />
      </template>
    </Drawer>

    <SaveTemplateModal
      :require-metric="false"
      :search-data="templateData"
      type="event"
    />
    <TemplateDrawer
      :show-subscribe="false"
      type="event"
      @use-template="handleUseTemplate"
    />
  </Page>
</template>

<style scoped lang="scss">
.analysis-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.analysis-head {
  display: flex;
  flex: none;
  gap: 16px;
  align-items: flex-end;
  justify-content: space-between;
  padding: 0 2px;
}

.analysis-head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: hsl(var(--foreground));
}

.analysis-head p {
  margin: 4px 0 0;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.analysis-head-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.toolbar-card {
  flex: none;
  border: 1px solid hsl(var(--border));
}

.toolbar-card :deep(.ant-card-body) {
  padding: 10px 12px;
}

.toolbar-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.toolbar-spacer {
  flex: 1;
}

.project-select {
  width: 210px;
}

.compare-select {
  width: 148px;
}

.analysis-layout {
  display: grid;
  grid-template-columns: 380px minmax(0, 1fr);
  gap: 12px;
  flex: 1;
  min-height: 0;
}

.config-card {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid hsl(var(--border));
  border-radius: 12px;
}

.config-card :deep(.ant-card-head) {
  min-height: 46px;
  padding: 0 14px;
  border-bottom: 1px solid hsl(var(--border));
  background: hsl(var(--muted) / 12%);
}

.config-card :deep(.ant-card-head-title) {
  padding: 10px 0;
}

.config-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0;
}

.config-title {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
}

.config-scroll {
  flex: 1;
  min-height: 0;
  padding: 12px;
  overflow-y: auto;
  background: hsl(var(--muted) / 8%);
}

.config-section {
  padding: 12px;
  margin-bottom: 10px;
  background: hsl(var(--background));
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
}

.config-section:last-child {
  margin-bottom: 0;
}

.section-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
}

.section-head strong {
  display: flex;
  gap: 6px;
  align-items: center;
  font-weight: 600;
}

.section-head strong::before {
  width: 3px;
  height: 12px;
  content: '';
  background: hsl(var(--primary));
  border-radius: 999px;
}

.section-head span {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.section-empty {
  padding: 10px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  text-align: center;
  border: 1px dashed hsl(var(--border));
  border-radius: 7px;
}

.metric-event-row {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: 7px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.metric-event-select {
  flex: 1;
  min-width: 0;
}

.default-result-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.default-result-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 0;
}

.metric-scroll {
  max-height: 430px;
  padding-right: 2px;
  overflow-y: auto;
}

.metric-scroll :deep(.ant-list-item) {
  width: 100%;
}

.metric-list-item {
  padding: 0 0 8px !important;
  border-block-end: none !important;
}

.metric-card {
  width: 100%;
  height: 236px;
  overflow: hidden;
  background: hsl(var(--muted) / 20%);
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.metric-card :deep(.ant-card-body) {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 10px;
}

.metric-filter-area {
  flex: 1;
  min-height: 0;
  padding-right: 2px;
  overflow-y: auto;
}

.metric-head {
  display: flex;
  gap: 4px;
  align-items: center;
}

.metric-card-header {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-bottom: 7px;
}

.metric-order {
  width: 20px;
  height: 20px;
  flex: none;
  display: grid;
  place-items: center;
  font-size: 9px;
  font-weight: 650;
  color: hsl(var(--tint));
  background: hsl(var(--tint) / 12%);
  border-radius: 6px;
}

.metric-order.tint-0 {
  --tint: 152 57% 36%;
}

.metric-order.tint-1 {
  --tint: 221 83% 53%;
}

.metric-order.tint-2 {
  --tint: 262 83% 58%;
}

.metric-order.tint-3 {
  --tint: 32 95% 44%;
}

.metric-target-switch {
  flex: 1;
  padding: 2px;
  background: hsl(var(--muted) / 45%);
  border-radius: 7px;
}

.metric-target-switch :deep(.ant-segmented-item) {
  flex: 1;
  font-size: 10px;
  text-align: center;
  border-radius: 5px;
}

.metric-target-switch :deep(.ant-segmented-item-selected) {
  color: hsl(var(--primary));
  background: hsl(var(--card));
  box-shadow: 0 1px 2px rgb(16 24 40 / 12%);
  font-weight: 600;
}

.metric-select {
  flex: 1;
  min-width: 0;
}

.metric-meta {
  margin: 5px 0 7px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.config-footer {
  display: flex;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid hsl(var(--border));
}

.config-footer :deep(.ant-btn) {
  flex: 1;
}

.result-column {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  height: 100%;
  overflow-y: auto;
}

.result-card {
  border: 1px solid hsl(var(--border));
  border-radius: 12px;
}

.result-card :deep(.ant-card-head) {
  min-height: 46px;
  padding: 0 16px;
  border-bottom: 1px solid hsl(var(--border));
  background: hsl(var(--muted) / 12%);
}

.result-card :deep(.ant-card-head-title) {
  padding: 10px 0;
  font-size: 13px;
  font-weight: 600;
}

.result-card :deep(.ant-card-body) {
  padding: 14px 16px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
}

.summary-item {
  padding: 12px 14px;
  background: linear-gradient(
    135deg,
    hsl(var(--tint) / 9%),
    hsl(var(--card)) 68%
  );
  border: 1px solid hsl(var(--tint) / 20%);
  border-radius: 10px;
  box-shadow: 0 1px 2px rgb(16 24 40 / 3%);
}

.summary-item.tint-0 {
  --tint: 152 57% 36%;
}

.summary-item.tint-1 {
  --tint: 221 83% 53%;
}

.summary-item.tint-2 {
  --tint: 262 83% 58%;
}

.summary-item.tint-3 {
  --tint: 32 95% 44%;
}

.summary-item span {
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.summary-item strong {
  display: block;
  margin-top: 4px;
  font-size: 22px;
  font-weight: 650;
  color: hsl(var(--foreground));
}

.summary-change {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  margin-top: 4px;
  font-size: 9.5px;
}

.summary-change.up {
  color: hsl(var(--primary));
}

.summary-change.down {
  color: hsl(var(--destructive));
}

.summary-change.none,
.summary-change-label {
  color: hsl(var(--muted-foreground));
}

.chart-canvas {
  width: 100%;
  height: 300px;
}

.chart-mode-tabs {
  display: inline-flex;
  padding: 2px;
  background: hsl(var(--muted) / 40%);
  border-radius: 7px;
}

.chart-mode-tabs button {
  height: 25px;
  padding: 0 10px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  background: transparent;
  border: 0;
  border-radius: 5px;
}

.chart-mode-tabs button.active {
  color: hsl(var(--primary));
  background: hsl(var(--background));
  box-shadow: 0 1px 2px rgb(16 24 40 / 12%);
  font-weight: 600;
}

.card-title-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.table-wrap {
  overflow-x: auto;
}

.compare-metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 10px;
}

.compare-metric-card {
  padding: 10px 12px;
  background: hsl(var(--muted) / 20%);
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.compare-name {
  overflow: hidden;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.compare-current {
  margin-top: 4px;
  font-size: 19px;
  font-weight: 650;
  color: hsl(var(--foreground));
}

.compare-baseline {
  margin-top: 2px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.compare-baseline .up {
  color: hsl(var(--primary));
  font-weight: 600;
}

.compare-baseline .down {
  color: hsl(var(--destructive));
  font-weight: 600;
}

.compare-ci {
  margin: 5px 0;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.compare-table {
  width: 100%;
  border-collapse: collapse;
}

.compare-table th,
.compare-table td {
  padding: 9px 10px;
  font-size: 11px;
  text-align: left;
  border-bottom: 1px solid hsl(var(--border));
  white-space: nowrap;
}

.compare-table th {
  font-weight: 600;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 20%);
}

.result-grid-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 460px;
}

.result-grid-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 12px 16px 16px;
}

.result-grid-card :deep(.vxe-grid) {
  flex: 1;
  min-height: 380px;
}

.muted {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.detail-summary {
  margin-bottom: 10px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.event-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.event-card {
  padding: 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.event-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.event-time {
  margin-left: auto;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.event-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 7px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.event-props {
  max-height: 140px;
  padding: 8px;
  margin: 8px 0 0;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  background: hsl(var(--muted) / 25%);
  border-radius: 6px;
}

.detail-loading {
  padding: 40px 0;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  text-align: center;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
}

@media (max-width: 1100px) {
  .analysis-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .config-card {
    max-height: none;
  }
}
</style>
