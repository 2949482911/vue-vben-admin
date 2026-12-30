<script lang="ts" setup name="SeedanceEpisodeDirector">
/**
 * Seedance 整集直出：一次生成整集多镜头，不走 Wan 的逐段首尾帧拼接。
 * 页面先编译并展示最终 Prompt / 参考费用，用户确认后才真正提交（避免盲跑扣费）。
 */
import type { EpisodeComposeStatus } from '#/api/models/ai_asset';
import type {
  SeedanceEpisodePreview,
  SeedanceEpisodeStatus,
} from '#/api/models/ai_asset_seedance';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import {
  Alert,
  Button,
  Card,
  Input,
  message,
  Modal,
  Radio,
  Spin,
  Tag,
} from 'ant-design-vue';

import { aiAssetApi } from '#/api';

import { formatApiError, parseApiError } from '../error';

const props = defineProps<{
  episodeId?: number | string;
}>();

const resolution = ref<'720p' | '1080p'>('1080p');
const status = ref<SeedanceEpisodeStatus>();
const preview = ref<SeedanceEpisodePreview>();
const modalOpen = ref(false);
const previewLoading = ref(false);
const generating = ref(false);
const loadingStatus = ref(false);
const error = ref('');
const composeLoading = ref(false);
const composeError = ref('');
const composeInProgress = ref(false);
const finalUrl = ref('');
const segmentPreviews = ref<SeedanceEpisodePreview[]>([]);
const segmentPreviewOpen = ref(false);
const segmentPreviewLoading = ref(false);
const segmentPreviewError = ref('');

let statusTimer: ReturnType<typeof setInterval> | undefined;
let composeTimer: ReturnType<typeof setInterval> | undefined;
let statusBusy = false;

const stage = computed(() => status.value?.stage ?? 'idle');
const costText = computed(() =>
  preview.value
    ? `¥${Number(preview.value.estimatedCostYuan).toFixed(2)}`
    : resolution.value === '1080p'
      ? '约 ¥112.20 / 30 秒'
      : '约 ¥45.30 / 30 秒',
);

function stopStatusPolling() {
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = undefined;
  }
}

function stopComposePolling() {
  if (composeTimer) {
    clearInterval(composeTimer);
    composeTimer = undefined;
  }
}

function errorText(value: unknown) {
  return formatApiError(parseApiError(value));
}

function applyStatus(next: SeedanceEpisodeStatus) {
  status.value = next;
  if (next.stage === 'generating') {
    error.value = '';
    startStatusPolling();
  } else {
    stopStatusPolling();
  }
  if (next.stage === 'ready') {
    // 新的整集视频选中后 needsCompose=true；此时不能展示旧 Wan 成片。
    finalUrl.value = next.needsCompose ? '' : (next.finalUrl ?? finalUrl.value);
    if (!next.needsCompose && next.composeStatus === 2) {
      finalUrl.value = next.finalUrl ?? '';
      composeInProgress.value = false;
      stopComposePolling();
    }
  }
  if (next.stage === 'failed') {
    error.value = next.errorMsg || '整集视频生成失败';
  }
}

async function refreshStatus(showError = false) {
  if (!props.episodeId || statusBusy) {
    return;
  }
  statusBusy = true;
  loadingStatus.value = true;
  try {
    const next = await aiAssetApi.fetchSeedanceEpisodeStatus(props.episodeId);
    applyStatus(next);
    if (showError) {
      error.value = '';
    }
  } catch (e) {
    if (showError || !status.value) {
      error.value = errorText(e);
    }
  } finally {
    statusBusy = false;
    loadingStatus.value = false;
  }
}

function startStatusPolling() {
  if (statusTimer) {
    return;
  }
  statusTimer = setInterval(() => void refreshStatus(), 5000);
}

function openPreview() {
  if (!props.episodeId) {
    return;
  }
  error.value = '';
  composeError.value = '';
  preview.value = undefined;
  modalOpen.value = true;
  void loadPreview();
}

async function loadPreview() {
  if (!props.episodeId) {
    return;
  }
  previewLoading.value = true;
  error.value = '';
  try {
    preview.value = await aiAssetApi.previewSeedanceEpisode({
      episodeId: props.episodeId,
      resolution: resolution.value,
    });
  } catch (e) {
    error.value = errorText(e);
  } finally {
    previewLoading.value = false;
  }
}

