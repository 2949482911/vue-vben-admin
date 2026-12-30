<script lang="ts" setup name="CanvasTimelineDrawer">
import type { CanvasFlowNode } from './store';

import type {
  CanvasTimelineComposeStatus,
  CanvasTimelineItem,
} from '#/api/models/ai_asset_canvas';

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
} from 'vue';

import {
  CaretRightOutlined,
  DeleteOutlined,
  DownloadOutlined,
  DownOutlined,
  PauseCircleOutlined,
  ReloadOutlined,
  UpOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons-vue';
import {
  Alert,
  Button,
  Checkbox,
  Drawer,
  Empty,
  InputNumber,
  message,
  Modal,
  Tag,
} from 'ant-design-vue';

import { aiAssetCanvasApi } from '#/api/core/ai_asset_canvas';

import { formatApiError, parseApiError } from '../error';
import { useCanvasGraphStore } from './store';
import {
  buildTimelineRuler,
  buildTimelineTrack,
  clipRelativeSeconds,
  timelineLocationAtRatio,
  timelinePlayheadPercent,
} from './timelineWorkbench';

const props = defineProps<{
  canvasId?: string;
  episodeId?: number | string;
  initialAction?: 'compose' | 'preview';
  node: CanvasFlowNode;
}>();

const emit = defineEmits<{ close: [] }>();

const POLL_MS = 5000;
const store = useCanvasGraphStore();
const videoRef = ref<HTMLVideoElement>();
const previewIndex = ref(-1);
const playing = ref(false);
const previewTime = ref(0);
const dragFromIndex = ref(-1);
const composeLoading = ref(false);
const composeError = ref('');
/** 整集 text 段内部多镜头，当前字幕 cue 按段均分必然错位，默认不烧录。 */
const burnSubtitles = ref(false);
const selectedOrders = ref<number[]>([]);
const trimOpen = ref(false);
const trimIndex = ref(-1);
const trimStart = ref(0);
const trimDuration = ref(1);
const splitOpen = ref(false);
const splitIndex = ref(-1);
const splitOffset = ref(1);
const status = ref<CanvasTimelineComposeStatus>();
const now = ref(Date.now());
let pollTimer: ReturnType<typeof setInterval> | undefined;
let clockTimer: ReturnType<typeof setInterval> | undefined;
let previewAdvancing = false;
let previewSeeking = false;

const details = computed<Record<string, unknown>>(
  () => props.node.data.details ?? {},
);
const items = computed<CanvasTimelineItem[]>(() =>
  Array.isArray(details.value.items)
    ? (details.value.items as CanvasTimelineItem[])
    : [],
);
const totalDuration = computed(() =>
  items.value.reduce(
    (total, item) => total + Number(item.durationSeconds ?? 0),
    0,
  ),
);
const trimItem = computed(() => items.value[trimIndex.value]);
const trimSourceDuration = computed(() => {
  const item = trimItem.value;
  if (!item) {
    return 0;
  }
  const video = store.nodes.find(
    (node) => node.id === item.videoNodeClientId,
  );
  const raw = Number(video?.data.details?.durationSeconds ?? 0);
  if (Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return (
    Number(item.sourceStartSeconds ?? 0) + Number(item.durationSeconds ?? 0)
  );
});
const splitMax = computed(() =>
  Math.max(1, Math.floor(Number(items.value[splitIndex.value]?.durationSeconds ?? 0)) - 1),
);
const selectedDuration = computed(() =>
  items.value.reduce(
    (total, item, index) =>
      selectedOrders.value.includes(Number(item.order ?? index + 1))
        ? total + Number(item.durationSeconds ?? 0)
        : total,
    0,
  ),
);
const rows = computed(() =>
  items.value.map((item) => {
    const videoNode = store.nodes.find(
      (node) => node.id === item.videoNodeClientId,
    );
    const videoDetails = videoNode?.data.details ?? {};
    return {
      item,
      thumbnailUrl:
        typeof videoDetails.thumbnailUrl === 'string'
          ? videoDetails.thumbnailUrl
          : '',
      url: typeof videoDetails.url === 'string' ? videoDetails.url : '',
    };
  }),
);
function clipStartOf(index: number) {
  const value = Number(items.value[index]?.sourceStartSeconds ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}
function clipDurationOf(index: number) {
  const value = Number(items.value[index]?.durationSeconds ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}
const trackSegments = computed(() =>
  buildTimelineTrack(
    items.value.map((item) => Number(item.durationSeconds ?? 0)),
  ),
);
const rulerTicks = computed(() => buildTimelineRuler(totalDuration.value));
const previewRelative = computed(() => {
  const index = previewIndex.value;
  if (index < 0 || index >= items.value.length) {
    return 0;
  }
  return clipRelativeSeconds(
    previewTime.value,
    clipStartOf(index),
    clipDurationOf(index),
  );
});
const playheadPercent = computed(() =>
  timelinePlayheadPercent(
    items.value.map((item) => Number(item.durationSeconds ?? 0)),
    previewIndex.value,
    previewRelative.value,
  ),
);
const currentUrl = computed(() => rows.value[previewIndex.value]?.url || '');
const storedCompose = computed(() => {
  const value = details.value.compose;
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : undefined;
});
/** 只认当前时间轴自己的 taskId/planVersion，避免展示本集其他旧成片 */
const appliedStatus = computed(() => {
  const current = status.value;
  const local = storedCompose.value;
  if (!current || !local) {
    return undefined;
  }
  const sameTask =
    local.taskId !== undefined &&
    local.taskId !== null &&
    current.taskId !== undefined &&
    current.taskId !== null &&
    String(local.taskId) === String(current.taskId);
  const samePlan =
    local.planVersion !== undefined &&
    local.planVersion !== null &&
    current.planVersion !== undefined &&
    current.planVersion !== null &&
    String(local.planVersion) === String(current.planVersion);
  return sameTask || samePlan ? current : undefined;
});
const isComposing = computed(() => {
  const value = appliedStatus.value?.composeStatus ?? composeStatus.value;
  return value === 0 || value === 1;
});
const composeStatus = computed(() => {
  const value = details.value.compose;
  if (!value || typeof value !== 'object') {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  return typeof record.status === 'number' ? record.status : undefined;
});
const finalUrl = computed(() => {
  const fromStatus = appliedStatus.value?.finalUrl;
  if (fromStatus) {
    return fromStatus;
  }
  const value = details.value.compose;
  return value && typeof value === 'object' &&
    typeof (value as Record<string, unknown>).finalUrl === 'string'
    ? String((value as Record<string, unknown>).finalUrl)
    : '';
});
const elapsed = computed(() => {
  const value = details.value.compose;
  if (!value || typeof value !== 'object') {
    return 0;
  }
  const startedAt = (value as Record<string, unknown>).startedAt;
  return typeof startedAt === 'number'
    ? Math.max(0, Math.floor((now.value - startedAt) / 1000))
    : 0;
});

function notReadyText(info: ReturnType<typeof parseApiError>) {
  return info.notReady || /static resource|接口未就绪/i.test(info.message)
    ? '接口未就绪'
    : formatApiError(info);
}

function ensureClock() {
  if (!clockTimer) {
    clockTimer = setInterval(() => {
      now.value = Date.now();
    }, 1000);
  }
}

function stopClock() {
  if (clockTimer) {
    clearInterval(clockTimer);
    clockTimer = undefined;
  }
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = undefined;
  }
  stopClock();
}

function startPolling() {
  if (pollTimer) {
    return;
  }
  ensureClock();
  pollTimer = setInterval(() => {
    void refreshStatus();
  }, POLL_MS);
}

function composeSnapshot(next: CanvasTimelineComposeStatus) {
  return {
    durationSeconds: next.durationSeconds,
    errorMsg: next.errorMsg,
    finalMaterialId: next.finalMaterialId,
    finalUrl: next.finalUrl,
    planVersion: next.planVersion,
    progress: next.progress,
    segmentCount: next.segmentCount,
    startedAt: (details.value.compose as Record<string, unknown> | undefined)
      ?.startedAt,
    status: next.composeStatus,
    taskId: next.taskId,
  };
}

const backfilling = ref(false);

/** 旧 timeline item 字幕为空时回填：linked video details 优先，其次 video-assets */
async function backfillSubtitles() {
  if (backfilling.value || !props.canvasId) {
    return;
  }
  const pending = items.value
    .map((item, index) => ({ index, item }))
    .filter(
      ({ item }) =>
        !(typeof item.subtitleText === 'string' && item.subtitleText.trim()),
    );
  if (!pending.length) {
    return;
  }
  backfilling.value = true;
  let assets:
    | Awaited<
        ReturnType<typeof aiAssetCanvasApi.fetchCanvasVideoAssets>
      >
    | undefined;
  let assetsLoaded = false;
  const updates = new Map<number, string>();
  try {
    for (const { index, item } of pending) {
      const linkedVideo = store.nodes.find(
        (node) => node.id === item.videoNodeClientId,
      );
      const detailSubtitle =
        typeof linkedVideo?.data.details?.subtitleText === 'string'
          ? linkedVideo.data.details.subtitleText.trim()
          : '';
      if (detailSubtitle) {
        updates.set(index, detailSubtitle);
        continue;
      }
      if (!props.episodeId) {
        continue;
      }
      if (!assetsLoaded) {
        assetsLoaded = true;
        try {
          assets = await aiAssetCanvasApi.fetchCanvasVideoAssets(
            props.canvasId,
            props.episodeId,
          );
        } catch {
          assets = undefined;
        }
      }
      const matched = assets?.items.find(
        (asset) =>
          String(asset.segmentId ?? '') === String(item.segmentId ?? '') &&
          String(asset.takeId ?? '') === String(item.takeId ?? ''),
      );
      const assetSubtitle =
        typeof matched?.subtitleText === 'string'
          ? matched.subtitleText.trim()
          : '';
      if (assetSubtitle) {
        updates.set(index, assetSubtitle);
        if (linkedVideo) {
          store.updateNodeData(linkedVideo.id, {
            details: {
              ...linkedVideo.data.details,
              shotIds: matched?.shotIds ?? linkedVideo.data.details?.shotIds,
              subtitleText: assetSubtitle,
            },
          });
        }
      }
    }
    if (!updates.size) {
      return;
    }
    const next = items.value.map((item, index) =>
      updates.has(index)
        ? { ...item, subtitleText: updates.get(index) }
        : item,
    );
    store.updateNodeData(props.node.id, {
      details: {
        ...details.value,
        items: next,
        totalDurationSeconds: totalDuration.value,
      },
    });
    const saved = await store.flushSave();
    if (!saved) {
      message.warning('字幕已补全，但画布保存失败，请重试');
      return;
    }
    message.info('字幕已补全，如需更新成片请重新合成');
  } finally {
    backfilling.value = false;
  }
}

async function refreshAll() {
  await backfillSubtitles();
  await refreshStatus();
}

async function refreshStatus() {
  if (!props.canvasId || !props.episodeId) {
    return;
  }
  try {
    const result = await aiAssetCanvasApi.fetchCanvasTimelineComposeStatus(
      props.canvasId,
      props.episodeId,
    );
    status.value = result;
    composeError.value = '';
    const local = storedCompose.value;
    const matchesCurrent =
      Boolean(local) &&
      ((local?.taskId !== undefined &&
        local?.taskId !== null &&
        String(local.taskId) === String(result.taskId ?? '')) ||
        (local?.planVersion !== undefined &&
          local?.planVersion !== null &&
          String(local.planVersion) === String(result.planVersion ?? '')));
    if (!matchesCurrent) {
      stopPolling();
      return;
    }
    store.setTimelineCompose(props.node.id, composeSnapshot(result));
    if (result.composeStatus === 0 || result.composeStatus === 1) {
      startPolling();
    } else {
      stopPolling();
      await store.flushSave();
    }
  } catch (err) {
    composeError.value = notReadyText(parseApiError(err));
    stopPolling();
  }
}

function getComposeField(key: string) {
  const current = appliedStatus.value as unknown as
    | Record<string, unknown>
    | undefined;
  if (current && current[key] !== undefined) {
    return current[key];
  }
  return storedCompose.value?.[key];
}

function rowOrder(row: { item: CanvasTimelineItem }, index: number) {
  return Number(row.item.order ?? index + 1);
}

function toggleOrder(order: number) {
  selectedOrders.value = selectedOrders.value.includes(order)
    ? selectedOrders.value.filter((value) => value !== order)
    : [...selectedOrders.value, order];
}

function writeVideoNode() {
  const url = finalUrl.value;
  if (!url) {
    message.warning('还没有可写入的成片');
    return;
  }
  if (
    store.nodes.some(
      (node) => node.data.kind === 'video' && node.data.details?.url === url,
    )
  ) {
    message.info('成片视频节点已存在');
    return;
  }
  const node = store.addNode('video', {
    x: props.node.position.x + (props.node.data.width ?? 300) + 80,
    y: props.node.position.y,
  });
  if (!node) {
    message.warning('创建视频节点失败，请确认节点蓝图已加载');
    return;
  }
  const materialId = getComposeField('finalMaterialId');
  store.updateNodeData(node.id, {
    assetId:
      materialId === undefined || materialId === null
        ? null
        : String(materialId),
    body: '合成成片',
    details: {
      durationSeconds: getComposeField('durationSeconds'),
      materialId: materialId ?? null,
      sourceType: 'compose',
      thumbnailUrl: url,
      url,
    },
    label: '成片视频',
    referenceIds:
      materialId === undefined || materialId === null
        ? []
        : [materialId as number | string],
  });
  void store.flushSave();
  message.success('成片已写入视频节点');
}

function compose(selectedOnly = false) {
  const canvasId = props.canvasId;
  const episodeId = props.episodeId;
  const chosenOrders = selectedOnly
    ? [...selectedOrders.value].sort((a, b) => a - b)
    : [];
  const chosenCount = selectedOnly ? chosenOrders.length : items.value.length;
  const chosenDuration = selectedOnly
    ? selectedDuration.value
    : totalDuration.value;
  if (!canvasId || !episodeId || !chosenCount) {
    if (selectedOnly) {
      message.warning('请先勾选要导出的片段');
    }
    return;
  }
  Modal.confirm({
    title: selectedOnly ? '导出选中片段？' : '合成成片？',
    content: [
      `将按当前顺序合成 ${chosenCount} 段视频，总时长 ${Math.round(chosenDuration)} 秒。`,
      '仅执行 ffmpeg 合成计算，不调用任何生成模型；默认竖屏、无 BGM。',
      burnSubtitles.value
        ? '字幕：烧录（当前按段均分，整集多镜可能错位）。'
        : '字幕：不烧录，保留视频原生对白。',
    ].join('\n'),
    okText: selectedOnly ? '导出选中' : '合成成片',
    cancelText: '取消',
    onOk: async () => {
      composeLoading.value = true;
      composeError.value = '';
      try {
        const result = await aiAssetCanvasApi.composeCanvasTimeline(
          canvasId,
          {
            burnSubtitles: burnSubtitles.value,
            confirm: true,
            episodeId,
            ...(selectedOnly ? { itemOrders: chosenOrders } : {}),
            resolution: '1080x1920',
            timelineNodeClientId: props.node.id,
          },
        );
        store.setTimelineCompose(props.node.id, {
          durationSeconds: result.durationSeconds,
          planVersion: result.planVersion,
          progress: 0,
          segmentCount: result.segmentCount,
          startedAt: Date.now(),
          status: result.composeStatus ?? 0,
          taskId: result.taskId,
        });
        await store.flushSave();
        startPolling();
        await refreshStatus();
        message.success(selectedOnly ? '选中片段已提交合成' : '合成任务已提交');
      } catch (err) {
        composeError.value = notReadyText(parseApiError(err));
      } finally {
        composeLoading.value = false;
      }
    },
  });
}

function move(index: number, delta: number) {
  store.moveTimelineItem(props.node.id, index, delta);
  selectedOrders.value = [];
  void store.flushSave();
}

function remove(index: number) {
  store.removeTimelineItem(props.node.id, index);
  selectedOrders.value = [];
  if (previewIndex.value >= index) {
    previewIndex.value = -1;
  }
  void store.flushSave();
}

function removeSelected() {
  const count = selectedOrders.value.length;
  if (!count) {
    return;
  }
  Modal.confirm({
    title: `删除选中的 ${count} 个片段？`,
    content:
      '仅从当前剪辑条移除片段，不删除画布视频节点；删除后可通过撤销恢复。',
    okText: '删除选中',
    okType: 'danger',
    cancelText: '取消',
    onOk: () => {
      if (
        !store.removeTimelineItemsByOrders(
          props.node.id,
          selectedOrders.value,
        )
      ) {
        return;
      }
      selectedOrders.value = [];
      previewIndex.value = -1;
      playing.value = false;
      void store.flushSave();
      message.success(`已从剪辑条移除 ${count} 个片段`);
    },
  });
}

function clipRangeLabel(item: CanvasTimelineItem) {
  const start = Number(item.sourceStartSeconds ?? 0);
  const duration = Number(item.durationSeconds ?? 0);
  return `${start}–${start + duration}s（${duration}s）`;
}

function openTrim(index: number) {
  const item = items.value[index];
  if (!item) {
    return;
  }
  trimIndex.value = index;
  trimStart.value = Number(item.sourceStartSeconds ?? 0);
  trimDuration.value = Math.max(
    1,
    Math.floor(Number(item.durationSeconds ?? 0)),
  );
  trimOpen.value = true;
}

function saveTrim() {
  const ok = store.setTimelineItemRange(props.node.id, trimIndex.value, {
    durationSeconds: Number(trimDuration.value ?? 0),
    sourceStartSeconds: Number(trimStart.value ?? 0),
  });
  if (!ok) {
    message.warning(
      `起止不合法：需为整数秒，且不超过源视频时长（约 ${trimSourceDuration.value}s）`,
    );
    return;
  }
  trimOpen.value = false;
  selectedOrders.value = [];
  previewIndex.value = -1;
  playing.value = false;
  void store.flushSave();
  message.success('片段起止已更新，重新合成后生效');
}

function openSplit(index: number) {
  const item = items.value[index];
  if (!item) {
    return;
  }
  const duration = Math.floor(Number(item.durationSeconds ?? 0));
  if (duration < 2) {
    message.warning('片段不足 2 秒，无法再切开');
    return;
  }
  let offset = Math.max(1, Math.floor(duration / 2));
  if (previewIndex.value === index) {
    const current = Math.floor(
      clipRelativeSeconds(
        videoRef.value?.currentTime ?? 0,
        clipStartOf(index),
        duration,
      ),
    );
    if (current > 0 && current < duration) {
      offset = current;
    }
  }
  splitIndex.value = index;
  splitOffset.value = offset;
  splitOpen.value = true;
}

function saveSplit() {
  const ok = store.splitTimelineItemAt(
    props.node.id,
    splitIndex.value,
    Number(splitOffset.value ?? 0),
  );
  if (!ok) {
    message.warning('切开位置需为整数秒，且位于片段内部');
    return;
  }
  splitOpen.value = false;
  selectedOrders.value = [];
  previewIndex.value = -1;
  playing.value = false;
  void store.flushSave();
  message.success('已切开片段，重新合成后生效');
}

function duplicate(index: number) {
  if (store.duplicateTimelineItemAt(props.node.id, index)) {
    selectedOrders.value = [];
    void store.flushSave();
    message.success('已复制片段');
  }
}

function mergeNext(index: number) {
  if (store.mergeTimelineItemWithNext(props.node.id, index)) {
    selectedOrders.value = [];
    previewIndex.value = -1;
    playing.value = false;
    void store.flushSave();
    message.success('已合并连续片段');
    return;
  }
  message.warning('仅相邻且源区间连续的同一段视频可合并');
}

function sortByNarrative() {
  if (items.value.length < 2) {
    return;
  }
  store.sortTimelineByNarrative(props.node.id);
  // 重排后原 index/order 选择会落到别的片段，清空选择并停止当前预览，避免误合成。
  selectedOrders.value = [];
  previewIndex.value = -1;
  playing.value = false;
  void store.flushSave();
  message.success('已按分镜顺序重排，片段内容未变');
}

function onClipDragStart(index: number, event: DragEvent) {
  dragFromIndex.value = index;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  }
}

function onClipDrop(toIndex: number) {
  const fromIndex = dragFromIndex.value;
  dragFromIndex.value = -1;
  if (
    fromIndex < 0 ||
    fromIndex === toIndex ||
    !store.moveTimelineItemTo(props.node.id, fromIndex, toIndex)
  ) {
    return;
  }
  selectedOrders.value = [];
  previewIndex.value = -1;
  playing.value = false;
  void store.flushSave();
  message.success('已调整片段顺序');
}

function onClipDragEnd() {
  dragFromIndex.value = -1;
}

async function seekVideo(video: HTMLVideoElement, start: number) {
  if (video.readyState < 1) {
    await new Promise<void>((resolve) => {
      const finish = () => {
        video.removeEventListener('loadedmetadata', finish);
        video.removeEventListener('error', finish);
        resolve();
      };
      video.addEventListener('loadedmetadata', finish, { once: true });
      video.addEventListener('error', finish, { once: true });
      if (video.readyState >= 1) {
        finish();
      }
    });
  }
  const target = start > 0 ? start : 0;
  if (video.currentTime !== target) {
    video.currentTime = target;
  }
}

function advancePreview(index: number) {
  if (previewAdvancing) {
    return;
  }
  previewAdvancing = true;
  if (index + 1 < rows.value.length) {
    void playIndex(index + 1).finally(() => {
      previewAdvancing = false;
    });
    return;
  }
  playing.value = false;
  previewAdvancing = false;
}

function onTimeUpdate(event: Event) {
  const video = event.target as HTMLVideoElement | null;
  if (!video) {
    return;
  }
  previewTime.value = video.currentTime;
  if (!playing.value || previewSeeking || previewAdvancing) {
    return;
  }
  const index = previewIndex.value;
  if (index < 0) {
    return;
  }
  const duration = clipDurationOf(index);
  if (duration <= 0) {
    return;
  }
  const relative = clipRelativeSeconds(
    video.currentTime,
    clipStartOf(index),
    duration,
  );
  if (relative >= duration - 0.02) {
    video.pause();
    advancePreview(index);
  }
}

async function playIndex(index: number, offsetSeconds = 0) {
  if (index < 0 || index >= rows.value.length || !rows.value[index]?.url) {
    playing.value = false;
    return;
  }
  const duration = clipDurationOf(index);
  const offset = Math.min(
    Math.max(Number.isFinite(offsetSeconds) ? offsetSeconds : 0, 0),
    duration,
  );
  const targetTime = clipStartOf(index) + offset;
  previewIndex.value = index;
  previewTime.value = targetTime;
  playing.value = true;
  previewSeeking = true;
  try {
    await nextTick();
    const video = videoRef.value;
    if (!video) {
      playing.value = false;
      return;
    }
    await seekVideo(video, targetTime);
    previewSeeking = false;
    await video.play().catch(() => {
      playing.value = false;
    });
  } finally {
    previewSeeking = false;
  }
}

function seekFromRuler(event: MouseEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  if (rect.width <= 0) {
    return;
  }
  const location = timelineLocationAtRatio(
    items.value.map((item) => Number(item.durationSeconds ?? 0)),
    (event.clientX - rect.left) / rect.width,
  );
  if (location) {
    void playIndex(location.index, location.relativeSeconds);
  }
}

function startPreview() {
  void playIndex(0);
}

function togglePreview() {
  const video = videoRef.value;
  if (!video) {
    startPreview();
    return;
  }
  if (video.paused) {
    playing.value = true;
    void video.play();
  } else {
    playing.value = false;
    video.pause();
  }
}

function replay() {
  void playIndex(0);
}

function onEnded() {
  advancePreview(previewIndex.value);
}

function onVisibilityChange() {
  if (document.hidden) {
    stopPolling();
  } else if (isComposing.value) {
    void refreshStatus();
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange);
  void refreshAll();
  if (props.initialAction === 'preview') {
    startPreview();
  } else if (props.initialAction === 'compose') {
    void nextTick(() => compose());
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  stopPolling();
});
</script>

<template>
  <Drawer
    :open="true"
    title="剪辑条"
    width="620px"
    @close="emit('close')"
  >
    <div class="canvas-timeline">
      <div class="canvas-timeline__head">
        <span>片段 {{ items.length }}</span>
        <Tag :bordered="false">总时长 {{ Math.round(totalDuration) }}s</Tag>
        <span class="canvas-timeline__spacer"></span>
        <Button size="small" @click="refreshAll">
          <template #icon><ReloadOutlined /></template>
          刷新状态
        </Button>
        <Button
          :disabled="!items.length"
          :loading="composeLoading"
          size="small"
          type="primary"
          @click="compose(false)"
        >
          合成成片
        </Button>
        <Button
          :disabled="!selectedOrders.length"
          :loading="composeLoading"
          size="small"
          @click="compose(true)"
        >
          导出选中（{{ selectedOrders.length }}）
        </Button>
        <Button
          :disabled="!selectedOrders.length"
          danger
          size="small"
          @click="removeSelected"
        >
          删除选中（{{ selectedOrders.length }}）
        </Button>
      </div>

      <div class="canvas-timeline__option">
        <Checkbox v-model:checked="burnSubtitles">烧录字幕</Checkbox>
        <span class="canvas-timeline__muted">
          整集多镜按段均分字幕会错位，默认不烧录；成片保留视频原生对白。
        </span>
      </div>

      <div v-if="items.length" class="canvas-timeline__workbench">
        <div class="canvas-timeline__workbench-head">
          <b>剪辑工作台</b>
          <span class="canvas-timeline__muted">
            片段宽度按真实时长比例；点击片段定位预览
          </span>
          <span class="canvas-timeline__spacer"></span>
          <Button
            :disabled="items.length < 2"
            title="按分镜段序重排现有片段，不改片段内容"
            size="small"
            @click="sortByNarrative"
          >
            按分镜顺序重排
          </Button>
          <span class="canvas-timeline__muted">
            已选 {{ selectedOrders.length }} 段 ·
            {{ Math.round(selectedDuration) }}s
          </span>
          <span v-if="previewIndex >= 0" class="canvas-timeline__muted">
            片段内 {{ previewRelative.toFixed(1) }}s
          </span>
        </div>
        <div
          class="canvas-timeline__ruler"
          title="点击标尺定位播放头"
          @click="seekFromRuler"
        >
          <span
            v-for="(tick, index) in rulerTicks"
            :key="`${tick.percent}-${index}`"
            :class="{ 'is-last': index === rulerTicks.length - 1 }"
            :style="{ left: `${tick.percent}%` }"
          >
            {{ Math.round(tick.seconds) }}s
          </span>
        </div>
        <div class="canvas-timeline__track">
          <button
            v-for="segment in trackSegments"
            :key="segment.index"
            :aria-label="`预览第 ${segment.index + 1} 个片段`"
            class="canvas-timeline__clip"
            draggable="true"
            :class="{
              'is-play': previewIndex === segment.index,
              'is-selected': selectedOrders.includes(
                Number(items[segment.index]?.order ?? segment.index + 1),
              ),
              'is-dragging': dragFromIndex === segment.index,
              'is-zero': segment.widthPercent === 0,
            }"
            :style="{ width: `${segment.widthPercent}%` }"
            :title="`段${items[segment.index]?.segmentSeq ?? '—'} · ${Math.round(segment.durationSeconds)}s · 可拖动调整顺序`"
            type="button"
            @click="playIndex(segment.index)"
            @dragend="onClipDragEnd"
            @dragstart="onClipDragStart(segment.index, $event)"
            @dragover.prevent
            @drop.prevent="onClipDrop(segment.index)"
          >
            #{{ segment.index + 1 }}
          </button>
          <div
            v-if="previewIndex >= 0"
            aria-hidden="true"
            class="canvas-timeline__playhead"
            :style="{ left: `${playheadPercent}%` }"
          ></div>
        </div>
      </div>

      <div v-if="!items.length">
        <Empty
          :image="Empty.PRESENTED_IMAGE_SIMPLE"
          description="剪辑条为空：从视频节点加入段视频"
        />
      </div>
      <div v-else class="canvas-timeline__list">
        <div
          v-for="(row, index) in rows"
          :key="`${row.item.videoNodeClientId}-${index}`"
          class="canvas-timeline__item"
          :class="{
            'is-play': previewIndex === index,
            'is-selected': selectedOrders.includes(rowOrder(row, index)),
          }"
        >
          <Checkbox
            :checked="selectedOrders.includes(rowOrder(row, index))"
            @change="toggleOrder(rowOrder(row, index))"
          />
          <img
            v-if="row.thumbnailUrl"
            :src="row.thumbnailUrl"
            alt=""
            class="canvas-timeline__thumb"
          />
          <div v-else class="canvas-timeline__thumb is-empty">
            <VideoCameraOutlined />
          </div>
          <div class="canvas-timeline__main">
            <b>段{{ row.item.segmentSeq ?? '—' }}</b>
            <span>
              {{ clipRangeLabel(row.item) }} ·
              {{ row.item.subtitleText || '字幕待返回' }}
            </span>
            <div class="canvas-timeline__item-actions">
              <Button size="small" @click="openTrim(index)">起止</Button>
              <Button
                :disabled="Number(row.item.durationSeconds ?? 0) < 2"
                size="small"
                @click="openSplit(index)"
              >
                切开
              </Button>
              <Button size="small" @click="duplicate(index)">复制</Button>
              <Button
                :disabled="index === items.length - 1"
                size="small"
                @click="mergeNext(index)"
              >
                合并下段
              </Button>
            </div>
          </div>
          <Button
            :disabled="index === 0"
            size="small"
            type="text"
            title="上移"
            @click="move(index, -1)"
          >
            <template #icon><UpOutlined /></template>
          </Button>
          <Button
            :disabled="index === items.length - 1"
            size="small"
            type="text"
            title="下移"
            @click="move(index, 1)"
          >
            <template #icon><DownOutlined /></template>
          </Button>
          <Button size="small" type="text" title="播放此段" @click="playIndex(index)">
            <template #icon><CaretRightOutlined /></template>
          </Button>
          <Button danger size="small" type="text" title="删除" @click="remove(index)">
            <template #icon><DeleteOutlined /></template>
          </Button>
        </div>
      </div>

      <div class="canvas-timeline__preview">
        <div class="canvas-timeline__preview-head">
          <span>连续预览</span>
          <Button size="small" @click="togglePreview">
            <template #icon>
              <PauseCircleOutlined v-if="playing" />
              <CaretRightOutlined v-else />
            </template>
            {{ playing ? '暂停' : '播放' }}
          </Button>
          <Button size="small" @click="replay">重播</Button>
          <span class="canvas-timeline__muted">
            {{ previewIndex >= 0 ? `第 ${previewIndex + 1} 段` : '未开始' }}
          </span>
        </div>
        <video
          v-if="currentUrl"
          ref="videoRef"
          :src="currentUrl"
          class="canvas-timeline__player"
          controls
          preload="metadata"
          @ended="onEnded"
          @timeupdate="onTimeUpdate"
        ></video>
        <div v-else class="canvas-timeline__muted">
          点击片段或播放开始连续预览
        </div>
      </div>

      <div class="canvas-timeline__compose">
        <div class="canvas-timeline__preview-head">
          <span>合成状态</span>
          <Tag :bordered="false">
            {{ appliedStatus?.composeStatus ?? composeStatus ?? '—' }}
          </Tag>
          <span
            v-if="appliedStatus?.progress !== undefined"
            class="canvas-timeline__muted"
          >
            进度 {{ appliedStatus.progress }}%
          </span>
          <span v-if="isComposing && elapsed" class="canvas-timeline__muted">
            已等待 {{ elapsed }}s
          </span>
          <Button
            v-if="finalUrl"
            size="small"
            title="将当前成片写入画布视频节点"
            @click="writeVideoNode"
          >
            写入视频节点
          </Button>
        </div>
        <Alert
          v-if="composeError || appliedStatus?.errorMsg"
          :message="composeError || appliedStatus?.errorMsg || ''"
          show-icon
          type="error"
        />
        <Alert
          v-if="appliedStatus?.blockers?.length"
          message="合成存在阻断项"
          show-icon
          type="error"
        >
          <template #description>
            <ul class="canvas-timeline__blockers">
              <li
                v-for="(blocker, index) in appliedStatus.blockers"
                :key="index"
              >
                {{ blocker.message }}
                <template v-if="blocker.action">（{{ blocker.action }}）</template>
              </li>
            </ul>
          </template>
        </Alert>
        <video
          v-if="finalUrl"
          :src="finalUrl"
          class="canvas-timeline__player"
          controls
          preload="metadata"
        ></video>
        <a v-if="finalUrl" :href="finalUrl" download target="_blank" rel="noopener">
          <DownloadOutlined /> 下载成片
        </a>
      </div>

      <Alert
        message="合成阶段只执行 ffmpeg 拼接与字幕烧录，不调用生成模型"
        show-icon
        type="info"
      />

      <Modal
        :open="trimOpen"
        cancel-text="取消"
        ok-text="保存"
        title="片段起止"
        @cancel="trimOpen = false"
        @ok="saveTrim"
      >
        <div class="canvas-timeline__form">
          <label>
            源视频起点（秒）
            <InputNumber
              v-model:value="trimStart"
              :min="0"
              :precision="0"
              :step="1"
            />
          </label>
          <label>
            片段时长（秒）
            <InputNumber
              v-model:value="trimDuration"
              :min="1"
              :precision="0"
              :step="1"
            />
          </label>
          <span class="canvas-timeline__muted">
            源视频约 {{ trimSourceDuration }}s；起点 + 时长不能超过源视频时长，整数秒。
          </span>
        </div>
      </Modal>

      <Modal
        :open="splitOpen"
        cancel-text="取消"
        ok-text="切开"
        title="切开片段"
        @cancel="splitOpen = false"
        @ok="saveSplit"
      >
        <div class="canvas-timeline__form">
          <label>
            切开位置（本片段内秒）
            <InputNumber
              v-model:value="splitOffset"
              :max="splitMax"
              :min="1"
              :precision="0"
              :step="1"
            />
          </label>
          <span class="canvas-timeline__muted">
            默认取中点；若该片段正在预览，则优先取当前播放头。切开后可在左侧用“合并下段”还原连续片段。
          </span>
        </div>
      </Modal>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.canvas-timeline {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  font-size: 12px;

  &__head {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }

  &__spacer {
    flex: 1;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__workbench {
    padding: 8px;
    background: hsl(var(--accent));
    border-radius: 8px;
  }

  &__workbench-head {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    min-width: 0;
    margin-bottom: 4px;
  }

  &__ruler {
    position: relative;
    height: 15px;
    margin: 0 1px 2px;
    cursor: pointer;

    span {
      position: absolute;
      top: 0;
      font-size: 10px;
      color: hsl(var(--muted-foreground));
      white-space: nowrap;
      transform: translateX(-50%);

      &:first-child {
        transform: none;
      }

      &.is-last {
        transform: translateX(-100%);
      }
    }
  }

  &__track {
    position: relative;
    display: flex;
    width: 100%;
    height: 34px;
    overflow: hidden;
    background: hsl(var(--background));
    border: 1px solid hsl(var(--border));
    border-radius: 6px;
  }

  &__clip {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    min-width: 0;
    padding: 0;
    overflow: hidden;
    font-size: 10px;
    color: inherit;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
    background: hsl(var(--primary) / 15%);
    border: 0;
    border-right: 1px solid hsl(var(--border));

    &:hover {
      background: hsl(var(--primary) / 30%);
    }

    &.is-selected {
      background: hsl(var(--primary) / 35%);
    }

    &.is-play {
      color: hsl(var(--primary-foreground));
      background: hsl(var(--primary) / 55%);
    }

    &.is-zero {
      display: none;
    }

    &.is-dragging {
      opacity: 0.45;
    }
  }

  &__playhead {
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: 1;
    width: 2px;
    margin-left: -1px;
    pointer-events: none;
    background: hsl(var(--primary));
    box-shadow: 0 0 6px hsl(var(--primary) / 60%);
  }

  &__option {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    font-size: 12px;
  }

  &__item {
    display: flex;
    gap: 6px;
    align-items: center;
    padding: 4px;
    border: 1px solid hsl(var(--border));
    border-radius: 8px;

    &.is-play {
      border-color: hsl(var(--primary));
    }

    &.is-selected {
      background: hsl(var(--primary) / 8%);
      border-color: hsl(var(--primary) / 55%);
    }
  }

  &__thumb {
    flex: none;
    width: 72px;
    height: 44px;
    object-fit: cover;
    border-radius: 6px;

    &.is-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      color: hsl(var(--muted-foreground));
      background: hsl(var(--accent));
    }
  }

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    overflow: hidden;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      color: hsl(var(--muted-foreground));
      white-space: nowrap;
    }
  }

  &__item-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    margin-top: 2px;
  }

  &__form {
    display: flex;
    flex-direction: column;
    gap: 10px;

    label {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
    }
  }

  &__preview,
  &__compose {
    padding: 8px;
    background: hsl(var(--accent));
    border-radius: 8px;
  }

  &__preview-head {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    min-width: 0;
    margin-bottom: 6px;
  }

  &__player {
    width: 100%;
    max-width: 100%;
    max-height: 320px;
    border-radius: 8px;
  }

  &__muted {
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }

  &__blockers {
    padding-left: 16px;
    margin: 0;
  }
}
</style>
