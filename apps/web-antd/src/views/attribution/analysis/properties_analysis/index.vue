<script lang="ts" setup name="AttributionUserAnalysis">
import type { EchartsUIType } from '@vben/plugins/echarts';
import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AnalysisCompareItem,
  AnalysisFieldMeta,
  AnalysisFieldValue,
  AnalysisFilter,
  AnalysisMetricMeta,
  AnalysisUserItem,
  AnalysisUserListResponse,
  UserAnalysisInsights,
  UserAnalysisResponse,
  UserValueInsightConfig,
} from '#/api/models/attribution_analysis';
import type {
  EventAttributeItem,
  EventConfigItem,
} from '#/api/models/attribution';

import { computed, nextTick, onMounted, ref, watch } from 'vue';

import { Page, useVbenDrawer, useVbenModal } from '@vben/common-ui';
import { EchartsUI, useEcharts } from '@vben/plugins/echarts';

import {
  Button,
  Card,
  Drawer,
  Dropdown,
  Empty,
  InputNumber,
  List,
  Menu,
  MenuItem,
  message,
  RangePicker,
  Select,
  Tabs,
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

import { notifyExportTask } from '../../utils/exportTask';
import AnalysisCompareCards from '../components/AnalysisCompareCards.vue';
import AnalysisDimensionRows from '../components/AnalysisDimensionRows.vue';
import AnalysisFilterRows from '../components/AnalysisFilterRows.vue';
import UserAttributionPanel from '../components/UserAttributionPanel.vue';
import UserAudienceCards from '../components/UserAudienceCards.vue';
import UserBehaviorPanel from '../components/UserBehaviorPanel.vue';
import UserDetailDrawer from '../components/UserDetailDrawer.vue';
import UserProfilePanel from '../components/UserProfilePanel.vue';
import UserRetentionPanel from '../components/UserRetentionPanel.vue';

interface UserMetricDraft {
  aggregation: string;
  key: string;
  metaKey: string;
  name: string;
}

const projects = ref<Array<{ label: string; value: string }>>([]);
const projectId = ref('');
const fields = ref<AnalysisFieldMeta[]>([]);
const allAttributes = ref<EventAttributeItem[]>([]);
const eventConfigs = ref<EventConfigItem[]>([]);
const sourceLoading = ref(false);
const querying = ref(false);
const exporting = ref(false);
const result = ref<UserAnalysisResponse | null>(null);

const dateRange = ref<[string, string]>([
  dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
  dayjs().format('YYYY-MM-DD'),
]);
const userScope = ref<'ALL' | 'ANONYMOUS' | 'ATTRIBUTED' | 'IDENTIFIED'>('ALL');
const compareMode = ref<'CUSTOM' | 'NONE' | 'PREVIOUS_PERIOD' | 'YOY'>(
  'PREVIOUS_PERIOD',
);
const customCompareRange = ref<[string, string]>();
const userFilters = ref<AnalysisFilter[]>([]);
const metrics = ref<UserMetricDraft[]>([]);
const dims = ref<Array<{ field: any; key: string; label: string }>>([]);

const payEventConfigIds = ref<string[]>([]);
const payAmountAttrId = ref('');
const highValueThreshold = ref<number | undefined>(10000);
const retentionEventConfigIds = ref<string[]>([]);
const retentionWindows = ref<number[]>([1, 2, 3, 4, 5, 6, 7, 14, 30, 180, 365]);
const profileAttrIds = ref<string[]>([]);
const activeTab = ref('retention');

const userListOpen = ref(false);
const userListLoading = ref(false);
const userList = ref<AnalysisUserListResponse | null>(null);
const userListTarget = ref('');
const userDetailOpen = ref(false);
const userDetailTarget = ref<AnalysisUserItem | null>(null);
const templateData = ref<Record<string, any>>({});

const [SaveTemplateModal, saveTemplateModalApi] = useVbenModal({
  connectedComponent: ReportTemplateSaveModal,
});
const [TemplateDrawer, templateDrawerApi] = useVbenDrawer({
  connectedComponent: ReportTemplateListDrawer,
});

const chartRef = ref<EchartsUIType>();
const { renderEcharts } = useEcharts(chartRef);

const compareModeOptions = [
  { label: '不对比', value: 'NONE' },
  { label: '环比上一周期', value: 'PREVIOUS_PERIOD' },
  { label: '同比去年同期', value: 'YOY' },
  { label: '自定义基线', value: 'CUSTOM' },
];

const userScopeOptions = [
  { label: '全部用户', value: 'ALL' },
  { label: '已识别用户', value: 'IDENTIFIED' },
  { label: '匿名用户', value: 'ANONYMOUS' },
  { label: '归因用户', value: 'ATTRIBUTED' },
];

const retentionWindowOptions = [1, 2, 3, 4, 5, 6, 7, 14, 30, 180, 365].map((window) => ({
  label: `${window} 日`,
  value: window,
}));

const userMetrics = ref<AnalysisMetricMeta[]>([]);

const DEFAULT_METRIC_KEYS = [
  'user_count',
  'active_user_count',
  'payer_count',
  'avg_active_days',
];

const OPERATORS_BY_TYPE: Record<string, string[]> = {
  DATE: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'BETWEEN', 'IS_NULL', 'IS_NOT_NULL'],
  NUMBER: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'BETWEEN', 'IN', 'NOT_IN', 'IS_NULL', 'IS_NOT_NULL'],
  STRING: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'IN', 'NOT_IN', 'CONTAINS', 'IS_NULL', 'IS_NOT_NULL'],
};

const PREFERRED_USER_ATTRIBUTES = [
  '$user_role',
  '$tenant_name',
  '$user_name',
  '$user_real_name',
  '$user_id',
];

