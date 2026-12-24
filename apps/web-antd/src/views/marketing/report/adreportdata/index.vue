<script setup lang="ts" name="AdReportDataManager">
import type { AdReportRequest, ReportFilter, searchDataFilter, TemplateDto } from "#/api/models";

import { computed, onMounted, reactive, ref } from "vue";

import { Page, useVbenDrawer, useVbenModal, VbenCountToAnimator } from "@vben/common-ui";
import { $t } from "@vben/locales";

import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Row,
  Space,
  Statistic
} from "ant-design-vue";

import { useVbenVxeGrid, type VxeGridProps } from "#/adapter/vxe-table";
import AppFilterCard from '#/components/app-filter-card/AppFilterCard.vue';
import AppPageHeader from '#/components/app-page-header/AppPageHeader.vue';
import AppStatusTag from '#/components/app-status-tag/AppStatusTag.vue';
import { reportApi } from "#/api";
import {
  isDimensionColumn,
  MAX_FROZEN_DIM_COUNT,
  rawDimFieldOf
} from "#/constants/dimension";
import { ACTIVE_PLATFORM, DIMS } from "#/constants/locales";
import { getPlatformColor, getPlatformLabel } from "#/constants/platform";

import AdReportFilterForm from "../components/AdReportFilterForm.vue";
import TemplateListDrawer from "../components/ReportTemplateListDrawer.vue";
import SaveTemplateModal from "../components/ReportTemplateSaveModal.vue";
import SelectMetricModal from "./selectmetric.vue";

const tmplateData = ref();
// 表单 ref
const filterFormRef = ref();

/* ---------------- 模板抽屉 ---------------- */
const [TemplateDrawer, drawerApi] = useVbenDrawer({
  connectedComponent: TemplateListDrawer
});

function openTemplateListModalModal() {
  drawerApi.open();
}

const currentQueryMetric = ref<string[]>([]);
const currentDecimalPoint = ref<number>(4);
const activeColumnOrder = ref<string[] | undefined>(undefined);
const queryError = ref('');

// 防抖标记，避免重复请求
let pendingRequest: any = null;

/* ---------------- 指标弹窗 ---------------- */
const [SelectMetricModalModal, selectMetricModalApi] = useVbenModal({
  connectedComponent: SelectMetricModal
});

async function openPlatformMetricMapDetailModal() {
  selectMetricModalApi.open();
}

/* ---------------- 保存模板弹窗 ---------------- */
const searchData = ref<searchDataFilter>({
  advertiserId: [],
  dims: [],
  platform: [],
  projectId: "",
  queryMetric: [],
  decimalPoint: 4,
  dateTimeRange: ["", ""],
  campaign_id: [],
  adgroup_id: [],
  promotion_id: [],
  creative_id: []
});

const [SaveTemplateModalModal, sveTemplateModalApi] = useVbenModal({
  connectedComponent: SaveTemplateModal
});

async function handleTemplateSaved() {
  await gridApi.formApi.resetForm();
}

/* 优化1：使用浅响应式数据，减少深度监听 */
const allData = ref<any>([]); // 全部数据
const allDataOrigin = ref<any>([]); // 原始数据备份（用于取消排序时恢复）
const currentPageData = ref([]); // 当前页数据，独立存储避免全量更新
const tableColumns = ref([]); // 表头单独存储
const tableFooter = ref({}); // 表尾单独存储

const pager = reactive({
  currentPage: 1,
  pageSize: 100,
  total: 0
});

// 优化2：缓存列配置，避免重复构建
let cachedColumns: any = null;

/* 优化3：请求时使用请求取消机制  */
let abortController: any = null;