async function openSegmentPreview() {
  if (!props.episodeId) {
    return;
  }
  segmentPreviewOpen.value = true;
  segmentPreviewLoading.value = true;
  segmentPreviewError.value = '';
  segmentPreviews.value = [];
  try {
    segmentPreviews.value = await aiAssetApi.previewSeedanceSegments({
      episodeId: props.episodeId,
      resolution: resolution.value,
    });
  } catch (e) {
    segmentPreviewError.value = errorText(e);
  } finally {
    segmentPreviewLoading.value = false;
  }
}

async function confirmGenerate() {
  if (!props.episodeId || !preview.value || generating.value) {
    return;
  }
  generating.value = true;
  error.value = '';
  try {
    const next = await aiAssetApi.generateSeedanceEpisode({
      episodeId: props.episodeId,
      previewId: preview.value.previewId,
    });
    modalOpen.value = false;
    preview.value = undefined;
    composeInProgress.value = false;
    finalUrl.value = '';
    applyStatus(next);
    message.success(
      next.stage === 'ready' ? 'Seedance 整集视频已生成' : '已提交 Seedance 整集生成',
    );
  } catch (e) {
    error.value = errorText(e);
    message.error(error.value);
  } finally {
    generating.value = false;
  }
}

async function pollCompose() {
  if (!props.episodeId) {
    return;
  }
  try {
    const result: EpisodeComposeStatus =
      await aiAssetApi.fetchEpisodeComposeStatus(props.episodeId);
    if (result.status === 2) {
      finalUrl.value = result.finalUrl ?? '';
      composeInProgress.value = false;
      composeLoading.value = false;
      stopComposePolling();
      message.success('成片已生成');
    } else if (result.status === 3) {
      composeError.value = result.errorMsg || '成片合成失败';
      composeInProgress.value = false;
      composeLoading.value = false;
      stopComposePolling();
    }
  } catch (e) {
    composeError.value = errorText(e);
    composeInProgress.value = false;
    composeLoading.value = false;
    stopComposePolling();
  }
}

function startComposePolling() {
  if (composeTimer) {
    return;
  }
  composeTimer = setInterval(() => void pollCompose(), 3000);
}

async function runCompose() {
  if (!props.episodeId || composeLoading.value || composeInProgress.value) {
    return;
  }
  composeLoading.value = true;
  composeError.value = '';
  finalUrl.value = '';
  try {
    const result = await aiAssetApi.composeEpisode({
      // 单段 30 秒整集内部跨 4 镜，现有字幕时间轴按段均分会卡在错误镜头；
      // 先保留 Seedance 原生对白与声音，不烧录错位字幕。
      burnSubtitles: false,
      episodeId: props.episodeId,
    });
    if (result?.status === 2) {
      finalUrl.value = result.finalUrl ?? '';
      composeInProgress.value = false;
      message.success('成片已生成');
    } else if (result?.status === 3) {
      composeError.value = result.errorMsg || '成片合成失败';
      composeInProgress.value = false;
    } else {
      composeInProgress.value = true;
      message.success('已提交成片合成，正在等待完成');
      startComposePolling();
    }
  } catch (e) {
    composeError.value = errorText(e);
    composeInProgress.value = false;
  } finally {
    composeLoading.value = false;
  }
}

function openVideo(url?: string) {
  if (url) {
    window.open(url, '_blank', 'noopener');
  }
}

function reset() {
  stopStatusPolling();
  stopComposePolling();
  status.value = undefined;
  preview.value = undefined;
  modalOpen.value = false;
  generating.value = false;
  previewLoading.value = false;
  composeLoading.value = false;
  composeInProgress.value = false;
  finalUrl.value = '';
  error.value = '';
  composeError.value = '';
}

watch(
  () => String(props.episodeId ?? ''),
  () => {
    reset();
    if (props.episodeId) {
      void refreshStatus(true);
    }
  },
);

onMounted(() => {
  if (props.episodeId) {
    void refreshStatus(true);
  }
});

onBeforeUnmount(() => {
  stopStatusPolling();
  stopComposePolling();
});
</script>

