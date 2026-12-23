<script lang="ts" setup name="AttributionReplayCreateModal">
import type {
  AttributionConfigItem,
  AttributionConfigVersionItem,
  AttributionReplayPreviewResponse,
  AttributionReplayRequest,
  AttributionReplayTriggerType,
  EventConfigItem,
} from '#/api/models/attribution';

import { ref, watch } from 'vue';

import {
  Button,
  Input,
  message,
  Modal,
  RadioButton,
  RadioGroup,
  RangePicker,
  Select,
  Spin,
  Tag,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { attributionConfigApi, eventConfigApi } from '#/api/core/attribution';
import { attributionDataApi } from '../../api';

const props = defineProps<{
  open: boolean;
  projectId: string;
}>();

const emit = defineEmits<{
  (e: 'created'): void;
  (e: 'update:open', value: boolean): void;
}>();

const loading = ref(false);
const previewing = ref(false);
const submitting = ref(false);
const events = ref<EventConfigItem[]>([]);
const configs = ref<AttributionConfigItem[]>([]);
const versions = ref<AttributionConfigVersionItem[]>([]);
const preview = ref<AttributionReplayPreviewResponse | null>(null);

const dateTimeRange = ref<[string, string]>([
  dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
  dayjs().format('YYYY-MM-DD'),
]);
const eventConfigIds = ref<string[]>([]);
const configId = ref<string | undefined>();
const configVersion = ref<number | undefined>();
const attributionModel = ref<string | undefined>();
const replayMode = ref<'compare' | 'single'>('single');
const compareModels = ref<string[]>(['LAST_CLICK', 'FIRST_CLICK']);
const triggerType = ref<AttributionReplayTriggerType>('MANUAL_REPLAY');
const reason = ref('');

const triggerOptions = [
  { label: '手动发起', value: 'MANUAL_REPLAY' },
  { label: '配置变更', value: 'CONFIG_CHANGE' },
  { label: '模型变更', value: 'MODEL_CHANGE' },
  { label: '迟到点击', value: 'LATE_CLICK' },
];
const modelOptions = [
  { label: 'LAST_CLICK', value: 'LAST_CLICK' },
  { label: 'FIRST_CLICK', value: 'FIRST_CLICK' },
  { label: 'TIME_DECAY', value: 'TIME_DECAY' },
  { label: 'LINEAR', value: 'LINEAR' },
  { label: 'POSITION', value: 'POSITION' },
  { label: 'J_SHAPED', value: 'J_SHAPED' },
];

function eventOptions() {
  return events.value.map((event) => ({
    label: `${event.eventDisplayName || event.eventName} (${event.eventName})`,
    value: String(event.id),
  }));
}

function configOptions() {
  return configs.value.map((item) => ({
    label: `${item.name}${item.version !== undefined && item.version !== null ? ` · v${item.version}` : ''}${item.isDefault ? ' · 默认' : ''}`,
    value: String(item.id),
  }));
}

function versionOptions() {
  return versions.value.map((item) => ({
    label: `v${item.configVersion ?? '—'}${item.isDefault ? ' · 默认' : ''}`,
    value: Number(item.configVersion),
  }));
}

function buildPayload(): AttributionReplayRequest | null {
  if (!props.projectId) return null;
  if (!dateTimeRange.value?.[0] || !dateTimeRange.value?.[1]) {
    message.warning('请选择日期范围');
    return null;
  }
  if (replayMode.value === 'compare') {
    const models = Array.from(
      new Set(compareModels.value.map((item) => String(item)).filter(Boolean)),
    );
    if (models.length < 2) {
      message.warning('并行模型对比至少选择 2 个模型');
      return null;
    }
    return {
      attributionModels: models,
      configId: configId.value || undefined,
      configVersion: configVersion.value ?? undefined,
      dateTimeRange: [dateTimeRange.value[0], dateTimeRange.value[1]],
      eventConfigIds: eventConfigIds.value.length
        ? [...eventConfigIds.value]
        : undefined,
      projectId: props.projectId,
      reason: reason.value.trim() || undefined,
      triggerType: triggerType.value,
    };
  }
  return {
    attributionModel: attributionModel.value || undefined,
    configId: configId.value || undefined,
    configVersion: configVersion.value ?? undefined,
    dateTimeRange: [dateTimeRange.value[0], dateTimeRange.value[1]],
    eventConfigIds: eventConfigIds.value.length
      ? [...eventConfigIds.value]
      : undefined,
    projectId: props.projectId,
    reason: reason.value.trim() || undefined,
    triggerType: triggerType.value,
  };
}

async function loadOptions() {
  if (!props.projectId) return;
  loading.value = true;
  try {
    const [eventResponse, configResponse] = await Promise.all([
      eventConfigApi.fetchGetEventConfigList({
        page: 1,
        pageSize: 9999,
        projectId: props.projectId,
      }),
      attributionConfigApi.fetchConfigList({
        page: 1,
        pageSize: 9999,
      }),
    ]);
    events.value = (Array.isArray(eventResponse)
      ? eventResponse
      : (eventResponse as any)?.items || []) as EventConfigItem[];
    configs.value = (Array.isArray(configResponse)
      ? configResponse
      : (configResponse as any)?.items || []) as AttributionConfigItem[];
    if (!configId.value) {
      const defaultConfig =
        configs.value.find((item) => item.isDefault) || configs.value[0];
      if (defaultConfig?.id) {
        configId.value = String(defaultConfig.id);
      }
    }
    if (configId.value) {
      await loadVersions(configId.value);
    }
  } finally {
    loading.value = false;
  }
}

async function loadVersions(pid: string) {
  versions.value = [];
  configVersion.value = undefined;
  try {
    versions.value = await attributionConfigApi.fetchConfigVersions(pid);
    const latest = versions.value.find((item) => item.isDefault) || versions.value[0];
    if (latest?.configVersion !== undefined && latest?.configVersion !== null) {
      configVersion.value = Number(latest.configVersion);
    }
  } catch {
    versions.value = [];
  }
}

async function onConfigChange(value: unknown) {
  configId.value = value ? String(value) : undefined;
  preview.value = null;
  if (configId.value) {
    await loadVersions(configId.value);
  } else {
    versions.value = [];
    configVersion.value = undefined;
  }
}

async function loadPreview() {
  const payload = buildPayload();
  if (!payload) return;
  previewing.value = true;
  preview.value = null;
  try {
    preview.value = await attributionDataApi.replayPreview(payload);
  } catch {
    preview.value = null;
  } finally {
    previewing.value = false;
  }
}

async function submit() {
  const payload = buildPayload();
  if (!payload) return;
  if (!preview.value) {
    message.warning('请先预览影响事件数');
    return;
  }
  if (!preview.value.canReplay) {
    message.warning(preview.value.message || '当前条件不可发起再归因');
    return;
  }
  submitting.value = true;
  try {
    const response = await attributionDataApi.replayCreate(payload);
    message.success(
      response?.message ||
        (response?.compareGroupId
          ? `已创建并行模型对比批次：compareGroupId=${response.compareGroupId}`
          : `已创建再归因批次${response?.runId ? `：runId=${response.runId}` : ''}`),
    );
    emit('created');
    close();
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    submitting.value = false;
  }
}

function clearPreview() {
  preview.value = null;
}

function onReplayModeChange() {
  preview.value = null;
  if (replayMode.value === 'compare' && compareModels.value.length < 2) {
    compareModels.value = ['LAST_CLICK', 'FIRST_CLICK'];
  }
}

function close() {
  emit('update:open', false);
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return;
    preview.value = null;
    reason.value = '';
    triggerType.value = 'MANUAL_REPLAY';
    replayMode.value = 'single';
    compareModels.value = ['LAST_CLICK', 'FIRST_CLICK'];
    dateTimeRange.value = [
      dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
      dayjs().format('YYYY-MM-DD'),
    ];
    await loadOptions();
    await loadPreview();
  },
);