async function init(args?: any, columnOrder?: string[]) {
  // 取消进行中的请求
  if (abortController) {
    abortController.abort();
  }
  abortController = new AbortController();

  try {
    gridApi.setLoading(true);
    queryError.value = '';

    pager.currentPage = 1;

    // 添加超时控制
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error("请求超时")), 30000);
    });

    const requestPromise = reportApi.fetchAdReport(args);
    const res = (await Promise.race([requestPromise, timeoutPromise])) as any;

    // 使用 requestIdleCallback 处理大数据，避免阻塞UI
    await new Promise((resolve) => {
      if ("requestIdleCallback" in window) {
        requestIdleCallback(
          () => {
            const items = res.items.map((item: any, index: number) => ({
              ...item,
              seq: index + 1
            }));
            allData.value = items;
            allDataOrigin.value = [...items]; // 备份原始数据
            pager.total = items.length;
            resolve(true);
          },
          { timeout: 100 }
        );
      } else {
        setTimeout(() => {
          const items = res.items.map((item: any, index: number) => ({ ...item, seq: index + 1 }));
          allData.value = items;
          allDataOrigin.value = [...items];
          pager.total = items.length;
          resolve(true);
        }, 0);
      }
    });

    // 更新表头和当前页数据（如有保存的列顺序则按顺序渲染）
    updateTableStructure(res.columns, res.summary[0], columnOrder);
    updateCurrentPageData();
    // 更新导出数据源
    updateExportData();
    // 重置排序状态
    await resetSortState();
  } catch (error: any) {
    if (error.name !== "AbortError") {
      console.error("请求失败:", error);
      queryError.value =
        error?.message === "请求超时"
          ? "查询超时，建议缩短时间范围或减少维度后重试"
          : "查询失败，请稍后重试";
    }
  } finally {
    gridApi.setLoading(false);
    abortController = null;
  }
}

// 重置排序状态
async function resetSortState() {
  gridApi.grid?.clearSort();
  // 仅通过 setGridOptions 清除 sortConfig 状态
  await gridApi.setGridOptions({
    sortConfig: {
      remote: true
    }
  });
}

/** 序号列宽 */
const SEQ_COLUMN_WIDTH = 64;
/** 维度 / 指标等字段列统一自适应宽度 */
const FIELD_COLUMN_WIDTH = "auto";
/** 指标格子的数字排印类，保证逐位对齐（项目内置工具类） */
const METRIC_CELL_CLASS = "tabular-nums";

/** 指标数值展示：空值统一为 —，数字加千分位并保留原有小数位 */
function formatMetricValue(value: any) {
  if (value === undefined || value === null || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  const decimals = String(value).split(".")[1]?.length ?? 0;
  return num.toLocaleString("zh-CN", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals
  });
}

/**
 * 概览带固定展示核心指标，数据取自接口合计行（summary），不发额外请求
 * keywords 用于匹配合计行里的字段名，命中不到时展示 —，不会张冠李戴
 */
const KPI_DEFINITIONS = [
  {
    exclude: ["率", "rate"],
    keywords: ["消耗", "cost", "spend"],
    label: "消耗"
  },
  {
    exclude: ["率", "rate", "cost", "spend"],
    keywords: ["曝光", "展现", "show", "impression"],
    label: "曝光"
  },
  {
    exclude: ["率", "cost", "spend", "ctr", "rate", "曝光", "展现", "show", "impression"],
    keywords: ["点击", "click"],
    label: "点击"
  },
  {
    keywords: ["ctr", "点击率", "click_rate", "clickrate", "click_through", "click-through"],
    label: "CTR"
  }
];

/** 归因事件指标不能参与顶部固定媒体 KPI（消耗/曝光/点击/CTR）匹配 */
const ATTRIBUTION_METRIC_TOKENS = [
  "归因",
  "未匹配",
  "回传",
  "质量分",
  "平均点击",
  "时延",
  "attr_",
  "attribution",
  "attributed",
  "unmatched",
  "match_rate",
  "callback_success",
  "conversion_count",
  "conversion_value",
  "quality_score",
  "avg_delay",
  "delay_seconds"
];

