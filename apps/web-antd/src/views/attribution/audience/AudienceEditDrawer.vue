<script lang="ts" setup name="AudienceEditDrawer">
import type {
  AnalysisFieldMeta,
  AnalysisFilter,
  AnalysisUserScope,
} from '#/api/models/attribution_analysis';
import type {
  AttributionAudienceItem,
  AudiencePreviewResponse,
  AudienceRule,
} from '#/api/models/attribution_audience';
import type { EventAttributeItem } from '#/api/models/attribution';
import type { TemplateDto } from '#/api/models';

import { computed, ref, watch } from 'vue';

import {
  Button,
  Drawer,
  Input,
  InputNumber,
  message,
  RangePicker,
  Segmented,
  Select,
  Spin,
  Tag,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { attributionAudienceApi } from '#/api/core/attribution_audience';
import { eventAttributeApi } from '#/api/core/attribution';
import { reportTemplateApi } from '#/api/core/marketing';
import AnalysisFilterRows from '../analysis/components/AnalysisFilterRows.vue';

const props = withDefaults(
  defineProps<{
    audience?: AttributionAudienceItem | null;
    open: boolean;
    projectId: string;
  }>(),
  { audience: null },
);

const emit = defineEmits<{
  (e: 'saved', id: string): void;
  (e: 'update:open', value: boolean): void;
}>();

const OPERATORS_BY_TYPE: Record<string, string[]> = {
  DATE: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'BETWEEN', 'IS_NULL', 'IS_NOT_NULL'],
  NUMBER: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'BETWEEN', 'IN', 'NOT_IN', 'IS_NULL', 'IS_NOT_NULL'],
  STRING: ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'IN', 'NOT_IN', 'CONTAINS', 'IS_NULL', 'IS_NOT_NULL'],
};

const USER_SCOPE_OPTIONS = [
  { label: '全部用户（ALL）', value: 'ALL' },
  { label: '已识别用户（IDENTIFIED）', value: 'IDENTIFIED' },
  { label: '匿名用户（ANONYMOUS）', value: 'ANONYMOUS' },
  { label: '已归因用户（ATTRIBUTED）', value: 'ATTRIBUTED' },
];

const name = ref('');
const description = ref('');
const privacyThreshold = ref(1000);
const refreshPolicy = ref<'DAILY' | 'MANUAL'>('MANUAL');
const dateTimeRange = ref<[string, string]>([defaultStart(), defaultEnd()]);
const userScope = ref<AnalysisUserScope>('ALL');
const userFilters = ref<AnalysisFilter[]>([]);
const holdoutRatio = ref(0);
const ruleMode = ref<'MANUAL' | 'TEMPLATE'>('TEMPLATE');
const templates = ref<TemplateDto[]>([]);
const templatesLoading = ref(false);
const selectedTemplateId = ref<string | undefined>();
const userFields = ref<AnalysisFieldMeta[]>([]);
const fieldsLoading = ref(false);
const previewing = ref(false);
const saving = ref(false);
const preview = ref<AudiencePreviewResponse | null>(null);

const isEdit = computed(() => Boolean(props.audience?.id));
const title = computed(() => (isEdit.value ? '编辑人群包' : '新建人群包'));

const selectedTemplate = computed(() =>
  templates.value.find((item) => String(item.id) === String(selectedTemplateId.value)),
);
const selectedTemplateName = computed(
  () =>
    selectedTemplate.value?.name ||
    props.audience?.rule?.templateName ||
    '',
);
const templateOptions = computed(() =>
  templates.value.map((item) => ({
    label: `${item.name} · ID ${item.id}`,
    value: String(item.id),
  })),
);
const ruleModeOptions = [
  { label: '引用用户分析模板（推荐）', value: 'TEMPLATE' },
  { label: '手动筛选', value: 'MANUAL' },
];

function clearTemplate() {
  selectedTemplateId.value = undefined;
}

function defaultStart() {
  return dayjs().subtract(6, 'day').format('YYYY-MM-DD');
}

function defaultEnd() {
  return dayjs().format('YYYY-MM-DD');
}

function toUserField(attr: EventAttributeItem): AnalysisFieldMeta {
  const dataType = ['DATE', 'NUMBER'].includes(String(attr.type).toUpperCase())
    ? String(attr.type).toUpperCase()
    : 'STRING';
  return {
    dataType,
    displayName: attr.displayName || attr.name,
    field: { id: String(attr.id), type: 'properties' },
    filterable: true,
    groupable: true,
    key: `properties:${attr.id}`,
    operators: OPERATORS_BY_TYPE[dataType] || OPERATORS_BY_TYPE.STRING!,
    scope: 'USER',
  };
}

