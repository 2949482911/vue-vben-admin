<script lang="ts" setup name="CanvasHistoryPanel">
import type {
  GenerationTaskItem,
  MaterialItem,
} from '#/api/models/ai_asset';

import { computed, onMounted, ref } from 'vue';

import { CloseOutlined, ReloadOutlined } from '@ant-design/icons-vue';

import { aiAssetApi } from '#/api';

import { formatApiError, parseApiError } from '../error';

type HistoryKind = 'audio' | 'image' | 'video';

interface CanvasHistoryOutput {
  durationText?: string;
  kind: HistoryKind;
  materialId: string;
  name?: string;
  thumbnailUrl?: string;
  url: string;
}

interface HistoryTask extends GenerationTaskItem {
  outputs: CanvasHistoryOutput[];
}

const props = defineProps<{
  canvasId?: string;
}>();

const emit = defineEmits<{
  add: [output: CanvasHistoryOutput];
  close: [];
}>();

const loading = ref(false);
const error = ref('');
const tasks = ref<HistoryTask[]>([]);
const view = ref<'calls' | 'history'>('history');
const kindFilter = ref<'all' | HistoryKind>('all');

const KIND_LABELS: Record<HistoryKind, string> = {
  audio: '音频',
  image: '图片',
  video: '视频',
};

const KIND_FILTERS: Array<{ label: string; value: 'all' | HistoryKind }> = [
  { label: '全部', value: 'all' },
  { label: '图片', value: 'image' },
  { label: '视频', value: 'video' },
  { label: '音频', value: 'audio' },
];

const STATUS_LABELS: Record<number, string> = {
  1: '已提交',
  2: '排队中',
  3: '生成中',
  4: '已成功',
  5: '失败',
  6: '已取消',
};

const counts = computed(() => {
  const result = { failed: 0, queued: 0, running: 0, success: 0 };
  for (const task of tasks.value) {
    if (task.status === 4) {
      result.success += 1;
    } else if (task.status === 3) {
      result.running += 1;
    } else if (task.status === 1 || task.status === 2) {
      result.queued += 1;
    } else if (task.status === 5) {
      result.failed += 1;
    }
  }
  return result;
});

const historyItems = computed(() =>
  tasks.value
    .flatMap((task) =>
      task.outputs.map((output) => ({ output, task })),
    )
    .filter(
      ({ output }) =>
        kindFilter.value === 'all' || output.kind === kindFilter.value,
    ),
);

function statusLabel(status?: number) {
  return status === undefined ? '未知' : (STATUS_LABELS[status] ?? `状态 ${status}`);
}

function statusClass(status?: number) {
  if (status === 4) {
    return 'is-success';
  }
  if (status === 5) {
    return 'is-failed';
  }
  if (status === 1 || status === 2 || status === 3) {
    return 'is-running';
  }
  return '';
}

function formatTime(value?: string) {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('zh-CN', {
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
    minute: '2-digit',
    month: '2-digit',
  });
}