function isAttributionMetric(...names: string[]) {
  const text = names.join(" ").toLowerCase();
  return ATTRIBUTION_METRIC_TOKENS.some((token) =>
    text.includes(token.toLowerCase())
  );
}

/** 从合计行里解析指标值：先精确匹配字段名，再按关键字包含匹配；只匹配媒体指标 */
function resolveSummaryEntry(
  summary: Record<string, any>,
  definition: (typeof KPI_DEFINITIONS)[number],
  usedKeys: Set<string>
) {
  const entries = Object.entries(summary).filter(
    ([key]) =>
      key !== "seq" && !usedKeys.has(key) && !isAttributionMetric(key)
  );
  for (const exact of [true, false]) {
    for (const [key, value] of entries) {
      const lowerKey = key.toLowerCase();
      if (
        definition.exclude?.some((word) => lowerKey.includes(word.toLowerCase()))
      ) {
        continue;
      }
      const hit = definition.keywords.some((word) => {
        const keyword = word.toLowerCase();
        return exact ? lowerKey === keyword : lowerKey.includes(keyword);
      });
      if (hit) return { key, value };
    }
  }
  return undefined;
}

/** 指标概览带：固定四项，未查询或取不到值时显示 — */
const kpiList = computed(() => {
  const summary = (tableFooter.value ?? {}) as Record<string, any>;
  const usedKeys = new Set<string>();
  return KPI_DEFINITIONS.map((definition) => {
    const entry = resolveSummaryEntry(summary, definition, usedKeys);
    if (entry) usedKeys.add(entry.key);
    const num = Number(entry?.value);
    const hasValue =
      entry !== undefined &&
      entry.value !== null &&
      entry.value !== "" &&
      !Number.isNaN(num);
    return {
      decimals: hasValue
        ? Math.min(String(entry.value).split(".")[1]?.length ?? 0, 4)
        : 0,
      hasValue,
      key: definition.label,
      label: definition.label,
      value: hasValue ? num : 0
    };
  });
});

/** 概览带固定四格一行 */
const kpiSpan = 6;

/** 命令栏口径说明：当前查询条件 */
const querySummary = ref("");

function buildQuerySummary(values: any) {
  const toLabels = (options: any[], list?: string[]) =>
    (list ?? [])
      .map((item) => options.find((opt) => opt.value === item)?.label ?? item)
      .join("、");
  const range = Array.isArray(values?.dateTimeRange) ? values.dateTimeRange.join(" ~ ") : "";
  return [
    range ? `口径 ${range}` : "",
    values?.dims?.length ? `按${toLabels(DIMS, values.dims)}聚合` : "",
    `媒体 ${toLabels(ACTIVE_PLATFORM, values.platform) || "全部"}`
  ]
    .filter(Boolean)
    .join(" · ");
}

