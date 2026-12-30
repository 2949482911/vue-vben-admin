<script lang="ts" setup name="CanvasShotMediaModal">
import type { CanvasNodeStyleOverride } from './canvasNodeStyle';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { Alert, message, Modal, Switch, Tag } from 'ant-design-vue';

import { aiAssetApi } from '#/api';
import { aiAssetCanvasApi } from '#/api/core/ai_asset_canvas';

import { formatApiError, parseApiError } from '../error';
import { normalizedShotCode, useCanvasShotMedia } from './useCanvasShotMedia';

const props = defineProps<{
  canvasId?: string;
  nodeLabel: string;
  /** 项目画风为真人/写实：Seedance 会被供应商隐私审核拒绝 */
  realPersonStyle?: boolean;
  shotId: string;
  /** 分镜节点级风格覆盖（缺失=跟随项目全局） */
  styleOverride?: CanvasNodeStyleOverride | null;
  type: 'keyframe' | 'segment-video' | 'video';
  /** 画布级视频模型；由 CanvasSurface 顶部工具栏统一选择 */
  videoModelId?: number | string;
  videoModelLabel?: string;
}>();

const emit = defineEmits<{ close: [] }>();

const media = useCanvasShotMedia();
const loading = ref(false);
const error = ref('');
const chainNextFirstFrame = ref(true);
type TailFrameSource = 'next-first-frame' | 'none' | 'unknown';
const tailFrameLoading = ref(false);
const tailFrameSource = ref<TailFrameSource>('unknown');
let tailFrameSeq = 0;

const state = computed(() => media.shotState(props.canvasId, props.shotId));
const status = computed(() => state.value?.status);
const needStoryboardConfirm = computed(
  () => status.value?.storyboardConfirmed === false,
);
const isVideoGenerate = computed(() => props.type !== 'keyframe');

// status.blockers 是全量语义（同时包含关键帧/视频两类门禁），必须按当前动作过滤：
// 关键帧弹窗不能展示“不能单镜出视频”，视频弹窗把 segment_mode 当平台提示而非硬阻断。
const SEGMENT_MODE_CODE = 'segmentmode';
const KEYFRAME_EXCLUDED_CODES = new Set([
  'keyframemissing',
  'keyframenotapproved',
  SEGMENT_MODE_CODE,
]);
const KEYFRAME_BLOCKING_CODES = new Set(['assetunlocked']);
const VIDEO_BLOCKING_CODES = new Set([
  'assetstale',
  'assetunlocked',
  'keyframemissing',
  'keyframenotapproved',
]);

function blockerCode(blocker: {
  action?: null | string;
  code?: null | string;
}) {
  return normalizedShotCode(blocker.code ?? blocker.action);
}

const relevantBlockers = computed(() => {
  const blockers = status.value?.blockers ?? [];
  return props.type === 'keyframe'
    ? blockers.filter(
        (blocker) => !KEYFRAME_EXCLUDED_CODES.has(blockerCode(blocker)),
      )
    : blockers.filter((blocker) => blockerCode(blocker) !== SEGMENT_MODE_CODE);
});

const blockingReasons = computed(() => {
  const codes =
    props.type === 'keyframe' ? KEYFRAME_BLOCKING_CODES : VIDEO_BLOCKING_CODES;
  return (status.value?.blockers ?? []).filter((blocker) =>
    codes.has(blockerCode(blocker)),
  );
});
const segmentModeHint = computed(() => {
  if (props.type === 'keyframe') {
    return '';
  }
  const blocker = (status.value?.blockers ?? []).find(
    (item) => blockerCode(item) === SEGMENT_MODE_CODE,
  );
  return blocker?.message || '本段按整段生成';
});
const submitBlockedHint = computed(() =>
  blockingReasons.value.length > 0
    ? `存在阻断：${blockingReasons.value.map((blocker) => blocker.message).join('；')}`
    : '',
);
const hasVideoModel = computed(
  () =>
    props.videoModelId !== undefined &&
    props.videoModelId !== null &&
    props.videoModelId !== '',
);
const videoModelText = computed(
  () =>
    props.videoModelLabel ||
    (hasVideoModel.value ? String(props.videoModelId) : ''),
);
const modelIsSeedance = computed(() =>
  /seedance/i.test(`${props.videoModelLabel ?? ''}`),
);
const showSeedanceWarning = computed(
  () =>
    isVideoGenerate.value &&
    props.realPersonStyle === true &&
    modelIsSeedance.value,
);
/** 上次生成失败原因来自 take 的供应商原始错误，重开弹窗/切换模型不丢 */
const currentTakes = computed(() => {
  if (props.type === 'keyframe') {
    return status.value?.keyframeTakes ?? [];
  }
  if (props.type === 'segment-video') {
    return status.value?.segmentTakes ?? [];
  }
  return status.value?.videoTakes ?? [];
});
const lastTakeFailure = computed(
  () => currentTakes.value.find((take) => take.errorMsg)?.errorMsg ?? '',
);
// 方舟真人素材隐私审核拒绝：引导切画风/重出关键帧，而不是只报“生成失败”
const REAL_PERSON_BLOCK_RE =
  /InputImageSensitiveContentDetected|PrivacyInformation|SensitiveContent|真人.*(?:审核|检测|隐私)/i;
