<script lang="ts" setup name="AttributionCleanRoom">
import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  CleanRoomPartnerItem,
  CleanRoomQueryLogItem,
  CleanRoomQueryResponse,
  CleanRoomQueryRow,
  CleanRoomTemplateItem,
} from '#/api/models/attribution_clean_room';

import { computed, ref, watch } from 'vue';

import { Page } from '@vben/common-ui';

import {
  Button,
  Card,
  Empty,
  InputNumber,
  message,
  RangePicker,
  Select,
  Spin,
  Tag,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { attributionCleanRoomApi } from '#/api/core/attribution_clean_room';
import AppFilterCard from '#/components/app-filter-card/AppFilterCard.vue';
import AppPageHeader from '#/components/app-page-header/AppPageHeader.vue';
import AppStatusTag from '#/components/app-status-tag/AppStatusTag.vue';

import { useAttributionProject } from '../composables/useAttributionProject';
import {
  CLEAN_ROOM_MATCH_KEY_OPTIONS,
  cleanRoomMatchKeyLabel,
} from './constants';
import OpenApiClientDrawer from './OpenApiClientDrawer.vue';
import PartnerConfigDrawer from './PartnerConfigDrawer.vue';

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const PLATFORM_LABELS: Record<string, string> = {
  bytedance: '巨量引擎',
  oppo: 'OPPO',
  tencent: '腾讯广告',
  vivo: 'Vivo',
};

const PARTNER_TYPE_LABELS: Record<string, string> = {
  MMP: '归因服务商',
  NATURAL: '自然流量/数据源',
  PARTNER: '合作方',
  THIRD_PARTY: '第三方数据源',
};

const PARTNER_HASH_TEMPLATE = 'PARTNER_HASH_OVERLAP';

const RESULT_KEY_ORDER = [
  'matchKeyType',
  'hashAlgo',
  'partnerHashCount',
  'internalIdentityCount',
  'overlapCount',
  'partnerOverlapRate',
  'internalOverlapRate',
  'platform',
  'eventCount',
  'userCount',
  'matchedCount',
  'conversionValue',
];

const RESULT_COLUMN_LABELS: Record<string, string> = {
  conversionValue: '转化价值',
  eventCount: '事件数',
  hashAlgo: '哈希算法',
  internalIdentityCount: '内部身份数',
  internalOverlapRate: '内部交集覆盖率',
  matchKeyType: '匹配标识类型',
  matchedCount: '匹配数',
  overlapCount: '交集数',
  partnerHashCount: '合作方哈希数',
  partnerOverlapRate: '合作方交集覆盖率',
  platform: '平台',
  userCount: '去重用户数',
};

const RESULT_RATE_KEYS = new Set([
  'internalOverlapRate',
  'partnerOverlapRate',
]);

const RESULT_STRING_KEYS = new Set(['hashAlgo', 'matchKeyType', 'platform']);

const QUERY_STATE_META: Record<string, { color: string; label: string }> = {
  FAILED: { color: 'red', label: 'FAILED' },
  SUCCESS: { color: 'green', label: 'SUCCESS' },
  SUPPRESSED: { color: 'orange', label: 'SUPPRESSED' },
};

const templates = ref<CleanRoomTemplateItem[]>([]);
const templatesLoading = ref(false);
const templateKey = ref('');
const dateRange = ref<[string, string] | undefined>();
const partnerId = ref<string | undefined>();
const matchKeyType = ref<string | undefined>();
const minK = ref<number | undefined>(1000);
const partners = ref<CleanRoomPartnerItem[]>([]);
const partnersLoading = ref(false);
const querying = ref(false);
const queryResult = ref<CleanRoomQueryResponse | null>(null);
const partnerOpen = ref(false);
const openApiOpen = ref(false);

const selectedTemplate = computed(() =>
  templates.value.find((item) => item.templateKey === templateKey.value),
);
const isPartnerHashTemplate = computed(
  () => templateKey.value === PARTNER_HASH_TEMPLATE,
);
const selectedPartner = computed(() =>
  partners.value.find((item) => String(item.id) === String(partnerId.value)),
);
const matchKeyOptions = computed(() => {
  const configured = (selectedPartner.value?.matchKeyTypes || [])
    .map((key) => String(key))
    .filter(Boolean);
  if (!configured.length) return CLEAN_ROOM_MATCH_KEY_OPTIONS;
  return configured.map((key) => ({
    label: cleanRoomMatchKeyLabel(key),
    value: key,
  }));
});
const templateOptions = computed(() =>
  templates.value.map((item) => ({
    label: `${item.name || item.templateKey}（默认 k=${item.defaultMinK ?? 1000} · ${
      item.requireDateRange ? '需日期范围' : '无需日期范围'
    }）`,
    value: item.templateKey,
  })),
);
const partnerOptions = computed(() =>
  partners.value.map((item) => ({
    label: `${item.name} · ${partnerTypeLabel(item.partnerType)}`,
    value: String(item.id),
  })),
);
const resultRows = computed<CleanRoomQueryRow[]>(
  () => queryResult.value?.rows || [],
);
const queryStateCode = computed(() =>
  String(queryResult.value?.queryState || '').toUpperCase(),
);
const queryFailed = computed(() => queryStateCode.value === 'FAILED');
const querySuppressed = computed(() => {
  if (queryStateCode.value === 'SUPPRESSED') return true;
  if (queryStateCode.value === 'FAILED') return false;
  return !queryStateCode.value && queryResult.value?.suppressed === true;
});
const resultColumns = computed(() => {
  const keys = new Set<string>();
  for (const row of resultRows.value) {
    Object.keys(row || {}).forEach((key) => keys.add(key));
  }
  const ordered = RESULT_KEY_ORDER.filter((key) => keys.has(key));
  const extra = [...keys]
    .filter((key) => !RESULT_KEY_ORDER.includes(key))
    .sort();
  return [...ordered, ...extra].map((key) => ({
    key,
    label: RESULT_COLUMN_LABELS[key] || key,
    numeric: !RESULT_STRING_KEYS.has(key),
  }));
});

function pickItems<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

function pickTotal(response: any, items: unknown[]) {
  return Array.isArray(response)
    ? items.length
    : Number(response?.total ?? items.length);
}

function defaultDateRange(): [string, string] {
  return [
    dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
    dayjs().format('YYYY-MM-DD'),
  ];
}

function platformLabel(value?: null | string) {
  if (!value) return '—';
  return PLATFORM_LABELS[String(value).toLowerCase()] || value;
}

function partnerTypeLabel(value?: null | string) {
  if (!value) return '—';
  return PARTNER_TYPE_LABELS[String(value).toUpperCase()] || value;
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function formatCount(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : String(value);
}

function formatResultCell(key: string, value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (key === 'platform') return platformLabel(String(value));
  if (key === 'matchKeyType') return cleanRoomMatchKeyLabel(String(value));
  if (key === 'hashAlgo') return String(value);
  const num = Number(value);
  if (Number.isFinite(num) && String(value).trim() !== '') {
    if (RESULT_RATE_KEYS.has(key)) {
      return `${num.toFixed(2)}%`;
    }
    if (key === 'conversionValue') {
      return `¥${num.toLocaleString('zh-CN', {
        maximumFractionDigits: 2,
      })}`;
    }
    return num.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  }
  return String(value);
}

function templateLabel(key?: null | string) {
  if (!key) return '—';
  const matched = templates.value.find(
    (item) => item.templateKey.toLowerCase() === String(key).toLowerCase(),
  );
  return matched?.name ? `${matched.name}（${matched.templateKey}）` : String(key);
}

function partnerLabel(id?: null | string) {
  if (!id) return '—';
  const matched = partners.value.find(
    (item) => String(item.id) === String(id),
  );
  return matched?.name || `#${id}`;
}

function queryStateMeta(value?: null | string) {
  return (
    QUERY_STATE_META[String(value || '').toUpperCase()] || {
      color: 'default',
      label: value || '—',
    }
  );
}

function syncMatchKeyType() {
  if (!isPartnerHashTemplate.value) {
    matchKeyType.value = undefined;
    return;
  }
  const options = matchKeyOptions.value;
  if (
    matchKeyType.value &&
    !options.some((item) => item.value === matchKeyType.value)
  ) {
    matchKeyType.value = undefined;
  }
  if (!matchKeyType.value && options.length === 1) {
    matchKeyType.value = String(options[0]!.value);
  }
}

function applyTemplateDefaults() {
  const template = selectedTemplate.value;
  if (!template) return;
  minK.value = template.defaultMinK ?? 1000;
  if (template.requireDateRange) {
    if (!dateRange.value) {
      dateRange.value = defaultDateRange();
    }
  } else {
    dateRange.value = undefined;
  }
  syncMatchKeyType();
}

async function loadTemplates() {
  templatesLoading.value = true;
  try {
    const response = await attributionCleanRoomApi.fetchTemplates();
    const list = pickItems<CleanRoomTemplateItem>(response);
    templates.value = list;
    if (
      !list.some((item) => item.templateKey === templateKey.value)
    ) {
      templateKey.value = list[0]?.templateKey || '';
    } else {
      applyTemplateDefaults();
    }
  } catch {
    templates.value = [];
  } finally {
    templatesLoading.value = false;
  }
}

async function loadPartners() {
  if (!projectId.value) {
    partners.value = [];
    partnerId.value = undefined;
    return;
  }
  partnersLoading.value = true;
  try {
    const response = await attributionCleanRoomApi.fetchPartnerList({
      page: 1,
      pageSize: 9999,
      projectId: projectId.value,
    });
    partners.value = pickItems<CleanRoomPartnerItem>(response);
    if (
      partnerId.value &&
      !partners.value.some((item) => String(item.id) === String(partnerId.value))
    ) {
      partnerId.value = undefined;
    }
    syncMatchKeyType();
  } catch {
    partners.value = [];
  } finally {
    partnersLoading.value = false;
  }
}

function onPartnerSaved() {
  void loadPartners();
  partnerOpen.value = true;
}

const logGridOptions: VxeGridProps<CleanRoomQueryLogItem> = {
  border: true,
  height: 'auto',
  keepSource: true,
  pagerConfig: { pageSize: 20, pageSizes: [20, 50, 100] },
  rowConfig: { isHover: true },
  showOverflow: false,
  stripe: true,
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'createTime',
      minWidth: 166,
      slots: { default: 'createTime' },
      title: '查询时间',
    },
    {
      field: 'templateKey',
      minWidth: 235,
      slots: { default: 'template' },
      title: '模板',
    },
    {
      field: 'partnerId',
      minWidth: 175,
      slots: { default: 'partner' },
      title: '合作方',
    },
    {
      align: 'right',
      field: 'kThreshold',
      headerAlign: 'right',
      slots: { default: 'kThreshold' },
      title: 'k 阈值',
      width: 96,
    },
    {
      align: 'right',
      field: 'resultRowCount',
      headerAlign: 'right',
      slots: { default: 'rowCount' },
      title: '返回行数',
      width: 102,
    },
    {
      field: 'suppressed',
      slots: { default: 'suppressed' },
      title: '是否抑制',
      width: 112,
    },
    {
      field: 'queryState',
      slots: { default: 'state' },
      title: '状态',
      width: 126,
    },
    {
      field: 'errorMessage',
      minWidth: 250,
      slots: { default: 'error' },
      title: '错误信息',
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }) => {
        if (!projectId.value) return { items: [], total: 0 };
        const response = await attributionCleanRoomApi.fetchLogList({
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: projectId.value,
        });
        const items = pickItems<CleanRoomQueryLogItem>(response);
        return { items, total: pickTotal(response, items) };
      },
    },
  },
};

