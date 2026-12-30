<script lang="ts" setup name="CanvasImageGenerateModal">
import type {
  GenerationTaskItem,
  MaterialItem,
} from '#/api/models/ai_asset';
import type { ProjectVisualStyleView } from '#/api/models/ai_asset_project';

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import {
  Alert,
  Checkbox,
  Input,
  message,
  Modal,
  Select,
} from 'ant-design-vue';

import { aiAssetApi, aiModelApi } from '#/api';

import { formatApiError, parseApiError } from '../error';
import {
  effectiveNodeStyle,
  nodeStyleOverride,
} from './canvasNodeStyle';
import {
  buildImageGenerateRequest,
  composeImagePrompt,
  generatedMaterialIds,
  pickGeneratedMaterial,
} from './imageGenerate';
import { useCanvasGraphStore } from './store';

const props = defineProps<{
  nodeId: string;
  projectStyleView?: null | ProjectVisualStyleView;
}>();
const emit = defineEmits<{ close: []; created: [material: MaterialItem] }>();

const RATIO_OPTIONS = [
  { label: '智能', value: 'smart' },
  { label: '1:1', value: '1:1' },
  { label: '3:4', value: '3:4' },
  { label: '16:9', value: '16:9' },
  { label: '4:3', value: '4:3' },
  { label: '9:16', value: '9:16' },
  { label: '2:3', value: '2:3' },
  { label: '3:2', value: '3:2' },
  { label: '21:9', value: '21:9' },
];
const RESOLUTION_OPTIONS = ['1.5K', '2K', '4K'].map((value) => ({
  label: value,
  value,
}));

const store = useCanvasGraphStore();
const node = computed(() =>
  store.nodes.find((item) => item.id === props.nodeId),
);
const referenceUrl = computed(() => {
  const details = node.value?.data.details ?? {};
  const url = details.thumbnailUrl || details.materialUrl || details.url;
  return typeof url === 'string' ? url : '';
});

const prompt = ref('');
const modelId = ref<number | string>();
const modelOptions = ref<Array<{ label: string; value: number | string }>>([]);
const modelsLoading = ref(false);
const ratio = ref('9:16');
const resolution = ref('2K');
const referenceEnabled = ref(false);
const applyStyle = ref(true);
const loading = ref(false);
const error = ref('');
const statusText = ref('图片生成中…');
let pollTimer: ReturnType<typeof setInterval> | undefined;
let pollTaskId: number | string | undefined;
let pollStartedAt = 0;
let disposed = false;
const pendingPrompt = ref('');
const pendingModelId = ref<number | string>();
const effectiveStyle = computed(() =>
  effectiveNodeStyle(
    node.value ? nodeStyleOverride(node.value.data) : undefined,
    props.projectStyleView,
  ),
);

function newRequestId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function loadModels() {
  modelsLoading.value = true;
  try {
    const res = await aiModelApi.fetchModelConfigList({
      page: 1,
      pageSize: 500,
    });
    const usable = (res?.items ?? []).filter(
      (item) => item.status === undefined || item.status === 1,
    );
    const imageModels = usable.filter(
      (item) => item.capability === 'image' || item.capability === 'edit',
    );
    const candidates = imageModels.length > 0 ? imageModels : usable;
    modelOptions.value = candidates.map((item) => ({
      label: `${item.model ?? '模型'}${item.provider ? `（${item.provider}）` : ''}`,
      value: item.id,
    }));
    const existingModel = node.value?.data.details?.generationModelId;
    const existingValue =
      existingModel === undefined || existingModel === null
        ? undefined
        : String(existingModel);
    const existingOption = modelOptions.value.find(
      (item) => String(item.value) === existingValue,
    );
    modelId.value =
      existingOption?.value ?? modelOptions.value[0]?.value;
  } catch (error_) {
    error.value = formatApiError(parseApiError(error_));
  } finally {
    modelsLoading.value = false;
  }
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = undefined;
  }
}