const showRealPersonGuide = computed(() =>
  REAL_PERSON_BLOCK_RE.test(`${error.value} ${lastTakeFailure.value}`),
);
const canSubmit = computed(
  () =>
    Boolean(props.canvasId) &&
    !loading.value &&
    (!isVideoGenerate.value || hasVideoModel.value) &&
    blockingReasons.value.length === 0,
);
const tailFrameLabel = computed(() => {
  if (tailFrameLoading.value) {
    return '读取中…';
  }
  if (tailFrameSource.value === 'next-first-frame') {
    return '下一镜首帧';
  }
  if (tailFrameSource.value === 'none') {
    return '无';
  }
  return '未知';
});
const actionLabel = computed(() => {
  if (props.type === 'keyframe') {
    const hasKeyframe = Boolean(
      status.value?.keyframeUrl || status.value?.keyframeThumbnailUrl,
    );
    return hasKeyframe ? '重出关键帧' : '生成关键帧';
  }
  return props.type === 'segment-video' ? '生成本段视频' : '生成视频';
});
const segmentShotCount = computed(() => status.value?.segmentShotCount ?? 0);

/** 预计尾帧来源：只按段列表与下一段首镜状态推算，无法确认时显示未知 */
async function loadTailFrameSource() {
  const seq = ++tailFrameSeq;
  if (props.type !== 'segment-video' || !props.canvasId) {
    tailFrameLoading.value = false;
    tailFrameSource.value = 'unknown';
    return;
  }
  const episodeId = status.value?.episodeId;
  const segmentId = status.value?.segmentId;
  if (!episodeId) {
    tailFrameLoading.value = false;
    tailFrameSource.value = 'unknown';
    return;
  }
  tailFrameLoading.value = true;
  tailFrameSource.value = 'unknown';
  try {
    const segments = await aiAssetApi.fetchEpisodeSegments(episodeId, true);
    if (seq !== tailFrameSeq) {
      return;
    }
    const current = segmentId
      ? segments.find((item) => String(item.id) === String(segmentId))
      : segments.find(
          (item) => Number(item.seq) === Number(status.value?.segmentSeq),
        );
    if (!current) {
      tailFrameSource.value = 'unknown';
      return;
    }
    const next = segments.find(
      (item) => Number(item.seq) === Number(current.seq) + 1,
    );
    if (!next) {
      tailFrameSource.value = 'none';
      return;
    }
    let undetermined = false;
    for (const nextShotId of next.shotIds ?? []) {
      try {
        const nextStatus = await aiAssetCanvasApi.fetchCanvasShotStatus(
          props.canvasId,
          nextShotId,
        );
        if (seq !== tailFrameSeq) {
          return;
        }
        if (nextStatus.keyframeUrl || nextStatus.keyframeThumbnailUrl) {
          tailFrameSource.value = 'next-first-frame';
          return;
        }
      } catch {
        if (seq !== tailFrameSeq) {
          return;
        }
        undetermined = true;
      }
    }
    if (next.firstFrameUrl || next.firstFrameThumbnailUrl) {
      tailFrameSource.value = 'next-first-frame';
      return;
    }
    tailFrameSource.value =
      undetermined || next.firstFrameMaterialId ? 'unknown' : 'none';
  } catch {
    if (seq === tailFrameSeq) {
      tailFrameSource.value = 'unknown';
    }
  } finally {
    if (seq === tailFrameSeq) {
      tailFrameLoading.value = false;
    }
  }
}

watch(
  [
    () => props.type,
    () => props.canvasId,
    () => status.value?.episodeId,
    () => status.value?.segmentId,
  ],
  () => {
    void loadTailFrameSource();
  },
  { immediate: true },
);

onMounted(() => {
  media.ensureStatus(props.canvasId, props.shotId);
});

onBeforeUnmount(() => {
  tailFrameSeq += 1;
});