async function loadUserFields() {
  if (!props.projectId) {
    userFields.value = [];
    return;
  }
  fieldsLoading.value = true;
  try {
    const response = await eventAttributeApi.fetchAttributeList({
      category: '',
      displayName: '',
      name: '',
      page: 1,
      pageSize: 9999,
      projectId: props.projectId,
      type: '',
    });
    const items = (Array.isArray(response)
      ? response
      : (response as any)?.items || []) as EventAttributeItem[];
    userFields.value = items
      .filter((attr) => (attr.category || '').toUpperCase() === 'USER')
      .map(toUserField);
  } finally {
    fieldsLoading.value = false;
  }
}

async function loadTemplates() {
  if (!props.projectId) {
    templates.value = [];
    return;
  }
  templatesLoading.value = true;
  try {
    const response = await reportTemplateApi.fetchGetTemplateList({
      page: 1,
      pageSize: 200,
      type: 'user',
    });
    const items = (Array.isArray(response)
      ? response
      : (response as any)?.items || []) as TemplateDto[];
    templates.value = items.filter((item: any) => {
      const tplProject = item?.template?.projectId ?? item?.projectId;
      return !tplProject || String(tplProject) === String(props.projectId);
    });
  } catch {
    templates.value = [];
  } finally {
    templatesLoading.value = false;
  }
}

function applyAudience() {
  const item = props.audience;
  if (!item) {
    name.value = '';
    description.value = '';
    privacyThreshold.value = 1000;
    refreshPolicy.value = 'MANUAL';
    dateTimeRange.value = [defaultStart(), defaultEnd()];
    userScope.value = 'ALL';
    userFilters.value = [];
    holdoutRatio.value = 0;
    ruleMode.value = 'TEMPLATE';
    selectedTemplateId.value = undefined;
    preview.value = null;
    return;
  }
  const rule = item.rule || ({} as AudienceRule);
  const analysis = rule.userAnalysis;
  const isTemplateRule =
    rule.mode === 'TEMPLATE' || Boolean((rule as any).templateId);
  ruleMode.value = isTemplateRule ? 'TEMPLATE' : 'MANUAL';
  selectedTemplateId.value =
    (rule as any).templateId || (isTemplateRule ? undefined : undefined);
  const resolvedAnalysis = rule.resolvedUserAnalysis || analysis;
  const rangeSource = rule.dateTimeRange || analysis?.dateTimeRange;
  const range = Array.isArray(rangeSource) ? rangeSource : [];
  name.value = item.name || '';
  description.value = item.description || '';
  privacyThreshold.value = item.privacyThreshold ?? 1000;
  refreshPolicy.value =
    String(item.refreshPolicy || 'MANUAL').toUpperCase() === 'DAILY'
      ? 'DAILY'
      : 'MANUAL';
  dateTimeRange.value =
    range.length >= 2
      ? [String(range[0]), String(range[1])]
      : [defaultStart(), defaultEnd()];
  userScope.value = (resolvedAnalysis?.userScope ||
    'ALL') as AnalysisUserScope;
  userFilters.value = Array.isArray(resolvedAnalysis?.userFilters)
    ? resolvedAnalysis.userFilters.map((filter: AnalysisFilter) => ({
        ...filter,
        values: Array.isArray(filter.values) ? [...filter.values] : [],
      }))
    : [];
  holdoutRatio.value = Number(rule.holdoutRatio ?? 0) || 0;
  preview.value = null;
}

function buildRule(): AudienceRule {
  const range = [...dateTimeRange.value] as [string, string];
  const holdoutRatioValue = Number(holdoutRatio.value ?? 0);
  if (ruleMode.value === 'TEMPLATE') {
    return {
      dateTimeRange: range,
      holdoutRatio: holdoutRatioValue,
      mode: 'TEMPLATE',
      templateId: selectedTemplateId.value || '',
      userAnalysis: {
        dateTimeRange: range,
        projectId: props.projectId,
      },
    };
  }
  return {
    holdoutRatio: holdoutRatioValue,
    userAnalysis: {
      dateTimeRange: range,
      projectId: props.projectId,
      userFilters: userFilters.value,
      userScope: userScope.value,
    },
  };
}

async function previewCoverage() {
  if (!props.projectId) return;
  if (ruleMode.value === 'TEMPLATE' && !selectedTemplateId.value) {
    message.warning('请选择用户分析模板');
    return;
  }
  if (!dateTimeRange.value?.[0] || !dateTimeRange.value?.[1]) {
    message.warning('请选择日期范围');
    return;
  }
  previewing.value = true;
  preview.value = null;
  try {
    preview.value = await attributionAudienceApi.previewAudience({
      projectId: props.projectId,
      rule: buildRule(),
    });
  } catch {
    preview.value = null;
  } finally {
    previewing.value = false;
  }
}

