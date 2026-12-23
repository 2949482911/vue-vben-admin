<script lang="ts" setup name="AudienceExportDrawer">
import type {
  AttributionAudienceItem,
  AudienceAction,
  AudienceTaskItem,
} from '#/api/models/attribution_audience';

import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';

import {
  Button,
  Drawer,
  InputNumber,
  message,
  Select,
  Spin,
  Tag,
} from 'ant-design-vue';

import AccountSelect from '#/components/account-select/AccountSelect.vue';
import { attributionAudienceApi } from '#/api/core/attribution_audience';

const props = withDefaults(
  defineProps<{
    audience?: AttributionAudienceItem | null;
    open: boolean;
    projectId: string;
  }>(),
  { audience: null },
);

const emit = defineEmits<{
  (e: 'submitted'): void;
  (e: 'update:open', value: boolean): void;
}>();

const PLATFORM_OPTIONS = [
  { label: 'Vivo', value: 'vivo' },
  { label: 'OPPO', value: 'oppo' },
  { label: '腾讯广告', value: 'tencent' },
  { label: '巨量引擎', value: 'bytedance' },
];

const ACTION_OPTIONS = [
  { label: '投放（INCLUDE）', value: 'INCLUDE' },
  { label: '排除（EXCLUDE）', value: 'EXCLUDE' },
  { label: '扩量（LOOKALIKE）', value: 'LOOKALIKE' },
];

const IDENTITY_OPTIONS = [
  { label: 'device_id', value: 'device_id' },
  { label: 'OAID（oaid）', value: 'oaid' },
  { label: 'OAID MD5（oaid_md5）', value: 'oaid_md5' },
  { label: 'IMEI（imei）', value: 'imei' },
  { label: 'IMEI MD5（imei_md5）', value: 'imei_md5' },
  { label: 'IDFA（idfa）', value: 'idfa' },
  { label: 'IDFA MD5（idfa_md5）', value: 'idfa_md5' },
  { label: 'Android ID（android_id）', value: 'android_id' },
  { label: 'Android ID MD5（android_id_md5）', value: 'android_id_md5' },
  { label: 'CAID（caid）', value: 'caid' },
];

const TASK_STATE_META: Record<string, { color: string; label: string }> = {
  FAILED: { color: 'red', label: 'FAILED' },
  PENDING: { color: 'orange', label: 'PENDING' },
  READY: { color: 'green', label: 'READY' },
  RUNNING: { color: 'blue', label: 'RUNNING' },
};

const platform = ref('vivo');
const platformAccountId = ref<string | undefined>(undefined);
const accountSelectRef = ref<InstanceType<typeof AccountSelect> | null>(null);
const accountSelectValue = computed<string | string[] | undefined>({
  get: () => platformAccountId.value,
  set: (value) => {
    platformAccountId.value = Array.isArray(value) ? value[0] : value;
  },
});
const action = ref<AudienceAction>('INCLUDE');
const identityType = ref('oaid_md5');
const holdoutOverride = ref<number | undefined>(undefined);
const submitting = ref(false);
const taskId = ref('');
const task = ref<AudienceTaskItem | null>(null);
let pollTimer: ReturnType<typeof setTimeout> | null = null;

const ruleHoldoutText = computed(() => {
  const ratio = props.audience?.rule?.holdoutRatio;
  return ratio === null || ratio === undefined ? '0' : String(ratio);
});

const taskMeta = computed(() => {
  const state = String(task.value?.taskState || '');
  return TASK_STATE_META[state] || { color: 'default', label: state || '—' };
});

const isFinished = computed(
  () =>
    String(task.value?.taskState || '') === 'READY' ||
    String(task.value?.taskState || '') === 'FAILED',
);

function stopPolling() {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}

function schedulePoll() {
  stopPolling();
  pollTimer = setTimeout(() => {
    void fetchTask();
  }, 1500);
}

async function fetchTask() {
  if (!taskId.value) return;
  try {
    const detail = await attributionAudienceApi.fetchAudienceTaskDetail(
      taskId.value,
    );
    task.value = detail;
    const state = String(detail?.taskState || '');
    if (state === 'READY' || state === 'FAILED') {
      stopPolling();
      emit('submitted');
      return;
    }
  } catch {
    stopPolling();
    return;
  }
  schedulePoll();
}