async function submit() {
  if (!canSubmit.value || !props.canvasId) {
    return;
  }
  if (isVideoGenerate.value && !hasVideoModel.value) {
    error.value = '画布未设置视频模型，无法提交；请先在画布顶部选择视频模型';
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const generationParams: Record<string, unknown> = {};
    if (props.type === 'segment-video') {
      generationParams.chainNextFirstFrame = chainNextFirstFrame.value;
    }
    if (props.styleOverride && props.styleOverride.mode !== 'inherit') {
      generationParams.styleOverride = props.styleOverride;
    }
    await media.triggerGenerate(props.canvasId, props.shotId, props.type, {
      confirmStoryboard: needStoryboardConfirm.value ? true : undefined,
      modelId: isVideoGenerate.value ? props.videoModelId : undefined,
      params:
        Object.keys(generationParams).length > 0
          ? generationParams
          : undefined,
      takeCount: 1,
    });
    message.success(`${actionLabel.value}已提交，真实生成中；可在节点查看进度`);
    emit('close');
  } catch (error_) {
    const info = parseApiError(error_);
    error.value =
      info.notReady || /static resource|接口未就绪/i.test(info.message)
        ? '接口未就绪'
        : formatApiError(info);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <Modal
    :confirm-loading="loading"
    :mask-closable="!loading"
    :ok-button-props="{
      disabled: !canSubmit,
      title: submitBlockedHint || undefined,
    }"
    :ok-text="actionLabel"
    :open="true"
    cancel-text="取消"
    :title="`${actionLabel}（真实计费）`"
    width="520px"
    @cancel="emit('close')"
    @ok="submit"
  >
    <Alert message="将真实调用模型并计费" show-icon type="warning">
      <template #description>
        <template v-if="type === 'segment-video'">
          将生成本段视频（本段 {{ segmentShotCount || '—' }} 镜），takeCount
          1，真实计费；不生成其他段落。
        </template>
        <template v-else>
          本次只为分镜「{{ nodeLabel }}」生成 1 个
          take，不批量、不生成其他镜头。
        </template>
      </template>
    </Alert>

    <div class="canvas-shot-media__meta">
      <span>分镜</span>
      <b>#{{ shotId }}</b>
      <Tag :bordered="false">takeCount 1</Tag>
      <Tag :bordered="false">
        关键帧状态 {{ status?.keyframeStatus ?? '—' }}
      </Tag>
    </div>

    <div v-if="isVideoGenerate" class="canvas-shot-media__model">
      <span>视频模型</span>
      <b v-if="hasVideoModel">{{ videoModelText }}</b>
      <Tag v-if="hasVideoModel" :bordered="false">画布设置</Tag>
      <span v-else class="canvas-shot-media__hint is-error">
        画布未设置视频模型，无法提交；请先在画布顶部选择
      </span>
    </div>

    <Alert
      v-if="showSeedanceWarning"
      message="Seedance 不支持真人写实关键帧"
      show-icon
      type="warning"
    >
      <template #description>
        当前项目画风为真人/live-action，请切换非真人画风（如
        cg-3d、动漫）后重试；否则提交会被供应商以
        InputImageSensitiveContentDetected.PrivacyInformation 拒绝（take
        不计费）。
      </template>
    </Alert>

    <div v-if="type === 'segment-video'" class="canvas-shot-media__chain">
      <div class="canvas-shot-media__chain-row">
        <span>首尾帧衔接</span>
        <Switch v-model:checked="chainNextFirstFrame" size="small" />
      </div>
      <div class="canvas-shot-media__hint">尾帧：{{ tailFrameLabel }}</div>
      <div class="canvas-shot-media__hint">
        关闭后不使用下一段首帧作为尾帧。
      </div>
    </div>

    <div v-if="needStoryboardConfirm" class="canvas-shot-media__hint">
      本集分镜未确认；本次提交会自动携带 confirmStoryboard=true。
    </div>
    <div
      v-else-if="status?.storyboardConfirmed"
      class="canvas-shot-media__hint"
    >
      本集分镜已确认，不会重复确认。
    </div>

    <div v-if="segmentModeHint" class="canvas-shot-media__hint">
      {{ segmentModeHint }}
    </div>

    <Alert
      v-if="relevantBlockers.length"
      message="当前存在阻断项"
      show-icon
      type="error"
    >
      <template #description>
        <ul class="canvas-shot-media__blockers">
          <li v-for="(blocker, index) in relevantBlockers" :key="index">
            {{ blocker.message }}
            <template v-if="blocker.action">（{{ blocker.action }}）</template>
          </li>
        </ul>
      </template>
    </Alert>

    <div v-if="submitBlockedHint" class="canvas-shot-media__hint is-error">
      {{ submitBlockedHint }}
    </div>

    <Alert
      v-if="lastTakeFailure && !error"
      :message="`上次生成失败：${lastTakeFailure}`"
      show-icon
      type="error"
    >
      <template #description>
        供应商原始错误已保留；切换视频模型不会清除该记录，重试前请先处理原因。
      </template>
    </Alert>
    <Alert v-if="error" :message="error" show-icon type="error" />
    <div v-if="showRealPersonGuide" class="canvas-shot-media__hint is-error">
      真人素材被供应商拒绝：请切换非真人画风并重出关键帧后重试。
    </div>
    <div v-if="loading" class="canvas-shot-media__hint">提交中，请勿关闭…</div>
  </Modal>
</template>

<style scoped lang="scss">
.canvas-shot-media__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 10px 0;
  font-size: 12px;
  color: hsl(var(--muted-foreground));

  b {
    color: hsl(var(--foreground));
  }
}

.canvas-shot-media__chain {
  padding: 8px 10px;
  margin: 10px 0;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.canvas-shot-media__chain-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: hsl(var(--foreground));
}

.canvas-shot-media__hint {
  margin-top: 4px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.canvas-shot-media__hint.is-error {
  color: hsl(var(--destructive));
}

.canvas-shot-media__model {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  margin: 10px 0;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.canvas-shot-media__blockers {
  padding-left: 16px;
  margin: 0;
  font-size: 12px;
}
</style>