async function saveAudience() {
  if (saving.value) return;
  if (!props.projectId) {
    message.warning('请先选择项目');
    return;
  }
  if (!name.value.trim()) {
    message.warning('请输入人群包名称');
    return;
  }
  if (ruleMode.value === 'TEMPLATE' && !selectedTemplateId.value) {
    message.warning('请选择用户分析模板');
    return;
  }
  if (!dateTimeRange.value?.[0] || !dateTimeRange.value?.[1]) {
    message.warning('请选择圈选日期范围');
    return;
  }
  const ratio = Number(holdoutRatio.value ?? 0);
  if (!Number.isFinite(ratio) || ratio < 0 || ratio > 0.5) {
    message.warning('holdout 比例需在 0~0.5 之间');
    return;
  }
  saving.value = true;
  try {
    const id = await attributionAudienceApi.saveAudience({
      description: description.value.trim() || undefined,
      id: props.audience?.id || undefined,
      name: name.value.trim(),
      privacyThreshold: privacyThreshold.value ?? 1000,
      projectId: props.projectId,
      refreshPolicy: refreshPolicy.value,
      rule: buildRule(),
    });
    message.success(
      isEdit.value ? '人群包已更新并生成新版本' : '人群包已创建',
    );
    emit('saved', String(id ?? props.audience?.id ?? ''));
    emit('update:open', false);
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    saving.value = false;
  }
}

function close() {
  emit('update:open', false);
}

watch(
  () => [props.open, props.projectId],
  async ([open]) => {
    if (!open) return;
    applyAudience();
    await Promise.all([loadTemplates(), loadUserFields()]);
  },
  { immediate: true },
);

watch(
  () => props.audience,
  () => {
    if (props.open) {
      applyAudience();
    }
  },
);

watch(
  [dateTimeRange, userScope, userFilters, holdoutRatio, ruleMode, selectedTemplateId],
  () => {
    if (props.open) preview.value = null;
  },
  { deep: true },
);
</script>

