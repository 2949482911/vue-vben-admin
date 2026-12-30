<script lang="ts" setup name="CanvasTemplatePanel">
import { computed, onMounted, ref, watch } from 'vue';

import {
  CloseOutlined,
  DeleteOutlined,
  ReloadOutlined,
} from '@ant-design/icons-vue';
import { Button, Input, message, Modal } from 'ant-design-vue';

import { aiAssetCanvasTemplateApi } from '#/api/core/ai_asset_canvas_template';

import { formatApiError, parseApiError } from '../error';
import {
  buildTemplateFromSelection,
  type CanvasTemplate,
  fromServerTemplate,
  loadTemplates,
  saveTemplates,
  toServerTemplatePayload,
} from './canvasTemplates';
import { useCanvasGraphStore } from './store';

const props = defineProps<{ novelId?: number | string }>();
const emit = defineEmits<{ close: [] }>();

const store = useCanvasGraphStore();
const templates = ref<CanvasTemplate[]>([]);
const templateName = ref('');
const source = ref<'local' | 'server'>('local');
const loading = ref(false);
const ready = ref(false);
const saving = ref(false);
const serverEnabled = computed(
  () =>
    props.novelId !== undefined &&
    props.novelId !== null &&
    `${props.novelId}` !== '',
);

const selectedCount = computed(() => store.selectedNodeIds.length);
const canSave = computed(
  () =>
    ready.value &&
    selectedCount.value > 0 &&
    templateName.value.trim().length > 0 &&
    !saving.value,
);