</script>

<template>
  <Modal
    :confirm-loading="submitting"
    :open="open"
    :width="760"
    :ok-button-props="{ disabled: !preview?.canReplay }"
    cancel-text="取消"
    :ok-text="replayMode === 'compare' ? '确认发起并行对比' : '确认发起再归因'"
    title="发起再归因"
    @cancel="close"
    @ok="submit"
  >
    <Spin :spinning="loading">
      <div class="replay-modal">
        <div class="replay-note">
          生成新的重算批次 runId；旧 run 结果保留用于版本对比，默认不重复回传。并行模型对比为影子批次：不覆盖当前归因结果（is_current=false）、不更新事件归因状态/当前版本、不重复回传。
        </div>
        <div class="replay-grid">
          <label class="field">
            <span>日期范围 <em>*</em></span>
            <RangePicker
              v-model:value="dateTimeRange"
              :allow-clear="false"
              value-format="YYYY-MM-DD"
              @change="clearPreview"
            />
          </label>
          <label class="field">
            <span>触发原因</span>
            <Select
              v-model:value="triggerType"
              :options="triggerOptions"
              @change="clearPreview"
            />
          </label>
          <label class="field">
            <span>归因配置</span>
            <Select
              :options="configOptions()"
              :value="configId"
              allow-clear
              option-filter-prop="label"
              placeholder="默认当前生效配置"
              show-search
              @change="onConfigChange"
            />
          </label>
          <label class="field">
            <span>配置版本</span>
            <Select
              :disabled="!configId"
              :options="versionOptions()"
              v-model:value="configVersion"
              allow-clear
              placeholder="默认当前版本"
              @change="clearPreview"
            />
          </label>
          <label class="field full">
            <span>重算模式</span>
            <RadioGroup
              v-model:value="replayMode"
              button-style="solid"
              @change="onReplayModeChange"
            >
              <RadioButton value="single">单模型重算</RadioButton>
              <RadioButton value="compare">并行模型对比</RadioButton>
            </RadioGroup>
          </label>
          <label v-if="replayMode === 'single'" class="field">
            <span>归因模型</span>
            <Select
              v-model:value="attributionModel"
              :options="modelOptions"
              allow-clear
              placeholder="沿用配置版本"
              @change="clearPreview"
            />
          </label>
          <label v-else class="field">
            <span>对比模型（至少 2 个）</span>
            <Select
              v-model:value="compareModels"
              :max-tag-count="3"
              :options="modelOptions"
              allow-clear
              mode="multiple"
              option-filter-prop="label"
              placeholder="选择 2 个及以上模型"
              show-search
              @change="clearPreview"
            />
          </label>
          <label class="field">
            <span>事件配置</span>
            <Select
              v-model:value="eventConfigIds"
              :max-tag-count="2"
              :options="eventOptions()"
              allow-clear
              mode="multiple"
              option-filter-prop="label"
              placeholder="默认全部事件"
              show-search
              @change="clearPreview"
            />
          </label>
          <label class="field full">
            <span>发起说明（可选）</span>
            <Input
              v-model:value="reason"
              placeholder="如：迟到点击补算 / 配置模型变更"
              @change="clearPreview"
            />
          </label>
        </div>

        <div class="preview-row">
          <Button :loading="previewing" size="small" @click="loadPreview">
            预览影响事件数
          </Button>
          <template v-if="preview">
            <Tag :color="preview.canReplay ? 'green' : 'red'">
              {{ preview.canReplay ? '可发起' : '不可发起' }}
            </Tag>
            <span>预计影响事件 {{ preview.eventCount ?? 0 }}</span>
            <span>其中归因事件 {{ preview.attributionEventCount ?? 0 }}</span>
          </template>
          <span v-else class="muted">请先预览影响事件数后再确认发起</span>
        </div>
        <div v-if="preview?.message" class="preview-message">
          {{ preview.message }}
        </div>
        <div class="replay-note amber">
          {{ replayMode === 'compare'
            ? '并行对比仅生成影子 run 供模型横向对比：不覆盖当前归因结果、不更新当前版本、不重复回传。'
            : '重算不覆盖旧 run 结果；默认不重复回传，如需重传请按新结果策略人工触发。' }}
        </div>
      </div>
    </Spin>
  </Modal>
</template>

<style scoped lang="scss">
.replay-modal {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.replay-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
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

.field span {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.field em {
  color: hsl(var(--destructive));
  font-style: normal;
}

.replay-note {
  padding: 8px 10px;
  font-size: 11px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 35%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.replay-note.amber {
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border-color: hsl(32 95% 44% / 22%);
}

.preview-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 9px 10px;
  font-size: 11px;
  color: hsl(var(--foreground));
  background: hsl(var(--muted) / 25%);
  border-radius: 8px;
}

.preview-row .muted {
  color: hsl(var(--muted-foreground));
}

.preview-message {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}
</style>