const [LogGrid, logGridApi] = useVbenVxeGrid({
  gridOptions: logGridOptions,
});

async function executeQuery() {
  if (querying.value) return;
  if (!projectId.value) {
    message.warning('请先选择项目');
    return;
  }
  if (!templateKey.value) {
    message.warning('请选择 Clean Room 白名单模板');
    return;
  }
  if (isPartnerHashTemplate.value) {
    if (!partnerId.value) {
      message.warning('合作方哈希标识交集模板必须选择合作方');
      return;
    }
    if (!matchKeyType.value) {
      message.warning('合作方哈希标识交集模板必须选择匹配标识类型 matchKeyType');
      return;
    }
  }
  if (selectedTemplate.value?.requireDateRange) {
    if (!dateRange.value || !dateRange.value[0] || !dateRange.value[1]) {
      message.warning('该模板必须选择日期范围');
      return;
    }
    if (dateRange.value[0] > dateRange.value[1]) {
      message.warning('开始日期不能晚于结束日期');
      return;
    }
  }
  if (minK.value !== undefined && minK.value !== null) {
    const k = Number(minK.value);
    if (!Number.isInteger(k) || k < 1) {
      message.warning('minK 阈值需为不小于 1 的整数');
      return;
    }
  }
  querying.value = true;
  try {
    const response = await attributionCleanRoomApi.query({
      dateTimeRange: selectedTemplate.value?.requireDateRange
        ? dateRange.value
        : undefined,
      matchKeyType: isPartnerHashTemplate.value
        ? matchKeyType.value
        : undefined,
      minK: minK.value ?? undefined,
      partnerId: partnerId.value || undefined,
      projectId: projectId.value,
      templateKey: templateKey.value,
    });
    queryResult.value = response || null;
    logGridApi.reload();
  } catch {
    queryResult.value = null;
  } finally {
    querying.value = false;
  }
}