function formatTime(value: string) {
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

function refreshLocal() {
  templates.value = loadTemplates();
}

async function fetchServer(silent = false) {
  if (!serverEnabled.value) {
    source.value = 'local';
    refreshLocal();
    ready.value = true;
    return;
  }
  loading.value = true;
  try {
    const records = await aiAssetCanvasTemplateApi.fetchTemplates(
      props.novelId as number | string,
    );
    templates.value = records
      .map(fromServerTemplate)
      .filter((item): item is CanvasTemplate => Boolean(item));
    source.value = 'server';
  } catch {
    source.value = 'local';
    refreshLocal();
    if (!silent) {
      message.warning('共享模板库暂不可用，已回退到本浏览器的本地模板');
    }
  } finally {
    loading.value = false;
    ready.value = true;
  }
}

async function saveSelection() {
  if (!ready.value) {
    return;
  }
  const name = templateName.value.trim();
  if (!name) {
    message.warning('请输入模板名称');
    return;
  }
  const template = buildTemplateFromSelection(
    name,
    store.selectedNodeIds,
    store.nodes,
    store.edges,
  );
  if (!template) {
    message.warning('先在画布中选中要保存的节点');
    return;
  }
  if (source.value === 'server' && serverEnabled.value) {
    saving.value = true;
    try {
      const record = await aiAssetCanvasTemplateApi.saveTemplate({
        name: template.name,
        novelId: props.novelId as number | string,
        payload: toServerTemplatePayload(template),
      });
      const saved = fromServerTemplate(record);
      if (saved) {
        templates.value = [
          saved,
          ...templates.value.filter((item) => item.id !== saved.id),
        ];
      } else {
        await fetchServer(true);
      }
      templateName.value = '';
      message.success(
        `已保存到工作区模板库「${template.name}」（${template.nodeCount} 个节点）`,
      );
    } catch (error) {
      message.error(formatApiError(parseApiError(error)));
    } finally {
      saving.value = false;
    }
    return;
  }
  templates.value = [template, ...templates.value];
  saveTemplates(templates.value);
  templateName.value = '';
  message.success(
    `已保存到本地模板「${template.name}」（${template.nodeCount} 个节点）`,
  );
}

function applyTemplate(template: CanvasTemplate) {
  const ids = store.applyTemplate(template);
  if (!ids.length) {
    message.warning('模板没有可应用的节点');
    return;
  }
  message.success(`已应用模板「${template.name}」，新增 ${ids.length} 个节点`);
}

function removeTemplate(template: CanvasTemplate) {
  const fromServer = source.value === 'server';
  Modal.confirm({
    cancelText: '取消',
    content: `确认删除${fromServer ? '工作区共享' : '本地'}模板「${template.name}」？`,
    okText: '删除',
    okType: 'danger',
    async onOk() {
      if (fromServer) {
        try {
          await aiAssetCanvasTemplateApi.deleteTemplate(template.id);
        } catch (error) {
          message.error(formatApiError(parseApiError(error)));
          throw error;
        }
      }
      templates.value = templates.value.filter(
        (item) => item.id !== template.id,
      );
      if (!fromServer) {
        saveTemplates(templates.value);
      }
      message.success('已删除模板');
    },
    title: '删除模板',
  });
}

onMounted(() => {
  void fetchServer();
});

watch(
  () => props.novelId,
  () => {
    void fetchServer(true);
  },
);
</script>

<template>
  <aside class="canvas-template" aria-label="模板库">
    <div class="canvas-template__head">
      <span class="canvas-template__title">模板库</span>
      <span class="canvas-template__sub">
        {{ source === 'server' ? '工作区共享' : '本地离线' }}
      </span>
      <span class="canvas-template__spacer"></span>
      <button
        class="canvas-template__icon"
        :title="loading ? '加载中' : '刷新模板'"
        type="button"
        @click="fetchServer()"
      >
        <ReloadOutlined :spin="loading" />
      </button>
      <button
        class="canvas-template__icon"
        title="收起模板库"
        type="button"
        @click="emit('close')"
      >
        <CloseOutlined />
      </button>
    </div>

    <div class="canvas-template__body">
      <div class="canvas-template__hint">
        <template v-if="source === 'server'">
          模板保存在当前工作区，团队成员和跨设备可见；应用模板会在现有节点右侧追加新节点。
        </template>
        <template v-else>
          <template v-if="serverEnabled">
            共享模板服务暂不可用，已回退到本浏览器的本地模板；恢复后可点右上角刷新重试。
          </template>
          <template v-else>
            当前未选择项目，模板只能保存在本浏览器；进入项目后可使用工作区共享模板。
          </template>
          应用模板会在现有节点右侧追加新节点。
        </template>
      </div>

      <div class="canvas-template__save">
        <Input
          v-model:value="templateName"
          :maxlength="40"
          placeholder="模板名称，例如：双人牵手镜头"
          size="small"
          @press-enter="saveSelection"
        />
        <Button
          :disabled="!canSave"
          :loading="saving"
          block
          size="small"
          type="primary"
          @click="saveSelection"
        >
          保存选中节点为模板（{{ selectedCount }} 个）
        </Button>
      </div>

      <div
        v-if="!ready || (loading && !templates.length)"
        class="canvas-template__empty"
      >
        加载模板中…
      </div>
      <div v-else-if="!templates.length" class="canvas-template__empty">
        {{
          source === 'server'
            ? '工作区暂无模板。先在画布中选中节点并输入名称保存。'
            : '暂无本地模板。先在画布中选中节点并输入名称保存。'
        }}
      </div>
      <div v-else class="canvas-template__list">
        <div
          v-for="template in templates"
          :key="template.id"
          class="canvas-template__item"
        >
          <div class="canvas-template__item-head">
            <b>{{ template.name }}</b>
            <button
              class="canvas-template__delete"
              title="删除模板"
              type="button"
              @click="removeTemplate(template)"
            >
              <DeleteOutlined />
            </button>
          </div>
          <div class="canvas-template__meta">
            {{ template.nodeCount }} 个节点 · {{ template.edges.length }} 条连线 ·
            {{ formatTime(template.updatedAt) }}
          </div>
          <Button
            block
            size="small"
            type="primary"
            @click="applyTemplate(template)"
          >
            应用到画布
          </Button>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.canvas-template {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 340px;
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
    font-size: 10px;
    color: hsl(var(--muted-foreground));
  }

  &__spacer {
    flex: 1;
  }

  &__icon,
  &__delete {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    padding: 0;
    color: hsl(var(--muted-foreground));
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 5px;

    &:hover {
      color: hsl(var(--foreground));
      background: hsl(var(--accent));
    }
  }

  &__body {
    flex: 1;
    min-height: 0;
    padding: 10px;
    overflow-y: auto;
  }

  &__hint {
    margin-bottom: 10px;
    font-size: 11px;
    line-height: 1.65;
    color: hsl(var(--muted-foreground));
  }

  &__save {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 10px;
    margin-bottom: 10px;
    border-bottom: 1px solid hsl(var(--border));
  }

  &__empty {
    padding: 22px 8px;
    font-size: 12px;
    line-height: 1.7;
    color: hsl(var(--muted-foreground));
    text-align: center;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__item {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px;
    background: hsl(var(--accent) / 45%);
    border: 1px solid hsl(var(--border));
    border-radius: 8px;
  }

  &__item-head {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: space-between;

    b {
      min-width: 0;
      overflow: hidden;
      font-size: 12px;
      color: hsl(var(--foreground));
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &__meta {
    font-size: 10px;
    color: hsl(var(--muted-foreground));
  }
}
</style>
