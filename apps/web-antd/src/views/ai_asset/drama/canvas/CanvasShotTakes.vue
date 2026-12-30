<script lang="ts" setup name="CanvasShotTakes">
import type { CanvasShotTake } from '#/api/models/ai_asset_canvas';

import { computed } from 'vue';

import { Button, Tag } from 'ant-design-vue';

import { shotTakeId } from './useCanvasShotMedia';

const props = defineProps<{
  kind: 'keyframe' | 'segment-video';
  selectedUrl?: null | string;
  selectingTakeId?: string;
  takes?: CanvasShotTake[];
}>();

const emit = defineEmits<{ select: [take: CanvasShotTake] }>();

const label = computed(() =>
  props.kind === 'keyframe' ? '关键帧 take' : '本段视频 take',
);

function takeId(take: CanvasShotTake) {
  return shotTakeId(take);
}

function isFailed(take: CanvasShotTake) {
  return Boolean(take.errorMsg) || take.takeStatus === 5 || take.status === 5;
}

function isVideoUrl(url?: string) {
  return /\.(mp4|webm|mov|m3u8)(\?|#|$)/i.test(url ?? '');
}

function hasImagePreview(take: CanvasShotTake) {
  if (props.kind === 'segment-video') {
    // 后端在没有真实缩略图时会把视频 URL 回填到 thumbnailUrl；
    // 这时不能用 <img>，否则会显示破图图标。
    return Boolean(
      take.thumbnailUrl &&
        take.thumbnailUrl !== take.url &&
        !isVideoUrl(take.thumbnailUrl),
    );
  }
  return Boolean(take.thumbnailUrl || take.url);
}

function hasVideoPreview(take: CanvasShotTake) {
  return Boolean(
    props.kind === 'segment-video' && (take.url || take.thumbnailUrl),
  );
}

function previewSrc(take: CanvasShotTake) {
  return take.thumbnailUrl || take.url || '';
}

function isSelected(take: CanvasShotTake) {
  if (take.isSelected) {
    return true;
  }
  const url = take.url || take.thumbnailUrl || '';
  return Boolean(url && props.selectedUrl && url === props.selectedUrl);
}

function canSelect(take: CanvasShotTake) {
  return Boolean(takeId(take)) && Boolean(take.url) && !isFailed(take);
}

// 方舟真人素材隐私审核拒绝：原始错误之外给出可执行的下一步
const REAL_PERSON_BLOCK_RE =
  /InputImageSensitiveContentDetected|PrivacyInformation|SensitiveContent|真人.*(?:审核|检测|隐私)/i;

function isRealPersonBlocked(take: CanvasShotTake) {
  return REAL_PERSON_BLOCK_RE.test(take.errorMsg ?? '');
}
</script>

<template>
  <div v-if="takes?.length" class="canvas-shot-takes">
    <div class="canvas-shot-takes__title">
      {{ label }} · 选用即审核通过（一次操作）
    </div>
    <div class="canvas-shot-takes__list">
      <div
        v-for="(take, index) in takes"
        :key="String(takeId(take) ?? index)"
        class="canvas-shot-takes__item"
      >
        <img
          v-if="hasImagePreview(take)"
          :src="previewSrc(take)"
          alt=""
          class="canvas-shot-takes__thumb"
        />
        <video
          v-else-if="hasVideoPreview(take)"
          :src="previewSrc(take)"
          class="canvas-shot-takes__thumb"
          muted
          playsinline
          preload="metadata"
        ></video>
        <div v-else class="canvas-shot-takes__placeholder">无预览</div>
        <div class="canvas-shot-takes__meta">
          <span>take {{ index + 1 }}</span>
          <Tag v-if="isSelected(take)" :bordered="false" color="success">
            已选用
          </Tag>
        </div>
        <div
          v-if="take.errorMsg"
          class="canvas-shot-takes__error"
          :title="take.errorMsg"
        >
          <span class="canvas-shot-takes__error-label">供应商错误</span>
          {{ take.errorMsg }}
        </div>
        <div v-else-if="isFailed(take)" class="canvas-shot-takes__error">
          生成失败（供应商未返回错误详情）
        </div>
        <div v-if="isRealPersonBlocked(take)" class="canvas-shot-takes__guide">
          请切换非真人画风并重出关键帧后重试
        </div>
        <Button
          v-else
          :disabled="
            !canSelect(take) || Boolean(selectingTakeId) || isSelected(take)
          "
          :loading="selectingTakeId === String(takeId(take))"
          size="small"
          title="将标记为通过并选用（一次操作）"
          @click.stop="emit('select', take)"
        >
          通过并选用
        </Button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.canvas-shot-takes {
  margin: 4px 0;
  font-size: 11px;

  &__title {
    margin-bottom: 4px;
    color: hsl(var(--muted-foreground));
  }

  &__list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__item {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 96px;
    padding: 4px;
    background: hsl(var(--card));
    border: 1px solid hsl(var(--border));
    border-radius: 6px;
  }

  &__thumb,
  &__placeholder {
    width: 100%;
    height: 54px;
    object-fit: cover;
    border-radius: 4px;
  }

  &__placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    color: hsl(var(--muted-foreground));
    background: hsl(var(--accent));
  }

  &__meta {
    display: flex;
    gap: 4px;
    align-items: center;
    justify-content: space-between;
    color: hsl(var(--muted-foreground));
  }

  &__error {
    display: -webkit-box;
    overflow: hidden;
    -webkit-line-clamp: 6;
    font-size: 10px;
    color: hsl(var(--destructive));
    word-break: break-all;
    -webkit-box-orient: vertical;
  }

  &__error-label {
    display: block;
    font-weight: 600;
  }

  &__guide {
    padding: 3px 4px;
    font-size: 10px;
    line-height: 1.4;
    color: hsl(var(--destructive));
    background: hsl(var(--accent));
    border: 1px solid hsl(var(--border));
    border-radius: 4px;
  }
}
</style>