watch(templateKey, (key, oldKey) => {
  if (key === oldKey) return;
  queryResult.value = null;
  matchKeyType.value = undefined;
  applyTemplateDefaults();
});

watch(partnerId, () => {
  syncMatchKeyType();
});

watch(
  projectId,
  (pid) => {
    queryResult.value = null;
    partnerId.value = undefined;
    matchKeyType.value = undefined;
    if (pid) {
      void loadPartners();
      logGridApi.reload();
    }
  },
  { immediate: true },
);

void loadTemplates();
void loadProjectOptions();
</script>

<template>
  <Page auto-content-height content-class="p-5">
    <div class="clean-room-page">
      <AppPageHeader
        description="白名单只读聚合 / 合作方哈希标识交集 / k-anonymity 最小样本阈值 / 查询审计 / Open API 治理；不输出原始设备或事件明细。"
        title="Clean Room"
      >
        <template #actions>
          <Button :disabled="!projectId" @click="openApiOpen = true">
            Open API 客户端
          </Button>
          <Button :disabled="!projectId" @click="partnerOpen = true">
            合作方连接配置
          </Button>
        </template>
      </AppPageHeader>

      <div class="clean-room-notice">
        Clean Room 只做白名单只读聚合与可信合作方哈希交集：实时 SQL 基于 attribution_result / event_fact / user_profile 与项目 user_identity；只存合作方哈希值（仅十六进制）/配置/聚合结果与调用审计，不存原始设备数据/事件明细；hashSecret 不回显；低于 k 阈值分组/整单抑制并写入查询审计；外部 Open API 强制 scope/限流/日配额/审计。
      </div>

      <AppFilterCard>
        <div class="filter-grid">
          <label class="filter-field project-field">
            <span>项目 <em>*</em></span>
            <Select
              v-model:value="projectId"
              :options="projectSelectOptions"
              option-filter-prop="label"
              placeholder="选择项目"
              show-search
            />
          </label>
          <label class="filter-field template-field">
            <span>白名单模板 <em>*</em></span>
            <Select
              v-model:value="templateKey"
              :loading="templatesLoading"
              :options="templateOptions"
              option-filter-prop="label"
              placeholder="选择 Clean Room 模板"
              show-search
            />
          </label>
          <label class="filter-field date-field">
            <span>
              日期范围
              <em v-if="selectedTemplate?.requireDateRange">*</em>
              <small v-if="selectedTemplate && !selectedTemplate.requireDateRange">
                （当前模板无需）
              </small>
            </span>
            <RangePicker
              v-model:value="dateRange"
              :allow-clear="false"
              :disabled="!selectedTemplate?.requireDateRange"
              class="w-full"
              value-format="YYYY-MM-DD"
            />
          </label>
          <label class="filter-field partner-field">
            <span>
              合作方
              <em v-if="isPartnerHashTemplate">*</em>
            </span>
            <Select
              v-model:value="partnerId"
              :loading="partnersLoading"
              :options="partnerOptions"
              allow-clear
              option-filter-prop="label"
              :placeholder="isPartnerHashTemplate ? '选择合作方（必填）' : '不指定合作方'"
              show-search
            />
          </label>
          <label v-if="isPartnerHashTemplate" class="filter-field matchkey-field">
            <span>匹配标识类型 matchKeyType <em>*</em></span>
            <Select
              v-model:value="matchKeyType"
              :options="matchKeyOptions"
              allow-clear
              option-filter-prop="label"
              placeholder="选择 matchKeyType"
              show-search
            />
          </label>
          <label class="filter-field k-field">
            <span>minK 阈值</span>
            <InputNumber
              v-model:value="minK"
              :min="1"
              :step="100"
              class="w-full"
              placeholder="默认模板阈值"
            />
          </label>
          <div class="filter-action">
            <span class="action-label">查询</span>
            <Button
              :disabled="!projectId || !templateKey"
              :loading="querying"
              type="primary"
              @click="executeQuery"
            >
              执行查询
            </Button>
          </div>
        </div>

        <div v-if="selectedTemplate" class="template-info">
          <div class="template-main">
            <strong>{{ selectedTemplate.name || selectedTemplate.templateKey }}</strong>
            <span class="mono">{{ selectedTemplate.templateKey }}</span>
          </div>
          <div class="template-desc">
            {{ selectedTemplate.description || '—' }}
          </div>
          <div class="template-tags">
            <Tag color="blue">defaultMinK = {{ selectedTemplate.defaultMinK ?? 1000 }}</Tag>
            <Tag :color="selectedTemplate.requireDateRange ? 'orange' : 'default'">
              {{ selectedTemplate.requireDateRange ? '需要日期范围' : '无需日期范围' }}
            </Tag>
            <Tag color="purple">只读聚合模板</Tag>
          </div>
        </div>
        <div v-else class="template-hint">
          模板从后端 <code>GET attribution/clean_room/templates</code> 动态加载；仅允许白名单聚合模板。
        </div>
      </AppFilterCard>

      <Card :bordered="false" class="result-card">
        <div class="section-head">
          <div>
            <strong>只读聚合结果</strong>
            <span>仅返回白名单模板聚合值（rows）；不返回原始设备或事件明细</span>
          </div>
          <div v-if="queryResult" class="result-head-meta">
            <AppStatusTag
              :label="queryFailed ? '查询失败' : querySuppressed ? '已抑制' : '已返回'"
              :tone="queryFailed ? 'danger' : querySuppressed ? 'warning' : 'success'"
            />
            <span>k={{ queryResult.kThreshold ?? '—' }}</span>
            <span class="mono">auditId {{ queryResult.auditId || '—' }}</span>
          </div>
        </div>

        <Spin :spinning="querying">
          <template v-if="queryResult">
            <div
              :class="[
                'result-banner',
                queryFailed ? 'failed' : querySuppressed ? 'suppressed' : 'ok',
              ]"
            >
              <strong>
                {{
                  queryFailed
                    ? '查询失败（FAILED）'
                    : querySuppressed
                      ? '结果已抑制（k-anonymity）'
                      : 'Clean Room 只读聚合完成'
                }}
              </strong>
              <span>{{ queryResult.message || '—' }}</span>
            </div>

            <div class="result-meta-grid">
              <div>
                <span>模板</span>
                <b>{{ templateLabel(queryResult.templateKey) }}</b>
              </div>
              <div>
                <span>k-anonymity 阈值</span>
                <b>{{ queryResult.kThreshold ?? '—' }}</b>
              </div>
              <div>
                <span>查询状态</span>
                <b :class="{ 'error-text': queryFailed }">
                  {{
                    queryFailed
                      ? 'FAILED · 查询失败'
                      : querySuppressed
                        ? 'SUPPRESSED · 已抑制'
                        : queryResult.queryState || 'SUCCESS'
                  }}
                </b>
              </div>
              <div>
                <span>审计记录 ID（auditId）</span>
                <b class="mono">{{ queryResult.auditId || '—' }}</b>
              </div>
            </div>

            <div v-if="queryFailed" class="result-failed-box">
              <strong>查询失败（FAILED）</strong>
              <p>
                {{ queryResult.message || 'Clean Room 查询执行失败，请查看审计日志或调整条件后重试。' }}
              </p>
            </div>
            <div v-else-if="resultRows.length" class="result-table-wrap">
              <table class="result-table">
                <thead>
                  <tr>
                    <th
                      v-for="column in resultColumns"
                      :key="column.key"
                      :class="{ 'num-col': column.numeric }"
                    >
                      {{ column.label }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in resultRows"
                    :key="rowIndex"
                  >
                    <td
                      v-for="column in resultColumns"
                      :key="column.key"
                      :class="{ 'num-col': column.numeric }"
                    >
                      {{ formatResultCell(column.key, row[column.key]) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <Empty
              v-else-if="!queryFailed"
              :image-style="{ height: '48px' }"
              :description="
                querySuppressed
                  ? '结果低于 k 阈值或无可聚合数据，后端已抑制返回明细；可调整日期范围或 minK 后重试。'
                  : '本次查询没有可展示的聚合行'
              "
            />

            <div v-if="queryResult.auditId" class="result-foot">
              {{ queryFailed ? '本次失败查询已写入查询审计日志' : '本次查询已写入查询审计日志' }}
              （auditId {{ queryResult.auditId }}），可在下方审计日志表格核对。
            </div>
          </template>

          <div v-else-if="!querying" class="result-empty">
            <Empty
              :image-style="{ height: '52px' }"
              description="配置项目、模板、日期范围与 minK 后点击“执行查询”"
            />
            <p>
              结果只包含白名单只读聚合（如归因平台聚合、用户画像覆盖人数或合作方哈希标识交集计数/覆盖率）；小于 k 阈值会抑制返回并记录审计，不返回原始标识或事件明细。
            </p>
          </div>
        </Spin>
      </Card>

      <Card :bordered="false" class="logs-card">
        <div class="section-head">
          <div>
            <strong>查询审计日志</strong>
            <span>每次查询（成功 / 抑制 / 失败）都会记录模板、合作方、k 阈值、返回行数与错误信息；不存查询结果明细</span>
          </div>
        </div>
        <div class="logs-grid">
          <LogGrid>
            <template #createTime="{ row }">
              {{ prettyTime(row.createTime) }}
            </template>
            <template #template="{ row }">
              <div class="table-primary">{{ templateLabel(row.templateKey) }}</div>
              <div class="table-sub mono">{{ row.templateKey || '—' }}</div>
            </template>
            <template #partner="{ row }">
              <template v-if="row.partnerId">
                <div class="table-primary">{{ partnerLabel(row.partnerId) }}</div>
                <div class="table-sub mono">#{{ row.partnerId }}</div>
              </template>
              <span v-else>—</span>
            </template>
            <template #kThreshold="{ row }">
              {{ formatCount(row.kThreshold) }}
            </template>
            <template #rowCount="{ row }">
              {{ formatCount(row.resultRowCount) }}
            </template>
            <template #suppressed="{ row }">
              <Tag :color="row.suppressed ? 'orange' : 'green'">
                {{ row.suppressed ? '是' : '否' }}
              </Tag>
            </template>
            <template #state="{ row }">
              <Tag :color="queryStateMeta(row.queryState).color">
                {{ queryStateMeta(row.queryState).label }}
              </Tag>
            </template>
            <template #error="{ row }">
              <span
                v-if="row.errorMessage"
                class="error-text"
                :title="row.errorMessage"
              >
                {{ row.errorMessage }}
              </span>
              <span v-else>—</span>
            </template>
          </LogGrid>
        </div>
      </Card>

      <PartnerConfigDrawer
        v-model:open="partnerOpen"
        :project-id="projectId"
        @saved="onPartnerSaved"
      />
      <OpenApiClientDrawer
        v-model:open="openApiOpen"
        :project-id="projectId"
      />
    </div>
  </Page>
</template>

<style scoped lang="scss">
.clean-room-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  overflow-y: auto;
}

.page-head {
  display: flex;
  flex: none;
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
    margin: 4px 0 0;
    font-size: 11.5px;
    line-height: 1.6;
    color: hsl(var(--muted-foreground));
  }
}

.page-actions {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
}

.clean-room-notice {
  flex: none;
  padding: 9px 12px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.query-card,
.result-card,
.logs-card {
  flex: none;
  border: 1px solid hsl(var(--border));
  border-radius: 10px;

  :deep(.ant-card-body) {
    padding: 12px 13px;
  }
}

.filter-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 12px;
  align-items: flex-end;
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;

  > span {
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }

  em {
    color: hsl(var(--destructive));
    font-style: normal;
  }

  small {
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }
}

.project-field {
  width: 190px;
}

.template-field {
  flex: 1 1 320px;
  max-width: 480px;
}

.date-field {
  width: 250px;

  :deep(.ant-picker) {
    width: 100%;
  }
}

.partner-field {
  width: 215px;
}

.matchkey-field {
  width: 220px;
}

.k-field {
  width: 145px;
}

.filter-action {
  display: flex;
  flex-direction: column;
  gap: 5px;

  .action-label {
    font-size: 11px;
    color: transparent;
    user-select: none;
  }
}

.template-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 9px 11px;
  margin-top: 10px;
  background: hsl(var(--muted) / 25%);
  border-radius: 8px;
}

