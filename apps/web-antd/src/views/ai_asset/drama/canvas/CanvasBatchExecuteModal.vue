<script lang="ts" setup name="CanvasBatchExecuteModal">
import type {
  StoryboardBatchProgressResult,
  StoryboardBatchSubmitResult,
} from '#/api/models/ai_asset';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { Alert, Button, Modal, Progress, Tag } from 'ant-design-vue';

import { aiAssetBatchApi } from '#/api/core/ai_asset_batch';

import { formatApiError, parseApiError } from '../error';
import { selectedShotTargets } from './batchExecution';
import { useCanvasGraphStore } from './store';
import { useCanvasShotMedia } from './useCanvasShotMedia';

const props = defineProps<{
  canvasId?: number | string;
  episodeId?: number | string;
  modelId?: number | string;
  modelLabel?: string;
}>();
const emit = defineEmits<{ close: []; completed: [] }>();

const store = useCanvasGraphStore();
const shotMedia = useCanvasShotMedia();
const target = ref<'keyframe' | 'video'>('keyframe');
const submitting = ref(false);
const restoring = ref(false);
const error = ref('');
const taskId = ref<number | string>();
const submitResult = ref<StoryboardBatchSubmitResult>();
const progress = ref<StoryboardBatchProgressResult>();
let timer: ReturnType<typeof setInterval> | undefined;
let restoreSeq = 0;

const selectedShots = computed(() =>
  selectedShotTargets(store.nodes, store.selectedNodeIds),
);

const canSubmit = computed(
  () =>
    Boolean(props.canvasId && props.episodeId) &&
    selectedShots.value.length > 0 &&
    !submitting.value &&
    (target.value !== 'video' || Boolean(props.modelId)),
);

const modelHint = computed(() => {
  if (target.value !== 'video') {
    return '';
  }
  return props.modelId
    ? `使用画布视频模型：${props.modelLabel || props.modelId}`
    : '画布尚未设置视频模型，无法提交视频批量';
});

function isFinal(status?: number) {
  return status === 3 || status === 4;
}

function statusLabel(status?: number) {
  if (status === 1) {
    return '排队中';
  }
  if (status === 2) {
    return '执行中';
  }
  if (status === 3) {
    return '已完成';
  }
  if (status === 4) {
    return '失败';
  }
  return '处理中';
}

function currentTaskStatus() {
  return progress.value?.taskStatus;
}

function stopPolling() {
  if (timer) {
    clearInterval(timer);
    timer = undefined;
  }
}

async function refreshShots() {
  if (!props.canvasId) {
    return;
  }
  await Promise.all(
    selectedShots.value.map((shot) =>
      shotMedia.refresh(props.canvasId as number | string, shot.shotId),
    ),
  );
}

async function refreshProgress(silent = false) {
  const id = taskId.value;
  if (!id) {
    return;
  }
  try {
    const next = await aiAssetBatchApi.fetchProgress(id);
    if (String(taskId.value) !== String(id)) {
      return;
    }
    progress.value = next;
    error.value = '';
    if (isFinal(next.taskStatus)) {
      stopPolling();
      await refreshShots();
      emit('completed');
    }
  } catch (error_) {
    if (silent) {
      return;
    }
    error.value = formatApiError(parseApiError(error_));
    stopPolling();
  }
}

function startPolling() {
  stopPolling();
  timer = setInterval(() => {
    void refreshProgress(true);
  }, 2500);
}

async function restoreActive() {
  const seq = ++restoreSeq;
  const activeTarget = target.value;
  stopPolling();
  error.value = '';
  progress.value = undefined;
  taskId.value = undefined;
  submitResult.value = undefined;
  if (!props.episodeId || !props.canvasId) {
    return;
  }
  restoring.value = true;
  try {
    const active = await aiAssetBatchApi.fetchActive(
      props.episodeId,
      activeTarget,
    );
    if (seq !== restoreSeq || target.value !== activeTarget || !active) {
      return;
    }
    taskId.value = active.taskId;
    submitResult.value = {
      episodeId: props.episodeId,
      existing: true,
      mode: 'new',
      optionType: active.optionType,
      skipped: [],
      target: activeTarget,
      taskId: active.taskId,
      totalCount: active.totalCount,
    };
    await refreshProgress(false);
    if (
      seq === restoreSeq &&
      !isFinal(currentTaskStatus() ?? active.taskStatus)
    ) {
      startPolling();
    }
  } catch (error_) {
    if (seq === restoreSeq) {
      error.value = formatApiError(parseApiError(error_));
    }
  } finally {
    if (seq === restoreSeq) {
      restoring.value = false;
    }
  }
}

async function submitBatch() {
  if (!canSubmit.value) {
    return;
  }
  submitting.value = true;
  error.value = '';
  progress.value = undefined;
  try {
    const result = await aiAssetBatchApi.submit({
      episodeId: props.episodeId as number | string,
      mode: 'new',
      modelId: target.value === 'video' ? props.modelId : undefined,
      shotIds: selectedShots.value.map((shot) => shot.shotId),
      target: target.value,
    });
    submitResult.value = result;
    taskId.value = result.taskId;
    await refreshProgress(false);
    if (!isFinal(currentTaskStatus())) {
      startPolling();
    }
  } catch (error_) {
    error.value = formatApiError(parseApiError(error_));
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  void restoreActive();
});

watch(target, () => {
  void restoreActive();
});

onBeforeUnmount(() => {
  stopPolling();
  restoreSeq += 1;
});
</script>