/*  优化4：分离表头更新和数据更新  */
function updateTableStructure(columns: string[], footData: any, columnOrder?: string[]) {
  // 使用缓存避免重复构建（有自定义顺序时跳过缓存）
  const cacheKey = columns.join(",");
  if (!columnOrder && cachedColumns && cachedColumns.key === cacheKey) {
    tableColumns.value = cachedColumns.columns;
  } else {
    // 先按接口返回的 columns 建立基础列定义 Map
    const columnDefMap = new Map<string, any>();
    columns.forEach((key) => {
      columnDefMap.set(key, {
        field: key,
        title: key,
        sortable: true,
        showOverflow: true,
        // 平台列走列插槽渲染成中文带色标签（CellTag 渲染器在本项目内实际不生效）
        // needCname 时后端把列名翻成中文（platform → 平台），这里反查回英文字段名再判断
        ...(rawDimFieldOf(key) === 'platform'
          ? { slots: { default: 'platform' } }
          : rawDimFieldOf(key) === 'userScope'
            ? { slots: { default: 'userScope' } }
            : rawDimFieldOf(key) === 'userActivityTier'
              ? { slots: { default: 'userActivityTier' } }
              : rawDimFieldOf(key) === 'attributionSource'
                ? { slots: { default: 'attributionSource' } }
                : {})
      });
    });

    // 如果有保存的列顺序，按顺序重排，剩余列追加到末尾
    let orderedKeys: string[];
    if (columnOrder && columnOrder.length > 0) {
      const orderSet = new Set(columnOrder);
      const remaining = columns.filter((k) => !orderSet.has(k));
      orderedKeys = [...columnOrder.filter((k) => columnDefMap.has(k)), ...remaining];
    } else {
      orderedKeys = columns;
    }

    // 维度列始终排在指标列之前；前 N 个冻结在左侧，超出的维度留在原位跟随滚动
    // （vxe 分组表头的 fixed 会继承给全部子列，所以冻结/非冻结维度必须拆成两组）
    const dimKeys = orderedKeys.filter((key) => isDimensionColumn(key));
    const frozenDimColumns = dimKeys.slice(0, MAX_FROZEN_DIM_COUNT).map((key) => ({
      ...columnDefMap.get(key)!,
      fixed: "left",
      width: FIELD_COLUMN_WIDTH
    }));
    const scrollDimColumns = dimKeys.slice(MAX_FROZEN_DIM_COUNT).map((key) => ({
      ...columnDefMap.get(key)!,
      width: FIELD_COLUMN_WIDTH
    }));
    const metricColumns = orderedKeys
      .filter((key) => !isDimensionColumn(key))
      .map((key) => ({
        ...columnDefMap.get(key)!,
        align: "right",
        headerAlign: "right",
        width: FIELD_COLUMN_WIDTH,
        className: METRIC_CELL_CLASS,
        headerClassName: METRIC_CELL_CLASS,
        footerClassName: METRIC_CELL_CLASS,
        formatter: ({ cellValue }: any) => formatMetricValue(cellValue)
      }));

    const newColumns: any[] = [
      {
        align: "center",
        field: "seq",
        fixed: "left",
        sortable: true,
        title: "序号",
        width: SEQ_COLUMN_WIDTH
      },
      ...(frozenDimColumns.length > 0
        ? [{ children: frozenDimColumns, fixed: "left", title: "维度" }]
        : []),
      ...(scrollDimColumns.length > 0
        ? [{ children: scrollDimColumns, title: "维度" }]
        : []),
      ...(metricColumns.length > 0
        ? [{ children: metricColumns, title: "指标" }]
        : [])
    ];

    if (!columnOrder) {
      cachedColumns = { key: cacheKey, columns: newColumns };
    }
    tableColumns.value = newColumns as any;
  }

  tableFooter.value = { seq: "合计：", ...footData };

  // 批量更新grid配置，减少重绘次数
  gridApi.setGridOptions({
    columns: tableColumns.value,
    footerData: [tableFooter.value]
  });
}

/*  优化5：使用 requestAnimationFrame 优化分页更新 */
let pendingUpdate: any = null;

function updateCurrentPageData() {
  // 取消之前的更新任务
  if (pendingUpdate) {
    cancelAnimationFrame(pendingUpdate);
  }

  pendingUpdate = requestAnimationFrame(() => {
    const start = (pager.currentPage - 1) * pager.pageSize;
    const end = Math.min(start + pager.pageSize, pager.total);
    const pageData = allData.value.slice(start, end);

    // 直接更新数据，不触发额外的loading
    currentPageData.value = pageData;

    gridApi.setGridOptions({
      data: pageData,
      pagerConfig: {
        total: pager.total,
        currentPage: pager.currentPage,
        pageSize: pager.pageSize,
        pageSizes: [20, 50, 100, 200]
      }
    });

    pendingUpdate = null;
  });
}

