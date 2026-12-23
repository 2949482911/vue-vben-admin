<script lang="ts" setup name="ExperimentEditDrawer">
import type {
  AttributionAudienceItem,
  AttributionAudienceVersionItem,
} from '#/api/models/attribution_audience';
import type { HostingTask } from '#/api/models/ai_hosting';
import type {
  AttributionExperimentBindingItem,
  AttributionExperimentItem,
} from '#/api/models/attribution_experiment';

import { computed, ref, watch } from 'vue';

import {
  Button,
  DatePicker,
  Drawer,
  Input,
  InputNumber,
  message,
  Select,
  Switch,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { aiHostingApi } from '#/api/core/ai_hosting';
import { attributionAudienceApi } from '#/api/core/attribution_audience';
import { attributionExperimentApi } from '#/api/core/attribution_experiment';

import {
  GUARDRAIL_KEY_OPTIONS,
  GUARDRAIL_OPERATOR_OPTIONS,
  GUARDRAIL_SEVERITY_OPTIONS,
} from './constants';

interface GuardrailDraft {
  key: string;
  operator: string;
  severity: string;
  threshold?: number;
  windowDays?: number;
}

const props = withDefaults(
  defineProps<{
    experiment?: AttributionExperimentItem | null;
    open: boolean;
    projectId: string;
  }>(),
  { experiment: null },
);

const emit = defineEmits<{
  (e: 'saved', id: string): void;
  (e: 'update:open', value: boolean): void;
}>();

const PLATFORM_OPTIONS = [
  { label: 'Vivo', value: 'vivo' },
  { label: 'OPPO', value: 'oppo' },
  { label: '腾讯广告', value: 'tencent' },
  { label: '巨量引擎', value: 'bytedance' },
];

const IDENTITY_OPTIONS = [
  { label: 'device_id', value: 'device_id' },
  { label: 'OAID（oaid）', value: 'oaid' },
  { label: 'OAID MD5（oaid_md5）', value: 'oaid_md5' },
  { label: 'IMEI MD5（imei_md5）', value: 'imei_md5' },
  { label: 'IDFA MD5（idfa_md5）', value: 'idfa_md5' },
];

const METRIC_OPTIONS = [
  { label: '归因转化价值（CONVERSION_VALUE）', value: 'CONVERSION_VALUE' },
  { label: '转化率（CONVERSION_RATE）', value: 'CONVERSION_RATE' },
];

const name = ref('');
const description = ref('');
const experimentType = ref('HOLDOUT');
const audienceId = ref<string | undefined>();
const audienceVersion = ref<number | undefined>();
const splitRatio = ref(0.1);
const platform = ref('vivo');
const platformAccountId = ref('');
const campaignId = ref('');
const identityType = ref('device_id');
const startDate = ref(dayjs().format('YYYY-MM-DD'));
const endDate = ref(dayjs().add(14, 'day').format('YYYY-MM-DD'));
const primaryMetric = ref('CONVERSION_VALUE');
const gateEnabled = ref(true);
const minSampleUsers = ref<number | undefined>();
const minSampleConversions = ref<number | undefined>();
const guardrails = ref<GuardrailDraft[]>([]);

const hostingTasks = ref<HostingTask[]>([]);
const bindings = ref<AttributionExperimentBindingItem[]>([]);
const selectedTaskIds = ref<string[]>([]);
const hostingLoading = ref(false);
const bindingsLoading = ref(false);

const audiences = ref<AttributionAudienceItem[]>([]);
const versions = ref<AttributionAudienceVersionItem[]>([]);
const audiencesLoading = ref(false);
const versionsLoading = ref(false);
const saving = ref(false);

const isEdit = computed(() => Boolean(props.experiment?.id));
const title = computed(() => (isEdit.value ? '编辑增量实验' : '新建增量实验'));

const audienceOptions = computed(() =>
  audiences.value.map((item) => ({
    label: `${item.name} (v${item.currentVersion ?? 1})`,
    value: String(item.id),
  })),
);

const versionOptions = computed(() => {
  if (versions.value.length) {
    return versions.value
      .filter((item) => item.version !== null && item.version !== undefined)
      .map((item) => ({
        label: `v${item.version} · 覆盖 ${Number(item.coverageCount ?? 0).toLocaleString('zh-CN')}`,
        value: Number(item.version),
      }));
  }
  const selected = audiences.value.find(
    (item) => String(item.id) === String(audienceId.value),
  );
  return selected?.currentVersion
    ? [{ label: `v${selected.currentVersion}`, value: Number(selected.currentVersion) }]
    : [];
});

const hostingTaskOptions = computed(() => {
  const map = new Map<string, { label: string; value: string }>();
  for (const task of hostingTasks.value) {
    const id = String(task.id ?? '');
    if (!id) continue;
    map.set(id, {
      label: `${task.name || id} · ${platformLabel(task.platform)} · ${task.taskStatus || '—'}`,
      value: id,
    });
  }
  for (const binding of bindings.value) {
    const id = String(binding.taskId || '');
    if (!id || map.has(id)) continue;
    map.set(id, {
      label: `${binding.taskName || id} · ${platformLabel(binding.platform)} · ${binding.taskStatus || '—'}`,
      value: id,
    });
  }
  return [...map.values()];
});

function pickItems<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

function platformLabel(value?: null | string) {
  if (!value) return '—';
  return (
    PLATFORM_OPTIONS.find((item) => item.value === String(value).toLowerCase())
      ?.label || value
  );
}

function toNumberOrUndefined(value: unknown) {
  if (value === null || value === undefined || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function resetForm() {
  name.value = '';
  description.value = '';
  experimentType.value = 'HOLDOUT';
  audienceId.value = undefined;
  audienceVersion.value = undefined;
  splitRatio.value = 0.1;
  platform.value = 'vivo';
  platformAccountId.value = '';
  campaignId.value = '';
  identityType.value = 'device_id';
  startDate.value = dayjs().format('YYYY-MM-DD');
  endDate.value = dayjs().add(14, 'day').format('YYYY-MM-DD');
  primaryMetric.value = 'CONVERSION_VALUE';
  gateEnabled.value = true;
  minSampleUsers.value = undefined;
  minSampleConversions.value = undefined;
  guardrails.value = [];
  selectedTaskIds.value = [];
  bindings.value = [];
  versions.value = [];
}

async function loadAudiences() {
  if (!props.projectId) {
    audiences.value = [];
    return;
  }
  audiencesLoading.value = true;
  try {
    const response = await attributionAudienceApi.fetchAudienceList({
      page: 1,
      pageSize: 9999,
      projectId: props.projectId,
    });
    audiences.value = (Array.isArray(response)
      ? response
      : ((response as any)?.items || [])) as AttributionAudienceItem[];
  } finally {
    audiencesLoading.value = false;
  }
}

async function loadVersions(pid?: string) {
  versions.value = [];
  if (!pid) return;
  versionsLoading.value = true;
  try {
    const response = await attributionAudienceApi.fetchAudienceVersions(pid);
    versions.value = (Array.isArray(response)
      ? response
      : ((response as any)?.items || [])) as AttributionAudienceVersionItem[];
  } finally {
    versionsLoading.value = false;
  }
}

async function onAudienceChange(value: unknown) {
  audienceId.value = value ? String(value) : undefined;
  audienceVersion.value = undefined;
  if (!audienceId.value) {
    versions.value = [];
    return;
  }
  await loadVersions(audienceId.value);
  if (!audienceVersion.value && versionOptions.value.length) {
    audienceVersion.value = versionOptions.value[0]!.value;
  }
}

async function loadHostingTasks() {
  hostingLoading.value = true;
  try {
    const response = await aiHostingApi.fetchTaskList({
      page: 1,
      pageSize: 9999,
    } as any);
    hostingTasks.value = pickItems<HostingTask>(response);
  } catch {
    hostingTasks.value = [];
  } finally {
    hostingLoading.value = false;
  }
}

async function loadExperimentBindings() {
  if (!props.experiment?.id) {
    bindings.value = [];
    selectedTaskIds.value = [];
    return;
  }
  bindingsLoading.value = true;
  try {
    const response = await attributionExperimentApi.fetchExperimentBindings(
      String(props.experiment.id),
    );
    bindings.value = pickItems<AttributionExperimentBindingItem>(response);
    selectedTaskIds.value = bindings.value
      .map((item) => String(item.taskId || ''))
      .filter(Boolean);
  } catch {
    bindings.value = [];
    selectedTaskIds.value = [];
  } finally {
    bindingsLoading.value = false;
  }
}

async function applyExperiment() {
  const item = props.experiment;
  resetForm();
  if (!item) {
    if (!audienceId.value && audiences.value.length) {
      await onAudienceChange(String(audiences.value[0]!.id));
    }
    return;
  }
  name.value = item.name || '';
  description.value = item.description || '';
  experimentType.value = item.experimentType || 'HOLDOUT';
  audienceId.value = item.audienceId ? String(item.audienceId) : undefined;
  audienceVersion.value =
    item.audienceVersion === null || item.audienceVersion === undefined
      ? undefined
      : Number(item.audienceVersion);
  splitRatio.value = Number(item.splitRatio ?? 0.1) || 0;
  platform.value = item.platform || 'vivo';
  platformAccountId.value = item.platformAccountId || '';
  campaignId.value = item.campaignId || '';
  identityType.value = item.identityType || 'device_id';
  startDate.value = item.startDate || dayjs().format('YYYY-MM-DD');
  endDate.value = item.endDate || dayjs().add(14, 'day').format('YYYY-MM-DD');
  primaryMetric.value = item.primaryMetric || 'CONVERSION_VALUE';
  gateEnabled.value = item.gateEnabled !== false;
  minSampleUsers.value =
    item.minSampleUsers === null || item.minSampleUsers === undefined
      ? undefined
      : Number(item.minSampleUsers);
  minSampleConversions.value =
    item.minSampleConversions === null ||
    item.minSampleConversions === undefined
      ? undefined
      : Number(item.minSampleConversions);
  guardrails.value = (item.guardrails || []).map((rule) => ({
    key: String(rule.key || 'CPA').toUpperCase(),
    operator: String(rule.operator || '<='),
    severity: String(rule.severity || 'BLOCK').toUpperCase(),
    threshold: toNumberOrUndefined(rule.threshold),
    windowDays: toNumberOrUndefined(rule.windowDays),
  }));
  if (audienceId.value) {
    await loadVersions(audienceId.value);
    if (
      audienceVersion.value === undefined &&
      versionOptions.value.length
    ) {
      audienceVersion.value = versionOptions.value[0]!.value;
    }
  }
}

function addGuardrail() {
  guardrails.value.push({
    key: 'CPA',
    operator: '<=',
    severity: 'WARN',
    threshold: undefined,
    windowDays: undefined,
  });
}

function removeGuardrail(index: number) {
  guardrails.value.splice(index, 1);
}

function validateGuardrails() {
  for (const [index, rule] of guardrails.value.entries()) {
    if (!rule.key) {
      message.warning(`第 ${index + 1} 行护栏请选择指标`);
      return false;
    }
    if (!rule.operator) {
      message.warning(`第 ${index + 1} 行护栏请选择操作符`);
      return false;
    }
    if (
      rule.threshold === undefined ||
      rule.threshold === null ||
      !Number.isFinite(Number(rule.threshold))
    ) {
      message.warning(`第 ${index + 1} 行护栏阈值需为数字`);
      return false;
    }
    if (
      rule.windowDays !== undefined &&
      rule.windowDays !== null &&
      (!Number.isInteger(Number(rule.windowDays)) ||
        Number(rule.windowDays) < 1)
    ) {
      message.warning(`第 ${index + 1} 行护栏窗口天数需为不小于 1 的整数`);
      return false;
    }
  }
  if (
    minSampleUsers.value !== undefined &&
    minSampleUsers.value !== null &&
    (!Number.isInteger(Number(minSampleUsers.value)) ||
      Number(minSampleUsers.value) < 0)
  ) {
    message.warning('minSampleUsers 需为不小于 0 的整数');
    return false;
  }
  if (
    minSampleConversions.value !== undefined &&
    minSampleConversions.value !== null &&
    (!Number.isInteger(Number(minSampleConversions.value)) ||
      Number(minSampleConversions.value) < 0)
  ) {
    message.warning('minSampleConversions 需为不小于 0 的整数');
    return false;
  }
  return true;
}

async function syncBindings(experimentId: string) {
  const selected = Array.from(
    new Set(selectedTaskIds.value.map(String).filter(Boolean)),
  );
  if (selected.length) {
    const response = await attributionExperimentApi.saveExperimentBindings({
      bindings: selected.map((taskId) => ({
        taskId,
        taskType: 'AI_HOSTING_TASK',
      })),
      experimentId,
    });
    bindings.value = pickItems<AttributionExperimentBindingItem>(response);
    return;
  }
  if (bindings.value.length) {
    let latest: any = null;
    for (const binding of bindings.value) {
      if (!binding.id) continue;
      latest = await attributionExperimentApi.unbindExperiment(
        experimentId,
        String(binding.id),
      );
    }
    bindings.value = latest
      ? pickItems<AttributionExperimentBindingItem>(latest)
      : [];
  }
}

async function saveExperiment() {
  if (saving.value) return;
  if (!props.projectId) {
    message.warning('请先选择项目');
    return;
  }
  if (!name.value.trim()) {
    message.warning('请输入实验名称');
    return;
  }
  if (!audienceId.value) {
    message.warning('请选择人群包');
    return;
  }
  const ratio = Number(splitRatio.value ?? 0.1);
  if (!Number.isFinite(ratio) || ratio < 0 || ratio > 0.5) {
    message.warning('splitRatio 需在 0~0.5 之间');
    return;
  }
  if (startDate.value && endDate.value && startDate.value > endDate.value) {
    message.warning('开始日期不能晚于结束日期');
    return;
  }
  if (!validateGuardrails()) return;
  saving.value = true;
  try {
    const id = await attributionExperimentApi.saveExperiment({
      audienceId: audienceId.value,
      audienceVersion: audienceVersion.value ?? undefined,
      campaignId: campaignId.value.trim() || undefined,
      description: description.value.trim() || undefined,
      endDate: endDate.value || undefined,
      experimentType: experimentType.value,
      gateEnabled: gateEnabled.value,
      guardrails: guardrails.value.map((rule) => ({
        key: rule.key,
        operator: rule.operator,
        severity: rule.severity,
        threshold: Number(rule.threshold),
        ...(rule.windowDays !== undefined && rule.windowDays !== null
          ? { windowDays: Number(rule.windowDays) }
          : {}),
      })),
      id: props.experiment?.id || undefined,
      identityType: identityType.value,
      minSampleConversions:
        minSampleConversions.value === null ||
        minSampleConversions.value === undefined
          ? undefined
          : Number(minSampleConversions.value),
      minSampleUsers:
        minSampleUsers.value === null || minSampleUsers.value === undefined
          ? undefined
          : Number(minSampleUsers.value),
      name: name.value.trim(),
      platform: platform.value || undefined,
      platformAccountId: platformAccountId.value.trim() || undefined,
      primaryMetric: primaryMetric.value,
      projectId: props.projectId,
      splitRatio: ratio,
      startDate: startDate.value || undefined,
    });
    const savedId = String(id ?? props.experiment?.id ?? '');
    let bindingSyncFailed = false;
    if (savedId) {
      try {
        await syncBindings(savedId);
      } catch {
        bindingSyncFailed = true;
      }
    }
    message.success(isEdit.value ? '增量实验已更新' : '增量实验已创建');
    if (bindingSyncFailed) {
      message.warning('实验已保存，但 AI 托管任务关联同步失败，请重新编辑后保存');
    }
    emit('saved', savedId);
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
    resetForm();
    await loadAudiences();
    await applyExperiment();
    await Promise.all([loadHostingTasks(), loadExperimentBindings()]);
  },
  { immediate: true },
);

watch(
  () => props.experiment,
  async () => {
    if (!props.open) return;
    await applyExperiment();
    await loadExperimentBindings();
  },
);
</script>

<template>
  <Drawer :open="open" :title="title" :width="880" @close="close">
    <div class="experiment-drawer">
      <div class="experiment-notice">
        实验启停 ≠ 广告启停：广告创建 / 暂停 / 预算仍由现有自动任务 / AI 托管负责；实验只控制 treatment/control 分组导出、计量周期与结果冻结。不存成员 / 设备快照；启动时按人群规则生成 treatment/control OSS TXT（control 不上传媒体）。
      </div>

      <div class="form-grid">
        <label class="field full">
          <span>实验名称 <em>*</em></span>
          <Input v-model:value="name" :maxlength="128" placeholder="如：高价值人群扩量实验" />
        </label>
        <label class="field full">
          <span>描述</span>
          <textarea
            v-model="description"
            class="experiment-textarea"
            placeholder="实验目的 / 备注"
            rows="2"
          ></textarea>
        </label>
        <label class="field">
          <span>实验类型</span>
          <Select
            v-model:value="experimentType"
            :options="[{ label: '人群 holdout（HOLDOUT）', value: 'HOLDOUT' }]"
          />
        </label>
        <label class="field">
          <span>主指标</span>
          <Select v-model:value="primaryMetric" :options="METRIC_OPTIONS" />
        </label>
        <label class="field">
          <span>人群包 <em>*</em></span>
          <Select
            v-model:value="audienceId"
            :loading="audiencesLoading"
            :options="audienceOptions"
            option-filter-prop="label"
            placeholder="选择内部人群包"
            show-search
            @change="onAudienceChange"
          />
        </label>
        <label class="field">
          <span>人群包版本</span>
          <Select
            v-model:value="audienceVersion"
            :loading="versionsLoading"
            :options="versionOptions"
            placeholder="默认当前版本"
          />
        </label>
        <label class="field">
          <span>splitRatio（对照组比例 0~0.5）</span>
          <InputNumber
            v-model:value="splitRatio"
            :max="0.5"
            :min="0"
            :step="0.01"
            class="w-full"
          />
        </label>
        <label class="field">
          <span>标识类型</span>
          <Select v-model:value="identityType" :options="IDENTITY_OPTIONS" />
        </label>
        <label class="field">
          <span>绑定媒体</span>
          <Select v-model:value="platform" :options="PLATFORM_OPTIONS" />
        </label>
        <label class="field">
          <span>媒体账户 ID</span>
          <Input v-model:value="platformAccountId" allow-clear placeholder="可选" />
        </label>
        <label class="field">
          <span>绑定计划 ID</span>
          <Input v-model:value="campaignId" allow-clear placeholder="可选，campaign_id" />
        </label>
        <label class="field">
          <span>开始日期</span>
          <DatePicker
            v-model:value="startDate"
            class="w-full"
            value-format="YYYY-MM-DD"
          />
        </label>
        <label class="field">
          <span>结束日期</span>
          <DatePicker
            v-model:value="endDate"
            class="w-full"
            value-format="YYYY-MM-DD"
          />
        </label>
      </div>

      <div class="section-block">
        <div class="section-title-row">
          <strong>AI 托管实验门禁</strong>
          <label class="switch-label">
            <Switch v-model:checked="gateEnabled" size="small" />
            <span>{{ gateEnabled ? '启用 gateEnabled' : '关闭 gateEnabled' }}</span>
          </label>
        </div>
        <div class="hint">
          仅 AI 托管任务执行加预算 / 加出价 / 放量类动作前读取实验证据自行决策；自动任务只负责下发，不做运行时门禁。最终决策/审计在 AI 托管决策单/审计，不在实验页另建 Gate 审计。
        </div>
        <div class="form-grid compact-grid">
          <label class="field">
            <span>最小样本用户数 minSampleUsers</span>
            <InputNumber
              v-model:value="minSampleUsers"
              :min="0"
              :step="100"
              class="w-full"
              placeholder="可选"
            />
          </label>
          <label class="field">
            <span>最小样本转化数 minSampleConversions</span>
            <InputNumber
              v-model:value="minSampleConversions"
              :min="0"
              :step="10"
              class="w-full"
              placeholder="可选"
            />
          </label>
        </div>
      </div>

      <div class="section-block">
        <div class="section-title">AI 托管任务关联</div>
        <div class="hint">
          仅关联 AI 托管任务（不关联自动任务）；保存实验后按选择全量同步有效关联，清空则解绑全部；已结束实验不可修改。
        </div>
        <label class="field full">
          <span>关联 AI 托管任务（多选）</span>
          <Select
            v-model:value="selectedTaskIds"
            :loading="hostingLoading || bindingsLoading"
            :options="hostingTaskOptions"
            :max-tag-count="3"
            allow-clear
            mode="multiple"
            option-filter-prop="label"
            placeholder="选择 AI 托管任务（可多选）"
            show-search
          />
        </label>
      </div>

      <div class="section-block">
        <div class="section-title-row">
          <div>
            <strong>护栏指标</strong>
            <span class="section-sub">评估事实（PASS/WARN/FAIL/NOT_AVAILABLE），最终动作由 AI 托管决策</span>
          </div>
          <Button size="small" @click="addGuardrail">+ 添加护栏</Button>
        </div>
        <div v-if="guardrails.length" class="guardrail-list">
          <div
            v-for="(rule, index) in guardrails"
            :key="index"
            class="guardrail-row"
          >
            <label class="field">
              <span>指标</span>
              <Select
                v-model:value="rule.key"
                :options="GUARDRAIL_KEY_OPTIONS"
                option-filter-prop="label"
              />
            </label>
            <label class="field">
              <span>操作符</span>
              <Select
                v-model:value="rule.operator"
                :options="GUARDRAIL_OPERATOR_OPTIONS"
              />
            </label>
            <label class="field">
              <span>阈值</span>
              <InputNumber
                v-model:value="rule.threshold"
                :step="0.01"
                class="w-full"
                placeholder="数字"
              />
            </label>
            <label class="field">
              <span>严重级别</span>
              <Select
                v-model:value="rule.severity"
                :options="GUARDRAIL_SEVERITY_OPTIONS"
              />
            </label>
            <label class="field">
              <span>窗口天数（可选）</span>
              <InputNumber
                v-model:value="rule.windowDays"
                :min="1"
                :step="1"
                class="w-full"
                placeholder="默认周期"
              />
            </label>
            <Button
              danger
              size="small"
              type="link"
              @click="removeGuardrail(index)"
            >
              删除
            </Button>
          </div>
        </div>
        <div v-else class="empty-inline">
          暂未配置护栏指标；可按需添加 CPA / ROAS / iROAS / Lift / 匹配率 / 回传成功率护栏。
        </div>
      </div>

      <div class="hint">
        实验配置仅保存人群包版本 / 比例 / 周期 / 指标 / 绑定计划 / AI 托管门禁与护栏；启动后生成 treatment/control OSS TXT 导出任务，实验结果与护栏事实通过现有报表接口实时聚合。
      </div>

      <div class="drawer-actions">
        <Button @click="close">取消</Button>
        <Button :loading="saving" type="primary" @click="saveExperiment">
          {{ isEdit ? '保存实验' : '创建实验' }}
        </Button>
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.experiment-drawer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.experiment-notice {
  padding: 9px 11px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}

.compact-grid {
  margin-top: 9px;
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

.experiment-textarea {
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

.section-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  background: hsl(var(--muted) / 18%);
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.section-title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;

  strong {
    font-size: 12px;
    color: hsl(var(--foreground));
  }
}

.section-title {
  font-size: 12px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.section-sub {
  margin-left: 6px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.switch-label {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.guardrail-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.guardrail-row {
  display: grid;
  grid-template-columns: 1.6fr 0.7fr 0.8fr 1fr 0.8fr auto;
  gap: 8px;
  align-items: end;
  padding: 9px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.hint,
.empty-inline {
  font-size: 10px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
}

.drawer-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

@media (max-width: 720px) {
  .form-grid,
  .guardrail-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