async function submitExport() {
  if (submitting.value) return;
  if (!props.projectId || !props.audience?.id) {
    message.warning('缺少项目或人群包信息');
    return;
  }
  if (!platform.value) {
    message.warning('请选择目标媒体');
    return;
  }
  if (!identityType.value) {
    message.warning('请选择标识类型');
    return;
  }
  if (
    holdoutOverride.value !== undefined &&
    holdoutOverride.value !== null &&
    (Number(holdoutOverride.value) < 0 || Number(holdoutOverride.value) > 0.5)
  ) {
    message.warning('holdout 比例需在 0~0.5 之间');
    return;
  }
  submitting.value = true;
  stopPolling();
  taskId.value = '';
  task.value = null;
  try {
    const id = await attributionAudienceApi.exportAudience({
      action: action.value,
      audienceId: props.audience.id,
      holdoutRatio: holdoutOverride.value ?? undefined,
      identityType: identityType.value,
      platform: platform.value,
      platformAccountId: platformAccountId.value?.trim() || undefined,
      projectId: props.projectId,
      version: props.audience.currentVersion ?? undefined,
    });
    taskId.value = String(id ?? '');
    message.success('导出任务已提交，正在生成 OSS TXT');
    emit('submitted');
    await fetchTask();
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    submitting.value = false;
  }
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      stopPolling();
      taskId.value = '';
      task.value = null;
      platformAccountId.value = undefined;
      holdoutOverride.value = undefined;
      action.value = 'INCLUDE';
      identityType.value = 'oaid_md5';
      await nextTick();
      void accountSelectRef.value?.refresh?.();
    } else {
      stopPolling();
    }
  },
);

onBeforeUnmount(stopPolling);
</script>