async function applyTask(task: GenerationTaskItem) {
  const current = node.value;
  if (!current) {
    loading.value = false;
    return;
  }
  if (!generatedMaterialIds(task).length) {
    loading.value = false;
    error.value = '生成任务成功但没有返回素材';
    return;
  }
  try {
    const res = await aiAssetApi.fetchMaterialList({ page: 1, pageSize: 500 });
    const material = pickGeneratedMaterial(task, res?.items ?? []);
    const storageUrl = material?.storageUrl || material?.thumbnailUrl;
    if (!material || !storageUrl) {
      loading.value = false;
      error.value = '未找到生成的素材';
      return;
    }
    const details = {
      ...(current.data.details ?? {}),
      generationModelId: pendingModelId.value,
      generationPrompt: pendingPrompt.value,
      generatedTaskId: task.id,
      materialId: material.id,
      materialName: material.name ?? '',
      materialType: 'image',
      materialUrl: storageUrl,
      sourceType: 'generated',
      thumbnailUrl: material.thumbnailUrl || storageUrl,
      url: storageUrl,
    };
    store.updateNodeData(current.id, {
      assetId: String(material.id),
      body: pendingPrompt.value,
      details,
      referenceIds: [material.id],
    });
    const saved = await store.flushSave();
    loading.value = false;
    if (disposed) {
      return;
    }
    if (saved) {
      message.success('图片已生成并写回当前节点');
    } else {
      message.warning('图片已写入节点，但保存未确认，请检查保存状态');
    }
    emit('created', material);
    emit('close');
  } catch (error_) {
    loading.value = false;
    error.value = formatApiError(parseApiError(error_));
  }
}

async function pollOnce() {
  if (!pollTaskId || disposed) {
    return;
  }
  if (Date.now() - pollStartedAt > 180_000) {
    stopPolling();
    loading.value = false;
    error.value = '图片生成超时，请在生成历史中查看任务状态';
    return;
  }
  try {
    const res = await aiAssetApi.fetchTaskList({ page: 1, pageSize: 50 });
    const remote = (res?.items ?? []).find(
      (item) => String(item.id) === String(pollTaskId),
    );
    if (!remote) {
      return;
    }
    if (remote.status === 4) {
      stopPolling();
      await applyTask(remote);
    } else if (remote.status === 5 || remote.status === 6) {
      stopPolling();
      loading.value = false;
      error.value = remote.errorMsg || '图片生成失败';
    }
  } catch {
    // 单次轮询失败保留轮询，超时兜底
  }
}

function startPolling() {
  stopPolling();
  pollStartedAt = Date.now();
  pollTimer = setInterval(() => {
    void pollOnce();
  }, 2500);
}

async function submit() {
  if (!node.value) {
    return;
  }
  const text = prompt.value.trim();
  if (!text) {
    message.warning('请输入图片提示词');
    return;
  }
  if (!modelId.value) {
    message.warning('请选择图片模型');
    return;
  }
  loading.value = true;
  error.value = '';
  statusText.value = '提交图片生成任务…';
  const style = applyStyle.value
    ? effectiveStyle.value
    : { negativePrompt: '', prompt: '' };
  const finalPrompt = composeImagePrompt(text, style.prompt);
  pendingPrompt.value = text;
  pendingModelId.value = modelId.value;
  try {
    const task = await aiAssetApi.generateMaterial(
      buildImageGenerateRequest({
        modelId: modelId.value,
        negativePrompt: style.negativePrompt,
        prompt: finalPrompt,
        ratio: ratio.value,
        referenceUrl: referenceEnabled.value ? referenceUrl.value : undefined,
        requestId: newRequestId(),
        resolution: resolution.value,
      }),
    );
    if (task.status === 4) {
      await applyTask(task);
      return;
    }
    if (task.status === 5 || task.status === 6) {
      loading.value = false;
      error.value = task.errorMsg || '图片生成失败';
      return;
    }
    pollTaskId = task.id;
    statusText.value = '图片生成中…';
    startPolling();
  } catch (error_) {
    loading.value = false;
    error.value = formatApiError(parseApiError(error_));
  }
}