function propertyFields(attributes: EventAttributeItem[]) {
  const preferred = new Map(
    PREFERRED_USER_ATTRIBUTES.map((name, index) => [name, index]),
  );
  return attributes
    .filter((attr) => (attr.category || '').toUpperCase() === 'USER')
    .sort((a, b) => {
      const left = preferred.get(a.name) ?? 999;
      const right = preferred.get(b.name) ?? 999;
      return left - right;
    })
    .map((attr) => {
      const dataType = ['DATE', 'NUMBER'].includes(String(attr.type).toUpperCase())
        ? String(attr.type).toUpperCase()
        : 'STRING';
      return {
        dataType,
        displayName: attr.displayName || attr.name,
        field: { id: String(attr.id), type: 'properties' as const },
        filterable: true,
        groupable: true,
        key: `properties:${attr.id}`,
        operators: OPERATORS_BY_TYPE[dataType] || OPERATORS_BY_TYPE.STRING!,
        scope: 'USER' as const,
      };
    });
}

function attributeField(attr: EventAttributeItem) {
  return { id: String(attr.id), type: 'properties' as const };
}

function attributeLabel(attr: EventAttributeItem) {
  return attr.displayName || attr.name;
}

function eventLabel(event: EventConfigItem) {
  return event.eventDisplayName || event.eventName;
}

const eventOptions = computed(() =>
  eventConfigs.value.map((event) => ({
    label: eventLabel(event),
    value: String(event.id),
  })),
);

function eventBoundAttributes(event?: EventConfigItem | null) {
  if (!event) return [];
  const direct = event.attributes?.length ? event.attributes : [];
  if (direct.length > 0) return direct;
  const ids = event.attributeIds || [];
  return ids
    .map((id) => allAttributes.value.find((attr) => String(attr.id) === String(id)))
    .filter((attr): attr is EventAttributeItem => Boolean(attr));
}

function eventsByIds(ids: string[]) {
  const set = new Set(ids.map(String));
  return eventConfigs.value.filter((event) => set.has(String(event.id)));
}

function eventsBoundAttributes(events: EventConfigItem[]) {
  const attrs = new Map<string, EventAttributeItem>();
  for (const event of events) {
    for (const attr of eventBoundAttributes(event)) {
      attrs.set(String(attr.id), attr);
    }
  }
  return [...attrs.values()];
}

function defaultAmountAttrId(events: EventConfigItem[]) {
  const candidates = eventsBoundAttributes(events);
  const preferred =
    candidates.find((attr) => attr.name === '$pay_amount_sum')
    || candidates.find((attr) => /amount|pay|money/i.test(attr.name));
  return preferred ? String(preferred.id) : '';
}

const selectedPayEvents = computed(() => eventsByIds(payEventConfigIds.value));

const amountPlaceholder = computed(() => {
  if (!selectedPayEvents.value.length) return '默认取 event_value';
  return amountAttrOptions.value.length
    ? '选择事件绑定属性'
    : '所选事件未绑定属性，使用 event_value';
});

const amountAttrOptions = computed(() =>
  eventsBoundAttributes(selectedPayEvents.value).map((attr) => ({
    label: `${attributeLabel(attr)} · ${attr.name}`,
    value: String(attr.id),
  })),
);

const profileAttrOptions = computed(() =>
  fields.value
    .filter((field) => field.dataType !== 'DATE')
    .map((field) => {
      const attr = allAttributes.value.find(
        (item) => String(item.id) === field.field.id,
      );
      return {
        label: attr ? attributeLabel(attr) : field.displayName,
        value: field.field.id,
      };
    }),
);

const payAmountInsight = computed<UserValueInsightConfig | undefined>(() => {
  const amountAttr = allAttributes.value.find(
    (attr) => String(attr.id) === payAmountAttrId.value,
  );
  return {
    amountField: amountAttr ? attributeField(amountAttr) : undefined,
    eventConfigIds: [...payEventConfigIds.value],
    highValueThreshold: highValueThreshold.value,
  };
});

const userFields = computed(() => fields.value);
const filterFields = computed(() =>
  userFields.value.filter((field) => field.filterable),
);
const dimensionFields = computed(() =>
  userFields.value.filter((field) => field.groupable),
);

const hasDims = computed(() => dims.value.length > 0);
const metricOptions = computed(() =>
  userMetrics.value.map((metric) => ({
    disabled: hasDims.value && metric.key.startsWith('retention_'),
    label: metric.displayName,
    value: metric.key,
  })),
);

const metricMetaMap = computed(() => {
  const map = new Map<string, AnalysisMetricMeta>();
  for (const metric of userMetrics.value) {
    map.set(metric.key, metric);
  }
  return map;
});

const compareModeLabels: Record<string, string> = {
  CUSTOM: '对比自定义基线',
  NONE: '未开启对比',
  PREVIOUS_PERIOD: '环比上一周期',
  YOY: '对比去年同期',
};
const compareModeLabel = computed(
  () => compareModeLabels[compareMode.value] || '对比上一周期',
);

function numberOrNull(value: unknown) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function percentText(numerator: unknown, denominator: unknown) {
  const top = numberOrNull(numerator);
  const bottom = numberOrNull(denominator);
  if (top === null || !bottom || top > bottom) return null;
  return `${((top / bottom) * 100).toFixed(1)}%`;
}

