<script lang="ts" setup name="ExperimentEditDrawer">
import type {
  AttributionAudienceItem,
  AttributionAudienceVersionItem,
} from '#/api/models/attribution_audience';
import type { AttributionExperimentItem } from '#/api/models/attribution_experiment';

import { computed, ref, watch } from 'vue';

import {
  Button,
  DatePicker,
  Drawer,
  Input,
  InputNumber,
  message,
  Select,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { attributionAudienceApi } from '#/api/core/attribution_audience';
import { attributionExperimentApi } from '#/api/core/attribution_experiment';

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
  saving.value = true;
  try {
    const id = await attributionExperimentApi.saveExperiment({
      audienceId: audienceId.value,
      audienceVersion: audienceVersion.value ?? undefined,
      campaignId: campaignId.value.trim() || undefined,
      description: description.value.trim() || undefined,
      endDate: endDate.value || undefined,
      experimentType: experimentType.value,
      id: props.experiment?.id || undefined,
      identityType: identityType.value,
      name: name.value.trim(),
      platform: platform.value || undefined,
      platformAccountId: platformAccountId.value.trim() || undefined,
      primaryMetric: primaryMetric.value,
      projectId: props.projectId,
      splitRatio: ratio,
      startDate: startDate.value || undefined,
    });
    message.success(isEdit.value ? '增量实验已更新' : '增量实验已创建');
    emit('saved', String(id ?? props.experiment?.id ?? ''));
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
  },
  { immediate: true },
);

watch(
  () => props.experiment,
  async () => {
    if (!props.open) return;
    await applyExperiment();
  },
);
</script>

<template>
  <Drawer :open="open" :title="title" :width="760" @close="close">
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

      <div class="hint">
        实验配置仅保存人群包版本 / 比例 / 周期 / 指标 / 绑定计划；启动后生成 treatment/control OSS TXT 导出任务，实验结果通过现有报表接口实时聚合。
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

.hint {
  font-size: 10px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
}

.drawer-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