function elapsedText(row: GenerationTaskItem) {
  const start = row.startedAt ? new Date(row.startedAt).getTime() : Number.NaN;
  const end = row.finishedAt ? new Date(row.finishedAt).getTime() : Number.NaN;
  if (!Number.isFinite(start)) {
    return '—';
  }
  if (!Number.isFinite(end)) {
    return row.execMode === 'async' ? '等待结果' : '进行中';
  }
  const seconds = Math.max(0, Math.round((end - start) / 1000));
  if (seconds < 60) {
    return `${seconds}s`;
  }
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function isVideoUrl(url?: string) {
  return /\.(mp4|webm|mov|m3u8)(\?|#|$)/i.test(url ?? '');
}

function outputImage(output: CanvasHistoryOutput) {
  if (output.kind !== 'image') {
    return '';
  }
  return output.thumbnailUrl || output.url;
}

function outputVideo(output: CanvasHistoryOutput) {
  if (output.kind !== 'video') {
    return '';
  }
  return output.url;
}

function outputPoster(output: CanvasHistoryOutput) {
  if (!output.thumbnailUrl || isVideoUrl(output.thumbnailUrl)) {
    return undefined;
  }
  return output.thumbnailUrl;
}

function toOutput(
  materialId: number | string,
  material: MaterialItem | undefined,
): CanvasHistoryOutput | undefined {
  if (!material) {
    return undefined;
  }
  const kind = material.materialType;
  if (kind !== 'image' && kind !== 'video' && kind !== 'audio') {
    return undefined;
  }
  const url = material.storageUrl || material.thumbnailUrl || '';
  if (!url) {
    return undefined;
  }
  return {
    durationText: material.videoDuration || undefined,
    kind,
    materialId: String(materialId),
    name: material.name,
    thumbnailUrl:
      material.thumbnailUrl || (kind === 'image' ? material.storageUrl : ''),
    url,
  };
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [taskPage, materialPage] = await Promise.all([
      aiAssetApi.fetchTaskList({ page: 1, pageSize: 50 }),
      aiAssetApi.fetchMaterialList({ page: 1, pageSize: 100 }),
    ]);
    const materialById = new Map(
      (materialPage?.items ?? []).map((material) => [
        String(material.id),
        material,
      ]),
    );
    tasks.value = (taskPage?.items ?? []).map((task) => {
      const ids =
        task.materialIds?.length
          ? task.materialIds
          : task.materialId === undefined
            ? []
            : [task.materialId];
      const outputs = ids
        .map((id) => toOutput(id, materialById.get(String(id))))
        .filter((item): item is CanvasHistoryOutput => Boolean(item));
      return { ...task, outputs };
    });
  } catch (err) {
    tasks.value = [];
    error.value = formatApiError(parseApiError(err));
  } finally {
    loading.value = false;
  }
}

function addOutput(output: CanvasHistoryOutput) {
  if (!props.canvasId) {
    return;
  }
  emit('add', output);
}

onMounted(() => {
  void load();
});
</script>

<template>
  <aside class="canvas-history" aria-label="生成历史">
    <div class="canvas-history__head">
      <span class="canvas-history__title">生成历史</span>
      <span class="canvas-history__sub">当前工作区 · 最近 50 条</span>
      <span class="canvas-history__spacer"></span>
      <button
        class="canvas-history__icon"
        type="button"
        title="刷新"
        :disabled="loading"
        @click="load"
      >
        <ReloadOutlined />
      </button>
      <button
        class="canvas-history__icon"
        type="button"
        title="收起生成历史"
        @click="emit('close')"
      >
        <CloseOutlined />
      </button>
    </div>

    <div class="canvas-history__view-tabs">
      <button
        type="button"
        :class="{ 'is-active': view === 'history' }"
        @click="view = 'history'"
      >
        生成历史
      </button>
      <button
        type="button"
        :class="{ 'is-active': view === 'calls' }"
        @click="view = 'calls'"
      >
        模型调用记录
      </button>
    </div>

    <div v-if="view === 'history'" class="canvas-history__filters">
      <button
        v-for="option in KIND_FILTERS"
        :key="option.value"
        type="button"
        :class="{ 'is-active': kindFilter === option.value }"
        @click="kindFilter = option.value"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="canvas-history__body">
      <div v-if="loading" class="canvas-history__placeholder">加载中…</div>
      <div v-else-if="error" class="canvas-history__error">
        <div>{{ error }}</div>
        <button type="button" @click="load">重试</button>
      </div>

      <template v-else-if="view === 'history'">
        <div v-if="!historyItems.length" class="canvas-history__placeholder">
          暂无生成产物
        </div>
        <div
          v-for="item in historyItems"
          :key="`${item.task.id}:${item.output.materialId}`"
          class="canvas-history__item"
        >
          <div class="canvas-history__preview">
            <video
              v-if="outputVideo(item.output)"
              :poster="outputPoster(item.output)"
              :src="outputVideo(item.output)"
              muted
              playsinline
              preload="metadata"
            ></video>
            <img
              v-else-if="outputImage(item.output)"
              :src="outputImage(item.output)"
              alt=""
            />
            <span v-else>{{ KIND_LABELS[item.output.kind] }}</span>
          </div>
          <div class="canvas-history__info">
            <div class="canvas-history__item-head">
              <span class="canvas-history__type">
                {{ KIND_LABELS[item.output.kind] }}
              </span>
              <span class="canvas-history__name" :title="item.output.name">
                {{ item.output.name || `素材 #${item.output.materialId}` }}
              </span>
            </div>
            <div class="canvas-history__meta">
              <span>{{ item.task.model || '未知模型' }}</span>
              <span v-if="item.output.durationText">
                {{ item.output.durationText }}
              </span>
              <span>{{ formatTime(item.task.finishedAt || item.task.createTime) }}</span>
            </div>
            <div class="canvas-history__actions">
              <button
                type="button"
                :disabled="!canvasId"
                @click="addOutput(item.output)"
              >
                加入画布
              </button>
              <a
                :href="item.output.url"
                target="_blank"
                rel="noopener"
              >
                打开
              </a>
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="canvas-history__counts">
          <span class="is-success">成功 {{ counts.success }}</span>
          <span class="is-running">执行中 {{ counts.running }}</span>
          <span class="is-queued">排队中 {{ counts.queued }}</span>
          <span class="is-failed">失败 {{ counts.failed }}</span>
        </div>
        <div v-if="!tasks.length" class="canvas-history__placeholder">
          暂无模型调用记录
        </div>
        <div v-for="task in tasks" :key="task.id" class="canvas-history__call">
          <div class="canvas-history__call-head">
            <span class="canvas-history__call-title">
              {{ task.model || task.skill || `任务 #${task.id}` }}
            </span>
            <span
              class="canvas-history__status"
              :class="statusClass(task.status)"
            >
              {{ statusLabel(task.status) }}
            </span>
          </div>
          <div class="canvas-history__meta">
            <span v-if="task.skill">{{ task.skill }}</span>
            <span>{{ formatTime(task.startedAt || task.createTime) }}</span>
            <span>{{ elapsedText(task) }}</span>
            <span v-if="task.cost !== undefined && task.cost !== null">
              成本 {{ task.cost }}
            </span>
          </div>
          <div v-if="task.errorMsg" class="canvas-history__call-error">
            {{ task.errorMsg }}
          </div>
        </div>
      </template>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.canvas-history {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 370px;
  height: 100%;
  overflow: hidden;
  background: hsl(var(--card));
  border-left: 1px solid hsl(var(--border));

  &__head {
    display: flex;
    flex: none;
    gap: 6px;
    align-items: center;
    padding: 8px 10px;
    border-bottom: 1px solid hsl(var(--border));
  }

  &__title {
    font-size: 13px;
    font-weight: 600;
    color: hsl(var(--foreground));
  }

  &__sub {
    overflow: hidden;
    font-size: 10px;
    color: hsl(var(--muted-foreground));
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__spacer {
    flex: 1;
  }

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    color: hsl(var(--muted-foreground));
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 5px;

    &:hover:not(:disabled) {
      color: hsl(var(--foreground));
      background: hsl(var(--accent));
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.45;
    }
  }

  &__view-tabs,
  &__filters {
    display: flex;
    flex: none;
    gap: 4px;
    padding: 8px 10px 0;
  }

  &__view-tabs button,
  &__filters button {
    padding: 4px 8px;
    font-size: 11px;
    color: hsl(var(--muted-foreground));
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 6px;

    &:hover {
      color: hsl(var(--foreground));
      background: hsl(var(--accent));
    }

    &.is-active {
      color: hsl(var(--primary));
      background: hsl(var(--primary) / 12%);
    }
  }

  &__body {
    flex: 1;
    min-height: 0;
    padding: 8px 10px 12px;
    overflow-y: auto;
  }

  &__placeholder {
    padding: 24px 8px;
    font-size: 12px;
    color: hsl(var(--muted-foreground));
    text-align: center;
  }

  &__error {
    padding: 16px 4px;
    font-size: 12px;
    color: #ff7875;
    text-align: center;

    button {
      margin-top: 8px;
      padding: 4px 10px;
      color: hsl(var(--primary));
      cursor: pointer;
      background: transparent;
      border: 1px solid hsl(var(--primary) / 45%);
      border-radius: 6px;
    }
  }

  &__item {
    display: flex;
    gap: 8px;
    padding: 8px 0;
    border-bottom: 1px solid hsl(var(--border) / 60%);
  }

  &__preview {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 72px;
    overflow: hidden;
    font-size: 11px;
    color: hsl(var(--muted-foreground));
    background: hsl(var(--accent));
    border-radius: 6px;

    img,
    video {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__item-head {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  &__type {
    flex: none;
    padding: 1px 5px;
    font-size: 10px;
    color: hsl(var(--muted-foreground));
    background: hsl(var(--accent));
    border-radius: 4px;
  }

  &__name {
    overflow: hidden;
    font-size: 12px;
    font-weight: 600;
    color: hsl(var(--foreground));
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    margin-top: 4px;
    font-size: 10px;
    color: hsl(var(--muted-foreground));
  }

  &__actions {
    display: flex;
    gap: 10px;
    margin-top: 6px;
    font-size: 11px;

    button {
      padding: 0;
      color: hsl(var(--primary));
      cursor: pointer;
      background: transparent;
      border: 0;

      &:disabled {
        cursor: not-allowed;
        opacity: 0.45;
      }
    }

    a {
      color: hsl(var(--muted-foreground));
      text-decoration: none;

      &:hover {
        color: hsl(var(--foreground));
      }
    }
  }

  &__counts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 8px;
    font-size: 10px;

    span {
      padding: 2px 6px;
      background: hsl(var(--accent));
      border-radius: 4px;
    }
  }

  &__call {
    padding: 8px 0;
    border-bottom: 1px solid hsl(var(--border) / 60%);
  }

  &__call-head {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: space-between;
  }

  &__call-title {
    overflow: hidden;
    font-size: 12px;
    font-weight: 600;
    color: hsl(var(--foreground));
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__status {
    flex: none;
    padding: 1px 5px;
    font-size: 10px;
    border-radius: 4px;

    &.is-success {
      color: #52c41a;
      background: rgb(82 196 26 / 12%);
    }

    &.is-failed {
      color: #ff7875;
      background: rgb(255 120 117 / 12%);
    }

    &.is-running {
      color: #9254de;
      background: rgb(146 84 222 / 12%);
    }
  }

  &__call-error {
    margin-top: 4px;
    font-size: 11px;
    line-height: 1.5;
    color: #ff7875;
    word-break: break-word;
  }
}

.canvas-history__counts {
  .is-success {
    color: #52c41a;
  }

  .is-running {
    color: #9254de;
  }

  .is-queued {
    color: #1677ff;
  }

  .is-failed {
    color: #ff7875;
  }
}
</style>