const summaryCards = computed(() => {
  if (!result.value) return [];
  const summary = result.value.summary || {};
  const compareMap = new Map(
    compareItems.value.map((item) => [item.metricKey, item]),
  );
  const total = numberOrNull(summary.user_count);
  const identified = numberOrNull(summary.identified_user_count);
  const anonymous =
    total !== null && identified !== null ? Math.max(total - identified, 0) : null;
  const retention7 = (result.value.retention?.summary || []).find(
    (item) => Number(item.window) === 7,
  );
  const retentionRate = retention7?.insufficientData
    ? null
    : numberOrNull(retention7?.rate);
  const payingRate = numberOrNull(summary.paying_rate);
  return [
    {
      compare: compareMap.get('user_count'),
      hint:
        total !== null && identified !== null
          ? `画像 ${formatValue(identified)} · 匿名 ${formatValue(anonymous)}`
          : 'profile ∪ event_fact',
      key: 'user_count',
      label: '用户总数',
      value: formatValue(summary.user_count),
    },
    {
      compare: compareMap.get('active_user_count'),
      hint: `活跃率 ${percentText(summary.active_user_count, total) || '—'}`,
      key: 'active_user_count',
      label: '活跃用户',
      value: formatValue(summary.active_user_count),
    },
    {
      compare: compareMap.get('identified_user_count'),
      hint: `识别率 ${percentText(summary.identified_user_count, total) || '—'}`,
      key: 'identified_user_count',
      label: '已识别用户',
      value: formatValue(summary.identified_user_count),
    },
    {
      compare: compareMap.get('new_user_count'),
      hint: '首次活跃在周期内',
      key: 'new_user_count',
      label: '新增用户',
      value: formatValue(summary.new_user_count),
    },
    {
      compare: compareMap.get('payer_count'),
      hint:
        payingRate === null
          ? '未配置付费口径'
          : `付费率 ${formatValue(payingRate)}%`,
      key: 'payer_count',
      label: '付费用户',
      value: formatValue(summary.payer_count),
    },
    {
      compare: compareMap.get('retention_7'),
      hint: retention7
        ? retention7.insufficientData
          ? '数据不足'
          : `回访 ${formatValue(retention7.retainedUsers)} / 队列 ${formatValue(retention7.cohortUsers)}`
        : '队列回访',
      key: 'retention_7',
      label: '7 日留存',
      value: retentionRate === null ? '—' : `${formatValue(retentionRate)}%`,
    },
  ];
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

const compareItems = computed(() => result.value?.compare?.items || []);

const segments = computed(() => result.value?.segments || []);

const totalUsers = computed(() => {
  const value = Number(result.value?.summary?.user_count);
  return Number.isFinite(value) ? value : null;
});

const universeHint = computed(() => {
  if (!result.value) {
    return '用户宇宙 = user_profile ∪ event_fact 时间窗去重用户；匿名用户无画像也进入分析。';
  }
  const total = numberOrNull(result.value.summary?.user_count);
  const identified = numberOrNull(result.value.summary?.identified_user_count);
  const anonymous =
    total !== null && identified !== null ? Math.max(total - identified, 0) : null;
  return `用户宇宙 = user_profile ∪ event_fact；当前 ${formatValue(total)} 用户（画像 ${formatValue(identified)} · 匿名 ${formatValue(anonymous)}）。`;
});

const hasSegmentChart = computed(
  () => dims.value.length > 0 && segments.value.length > 0 && metrics.value[0],
);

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
      void openUserList(buildSegmentKey(row));
    },
  },
});

function metricKey(metaKey: string, index: number) {
  return `${metaKey}_${index + 1}`;
}

function fromMeta(metric: AnalysisMetricMeta, index: number): UserMetricDraft {
  return {
    aggregation: metric.aggregation,
    key: metricKey(metric.key, index),
    metaKey: metric.key,
    name: metric.displayName,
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
    const [attributeResponse, eventResponse, metricResponse] = await Promise.all([
      eventAttributeApi.fetchAttributeList({
        category: '',
        displayName: '',
        name: '',
        page: 1,
        pageSize: 9999,
        projectId: projectId.value,
        type: '',
      }),
      eventConfigApi.fetchGetEventConfigList({
        eventCategory: '',
        eventDisplayName: '',
        eventName: '',
        eventType: '',
        page: 1,
        pageSize: 9999,
        projectId: projectId.value,
      }),
      attributionAnalysisApi.fetchMetrics('USER'),
    ]);
    allAttributes.value = pickList<EventAttributeItem>(attributeResponse);
    eventConfigs.value = pickList<EventConfigItem>(eventResponse);
    userMetrics.value = pickList<AnalysisMetricMeta>(metricResponse);
    fields.value = propertyFields(allAttributes.value);
    metrics.value = DEFAULT_METRIC_KEYS
      .map((key) => userMetrics.value.find((metric) => metric.key === key))
      .filter((metric): metric is AnalysisMetricMeta => Boolean(metric))
      .map((metric, index) => fromMeta(metric, index));
    userFilters.value = [];
    dims.value = [];
    const payEvent =
      eventConfigs.value.find(
        (event) =>
          event.eventName === '$PayEvent'
          && (event.eventValueType === 'MONEY'
            || (event.attributeIds || []).length > 0),
      )
      || eventConfigs.value.find((event) => event.eventValueType === 'MONEY')
      || eventConfigs.value.find((event) => event.eventName === '$PayEvent')
      || eventConfigs.value.find((event) => /pay/i.test(event.eventName));
    payEventConfigIds.value = payEvent ? [String(payEvent.id)] : [];
    payAmountAttrId.value = defaultAmountAttrId(payEvent ? [payEvent] : []);
    const profileDefaults = ['$user_role', '$tenant_name', '$user_name']
      .map((name) => allAttributes.value.find((attr) => attr.name === name))
      .filter((attr): attr is EventAttributeItem => Boolean(attr))
      .map((attr) => String(attr.id));
    profileAttrIds.value = profileDefaults.length
      ? profileDefaults
      : fields.value
          .filter((field) => field.dataType !== 'DATE')
          .slice(0, 3)
          .map((field) => field.field.id);
    retentionEventConfigIds.value = [];
    retentionWindows.value = [1, 2, 3, 4, 5, 6, 7, 14, 30, 180, 365];
    activeTab.value = 'retention';
    result.value = null;
  } finally {
    sourceLoading.value = false;
  }
}