<template>
  <Modal
    :footer="null"
    :mask-closable="!submitting"
    :open="true"
    :title="`批量执行（${selectedShots.length} 个分镜）`"
    width="580px"
    @cancel="emit('close')"
  >
    <div class="canvas-batch">
      <div class="canvas-batch__hint">
        只对当前选中的分镜节点提交批量任务，后端按批次异步执行；成本可在媒体费用账单查看。批量任务使用项目全局画风，节点级风格覆盖仅在单节点生成时生效。
      </div>

      <div class="canvas-batch__targets">
        <Button
          :type="target === 'keyframe' ? 'primary' : 'default'"
          size="small"
          @click="target = 'keyframe'"
        >
          关键帧
        </Button>
        <Button
          :type="target === 'video' ? 'primary' : 'default'"
          size="small"
          @click="target = 'video'"
        >
          视频
        </Button>
        <span v-if="modelHint" class="canvas-batch__model">
          {{ modelHint }}
        </span>
      </div>

      <div v-if="!selectedShots.length" class="canvas-batch__empty">
        请先关闭弹窗，在画布中多选分镜节点（⌘/Ctrl 点击或 ⌘/Ctrl+A
        全选）后再打开。
      </div>
      <div v-else class="canvas-batch__shots">
        <Tag
          v-for="shot in selectedShots"
          :key="shot.shotId"
          :bordered="false"
        >
          {{ shot.label }} · #{{ shot.shotId }}
        </Tag>
      </div>

      <Alert
        v-if="error"
        :message="error"
        show-icon
        type="error"
      />

      <div v-if="!taskId && restoring" class="canvas-batch__wait">
        正在检查进行中的批次…
      </div>

      <div v-if="taskId && progress" class="canvas-batch__progress">
        <div class="canvas-batch__progress-head">
          <b>批次进度</b>
          <span>{{ statusLabel(progress.taskStatus) }}</span>
        </div>
        <Progress
          :percent="Math.round(Number(progress.progressPercent ?? 0))"
          size="small"
        />
        <div class="canvas-batch__stats">
          <span>成功 {{ progress.successCount }}</span>
          <span>失败 {{ progress.failedCount }}</span>
          <span>待处理 {{ progress.pendingCount }}</span>
          <span>跳过 {{ progress.skipCount }}</span>
        </div>
        <div v-if="progress.errorMsg" class="canvas-batch__error">
          {{ progress.errorMsg }}
        </div>
        <div v-if="progress.items?.length" class="canvas-batch__items">
          <div
            v-for="(item, index) in progress.items"
            :key="item.shotId ?? item.requestId ?? index"
            class="canvas-batch__item"
            :class="{ 'is-failed': item.result === 'FAILED' }"
          >
            <span class="canvas-batch__item-seq">
              {{ item.seq !== undefined && item.seq !== null ? `#${item.seq}` : `#${item.shotId ?? '—'}` }}
            </span>
            <span>{{ item.result || 'PENDING' }}</span>
            <span class="canvas-batch__item-msg">{{ item.message || '—' }}</span>
          </div>
        </div>
      </div>

      <div
        v-if="submitResult?.skipped?.length && !progress"
        class="canvas-batch__skipped"
      >
        提交时跳过 {{ submitResult.skipped.length }} 个：
        <span v-for="skip in submitResult.skipped.slice(0, 5)" :key="skip.shotId">
          #{skip.seq ?? skip.shotId} {{ skip.reason }}
        </span>
      </div>

      <div class="canvas-batch__footer">
        <Button @click="emit('close')">关闭</Button>
        <Button
          :disabled="!canSubmit"
          :loading="submitting"
          type="primary"
          @click="submitBatch"
        >
          提交批量生成（{{ selectedShots.length }}）
        </Button>
      </div>
    </div>
  </Modal>
</template>

<style scoped lang="scss">
.canvas-batch {
  display: flex;
  flex-direction: column;
  gap: 10px;

  &__hint {
    font-size: 12px;
    line-height: 1.65;
    color: hsl(var(--muted-foreground));
  }

  &__targets {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }

  &__model {
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }

  &__empty,
  &__wait {
    padding: 12px;
    font-size: 12px;
    line-height: 1.6;
    color: hsl(var(--muted-foreground));
    text-align: center;
    background: hsl(var(--accent) / 45%);
    border-radius: 8px;
  }

  &__shots {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    max-height: 96px;
    overflow-y: auto;
  }

  &__progress {
    padding: 10px;
    background: hsl(var(--accent) / 45%);
    border: 1px solid hsl(var(--border));
    border-radius: 8px;
  }

  &__progress-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 4px;
    font-size: 12px;
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 4px;
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }

  &__error {
    margin-top: 4px;
    font-size: 11px;
    color: hsl(var(--destructive));
  }

  &__items {
    max-height: 180px;
    margin-top: 8px;
    overflow-y: auto;
    border-top: 1px solid hsl(var(--border));
  }

  &__item {
    display: flex;
    gap: 8px;
    padding: 4px 0;
    font-size: 11px;
    border-bottom: 1px solid hsl(var(--border) / 60%);

    &.is-failed {
      color: hsl(var(--destructive));
    }
  }

  &__item-seq {
    flex: none;
    width: 42px;
    color: hsl(var(--muted-foreground));
  }

  &__item-msg {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__skipped {
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }

  &__footer {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-top: 4px;
  }
}
</style>
