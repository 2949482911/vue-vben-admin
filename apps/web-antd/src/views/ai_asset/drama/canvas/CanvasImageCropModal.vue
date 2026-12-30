<script lang="ts" setup name="CanvasImageCropModal">
import type { CropPixels, CropSelection } from './imageCrop';

import type { MaterialItem } from '#/api/models/ai_asset';

import { computed, ref } from 'vue';

import { Button, message, Modal } from 'ant-design-vue';

import { aiAssetApi } from '#/api';

import { useAssetUpload } from '../../useAssetUpload';
import { formatApiError, parseApiError } from '../error';
import {
  cropImageToBlob,
  cropPixels,
  imageCropFileName,
  selectionFromPoints,
} from './imageCrop';

interface CanvasImageCropCreated {
  crop: CropPixels;
  fileSize: number;
  height: number;
  material: MaterialItem;
  selection: CropSelection;
  width: number;
}

const props = defineProps<{
  imageUrl: string;
  label?: string;
}>();

const emit = defineEmits<{
  close: [];
  created: [payload: CanvasImageCropCreated];
}>();

const { upload } = useAssetUpload('ai-asset/canvas-crop');
const imageRef = ref<HTMLImageElement>();
const imageReady = ref(false);
const cropping = ref(false);
const error = ref('');
const dragging = ref(false);
const dragStart = ref<{ x: number; y: number }>();
const selection = ref<CropSelection>({
  height: 0.8,
  width: 0.8,
  x: 0.1,
  y: 0.1,
});

const selectionStyle = computed(() => ({
  height: `${selection.value.height * 100}%`,
  left: `${selection.value.x * 100}%`,
  top: `${selection.value.y * 100}%`,
  width: `${selection.value.width * 100}%`,
}));

const pixelInfo = computed(() => {
  const image = imageRef.value;
  if (!imageReady.value || !image) {
    return '';
  }
  try {
    const pixels = cropPixels(
      selection.value,
      image.naturalWidth,
      image.naturalHeight,
    );
    return `${pixels.width} × ${pixels.height}px`;
  } catch {
    return '';
  }
});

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

function resetSelection() {
  selection.value = { height: 0.8, width: 0.8, x: 0.1, y: 0.1 };
  dragStart.value = undefined;
  dragging.value = false;
}

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0 || cropping.value) {
    return;
  }
  event.preventDefault();
  const point = pointFromEvent(event);
  dragStart.value = point;
  dragging.value = true;
  selection.value = selectionFromPoints(point, point);
  (event.currentTarget as HTMLElement | null)?.setPointerCapture(
    event.pointerId,
  );
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value || !dragStart.value) {
    return;
  }
  selection.value = selectionFromPoints(
    dragStart.value,
    pointFromEvent(event),
  );
}

function onPointerUp(event: PointerEvent) {
  if (!dragging.value) {
    return;
  }
  dragging.value = false;
  (event.currentTarget as HTMLElement | null)?.releasePointerCapture?.(
    event.pointerId,
  );
  if (selection.value.width < 0.02 || selection.value.height < 0.02) {
    resetSelection();
  }
  dragStart.value = undefined;
}

async function crop() {
  const image = imageRef.value;
  if (!image || !imageReady.value || cropping.value) {
    return;
  }
  cropping.value = true;
  error.value = '';
  try {
    const pixels = cropPixels(
      selection.value,
      image.naturalWidth,
      image.naturalHeight,
    );
    const result = await cropImageToBlob(image, pixels);
    const name = imageCropFileName(props.label, pixels);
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
      crop: pixels,
      fileSize: result.blob.size,
      height: result.height,
      material,
      selection: { ...selection.value },
      width: result.width,
    });
    emit('close');
  } catch (err) {
    const fallback =
      err instanceof Error ? err.message : '图片裁剪失败，请稍后重试';
    error.value = formatApiError(parseApiError(err)) || fallback;
    message.error(error.value);
  } finally {
    cropping.value = false;
  }
}
</script>

<template>
  <Modal
    :footer="null"
    :mask-closable="!cropping"
    :open="true"
    :title="`图片裁剪${label ? ` · ${label}` : ''}`"
    width="760px"
    @cancel="emit('close')"
  >
    <div class="canvas-image-crop">
      <div class="canvas-image-crop__hint">
        在图片上按住鼠标拖动选择裁剪区域；裁剪结果会作为新 PNG
        素材上传并加入画布。
      </div>
      <div class="canvas-image-crop__stage">
        <div class="canvas-image-crop__canvas">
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
            class="canvas-image-crop__selection"
            :style="selectionStyle"
          ></div>
        </div>
      </div>
      <div v-if="error" class="canvas-image-crop__error">{{ error }}</div>
      <div class="canvas-image-crop__actions">
        <span class="canvas-image-crop__meta">
          {{ imageReady ? '拖动选择裁剪区域' : '图片加载中…' }}
          <template v-if="pixelInfo"> · {{ pixelInfo }}</template>
        </span>
        <span class="canvas-image-crop__spacer"></span>
        <Button :disabled="cropping" size="small" @click="resetSelection">
          重置选区
        </Button>
        <Button :disabled="cropping" @click="emit('close')">取消</Button>
        <Button
          :disabled="!imageReady || !pixelInfo"
          :loading="cropping"
          type="primary"
          @click="crop"
        >
          {{ cropping ? '裁剪并上传中…' : '裁剪并加入画布' }}
        </Button>
      </div>
    </div>
  </Modal>
</template>

<style scoped lang="scss">
.canvas-image-crop {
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

  &__selection {
    position: absolute;
    pointer-events: none;
    background: rgb(22 119 255 / 20%);
    border: 2px solid #4096ff;
    box-shadow: 0 0 0 9999px rgb(0 0 0 / 35%);
  }

  &__error {
    font-size: 12px;
    line-height: 1.5;
    color: #ff7875;
    word-break: break-word;
  }

  &__actions {
    display: flex;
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