function onProjectChange() {
  void loadSources();
}

function onPayEventChange(value: unknown) {
  const ids = Array.isArray(value) ? value.map(String) : [];
  payEventConfigIds.value = ids;
  const events = eventsByIds(ids);
  const allowed = new Set(
    eventsBoundAttributes(events).map((attr) => String(attr.id)),
  );
  if (!allowed.has(payAmountAttrId.value)) {
    payAmountAttrId.value = defaultAmountAttrId(events);
  }
}

function onMetricMetaChange(index: number, metaKey: string) {
  const metric = metricMetaMap.value.get(metaKey);
  if (!metric) return;
  metrics.value = metrics.value.map((item, idx) =>
    idx === index ? fromMeta(metric, index) : item,
  );
}

function addMetric() {
  const used = new Set(metrics.value.map((metric) => metric.metaKey));
  const metric = userMetrics.value.find((item) => !used.has(item.key)) || userMetrics.value[0];
  if (!metric) return;
  metrics.value = [...metrics.value, fromMeta(metric, metrics.value.length)];
}

function removeMetric(index: number) {
  metrics.value = metrics.value
    .filter((_, idx) => idx !== index)
    .map((metric, idx) => ({ ...metric, key: metricKey(metric.metaKey, idx) }));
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

function findAttribute(name: string) {
  return allAttributes.value.find((attr) => attr.name === name);
}

function buildInsights(): UserAnalysisInsights {
  const pageAttr =
    findAttribute('$route_name') || findAttribute('$page_id');
  const featureAttr = findAttribute('$feature_key');
  const profileFields = profileAttrIds.value
    .map((id) => allAttributes.value.find((attr) => String(attr.id) === id))
    .filter((attr): attr is EventAttributeItem => Boolean(attr))
    .map(attributeField);
  const conversionEventIds = [...payEventConfigIds.value];
  return {
    attribution: {
      acquisition: 'FIRST',
      conversionEventConfigIds: conversionEventIds,
      dims: ['platform', 'channel', 'campaignId', 'creativeId'],
    },
    behavior: {
      eventConfigIds: [],
      featureField: featureAttr ? attributeField(featureAttr) : undefined,
      pageField: pageAttr ? attributeField(pageAttr) : undefined,
      sessionGapMinutes: 30,
      topN: 10,
    },
    profile: {
      fields: profileFields,
    },
    retention: {
      cohortUnit: 'DAY',
      eventConfigIds: [...retentionEventConfigIds.value],
      windows: retentionWindows.value.length
        ? retentionWindows.value
        : [1, 2, 3, 4, 5, 6, 7, 14, 30, 180, 365],
    },
    value: payAmountInsight.value,
  };
}

function buildRequest() {
  if (!dateRange.value?.[0] || !dateRange.value?.[1]) {
    throw new Error('请选择时间范围');
  }
  if (dayjs(dateRange.value[1]).diff(dayjs(dateRange.value[0]), 'day') + 1 > 180) {
    throw new Error('时间范围不能超过 180 天，请缩短查询区间');
  }
  if (
    dims.value.length > 0 &&
    metrics.value.some((metric) => metric.metaKey.startsWith('retention_'))
  ) {
    throw new Error('留存指标仅支持整体分析，请移除分组维度或更换指标');
  }
  return {
    compare: buildCompare(),
    dateTimeRange: [...dateRange.value],
    dims: dims.value,
    insights: buildInsights(),
    metrics: metrics.value.map((metric) => ({
      aggregation: metric.aggregation,
      key: metric.key,
      metricKey: metric.metaKey,
      name: metric.name,
    })),
    page: 1,
    pageSize: 200,
    projectId: projectId.value,
    userFilters: userFilters.value,
    userScope: userScope.value,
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
    result.value = await attributionAnalysisApi.queryUser(request);
    message.success('用户分析完成');
    await nextTick();
    if (activeTab.value === 'segments') {
      renderSegmentChart();
    }
    updateGrid();
  } catch {
    // 错误信息由全局 request 拦截器展示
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
      highValueThreshold: highValueThreshold.value,
      metrics: metrics.value,
      payAmountAttrId: payAmountAttrId.value,
      payEventConfigIds: payEventConfigIds.value,
      profileAttrIds: profileAttrIds.value,
      projectId: projectId.value,
      retentionEventConfigIds: retentionEventConfigIds.value,
      retentionWindows: retentionWindows.value,
      userFilters: userFilters.value,
      userScope: userScope.value,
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
  userScope.value = config.userScope || 'ALL';
  userFilters.value = (config.userFilters || []).map((filter: any) => ({
    ...filter,
  }));
  metrics.value = (config.metrics || []).map(
    (metric: any, index: number) => ({
      aggregation: metric.aggregation || 'COUNT_DISTINCT',
      key: metric.key || metricKey(metric.metaKey || 'user_count', index),
      metaKey: metric.metaKey || metric.metricKey || 'user_count',
      name: metric.name || '指标',
    }),
  );
  dims.value = (config.dims || []).map((dim: any) => ({ ...dim }));
  const templatePayIds = Array.isArray(config.payEventConfigIds)
    ? config.payEventConfigIds.map(String)
    : config.payEventConfigId
      ? [String(config.payEventConfigId)]
      : payEventConfigIds.value;
  payEventConfigIds.value = templatePayIds.filter((id: string) =>
    eventConfigs.value.some((event) => String(event.id) === id),
  );
  const templatePayEvents = eventsByIds(payEventConfigIds.value);
  const allowedAmountIds = new Set(
    eventsBoundAttributes(templatePayEvents).map((attr) => String(attr.id)),
  );
  payAmountAttrId.value =
    config.payAmountAttrId && allowedAmountIds.has(String(config.payAmountAttrId))
      ? String(config.payAmountAttrId)
      : defaultAmountAttrId(templatePayEvents);
  highValueThreshold.value =
    config.highValueThreshold ?? highValueThreshold.value;
  const templateRetentionIds = Array.isArray(config.retentionEventConfigIds)
    ? config.retentionEventConfigIds.map(String)
    : config.retentionEventConfigId
      ? [String(config.retentionEventConfigId)]
      : retentionEventConfigIds.value;
  retentionEventConfigIds.value = templateRetentionIds.filter((id: string) =>
    eventConfigs.value.some((event) => String(event.id) === id),
  );
  retentionWindows.value = Array.isArray(config.retentionWindows)
    ? config.retentionWindows.map(Number).filter((item: number) => Number.isFinite(item))
    : retentionWindows.value;
  profileAttrIds.value = Array.isArray(config.profileAttrIds)
    ? config.profileAttrIds
        .map(String)
        .filter((id: string) => fields.value.some((field) => field.field.id === id))
    : profileAttrIds.value;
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

function renderSegmentChart() {
  if (!hasSegmentChart.value || !result.value) return;
  const dim = dims.value[0]!;
  const metric = metrics.value[0]!;
  const labels = result.value.segments.map((row) =>
    String(row[dim.key] ?? '—'),
  );
  const data = result.value.segments.map((row) => Number(row[metric.key] || 0));
  renderEcharts({
    grid: { bottom: 56, left: 48, right: 20, top: 24 },
    series: [
      {
        barMaxWidth: 34,
        data,
        itemStyle: { borderRadius: [4, 4, 0, 0] },
        name: metric.name,
        type: 'bar',
      },
    ],
    tooltip: { trigger: 'axis' },
    xAxis: {
      axisLabel: { interval: 0, rotate: labels.length > 8 ? 20 : 0 },
      data: labels,
      type: 'category',
    },
    yAxis: { type: 'value' },
  });
}

function updateGrid() {
  if (!result.value) return;
  const dimensionColumns = dims.value.map((dim) => ({
    field: dim.key,
    minWidth: 160,
    title: dim.label || dim.key,
  }));
  const metricColumns = metrics.value.map((metric) => {
    const unit = metricMetaMap.value.get(metric.metaKey)?.unit;
    return {
      align: 'right' as const,
      field: metric.key,
      formatter: ({ cellValue }: { cellValue: any }) => {
        if (cellValue === null || cellValue === undefined || cellValue === '') {
          return '—';
        }
        return unit === 'PERCENT'
          ? `${formatValue(cellValue)}%`
          : formatValue(cellValue);
      },
      minWidth: 140,
      title: metric.name,
    };
  });
  gridApi.setGridOptions({
    columns: [...dimensionColumns, ...metricColumns],
    data: result.value.segments,
  });
}

async function openUserList(segmentKey?: AnalysisFieldValue[]) {
  if (!result.value?.queryId) return;
  userListTarget.value =
    segmentKey && segmentKey.length
      ? `人群：${segmentKey.map((item) => String(item.value ?? '—')).join(' / ')}`
      : '当前查询条件下全部用户';
  userListOpen.value = true;
  userListLoading.value = true;
  try {
    userList.value = await attributionAnalysisApi.fetchUserList({
      page: 1,
      pageSize: 100,
      queryId: result.value.queryId,
      ...(segmentKey && segmentKey.length ? { segmentKey } : {}),
    });
  } finally {
    userListLoading.value = false;
  }
}

function openUserDetail(user: AnalysisUserItem) {
  userDetailTarget.value = user;
  userDetailOpen.value = true;
}

function tierText(tier?: null | string) {
  if (tier === 'HIGH') return '高价值';
  if (tier === 'MEDIUM') return '中价值';
  if (tier === 'LOW') return '低价值';
  if (tier === 'NON_PAYER') return '未付费';
  return null;
}

function activityTierText(tier?: null | string) {
  if (tier === 'HIGH') return '高活跃';
  if (tier === 'MEDIUM') return '中活跃';
  if (tier === 'LOW') return '低活跃';
  return null;
}

function tierColor(tier?: null | string) {
  if (tier === 'HIGH') return 'green';
  if (tier === 'MEDIUM') return 'blue';
  if (tier === 'LOW') return 'orange';
  return 'default';
}

function cleanUserDisplayName(value: unknown) {
  const text = value === null || value === undefined ? '' : String(value).trim();
  if (!text || text.startsWith('a:')) return '';
  return text;
}

function userCardName(user: AnalysisUserItem) {
  const name = cleanUserDisplayName(user.displayName);
  if (name) return name;
  if (user.userId) return user.userId;
  if (user.anonymousId) return `匿名用户 ${String(user.anonymousId).slice(0, 8)}`;
  return user.userKey || user.userUid;
}

function userAttributionText(user: AnalysisUserItem) {
  const attribution = user.attribution;
  if (!attribution) return '';
  return [
    attribution.platform,
    attribution.channel,
    attribution.campaignId,
    attribution.creativeId,
  ]
    .filter(Boolean)
    .join(' / ');
}

function buildSegmentKey(row: Record<string, any>) {
  return dims.value.map((dim) => ({
    field: dim.field,
    value: row[dim.key],
  }));
}

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  if (Number.isFinite(number) && `${value}`.trim() !== '') {
    return number.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  }
  return String(value);
}

function handleExportMenu(info: { key: number | string }) {
  void submitExport(String(info.key) as 'SEGMENTS' | 'SUMMARY' | 'USERS');
}

async function submitExport(scope: 'SEGMENTS' | 'SUMMARY' | 'USERS') {
  if (!result.value || exporting.value) return;
  exporting.value = true;
  try {
    const response = await attributionAnalysisApi.exportResult({
      format: 'CSV',
      queryId: result.value.queryId,
      scope,
    });
    notifyExportTask(response);
  } finally {
    exporting.value = false;
  }
}

async function exportCompare() {
  if (!result.value?.compare || exporting.value) return;
  exporting.value = true;
  try {
    const response = await attributionAnalysisApi.exportCompare({
      format: 'CSV',
      queryId: result.value.queryId,
      scope: 'COMPARE',
    });
    notifyExportTask(response);
  } finally {
    exporting.value = false;
  }
}

watch(activeTab, async (tab) => {
  if (tab === 'segments') {
    await nextTick();
    renderSegmentChart();
  }
});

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
            option-filter-prop="label"
            placeholder="选择项目"
            show-search
            @change="onProjectChange"
          />
          <RangePicker
            v-model:value="dateRange"
            :allow-clear="false"
            value-format="YYYY-MM-DD"
          />
          <span class="range-limit-hint">最长 180 天</span>
          <Select
            v-model:value="userScope"
            :options="userScopeOptions"
            class="scope-select"
          />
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
          <Dropdown :disabled="!result || exporting" trigger="click">
            <Button :loading="exporting" :disabled="!result">导出 CSV</Button>
            <template #overlay>
              <Menu @click="handleExportMenu">
                <MenuItem key="SEGMENTS">人群分组明细</MenuItem>
                <MenuItem key="USERS">用户明细</MenuItem>
                <MenuItem key="SUMMARY">汇总指标</MenuItem>
              </Menu>
            </template>
          </Dropdown>
        </div>
      </Card>

      <div class="analysis-layout">
        <Card :bordered="false" class="config-card">
          <div class="config-scroll">
            <section class="config-section">
              <div class="section-head">
                <strong>用户范围</strong>
                <span>user_uid 主体</span>
              </div>
              <div class="scope-hint">
                {{ universeHint }}
              </div>
            </section>

            <section class="config-section">
              <div class="section-head">
                <strong>业务口径</strong>
                <span>画像 / 价值 / 留存</span>
              </div>
              <div class="config-grid">
                <div class="config-field">
                  <span class="config-label">付费事件（可多选）</span>
                  <Select
                    v-model:value="payEventConfigIds"
                    :options="eventOptions"
                    allow-clear
                    class="config-control"
                    :max-tag-count="1"
                    mode="multiple"
                    option-filter-prop="label"
                    placeholder="未配置付费口径"
                    show-search
                    @change="onPayEventChange"
                  />
                </div>
                <div class="config-field">
                  <span class="config-label">付费金额属性</span>
                  <Select
                    v-model:value="payAmountAttrId"
                    :options="amountAttrOptions"
                    allow-clear
                    class="config-control"
                    option-filter-prop="label"
                    :placeholder="amountPlaceholder"
                    show-search
                  />
                </div>
                <div class="config-field">
                  <span class="config-label">高价值门槛</span>
                  <InputNumber
                    v-model:value="highValueThreshold"
                    :min="0"
                    addon-after="金额单位"
                    class="config-control"
                  />
                </div>
                <div class="config-field">
                  <span class="config-label">回访事件（可多选）</span>
                  <Select
                    v-model:value="retentionEventConfigIds"
                    :options="eventOptions"
                    allow-clear
                    class="config-control"
                    :max-tag-count="1"
                    mode="multiple"
                    option-filter-prop="label"
                    placeholder="任意事件回访"
                    show-search
                  />
                </div>
                <div class="config-field">
                  <span class="config-label">留存窗口</span>
                  <Select
                    v-model:value="retentionWindows"
                    :options="retentionWindowOptions"
                    class="config-control"
                    :max-tag-count="1"
                    mode="multiple"
                  />
                </div>
              </div>
              <div class="config-field profile-field">
                <span class="config-label">画像属性</span>
                <Select
                  v-model:value="profileAttrIds"
                  :options="profileAttrOptions"
                  class="config-control"
                  :max-tag-count="1"
                  mode="multiple"
                  option-filter-prop="label"
                  placeholder="选择要分析的用户属性"
                  show-search
                />
              </div>
              <div class="config-hint">
                业务口径决定衍生指标语义：付费事件/金额/门槛影响付费用户、ARPU/ARPPU、价值分层；
                回访事件与留存窗口影响留存；画像属性影响画像分布。事件可多选并按所选事件合并计算。
                付费金额属性来自所选事件绑定属性，未绑定时使用 event_value；当前周期无对应数据时保持空态/0。
              </div>
            </section>

            <section class="config-section">
              <div class="section-head">
                <strong>用户筛选</strong>
                <span>{{ userFilters.length }} 条</span>
              </div>
              <AnalysisFilterRows
                v-model="userFilters"
                :fields="filterFields"
              />
            </section>

            <section class="config-section">
              <div class="section-head">
                <strong>指标配置</strong>
                <span>{{ metrics.length }} 个</span>
              </div>
              <div v-if="hasDims" class="retention-alert">
                已添加 {{ dims.length }} 个分组维度：留存指标仅支持整体分析（不支持分组维度）。留存指标选项已禁用，请移除分组维度或更换指标。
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
                    <Card
                      :bordered="false"
                      :class="[
                        'metric-card',
                        { 'metric-card-disabled': hasDims && metric.metaKey.startsWith('retention_') },
                      ]"
                      size="small"
                    >
                      <div class="metric-card-header">
                        <span :class="['metric-order', `tint-${index % 4}`]">
                          {{ index + 1 }}
                        </span>
                        <Select
                          :options="metricOptions"
                          :value="metric.metaKey"
                          class="metric-select"
                          option-filter-prop="label"
                          show-search
                          @change="(value) => onMetricMetaChange(index, String(value))"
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
                      <div class="metric-meta">
                        聚合 {{ metric.aggregation }} · 用户粒度
                      </div>
                    </Card>
                  </List.Item>
                </template>
              </List>
              <div v-else class="section-empty">暂无指标，请添加指标</div>
              <Button block size="small" type="dashed" @click="addMetric">
                + 添加指标
              </Button>
              <div class="config-hint">
                留存指标仅支持整体分析；添加分组维度后留存指标将被禁用并提示，请移除分组维度或更换指标。留存窗口超出分析期或队列不足时返回数据不足，不显示 0%。时间范围最长 180 天，查询超时请缩短范围或减少指标后重试。
              </div>
            </section>

            <section class="config-section">
              <div class="section-head">
                <strong>分组维度</strong>
                <span>{{ dims.length }} 个</span>
              </div>
              <AnalysisDimensionRows v-model="dims" :fields="dimensionFields" />
            </section>
          </div>
          <div class="config-footer">
            <Button @click="dims = []; userFilters = []">重置</Button>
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
            title="用户分析结果"
          >
            <Empty
              :image-style="{ height: '64px' }"
              description="配置用户范围、画像口径和指标后，点击“开始分析”查看人群规模、留存、行为、画像与归因"
            />
          </Card>

          <template v-if="result">
            <Card :bordered="false" class="result-card" title="用户概览">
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
                  <div class="summary-hint">{{ item.hint }}</div>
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
                </div>
              </div>
              <Empty v-else description="暂无用户汇总数据" />

              <div class="overview-block">
                <div class="overview-block-head">
                  <strong>人群规模与价值</strong>
                  <span>活跃、新增、回流、付费、高价值用户及核心价值指标</span>
                </div>
                <UserAudienceCards
                  :activity="result.activity"
                  :summary="result.summary"
                  :value="result.value"
                />
              </div>

              <div v-if="compareItems.length" class="overview-compare">
                <div class="overview-block-head">
                  <strong>周期对比</strong>
                  <Tag color="blue">
                    {{ result.compare?.currentRange?.join(' ~ ') }} vs
                    {{ result.compare?.baselineRange?.join(' ~ ') }}
                  </Tag>
                  <Button
                    :loading="exporting"
                    class="overview-compare-export"
                    size="small"
                    @click="exportCompare"
                  >
                    导出对比 CSV
                  </Button>
                </div>
                <AnalysisCompareCards :items="compareItems" />
              </div>
            </Card>

            <Card :bordered="false" class="result-card insight-card">
              <Tabs v-model:active-key="activeTab" size="small">
                <Tabs.TabPane key="retention" tab="留存分析">
                  <UserRetentionPanel :retention="result.retention" />
                </Tabs.TabPane>
                <Tabs.TabPane key="behavior" tab="行为洞察">
                  <UserBehaviorPanel
                    :activity="result.activity"
                    :behavior="result.behavior"
                    :total-users="totalUsers"
                  />
                </Tabs.TabPane>
                <Tabs.TabPane key="profile" tab="画像洞察">
                  <UserProfilePanel
                    :identity-coverage="result.identityCoverage"
                    :profile="result.profile"
                    :profile-completeness="result.profileCompleteness"
                  />
                </Tabs.TabPane>
                <Tabs.TabPane key="attribution" tab="用户归因">
                  <UserAttributionPanel :attribution="result.attribution" />
                </Tabs.TabPane>
                <Tabs.TabPane key="segments" tab="人群明细">
                  <div v-if="hasSegmentChart" class="segment-chart-wrap">
                    <EchartsUI ref="chartRef" class="chart-canvas" />
                  </div>
                  <div class="segment-toolbar">
                    <span class="muted">
                      共 {{ result.segments.length }} 组 · 点击行查看人群用户
                    </span>
                    <Button size="small" @click="openUserList()">
                      查看当前人群用户
                    </Button>
                  </div>
                  <div class="segment-grid-wrap">
                    <Grid />
                  </div>
                </Tabs.TabPane>
              </Tabs>
            </Card>
          </template>
        </div>
      </div>
    </div>

    <Drawer v-model:open="userListOpen" :width="820" title="人群用户">
      <div v-if="userListLoading" class="detail-loading">加载中…</div>
      <template v-else>
        <div class="detail-summary">
          {{ userListTarget }}，共 {{ userList?.total ?? 0 }} 位用户，当前展示前
          {{ userList?.items?.length ?? 0 }} 位；点击用户查看画像
        </div>
        <div v-if="(userList?.items?.length ?? 0) > 0" class="user-list">
          <div
            v-for="item in userList?.items || []"
            :key="item.userUid"
            class="user-card"
            @click="openUserDetail(item)"
          >
            <div class="user-head">
              <strong>
                {{ userCardName(item) }}
              </strong>
              <Tag
                v-if="activityTierText(item.activityTier)"
                :color="tierColor(item.activityTier)"
              >
                {{ activityTierText(item.activityTier) }}
              </Tag>
              <Tag
                v-if="tierText(item.valueTier)"
                :color="tierColor(item.valueTier)"
              >
                {{ tierText(item.valueTier) }}
              </Tag>
              <span class="user-time">{{ item.lastSeen || '—' }}</span>
            </div>
            <div class="user-meta">
              <span>事件数 {{ item.eventCount ?? 0 }}</span>
              <span>活跃天数 {{ item.activeDays ?? '—' }}</span>
              <span>会话 {{ item.sessions ?? '—' }}</span>
              <span>
                身份
                {{ item.identityTypes?.length ? item.identityTypes.join(' / ') : '—' }}
              </span>
            </div>
            <div v-if="userAttributionText(item)" class="user-attribution">
              来源 {{ userAttributionText(item) }}
            </div>
            <div class="user-sub">
              <span v-if="item.lastEventName">最近事件 {{ item.lastEventName }}</span>
              <span v-else-if="item.topEvents?.length">
                高频事件 {{ item.topEvents[0]?.eventName }}
              </span>
              <span v-else>最近事件 —</span>
              <span v-if="item.lastPage">最近页面 {{ item.lastPage }}</span>
              <span v-if="item.payAmount !== null && item.payAmount !== undefined">
                付费 {{ formatValue(item.payAmount) }}
              </span>
            </div>
          </div>
        </div>
        <Empty v-else description="暂无用户明细" />
      </template>
    </Drawer>

    <UserDetailDrawer
      v-model:open="userDetailOpen"
      :date-time-range="dateRange"
      :project-id="projectId"
      :user="userDetailTarget"
      :value-insight="payAmountInsight"
    />

    <SaveTemplateModal
      :require-metric="false"
      :search-data="templateData"
      type="user"
    />
    <TemplateDrawer
      :show-subscribe="false"
      type="user"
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

.toolbar-card {
  flex: none;
  border: 1px solid hsl(var(--border));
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

.scope-select {
  width: 140px;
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
}

.config-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0;
}

.config-scroll {
  flex: 1;
  min-height: 0;
  padding: 14px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.config-scroll::-webkit-scrollbar,
.metric-scroll::-webkit-scrollbar {
  width: 6px;
}

.config-scroll::-webkit-scrollbar-thumb,
.metric-scroll::-webkit-scrollbar-thumb {
  background: hsl(var(--border));
  border-radius: 99px;
}

.config-section {
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px dashed hsl(var(--border));
}

.config-section:last-child {
  margin-bottom: 0;
  border-bottom: 0;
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
  font-weight: 600;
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

.scope-hint,
.config-hint {
  padding: 8px 10px;
  font-size: 10px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 25%);
  border-radius: 7px;
}

.config-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.config-field {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
}

.config-label {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.config-control {
  width: 100%;
}

.profile-field {
  margin-top: 8px;
}

.config-hint {
  margin-top: 8px;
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
  height: 108px;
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

.metric-card-header {
  display: flex;
  gap: 6px;
  align-items: center;
}

.metric-order {
  display: grid;
  flex: none;
  width: 20px;
  height: 20px;
  font-size: 10px;
  font-weight: 600;
  color: hsl(var(--tint));
  background: hsl(var(--tint) / 12%);
  border-radius: 6px;
  place-items: center;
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

.metric-select {
  flex: 1;
  min-width: 0;
}

.metric-meta {
  margin-top: 6px;
  font-size: 9.5px;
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
}

.result-card :deep(.ant-card-body) {
  padding: 14px 16px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
}

.summary-item {
  padding: 11px 13px;
  background: linear-gradient(
    135deg,
    hsl(var(--tint) / 9%),
    hsl(var(--card)) 68%
  );
  border: 1px solid hsl(var(--tint) / 20%);
  border-radius: 9px;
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
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.summary-item strong {
  display: block;
  margin-top: 3px;
  font-size: 20px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.summary-hint {
  margin-top: 3px;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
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

.overview-block {
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid hsl(var(--border));
}

.overview-block-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 11px;
}

.overview-block-head span {
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.overview-compare-export {
  margin-left: auto;
}

.overview-compare {
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid hsl(var(--border));
}

.result-column > .result-card:not(.default-result-card) {
  flex: 0 0 auto;
}

.insight-card {
  height: auto;
  min-height: 420px;
}

.insight-card :deep(.ant-card-body) {
  padding: 6px 16px 16px;
}

.insight-card :deep(.ant-tabs-nav) {
  margin-bottom: 10px;
}

.insight-card :deep(.ant-tabs-content-holder) {
  min-height: 340px;
}

.segment-chart-wrap {
  margin-bottom: 10px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.chart-canvas {
  width: 100%;
  height: 280px;
}

.segment-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.segment-grid-wrap {
  height: 420px;
  min-height: 380px;
  overflow: hidden;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.segment-grid-wrap :deep(.vxe-grid) {
  height: 100%;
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

.user-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.user-card {
  padding: 12px;
  cursor: pointer;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
  transition: border-color 0.18s ease, background 0.18s ease;
}

.user-card:hover {
  background: hsl(var(--muted) / 18%);
  border-color: hsl(var(--primary) / 35%);
}

.user-head {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}

.user-head strong {
  font-size: 12px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.user-time {
  margin-left: auto;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.user-meta,
.user-sub {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 6px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.user-attribution {
  margin-top: 6px;
  overflow: hidden;
  font-size: 9.5px;
  color: hsl(var(--primary));
  text-overflow: ellipsis;
  white-space: nowrap;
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

  .config-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.range-limit-hint {
  flex: none;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  white-space: nowrap;
}
.retention-alert {
  padding: 7px 9px;
  margin-bottom: 8px;
  font-size: 10px;
  line-height: 1.55;
  color: #b45309;
  background: #fff7e8;
  border: 1px solid #f5d9a6;
  border-radius: 7px;
}
.metric-card-disabled {
  opacity: 0.72;
  background: #fffaf2;
  border-color: #f0d7a4 !important;
}

</style>