/* 优化6：分页事件 - 移除sleep延迟  */
const gridEvents = {
  pageChange({ currentPage, pageSize }: { currentPage: number; pageSize: number }) {
    if (pager.currentPage === currentPage && pager.pageSize === pageSize) return;
    pager.currentPage = currentPage;
    pager.pageSize = pageSize;
    updateCurrentPageData();
  },

  async sortChange({ column, property, order }: any) {
    console.log(column, "column");

    if (!property) return;

    gridApi.setLoading(true);

    try {
      if (!order) {
        allData.value = [...allDataOrigin.value];
        gridApi.grid?.clearSort();
      } else {
        const dataToSort = [...allDataOrigin.value];
        const sortedData = sortDataByField(dataToSort, property, order);
        allData.value = sortedData;
        gridApi.grid?.setSort({ field: property, order });
      }

      allData.value.forEach((item: any, idx: any) => {
        item.seq = idx + 1;
      });

      pager.currentPage = 1;
      updateCurrentPageData();

      await gridApi.setGridOptions({
        sortConfig: {
          remote: true
        }
      });
      // 更新导出数据
      updateExportData();
    } catch (error) {
      console.error("排序失败:", error);
    } finally {
      gridApi.setLoading(false);
    }
  }
};

// 更新导出配置的数据源为当前全量数据（已排序）
function updateExportData() {
  gridApi.setGridOptions({
    exportConfig: {
      ...gridOptions.exportConfig,
      data: allData.value
    }
  });
}

// 通用排序函数
function sortDataByField(data: any[], field: string, order: "asc" | "desc"): any[] {
  return [...data].sort((a, b) => {
    let aVal = a[field];
    let bVal = b[field];

    // 处理 null/undefined 值
    if (aVal == null) aVal = "";
    if (bVal == null) bVal = "";

    // 判断是否为数字（包括字符串形式的数字）
    const isNumber = !isNaN(Number(aVal)) && !isNaN(Number(bVal));

    let result = 0;
    if (isNumber) {
      // 数字比较
      const aNum = Number(aVal);
      const bNum = Number(bVal);
      result = aNum - bNum;
    } else {
      // 字符串比较
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      result = aStr.localeCompare(bStr, "zh-CN");
    }

    return order === "asc" ? result : -result;
  });
}

const USER_SCOPE_VALUE_LABELS: Record<string, string> = {
  ANONYMOUS: '匿名',
  ATTRIBUTED: '已归因',
  IDENTIFIED: '已识别'
};

const USER_ACTIVITY_TIER_VALUE_LABELS: Record<string, string> = {
  HIGH: '高活跃',
  LOW: '低活跃',
  MEDIUM: '中活跃',
  UNKNOWN: '未知'
};

const ATTRIBUTION_SOURCE_VALUE_LABELS: Record<string, string> = {
  MMP: 'MMP',
  NATURAL: '自然量',
  PLATFORM: '平台自有',
  THIRD_PARTY: '三方回传'
};

const ATTRIBUTION_SOURCE_COLORS: Record<string, string> = {
  MMP: 'purple',
  NATURAL: 'green',
  PLATFORM: 'blue',
  THIRD_PARTY: 'orange'
};

function userScopeValueLabel(value: unknown) {
  const text = String(value ?? '');
  return USER_SCOPE_VALUE_LABELS[text] || text || '—';
}

function userActivityTierLabel(value: unknown) {
  const text = String(value ?? '');
  return USER_ACTIVITY_TIER_VALUE_LABELS[text] || text || '—';
}

function attributionSourceValueLabel(value: unknown) {
  const text = String(value ?? '');
  return ATTRIBUTION_SOURCE_VALUE_LABELS[text] || text || '—';
}

function attributionSourceColor(value: unknown) {
  return ATTRIBUTION_SOURCE_COLORS[String(value ?? '')] || 'default';
}

/* 优化7：表单提交防抖 */
const decimalPoint = ref<number>();
// 辅助函数
const makeFilter = (field: string, values?: string[], operator = 1): ReportFilter[] | undefined =>
  values?.length ? [{ field, operator, values }] : undefined;