<template>
  <Card v-if="episodeId" class="seedance-director" :body-style="{ padding: '14px' }">
    <div class="seedance-director__head">
      <div class="seedance-director__copy">
        <div class="seedance-director__title">
          Seedance 整集直出
          <Tag :bordered="false" color="blue">一次生成多镜头</Tag>
          <Tag v-if="status?.modelName" :bordered="false">
            {{ status.modelName }}
          </Tag>
        </div>
        <div class="seedance-director__hint">
          不再把每个分镜独立生成后拼接：整集用 Seedance 单次生成多镜头，保留原生中文对白与环境声。
          真人写实画风下 Seedance 不允许直接上传真人参考图/视频，因此本入口走纯文生视频。
        </div>
      </div>
      <div class="seedance-director__controls">
        <Radio.Group
          v-if="stage === 'idle' || stage === 'failed'"
          v-model:value="resolution"
          button-style="solid"
          size="small"
        >
          <Radio.Button value="1080p">1080p</Radio.Button>
          <Radio.Button value="720p">720p</Radio.Button>
        </Radio.Group>
        <Button
          v-if="stage === 'idle' || stage === 'failed'"
          :loading="previewLoading"
          type="primary"
          @click="openPreview"
        >
          预览 Prompt 与费用
        </Button>
        <Button
          :loading="segmentPreviewLoading"
          size="small"
          @click="openSegmentPreview"
        >
          生成分段 Prompt
        </Button>
        <Button :loading="loadingStatus" size="small" @click="refreshStatus(true)">
          刷新状态
        </Button>
      </div>
    </div>

    <Alert
      v-if="error && stage !== 'failed'"
      :message="error"
      class="seedance-director__alert"
      show-icon
      type="error"
    />

    <div v-if="stage === 'generating'" class="seedance-director__progress">
      <Spin />
      <div>
        <b>Seedance 正在生成整集视频</b>
        <div class="seedance-director__hint">
          单次最多 30 秒，通常需要数分钟。生成期间请勿重复提交；完成后这里会出现“合成成片”。
        </div>
      </div>
    </div>

    <Alert
      v-else-if="stage === 'failed'"
      :message="error || '整集视频生成失败'"
      type="error"
      show-icon
    >
      <template #action>
        <Button size="small" @click="openPreview">重新预览生成</Button>
      </template>
    </Alert>

    <div v-else-if="stage === 'ready'" class="seedance-director__ready">
      <div class="seedance-director__ready-copy">
        <b>整集视频已生成</b>
        <div class="seedance-director__hint">
          {{ status?.modelName }} · {{ status?.resolution }} · {{ status?.durationSeconds }} 秒
          <br />
          成片保留 Seedance 原生对白与环境声，不烧录按段均分的错位字幕。
        </div>
      </div>
      <div class="seedance-director__buttons">
        <Button :disabled="!status?.videoUrl" @click="openVideo(status?.videoUrl)">
          查看整集视频
        </Button>
        <Button
          v-if="composeInProgress"
          loading
          type="primary"
        >
          成片合成中
        </Button>
        <Button
          v-else-if="!finalUrl"
          :loading="composeLoading"
          type="primary"
          @click="runCompose"
        >
          合成成片
        </Button>
        <Button v-if="finalUrl" type="primary" @click="openVideo(finalUrl)">
          查看成片
        </Button>
      </div>
    </div>

    <div v-else class="seedance-director__idle">
      <span>参考费用：{{ costText }}</span>
      <span class="seedance-director__hint">
        先预览最终 Prompt 和费用，确认后才提交；不会自动重试。
      </span>
    </div>
    <Alert
      v-if="composeError"
      :message="composeError"
      class="seedance-director__alert"
      show-icon
      type="error"
    />
  </Card>

  <Modal
    v-model:open="modalOpen"
    :footer="null"
    :mask-closable="!generating"
    :width="900"
    destroy-on-close
    title="确认 Seedance 整集生成"
  >
    <div v-if="previewLoading" class="seedance-director__modal-loading">
      <Spin />
      <span>正在用 Seedance 官方提示词 skill 编译最终 Prompt…</span>
    </div>
    <template v-else>
      <Alert
        v-if="error"
        :message="error"
        class="seedance-director__alert"
        show-icon
        type="error"
      />
      <template v-if="preview">
        <Alert
          :message="preview.note"
          class="seedance-director__alert"
          show-icon
          type="info"
        />
        <div class="seedance-director__summary">
          <div>
            <span>模型</span>
            <b>{{ preview.modelName }}</b>
          </div>
          <div>
            <span>规格</span>
            <b>{{ preview.durationSeconds }} 秒 · {{ preview.resolution }} · {{ preview.ratio }}</b>
          </div>
          <div>
            <span>参考费用</span>
            <b>¥{{ Number(preview.estimatedCostYuan).toFixed(2) }}</b>
          </div>
          <div>
            <span>提示词</span>
            <b>
              {{ preview.optimized ? '官方优化 skill 已编译' : '确定性 Prompt（优化器未采用）' }}
              <template v-if="preview.optimizerSkill">
                · {{ preview.optimizerSkill }}
              </template>
            </b>
          </div>
        </div>
        <div class="seedance-director__prompt-label">最终提交 Prompt</div>
        <Input.TextArea
          :rows="14"
          :value="preview.prompt"
          readonly
          class="seedance-director__prompt"
        />
        <div class="seedance-director__hint">
          {{ preview.pricingNote }}
        </div>
        <div class="seedance-director__modal-actions">
          <Button :disabled="generating" @click="modalOpen = false">取消</Button>
          <Button type="primary" :loading="generating" @click="confirmGenerate">
            确认生成 · ¥{{ Number(preview.estimatedCostYuan).toFixed(2) }}
          </Button>
        </div>
      </template>
    </template>
  </Modal>

  <Modal
    v-model:open="segmentPreviewOpen"
    :footer="null"
    :mask-closable="!segmentPreviewLoading"
    :width="900"
    destroy-on-close
    title="分段提示词（Seedance 2.0 · 文生视频）"
  >
    <div v-if="segmentPreviewLoading" class="seedance-director__modal-loading">
      <Spin />
      <span>正在用 Seedance 官方提示词 skill 按文本段编译 Prompt…</span>
    </div>
    <template v-else>
      <Alert
        v-if="segmentPreviewError"
        :message="segmentPreviewError"
        show-icon
        type="error"
      />
      <template v-else>
        <Alert
          message="已按文本段写入本集配置；请到画布分镜节点按段生成 Seedance 2.0 视频。"
          show-icon
          type="info"
        />
        <div
          v-for="item in segmentPreviews"
          :key="String(item.segmentId ?? item.previewId)"
          style="margin-top: 14px"
        >
          <div class="seedance-director__summary">
            <div>
              <span>段</span>
              <b>段 {{ item.segmentSeq }} · {{ item.durationSeconds }} 秒 · {{ item.shotCount ?? '—' }} 镜</b>
            </div>
            <div>
              <span>模型</span>
              <b>{{ item.modelName }}</b>
            </div>
            <div>
              <span>规格</span>
              <b>{{ item.resolution }} · {{ item.ratio }}</b>
            </div>
            <div>
              <span>提示词</span>
              <b>
                {{ item.optimized ? '官方优化 skill 已编译' : '确定性 Prompt（优化器未采用）' }}
                <template v-if="item.optimizerSkill">
                  · {{ item.optimizerSkill }}
                </template>
              </b>
            </div>
          </div>
          <Input.TextArea
            :rows="12"
            :value="item.prompt"
            readonly
            class="seedance-director__prompt"
          />
          <div class="seedance-director__hint">{{ item.pricingNote }}</div>
        </div>
      </template>
    </template>
  </Modal>
