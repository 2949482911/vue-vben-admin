<script lang="ts" setup name="CanvasVideoFrameModal">
import type { MaterialItem } from '#/api/models/ai_asset';

import { ref } from 'vue';

import { Button, message, Modal } from 'ant-design-vue';

import { aiAssetApi } from '#/api';

import { useAssetUpload } from '../../useAssetUpload';
import { formatApiError, parseApiError } from '../error';
import { captureVideoFrame, frameFileName } from './videoFrameCapture';

interface CanvasVideoFrameCreated {
  fileSize: number;
  height: number;
  material: MaterialItem;
  timeSeconds: number;
  width: number;
}

const props = defineProps<{
  label?: string;
  videoUrl: string;
}>();

const emit = defineEmits<{
  close: [];
  created: [payload: CanvasVideoFrameCreated];
}>();

const { upload } = useAssetUpload('ai-asset/canvas-frame');
const videoRef = ref<HTMLVideoElement>();
const capturing = ref(false);
const error = ref('');
const currentTime = ref(0);

function onTimeUpdate() {
  currentTime.value = videoRef.value?.currentTime ?? 0;
}

async function capture() {
  const video = videoRef.value;
  if (!video || capturing.value) {
    return;
  }
  capturing.value = true;
  error.value = '';
  try {
    const frame = await captureVideoFrame(video);
    const name = frameFileName(props.label, frame.timeSeconds);
    const file = new File([frame.blob], name, { type: 'image/png' });
    const url = await upload(file);
    const material = await aiAssetApi.uploadMaterial({
      fileSize: frame.blob.size,
      format: frame.width >= frame.height ? 1 : 2,
      height: frame.height,
      materialType: 'image',
      name,
      storageUrl: url,
      thumbnailUrl: url,
      width: frame.width,
    });
    emit('created', {
      fileSize: frame.blob.size,
      height: frame.height,
      material,
      timeSeconds: frame.timeSeconds,
      width: frame.width,
    });
    emit('close');
  } catch (err) {
    const fallback =
      err instanceof Error ? err.message : '截帧失败，请稍后重试';
    error.value = formatApiError(parseApiError(err)) || fallback;
    message.error(error.value);
  } finally {
    capturing.value = false;
  }
}
</script>

<template>
  <Modal
    :footer="null"
    :mask-closable="!capturing"
    :open="true"
    :title="`视频截帧${label ? ` · ${label}` : ''}`"
    width="720px"
    @cancel="emit('close')"
  >
    <div class="canvas-video-frame">
      <div class="canvas-video-frame__hint">
        播放或拖动到目标画面，再点击“截取当前帧”。截帧会作为 PNG
        图片素材加入画布并保存。
      </div>
      <video
        ref="videoRef"
        class="canvas-video-frame__player"
        crossorigin="anonymous"
        controls
        preload="metadata"
        :src="videoUrl"
        @timeupdate="onTimeUpdate"
      ></video>
      <div v-if="error" class="canvas-video-frame__error">{{ error }}</div>
      <div class="canvas-video-frame__actions">
        <span class="canvas-video-frame__time">
          当前时间 {{ currentTime.toFixed(1) }}s
        </span>
        <span class="canvas-video-frame__spacer"></span>
        <Button :disabled="capturing" @click="emit('close')">取消</Button>
        <Button :loading="capturing" type="primary" @click="capture">
          {{ capturing ? '截取并上传中…' : '截取当前帧' }}
        </Button>
      </div>
    </div>
  </Modal>
</template>

<style scoped lang="scss">
.canvas-video-frame {
  display: flex;
  flex-direction: column;
  gap: 10px;

  &__hint {
    font-size: 12px;
    line-height: 1.6;
    color: hsl(var(--muted-foreground));
  }

  &__player {
    width: 100%;
    max-height: 60vh;
    background: #000;
    border-radius: 8px;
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

  &__time {
    font-size: 12px;
    color: hsl(var(--muted-foreground));
  }

  &__spacer {
    flex: 1;
  }
}
</style>