<template>
  <Drawer :open="open" :title="title" :width="760" @close="close">
    <div class="audience-drawer">
      <div class="audience-notice">
        数据红线：可引用用户分析已保存模板（复用用户分析条件），也可手动筛选；数据库只存规则 / 模板引用快照 / 版本 / 覆盖统计 / 同步元数据，不存成员或设备信息；创建 / 预览如需名单信息同样只写设备 ID 列表到 OSS TXT，不落 DB；导出 / 同步时才按规则实时解析设备标识并生成 OSS TXT（treatment 上传媒体，control 仅内部 OSS、不上传媒体）。
      </div>

      <section class="drawer-section">
        <h3>基本信息</h3>
        <div class="form-grid">
          <label class="field full">
            <span>人群包名称 <em>*</em></span>
            <Input
              v-model:value="name"
              placeholder="如：高价值付费用户"
              :maxlength="128"
            />
          </label>
          <label class="field full">
            <span>描述</span>
            <textarea
              v-model="description"
              class="audience-textarea"
              placeholder="人群包用途 / 来源说明"
              rows="2"
            ></textarea>
          </label>
          <label class="field">
            <span>隐私阈值（最小覆盖人数）</span>
            <InputNumber
              v-model:value="privacyThreshold"
              :min="1"
              :step="100"
              addon-after="人"
              class="w-full"
            />
          </label>
          <label class="field">
            <span>刷新策略</span>
            <Select
              v-model:value="refreshPolicy"
              :options="[
                { label: '手动刷新（MANUAL）', value: 'MANUAL' },
                { label: '每日刷新（DAILY）', value: 'DAILY' },
              ]"
            />
          </label>
        </div>
      </section>

      <section class="drawer-section">
        <h3>圈选规则</h3>
        <div class="rule-mode-row">
          <Segmented
            v-model:value="ruleMode"
            :options="ruleModeOptions"
          />
          <span class="hint">推荐引用用户分析模板；手动筛选兼容旧人群包版本</span>
        </div>

        <div class="form-grid">
          <label v-if="ruleMode === 'TEMPLATE'" class="field full">
            <span>用户分析模板 <em>*</em></span>
            <Select
              v-model:value="selectedTemplateId"
              :loading="templatesLoading"
              :options="templateOptions"
              allow-clear
              option-filter-prop="label"
              placeholder="选择用户分析已保存模板"
              show-search
            />
            <div v-if="selectedTemplateId" class="selected-template">
              <Tag color="purple">已选模板</Tag>
              <span class="template-name">{{ selectedTemplateName || '未命名模板' }}</span>
              <span class="mono">ID {{ selectedTemplateId }}</span>
              <Button size="small" type="link" @click="clearTemplate">清除</Button>
            </div>
            <span class="template-hint">
              仅展示当前项目下的用户分析模板（type=user）；后端保存版本时会解析模板条件为 resolvedUserAnalysis 快照，后续模板改动不影响已保存版本。
            </span>
          </label>
          <label class="field">
            <span>日期范围 <em>*</em></span>
            <RangePicker
              v-model:value="dateTimeRange"
              :allow-clear="false"
              value-format="YYYY-MM-DD"
            />
          </label>
          <label v-if="ruleMode === 'MANUAL'" class="field">
            <span>用户范围</span>
            <Select v-model:value="userScope" :options="USER_SCOPE_OPTIONS" />
          </label>
          <label class="field">
            <span>holdout 比例（0~0.5）</span>
            <InputNumber
              v-model:value="holdoutRatio"
              :max="0.5"
              :min="0"
              :step="0.01"
              class="w-full"
            />
          </label>
        </div>
        <div v-if="ruleMode === 'MANUAL'" class="field full filter-block">
          <span>用户条件（可选，复用用户分析属性筛选）</span>
          <Spin :spinning="fieldsLoading">
            <AnalysisFilterRows
              v-model="userFilters"
              :fields="userFields"
            />
          </Spin>
        </div>
        <div class="hint-text">
          {{
            ruleMode === 'TEMPLATE'
              ? '规则格式：mode=TEMPLATE + templateId + dateTimeRange + userAnalysis(projectId/dateTimeRange) + holdoutRatio；实时调用用户分析人口查询圈人，不落成员表。'
              : '规则格式：userAnalysis.projectId / dateTimeRange / userScope / userFilters + holdoutRatio；实时调用用户分析人口查询圈人，不落成员表。'
          }}
        </div>
      </section>

      <section class="drawer-section">
        <div class="preview-row">
          <Button :loading="previewing" @click="previewCoverage">
            预览覆盖
          </Button>
          <template v-if="preview">
            <Tag :color="preview.canExport ? 'green' : 'orange'">
              {{ preview.canExport ? '可创建/导出' : '覆盖不足' }}
            </Tag>
            <span>预计覆盖用户 <b>{{ preview.userCount ?? 0 }}</b></span>
          </template>
          <span v-else class="muted">可先预览覆盖人数再保存</span>
        </div>
        <div v-if="preview?.message" class="preview-message">
          {{ preview.message }}
        </div>
        <div v-if="privacyThreshold && (preview?.userCount ?? 0) > 0 && (preview?.userCount ?? 0) < privacyThreshold" class="preview-warning">
          当前覆盖人数小于隐私阈值 {{ privacyThreshold }}，导出时可能被拦截。
        </div>
      </section>

      <div class="drawer-actions">
        <Button @click="close">取消</Button>
        <Button :loading="saving" type="primary" @click="saveAudience">
          {{ isEdit ? '保存并生成新版本' : '保存人群包' }}
        </Button>
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.audience-drawer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.audience-notice {
  padding: 9px 11px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.drawer-section {
  padding: 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.drawer-section h3 {
  margin: 0 0 10px;
  font-size: 12px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.field.full {
  grid-column: 1 / -1;
}

.field > span {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.field em {
  color: hsl(var(--destructive));
  font-style: normal;
}

.audience-textarea {
  width: 100%;
  padding: 6px 8px;
  font-size: 12px;
  line-height: 1.5;
  color: hsl(var(--foreground));
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 6px;
  outline: none;
  resize: vertical;
}

.rule-mode-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}

.rule-mode-row .hint {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.selected-template {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  padding: 7px 8px;
  margin-top: 4px;
  background: hsl(var(--muted) / 30%);
  border-radius: 6px;
}

.selected-template .template-name {
  font-size: 11px;
  font-weight: 550;
  color: hsl(var(--foreground));
}

.selected-template .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.template-hint {
  font-size: 10px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
}

.filter-block {
  margin-top: 10px;
}

.hint-text {
  margin-top: 8px;
  font-size: 10px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
}

.preview-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 11px;
  color: hsl(var(--foreground));
}

.preview-row .muted {
  color: hsl(var(--muted-foreground));
}

.preview-message {
  margin-top: 7px;
  font-size: 11px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
}

.preview-warning {
  margin-top: 6px;
  font-size: 10.5px;
  color: hsl(32 95% 38%);
}

.drawer-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding-top: 4px;
}

@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