</template>

<style scoped>
.seedance-director {
  margin-bottom: 12px;
  border-color: #91caff;
  background: linear-gradient(135deg, #f0f7ff 0%, #ffffff 70%);
}

.seedance-director__head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
}

.seedance-director__copy {
  min-width: 0;
}

.seedance-director__title {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 15px;
  font-weight: 600;
}

.seedance-director__hint {
  margin-top: 4px;
  color: #64748b;
  font-size: 12px;
  line-height: 1.6;
}

.seedance-director__controls,
.seedance-director__buttons,
.seedance-director__modal-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

.seedance-director__alert {
  margin-top: 10px;
}

.seedance-director__progress,
.seedance-director__ready,
.seedance-director__idle {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 6px;
  background: #fff;
}

.seedance-director__progress {
  justify-content: flex-start;
}

.seedance-director__ready-copy {
  min-width: 0;
}

.seedance-director__idle {
  color: #475569;
  font-size: 12px;
}

.seedance-director__modal-loading {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  color: #64748b;
}

.seedance-director__summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 24px;
  margin: 12px 0;
}

.seedance-director__summary > div {
  display: flex;
  gap: 10px;
  min-width: 0;
}

.seedance-director__summary span {
  flex: 0 0 62px;
  color: #64748b;
}

.seedance-director__summary b {
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: 500;
}

.seedance-director__prompt-label {
  margin-bottom: 6px;
  font-weight: 600;
}

.seedance-director__prompt {
  font-size: 12px;
  line-height: 1.6;
}

.seedance-director__modal-actions {
  margin-top: 14px;
}

@media (max-width: 900px) {
  .seedance-director__head,
  .seedance-director__ready,
  .seedance-director__idle {
    flex-direction: column;
    align-items: stretch;
  }

  .seedance-director__controls,
  .seedance-director__buttons {
    justify-content: flex-start;
  }
}
</style>