onMounted(() => {
  const current = node.value;
  if (current) {
    const savedPrompt = current.data.details?.generationPrompt;
    prompt.value =
      typeof savedPrompt === 'string'
        ? savedPrompt
        : (current.data.body ?? '');
  }
  void loadModels();
});

onBeforeUnmount(() => {
  disposed = true;
  stopPolling();
});
</script>

<template>
  <Modal
    :confirm-loading="loading"
    :mask-closable="!loading"
    :ok-button-props="{
      disabled: loading || !prompt.trim() || !modelId,
    }"
    :open="true"
    cancel-text="关闭"
    ok-text="生成图片"
    title="AI 生成图片"
    width="540px"
    @cancel="emit('close')"
    @ok="submit"
  >
    <div class="canvas-image-generate">
      <Alert
        message="将真实调用图片模型，生成结果会写回当前图片节点"
        show-icon
        type="warning"
      />
      <div v-if="referenceUrl" class="canvas-image-generate__ref">
        <img :src="referenceUrl" alt="" />
      </div>
      <div class="canvas-image-generate__field">
        <span>图片模型</span>
        <Select
          v-model:value="modelId"
          :loading="modelsLoading"
          :options="modelOptions"
          placeholder="选择图片模型"
          style="width: 100%"
        />
      </div>
      <div class="canvas-image-generate__field">
        <span>提示词</span>
        <Input.TextArea
          v-model:value="prompt"
          :rows="4"
          placeholder="描述画面内容，例如：雪夜古陶馆展厅，两个少女并肩牵手"
        />
      </div>
      <div class="canvas-image-generate__row">
        <div class="canvas-image-generate__field">
          <span>比例</span>
          <Select
            v-model:value="ratio"
            :options="RATIO_OPTIONS"
            style="width: 100%"
          />
        </div>
        <div class="canvas-image-generate__field">
          <span>清晰度</span>
          <Select
            v-model:value="resolution"
            :options="RESOLUTION_OPTIONS"
            style="width: 100%"
          />
        </div>
      </div>
      <div
        v-if="effectiveStyle.prompt"
        class="canvas-image-generate__style"
      >
        <b>
          生效风格：{{ effectiveStyle.label }}（{{
            effectiveStyle.source === 'node' ? '节点覆盖' : '项目全局'
          }}）
        </b>
        <span>{{ effectiveStyle.prompt }}</span>
      </div>
      <Checkbox
        v-if="effectiveStyle.prompt"
        v-model:checked="applyStyle"
      >
        自动把当前风格拼入提示词
      </Checkbox>
      <Checkbox v-if="referenceUrl" v-model:checked="referenceEnabled">
        以当前图片为参考（图生图）
      </Checkbox>
      <Alert
        v-if="error"
        :message="error"
        show-icon
        type="error"
      />
      <div v-if="loading" class="canvas-image-generate__status">
        {{ statusText }}
      </div>
    </div>
  </Modal>
</template>

<style scoped lang="scss">
.canvas-image-generate {
  display: flex;
  flex-direction: column;
  gap: 10px;

  &__ref {
    display: flex;
    justify-content: center;
    max-height: 140px;
    overflow: hidden;
    background: hsl(var(--accent) / 40%);
    border-radius: 8px;

    img {
      max-width: 100%;
      max-height: 140px;
      object-fit: contain;
    }
  }

  &__field {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    font-size: 12px;
    color: hsl(var(--muted-foreground));
  }

  &__row {
    display: flex;
    gap: 10px;
  }

  &__status {
    font-size: 12px;
    color: hsl(var(--primary));
  }

  &__style {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px;
    font-size: 11px;
    line-height: 1.5;
    color: hsl(var(--muted-foreground));
    background: hsl(var(--accent) / 45%);
    border-radius: 8px;

    b {
      color: hsl(var(--foreground));
    }
  }
}
</style>