.template-main {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;

  strong {
    font-size: 12px;
    color: hsl(var(--foreground));
  }

  span {
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }
}

.template-desc {
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
}

.template-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.template-hint {
  margin-top: 9px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));

  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
  }
}

.section-head {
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
}

.result-head-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  span {
    margin-left: 0;
    font-size: 10.5px;
  }
}

.result-banner {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 11px;
  margin-bottom: 10px;
  font-size: 10.5px;
  line-height: 1.55;
  border-radius: 8px;

  strong {
    font-size: 11.5px;
  }
}

.result-banner.ok {
  color: hsl(152 57% 30%);
  background: hsl(152 57% 36% / 8%);
  border: 1px solid hsl(152 57% 36% / 22%);
}

.result-banner.suppressed {
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
}

.result-banner.failed {
  color: hsl(var(--destructive));
  background: hsl(var(--destructive) / 8%);
  border: 1px solid hsl(var(--destructive) / 20%);
}

.result-failed-box {
  padding: 10px 12px;
  margin-bottom: 10px;
  color: hsl(var(--destructive));
  background: hsl(var(--destructive) / 8%);
  border: 1px solid hsl(var(--destructive) / 20%);
  border-radius: 8px;

  strong {
    display: block;
    font-size: 11.5px;
  }

  p {
    margin: 4px 0 0;
    font-size: 10.5px;
    line-height: 1.55;
    word-break: break-word;
  }
}