<template>
  <Drawer
    :open="open"
    title="导出 / 同步人群包"
    :width="680"
    @close="emit('update:open', false)"
  >
    <div class="export-drawer">
      <div class="export-notice">
        数据红线：数据库只存规则 / 版本 / 覆盖统计 / 同步元数据，不存成员设备信息；提交导出后才按规则实时解析设备标识并生成 OSS TXT。treatment 文件用于上传媒体（当前已内置 VIVO 示例适配器；未授权/未配置时保留 OSS TXT 并记录原因），control 文件仅内部 OSS 不上传媒体。
      </div>

      <div class="audience-summary" v-if="audience">
        <div>
          <strong>{{ audience.name }}</strong>
          <span>v{{ audience.currentVersion ?? '—' }} · 覆盖 {{ audience.coverageCount ?? 0 }} 人 · 隐私阈值 {{ audience.privacyThreshold ?? 1000 }}</span>
        </div>
        <Tag color="blue">holdout 规则 {{ ruleHoldoutText }}</Tag>
      </div>

      <section class="section">
        <h3>导出 / 同步配置</h3>
        <div class="form-grid">
          <label class="field">
            <span>目标媒体 <em>*</em></span>
            <Select v-model:value="platform" :options="PLATFORM_OPTIONS" />
          </label>
          <label class="field">
            <span>媒体账户 ID</span>
            <AccountSelect
              ref="accountSelectRef"
              v-model:value="accountSelectValue"
              :auto-load="false"
              :multiple="false"
              :page-size="100"
              :platform="platform"
              :project-id="projectId"
              placeholder="选择广告主（选填）"
            />
          </label>
          <label class="field">
            <span>同步动作</span>
            <Select v-model:value="action" :options="ACTION_OPTIONS" />
          </label>
          <label class="field">
            <span>标识类型</span>
            <Select
              v-model:value="identityType"
              :options="IDENTITY_OPTIONS"
              option-filter-prop="label"
              show-search
            />
          </label>
          <label class="field">
            <span>holdout 比例覆盖（可选）</span>
            <InputNumber
              v-model:value="holdoutOverride"
              :max="0.5"
              :min="0"
              :placeholder="`沿用规则 ${ruleHoldoutText}`"
              :step="0.01"
              class="w-full"
            />
          </label>
        </div>
        <div class="hint">
          导出仅解析所选标识类型对应的设备标识列表写入 OSS TXT；不输出事件明细 / 用户属性。
        </div>
      </section>

      <div class="submit-row">
        <Button
          :loading="submitting"
          :disabled="!audience?.id"
          type="primary"
          @click="submitExport"
        >
          提交导出 / 同步
        </Button>
        <span v-if="taskId" class="mono task-id">taskId: {{ taskId }}</span>
      </div>

      <Spin :spinning="Boolean(taskId) && !task && !submitting">
        <div v-if="task" class="task-card">
          <div class="task-head">
            <div>
              <strong>导出任务结果</strong>
              <div class="task-sub">
                {{ task.platform || '—' }} / {{ task.platformAccountId || '—' }} · {{ task.action || '—' }} · {{ task.identityType || '—' }}
              </div>
            </div>
            <Tag :color="taskMeta.color">{{ taskMeta.label }}</Tag>
          </div>

          <div class="task-kv">
            <div><span>treatment 数量</span><b>{{ task.treatmentCount ?? 0 }}</b></div>
            <div><span>control 数量</span><b>{{ task.controlCount ?? 0 }}</b></div>
            <div><span>holdout 比例</span><b>{{ task.holdoutRatio ?? 0 }}</b></div>
            <div><span>过期时间</span><b>{{ prettyTime(task.expireAt) }}</b></div>
          </div>

          <div class="oss-row">
            <span>treatment OSS TXT 路径</span>
            <code>{{ task.treatmentOssPath || '—' }}</code>
          </div>
          <div class="oss-row">
            <span>control OSS TXT 路径（不上传媒体）</span>
            <code>{{ task.controlOssPath || '—' }}</code>
          </div>
          <div class="oss-row">
            <span>checksum（SHA-256）</span>
            <code>{{ task.checksum || '—' }}</code>
          </div>
          <div class="oss-row">
            <span>媒体人群 ID</span>
            <code v-if="task.mediaAudienceId">{{ task.mediaAudienceId }}（VIVO crowdId）</code>
            <code v-else>未生成媒体人群 ID</code>
          </div>
          <div
            v-if="!task.mediaAudienceId && String(task.taskState) !== 'FAILED'"
            :class="task.errorMessage ? 'sync-warning' : 'sync-hint'"
          >
            {{
              task.errorMessage
                ? `媒体同步未执行/失败：${task.errorMessage}`
                : '目标平台适配器待接入（当前已内置 VIVO 示例适配器）'
            }}
          </div>
          <div v-if="String(task.taskState) === 'FAILED' && task.errorMessage" class="task-error">
            任务失败原因：{{ task.errorMessage }}
          </div>
          <div v-if="taskId && !isFinished && task" class="task-polling">
            任务处理中，正在轮询任务状态…
          </div>
          <div v-if="String(task.taskState) === 'READY'" class="task-ready">
            <template v-if="task.mediaAudienceId">
              OSS TXT 已生成，媒体人群已同步（VIVO crowdId）；control 仅内部对照，不上传媒体。
            </template>
            <template v-else-if="task.errorMessage">
              OSS TXT 已生成（可下载）：媒体同步未完成，详见上方提示；control 仅内部对照，不上传媒体。
            </template>
            <template v-else>
              OSS TXT 已生成：treatment 已可供媒体适配器上传（当前已内置 VIVO 示例适配器）；control 仅内部对照，不上传媒体。
            </template>
          </div>
        </div>
      </Spin>

      <div class="drawer-actions">
        <Button @click="emit('update:open', false)">关闭</Button>
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.export-drawer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.export-notice {
  padding: 9px 11px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.audience-summary {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 11px;
  background: hsl(var(--muted) / 30%);
  border-radius: 8px;
}

.audience-summary strong {
  display: block;
  font-size: 12px;
  color: hsl(var(--foreground));
}

.audience-summary span {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.section {
  padding: 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.section h3 {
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

.field > span {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.field em {
  color: hsl(var(--destructive));
  font-style: normal;
}

.hint {
  margin-top: 8px;
  font-size: 10px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
}

.submit-row {
  display: flex;
  gap: 10px;
  align-items: center;
}

.task-id {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.task-card {
  padding: 11px 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
  background: hsl(var(--card));
}

.task-head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  justify-content: space-between;
}

.task-head strong {
  font-size: 12px;
  color: hsl(var(--foreground));
}

.task-sub {
  margin-top: 3px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.task-kv {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
}

.task-kv > div {
  padding: 7px 8px;
  background: hsl(var(--muted) / 30%);
  border-radius: 6px;
}

.task-kv span {
  display: block;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.task-kv b {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: hsl(var(--foreground));
}

.oss-row {
  margin-top: 8px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.oss-row span {
  display: block;
  margin-bottom: 2px;
}

.oss-row code {
  display: block;
  padding: 6px 7px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 9.5px;
  line-height: 1.5;
  color: hsl(var(--foreground));
  word-break: break-all;
  background: hsl(var(--muted) / 30%);
  border-radius: 5px;
}

.task-error {
  margin-top: 8px;
  font-size: 10.5px;
  color: hsl(var(--destructive));
}

.sync-warning {
  padding: 6px 8px;
  margin-top: 6px;
  font-size: 10px;
  line-height: 1.5;
  color: hsl(32 95% 38%);
  word-break: break-word;
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 6px;
}

.sync-hint {
  margin-top: 6px;
  font-size: 10px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
}

.task-polling,
.task-ready {
  margin-top: 8px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.task-ready {
  color: hsl(152 57% 30%);
}

.drawer-actions {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 640px) {
  .form-grid,
  .task-kv {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