function buildReportParams(values: any): AdReportRequest {
  const {
    advertiserId,
    dateTimeRange,
    dims,
    platform,
    queryMetric,
    projectId,
    campaign_id,
    adgroup_id,
    promotion_id,
    creative_id,
    advertiserTagId,
    userScope,
    userActivityTier,
    attributionSource
  } = values;

  const normalizeArray = (val?: string | string[]) =>
    val ? (Array.isArray(val) ? val : [val]) : undefined;

  const filters: ReportFilter[] = [
    ...(makeFilter("platform", platform) ?? []),
    ...(makeFilter("platform_account_id", advertiserId) ?? []),
    ...(makeFilter("projectId", normalizeArray(projectId)) ?? []),
    ...(makeFilter("campaign_id", normalizeArray(campaign_id)) ?? []),
    ...(makeFilter("adgroup_id", normalizeArray(adgroup_id)) ?? []),
    ...(makeFilter("promotion_id", normalizeArray(promotion_id)) ?? []),
    ...(makeFilter("creative_id", normalizeArray(creative_id)) ?? []),
    ...(makeFilter("advertiserTagId", normalizeArray(advertiserTagId)) ?? []),
    ...(makeFilter("userScope", normalizeArray(userScope)) ?? []),
    ...(makeFilter("userActivityTier", normalizeArray(userActivityTier)) ?? []),
    ...(makeFilter("attributionSource", normalizeArray(attributionSource)) ?? [])
  ];

  return {
    dateTimeRange,
    dims,
    queryMetric,
    decimalPoint: decimalPoint.value,
    filters: filters.length ? filters : undefined
  };
}

// 表单提交处理
async function handleFormSubmit(values: any) {
  pager.currentPage = 1;
  querySummary.value = buildQuerySummary(values);
  currentQueryMetric.value = values.queryMetric || [];
  const params = buildReportParams(values);

  // 复用模板后继续搜索：检测用户是否手动拖拽过列顺序
  let orderToUse: string[] | undefined;
  const savedOrder = activeColumnOrder.value;
  if (savedOrder && savedOrder.length > 0) {
    const gridCols = gridApi.grid?.getColumns() ?? [];
    const currentOrder = gridCols
      .filter((col: any) => col.field && col.field !== "seq")
      .map((col: any) => col.field);
    const same =
      currentOrder.length === savedOrder.length &&
      currentOrder.every((k, i) => k === savedOrder[i]);
    if (same) {
      orderToUse = savedOrder;
    }
    // 不同说明用户拖动了列 → 不传 orderToUse → 走默认顺序
  }
  await init(params, orderToUse);
}

async function handleFormReset() {
  btnText.value = "新增模板";
  tmplateData.value = {
    id: "",
    name: "",
    remark: "",
    type: "base"
  };
  if (abortController) {
    abortController.abort();
  }

  querySummary.value = "";
  currentQueryMetric.value = [];
  currentDecimalPoint.value = 4;
  activeColumnOrder.value = undefined;
  allData.value = [];
  allDataOrigin.value = [];
  currentPageData.value = [];
  pager.currentPage = 1;
  pager.total = 0;

  gridApi.setGridOptions({
    data: [],
    columns: [],
    footerData: [],
    pagerConfig: {
      total: 0,
      currentPage: 1,
      pageSize: pager.pageSize,
      pageSizes: [20, 50, 100, 200]
    }
  });
  updateExportData();
}

const btnText = ref("新增模板");

async function handleUseTemplate(row: TemplateDto) {
  if (pendingRequest) {
    pendingRequest = null;
  }
  btnText.value = "编辑模板";
  if (row.id) {
    tmplateData.value = {
      id: row.id,
      name: row.name,
      remark: row.remark,
      type: "base"
    };
  }
  currentDecimalPoint.value = row.template.decimalPoint;
  decimalPoint.value = row.template.decimalPoint;
  // 使用表单实例设置值
  await filterFormRef.value?.setValues(row.template);

  currentQueryMetric.value = row.template.queryMetric ? [...row.template.queryMetric] : [];

  const values = await filterFormRef.value?.getValues();
  querySummary.value = buildQuerySummary(values);
  const params = buildReportParams(values);
  // 如果模板保存了列顺序，透传给 init 以便渲染时恢复
  const savedColumnOrder: string[] | undefined = row.template.columnOrder;
  activeColumnOrder.value = savedColumnOrder;
  await init(params, savedColumnOrder);
}