.result-meta-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 10px;

  > div {
    padding: 8px 9px;
    background: hsl(var(--muted) / 25%);
    border-radius: 7px;
  }

  span {
    display: block;
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }

  b {
    display: block;
    margin-top: 2px;
    font-size: 11px;
    font-weight: 550;
    color: hsl(var(--foreground));
    word-break: break-all;
  }
}

.result-table-wrap {
  overflow-x: auto;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.result-table {
  width: 100%;
  font-size: 11px;
  color: hsl(var(--foreground));
  border-collapse: separate;
  border-spacing: 0;

  th,
  td {
    padding: 8px 11px;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid hsl(var(--border) / 70%);
  }

  th {
    font-size: 10.5px;
    font-weight: 600;
    color: hsl(var(--muted-foreground));
    background: hsl(var(--muted) / 45%);
  }

  tbody tr:nth-child(even) td {
    background: hsl(var(--muted) / 18%);
  }

  tbody tr:hover td {
    background: hsl(var(--muted) / 28%);
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  .num-col {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
}

.result-foot {
  margin-top: 9px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.result-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 8px 8px;

  p {
    max-width: 720px;
    margin: 6px 0 0;
    font-size: 10.5px;
    line-height: 1.6;
    color: hsl(var(--muted-foreground));
    text-align: center;
  }
}

.logs-grid {
  height: 420px;
  min-height: 320px;
  overflow: hidden;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.table-primary {
  font-weight: 500;
  color: hsl(var(--foreground));
}

.table-sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
}

.error-text {
  color: hsl(var(--destructive));
  white-space: normal;
  word-break: break-word;
}

@media (max-width: 980px) {
  .result-meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .page-head {
    flex-direction: column;
  }

  .result-meta-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .project-field,
  .template-field,
  .date-field,
  .partner-field,
  .matchkey-field,
  .k-field {
    width: 100%;
    max-width: none;
  }
}
</style>
