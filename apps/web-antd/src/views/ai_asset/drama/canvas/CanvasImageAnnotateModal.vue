<script lang="ts" setup name="CanvasImageAnnotateModal">
import type { ImageRect } from './imageAnnotate';

import type { MaterialItem } from '#/api/models/ai_asset';

import { computed, ref } from 'vue';

import { Button, message, Modal } from 'ant-design-vue';

import { aiAssetApi } from '#/api';

import { useAssetUpload } from '../../useAssetUpload';
import { formatApiError, parseApiError } from '../error';
import {
  annotateImageToBlob,
  annotationFileName,
  isMeaningfulRect,
  rectFromPoints,
} from './imageAnnotate';

interface CanvasImageAnnotated {
  fileSize: number;
  height: number;
  material: MaterialItem;
  rects: ImageRect[];
  width: number;
}

const props = defineProps<{
  imageUrl: string;
  label?: string;
}>();

const emit = defineEmits<{
  close: [];
  created: [payload: CanvasImageAnnotated];
}>();

const { upload } = useAssetUpload('ai-asset/canvas-annotate');
const imageRef = ref<HTMLImageElement>();
const imageReady = ref(false);
const annotating = ref(false);
const error = ref('');
const drafting = ref(false);
const dragStart = ref<{ x: number; y: number }>();
const draftRect = ref<ImageRect>();
const rects = ref<ImageRect[]>([]);

const visibleRects = computed(() => {
  const draft = draftRect.value;
  if (!draft) {
    return rects.value;
  }
  return [...rects.value, draft];
});

const boxCount = computed(() => rects.value.length);

function onImageLoad() {
  imageReady.value = true;
}

function pointFromEvent(event: PointerEvent) {
  const image = imageRef.value;
  if (!image) {
    return { x: 0, y: 0 };
  }
  const rect = image.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0, y: 0 };
  }
  return {
    x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
  };
}

function boxStyle(rect: ImageRect) {
  return {
    height: `${rect.height * 100}%`,
    left: `${rect.x * 100}%`,
    top: `${rect.y * 100}%`,
    width: `${rect.width * 100}%`,
  };
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || annotating.value) {
    return;
  }
  event.preventDefault();
  const point = pointFromEvent(event);
  dragStart.value = point;
  drafting.value = true;
  draftRect.value = rectFromPoints(point, point);
  (event.currentTarget as HTMLElement | null)?.setPointerCapture(
    event.pointerId,
  );
}

function onPointerMove(event: PointerEvent) {
  if (!drafting.value || !dragStart.value) {
    return;
  }
  draftRect.value = rectFromPoints(dragStart.value, pointFromEvent(event));
}

function onPointerUp(event: PointerEvent) {
  if (!drafting.value) {
    return;
  }
  drafting.value = false;
  const draft = draftRect.value;
  if (draft && isMeaningfulRect(draft)) {
    rects.value = [...rects.value, draft];
  }
  draftRect.value = undefined;
  dragStart.value = undefined;
  (event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(
    event.pointerId,
  );
}

function undoLast() {
  rects.value = rects.value.slice(0, -1);
}

function clearAll() {
  rects.value = [];
}

async function annotate() {
  const image = imageRef.value;
  if (!image || !imageReady.value || !rects.value.length || annotating.value) {
    return;
  }
  annotating.value = true;
  error.value = '';
  try {
    const result = await annotateImageToBlob(image, rects.value);
    const name = annotationFileName(props.label, rects.value.length);
    const file = new File([result.blob], name, { type: 'image/png' });
    const url = await upload(file);
    const material = await aiAssetApi.uploadMaterial({
      fileSize: result.blob.size,
      format: result.width >= result.height ? 1 : 2,
      height: result.height,
      materialType: 'image',
      name,
      storageUrl: url,
      thumbnailUrl: url,
      width: result.width,
    });
    emit('created', {
      fileSize: result.blob.size,
      height: result.height,
      material,
      rects: rects.value.map((rect) => ({ ...rect })),
      width: result.width,
    });
    emit('close');
  } catch (err) {
    const fallback =
      err instanceof Error ? err.message : '图片标注失败，请稍后重试';
    error.value = formatApiError(parseApiError(err)) || fallback;
    message.error(error.value);
  } finally {
    annotating.value = false;
  }
}
</script>

<template>
  <Modal
    :footer="null"
    :mask-closable="!annotating"
    :open="true"
    :title="`图片标注${label ? ` · ${label}` : ''}`"
    width="760px"
    @cancel="emit('close')"
  >
    <div class="canvas-image-annotate">
      <div class="canvas-image-annotate__hint">
        在图片上按住鼠标拖动，画出红色矩形标注框；可连续画多个框，再导出为新
        PNG 素材加入画布。
      </div>
      <div class="canvas-image-annotate__stage">
        <div class="canvas-image-annotate__canvas">
          <img
            ref="imageRef"
            :src="imageUrl"
            alt=""
            crossorigin="anonymous"
            draggable="false"
            @load="onImageLoad"
            @pointercancel="onPointerUp"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
          />
          <div
            v-for="(rect, index) in visibleRects"
            :key="`${index}-${rect.x}-${rect.y}`"
            class="canvas-image-annotate__box"
            :class="{ 'is-draft': draftRect && index === visibleRects.length - 1 }"
            :style="boxStyle(rect)"
          ></div>
        </div>
      </div>
      <div v-if="error" class="canvas-image-annotate__error">{{ error }}</div>
      <div class="canvas-image-annotate__actions">
        <span class="canvas-image-annotate__meta">
          {{ imageReady ? `标注框 ${boxCount} 个` : '图片加载中…' }}
        </span>
        <span class="canvas-image-annotate__spacer"></span>
        <Button
          :disabled="!rects.length || annotating"
          size="small"
          @click="undoLast"
        >
          撤销上一个
        </Button>
        <Button :disabled="!rects.length || annotating" size="small" @click="clearAll">
          清空
        </Button>
        <Button :disabled="annotating" @click="emit('close')">取消</Button>
        <Button
          :disabled="!imageReady || !rects.length"
          :loading="annotating"
          type="primary"
          @click="annotate"
        >
          {{ annotating ? '标注并上传中…' : '标注并加入画布' }}
        </Button>
      </div>
    </div>
  </Modal>
</template>

<style scoped lang="scss">
.canvas-image-annotate {
  display: flex;
  flex-direction: column;
  gap: 10px;

  &__hint {
    font-size: 12px;
    line-height: 1.6;
    color: hsl(var(--muted-foreground));
  }

  &__stage {
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    user-select: none;
    background: hsl(var(--accent));
    border-radius: 8px;
    touch-action: none;
  }

  &__canvas {
    position: relative;
    display: inline-block;
    max-width: 100%;
    overflow: hidden;
    line-height: 0;

    img {
      display: block;
      width: auto;
      max-width: 100%;
      max-height: 58vh;
      height: auto;
      pointer-events: auto;
      cursor: crosshair;
    }
  }

  &__box {
    position: absolute;
    pointer-events: none;
    background: rgb(255 77 79 / 16%);
    border: 2px solid #ff4d4f;

    &.is-draft {
      background: transparent;
      border-style: dashed;
    }
  }

  &__error {
    font-size: 12px;
    line-height: 1.5;
    color: #ff7875;
    word-break: break-word;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  &__meta {
    font-size: 12px;
    color: hsl(var(--muted-foreground));
  }

  &__spacer {
    flex: 1;
  }
}
</style>