function reloadFromStart(metricIds: string[], newDecimalPoint: number) {
  decimalPoint.value = newDecimalPoint;
  currentDecimalPoint.value = newDecimalPoint;
  filterFormRef.value?.setFieldValue("queryMetric", metricIds);
  console.log("reloadFromStart", decimalPoint.value);
  currentQueryMetric.value = metricIds;
}

async function openSaveTemplateModalModal() {
  searchData.value = await filterFormRef.value?.getValues();
  searchData.value.decimalPoint = decimalPoint.value as number;

  // 读取当前列顺序（排除固定的"序号"列）
  const currentColumns = gridApi.grid?.getColumns() ?? [];
  searchData.value.columnOrder = currentColumns
    .filter((col: any) => col.field && col.field !== "seq")
    .map((col: any) => col.field);

  console.log("searchData", searchData.value);
  if (tmplateData.value.id) {
    sveTemplateModalApi.setData(tmplateData.value);
  } else {
    sveTemplateModalApi.setData({});
  }
  sveTemplateModalApi.open();
}

/* Grid 配置 - 添加远程排序支持 */
const gridOptions: VxeGridProps = {
  showFooter: true,
  border: true,
  stripe: true,
  keepSource: true,
  columns: [],
  data: [],
  // 撑满父容器（页面采用 flex 列布局，不再依赖固定高度计算）
  height: "auto",
  emptyText: "暂无数据，请选择时间范围与维度后查询",
  toolbarConfig: {
    custom: true,
    export: true,
    refresh: true,
    refreshOptions: {
      query: async () => {
        await filterFormRef.value?.submitForm();
      }
    },
    zoom: true
  },
  exportConfig: {
    filename: "",
    types: ["csv", "xlsx"],
    modes: ["all"],
    original: true
  },
  pagerConfig: {
    enabled: true,
    total: pager.total,
    pageSize: pager.pageSize,
    currentPage: pager.currentPage,
    pageSizes: [20, 50, 100, 200]
  },
  proxyConfig: {
    enabled: false // 确保关闭代理配置，使用手动控制
  },
  footerData: [],
  // 开启虚拟滚动，提升大数据渲染性能
  scrollX: { enabled: true, gt: 10 },
  scrollY: { enabled: true, gt: 10 },
  // 优化渲染性能
  // 开启行 hover，便于横向扫读
  rowConfig: {
    isHover: true,
    useKey: true,
    keyField: "seq"
  },
  // 启用远程排序模式（手动控制排序）
  sortConfig: {
    remote: true,
    multiple: false // 单列排序
  }
};

const [Grid, gridApi] = useVbenVxeGrid({
  gridOptions,
  gridEvents
});

// 初始化：默认口径与空表格
onMounted(async () => {
  await handleFormReset();
});

const wrapperClass = ref("grid-cols-1 md:grid-cols-2 lg:grid-cols-3");
const content = ref("搜索");
const isShowActions = ref(true);
</script>

<template>
  <Page auto-content-height>
    <div class="flex h-full min-h-0 flex-col gap-4">
      <AppPageHeader
        :description="querySummary || '选择时间范围与维度后查询，数据为全量聚合结果'"
        title="媒体广告聚合看板"
      >
        <template #meta>
          <p class="report-hint">{{ '提示：用户维度筛选 / 分组通过实时 SQL 作用于归因事件指标（媒体指标按账户 / 计划总口径展示，不按用户拆分）；不建聚合表 / 不复制用户数据。' }}</p>
        </template>
        <template #actions>
          <Space>
            <Button @click="openPlatformMetricMapDetailModal">
              {{ $t("core.metric") }} {{ currentQueryMetric.length }}
            </Button>
            <Button @click="openTemplateListModalModal">
              报表模板
            </Button>
            <Button @click="openSaveTemplateModalModal">
              {{ btnText }}
            </Button>
          </Space>
        </template>
      </AppPageHeader>

      <Alert v-if="queryError" :message="queryError" class="shrink-0" show-icon type="error" />

      <!-- 筛选命令栏：基础三项常显，高级筛选可展开，已选条件以标签回显 -->
      <AppFilterCard>
        <AdReportFilterForm
          ref="filterFormRef"
          :wrapper-class="wrapperClass"
          :is-show-actions="isShowActions"
          :content="content"
          :result-total="pager.total"
          @submit="handleFormSubmit"
          @reset="handleFormReset"
        />
      </AppFilterCard>

      <!-- 指标概览带：固定四项，数据取自接口返回的合计行，不额外请求 -->
      <Card :bordered="false" class="report-kpi-card shrink-0">
        <Row align="middle">
          <Col v-for="(kpi, index) in kpiList" :key="kpi.key" :span="kpiSpan">
            <div class="flex items-center gap-2">
              <Divider v-if="index > 0" type="vertical" class="h-8" />
              <Statistic :title="kpi.label">
                <template #formatter>
                  <VbenCountToAnimator
                    v-if="kpi.hasValue"
                    :decimals="kpi.decimals"
                    :duration="800"
                    :end-val="kpi.value"
                  />
                  <template v-else>—</template>
                </template>
              </Statistic>
            </div>
          </Col>
        </Row>
      </Card>

      <!-- 明细表：维度列冻结在左，指标列右对齐 -->
      <div class="min-h-[320px] min-w-0 flex-1">
        <Grid>
          <!-- 空 tools 插槽：vben 的 VxeGrid 只有存在工具栏插槽时才渲染 toolbar，
               否则 toolbarConfig 里的导出 / 自定义列 / 刷新 / 缩放按钮都不会显示 -->
          <template #toolbar-tools></template>
          <!-- 平台列：中文名 + 平台色标签。取值走 column.field，兼容列名被翻译成中文 -->
          <template #platform="{ row, column }">
            <AppStatusTag
              :color="getPlatformColor(String(row[column.field] ?? ''))"
              :label="getPlatformLabel(String(row[column.field] ?? ''))"
            />
          </template>
          <template #userScope="{ row, column }">
            <AppStatusTag
              :color="String(row[column.field]) === 'IDENTIFIED' ? 'green' : 'default'"
              :label="userScopeValueLabel(row[column.field])"
            />
          </template>
          <template #userActivityTier="{ row, column }">
            <AppStatusTag
              :color="row[column.field] === 'HIGH' ? 'green' : row[column.field] === 'MEDIUM' ? 'blue' : 'default'"
              :label="userActivityTierLabel(row[column.field])"
            />
          </template>
          <template #attributionSource="{ row, column }">
            <AppStatusTag
              :color="attributionSourceColor(row[column.field])"
              :label="attributionSourceValueLabel(row[column.field])"
            />
          </template>
        </Grid>
      </div>
    </div>

    <SelectMetricModalModal
      @confirm-metric="reloadFromStart"
      :selected-metrics="currentQueryMetric"
      :decimal-point="currentDecimalPoint"
    />
    <SaveTemplateModalModal
      @success="handleTemplateSaved"
      :search-data="searchData"
      type="base"
    />
    <TemplateDrawer @use-template="handleUseTemplate" type="base" />
  </Page>
</template>

<style scoped lang="scss">
.report-hint {
  margin: 3px 0 0;
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
}

.report-kpi-card {
  border: 1px solid hsl(var(--border));
  border-radius: 9px;

  :deep(.ant-card-body) {
    padding: 11px 13px;
  }
}
</style>
