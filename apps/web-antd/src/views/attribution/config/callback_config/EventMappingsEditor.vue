<script lang="ts" setup name="AttributionEventMappingsEditor">
import type { AttributionCallbackEventMapping } from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import { DeleteOutlined, LinkOutlined } from '@ant-design/icons-vue';
import { Alert, Button, Select, Spin, Tag } from 'ant-design-vue';

import { eventConfigApi } from '#/api/core/attribution';
import { platformCallbackApi } from '#/api/core/ocpx';

import { getMediaLabel } from './constants';

const props = defineProps<{
  mediaType?: string;
  modelValue: AttributionCallbackEventMapping[];
  projectId?: string;
  templateMode?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: AttributionCallbackEventMapping[]];
}>();

function mappingKey(item: AttributionCallbackEventMapping) {
  return props.templateMode
    ? String(item.eventName || '')
    : String(item.eventConfigId || item.eventName || '');
}

const projectEvents = ref<any[]>([]);
const mediaEvents = ref<Array<{ label: string; value: string }>>([]);
const loadingEvents = ref(false);
const loadingMediaEvents = ref(false);
const mediaEventError = ref('');

const eventOptions = computed(() =>
  projectEvents.value.map((item) => ({
    label: `${item.eventDisplayName || item.eventName} (${item.eventName})`,
    value: props.templateMode ? item.eventName : String(item.id),
  })),
);

const mediaEventOptions = computed(() =>
  mediaEvents.value.map((item) => ({
    label: `${item.label} · ${item.value}`,
    value: item.value,
  })),
);

const selectedEventValues = computed(() =>
  props.modelValue.map(mappingKey).filter(Boolean),
);

const unmappedCount = computed(
  () => props.modelValue.filter((item) => !item.mediaEventType).length,
);

const eventOptionMap = computed(
  () => new Map(eventOptions.value.map((item) => [item.value, item])),
);

const eventEmptyText = computed(() => {
  if (loadingEvents.value) return '正在加载系统事件...';
  if (props.templateMode) return '事件模板库暂无系统事件';
  if (!props.projectId) return '请先选择项目';
  return '当前项目暂无系统事件';
});

const mappingEmptyText = computed(() => {
  if (loadingEvents.value) return '正在加载系统事件...';
  if (projectEvents.value.length === 0) {
    return props.templateMode
      ? '事件模板库暂无系统事件'
      : '当前项目暂无系统事件，请切换项目或先到事件配置创建';
  }
  return '请选择系统事件，系统会自动生成一一映射行';
});

const eventPlaceholder = computed(() =>
  props.templateMode
    ? '选择事件模板'
    : '选择项目下的系统事件',
);

const mediaEventPlaceholder = computed(() =>
  props.mediaType
    ? `选择${getMediaLabel(props.mediaType)}媒体事件`
    : '请先选择媒体类型',
);

async function loadProjectEvents(projectId?: string) {
  projectEvents.value = [];
  if (!projectId) return;
  loadingEvents.value = true;
  try {
    const res = (await eventConfigApi.fetchGetEventConfigList({
      page: 1,
      pageSize: 500,
      projectId,
    })) as unknown as any[] | { items?: any[] };
    projectEvents.value = Array.isArray(res) ? res : (res.items ?? []);
  } catch {
    projectEvents.value = [];
  } finally {
    loadingEvents.value = false;
  }
}

async function loadMediaEvents(mediaType?: string) {
  mediaEvents.value = [];
  mediaEventError.value = '';
  if (!mediaType) return;
  loadingMediaEvents.value = true;
  try {
    mediaEvents.value =
      (await platformCallbackApi.fetchPlatformCallbackSystemBehaviorTypeItem(
        mediaType,
      )) || [];
  } catch (error) {
    mediaEventError.value = `媒体事件加载失败：${(error as Error).message || 'OCPX 接口不可用'}`;
  } finally {
    loadingMediaEvents.value = false;
  }
}

async function loadTemplateEvents() {
  loadingEvents.value = true;
  try {
    const res = (await eventConfigApi.fetchTemplateEventList({
      page: 1,
      pageSize: 500,
    })) as unknown as { items?: any[] };
    const items = res.items ?? [];
    const deduped = new Map(
      items.map((item) => [item.eventName, item]),
    );
    projectEvents.value = [...deduped.values()];
  } catch {
    projectEvents.value = [];
  } finally {
    loadingEvents.value = false;
  }
}

watch(
  () => props.projectId,
  (projectId) => {
    if (!props.templateMode) {
      void loadProjectEvents(projectId);
    }
  },
  { immediate: true },
);

watch(
  () => props.templateMode,
  (templateMode) => {
    if (templateMode) {
      void loadTemplateEvents();
    }
  },
  { immediate: true },
);

watch(
  () => props.mediaType,
  async (mediaType, previous) => {
    if (previous && previous !== mediaType) {
      emit(
        'update:modelValue',
        props.modelValue.map((item) => ({
          ...item,
          mediaEventName: '',
          mediaEventType: '',
        })),
      );
    }
    await loadMediaEvents(mediaType);
  },
  { immediate: true },
);

function onSelectionChange(values: any) {
  const selected: string[] = (values || []).map((value: any) => String(value));
  const existing = new Map(
    props.modelValue.map((item) => [mappingKey(item), item]),
  );
  const next = selected.map((value) => {
    const current = existing.get(value);
    if (current) return current;
    const event = projectEvents.value.find((item) =>
      props.templateMode
        ? item.eventName === value
        : String(item.id) === value,
    );
    if (props.templateMode) {
      return {
        eventConfigId: null,
        eventDisplayName: event?.eventDisplayName || '',
        eventName: event?.eventName || value,
        mediaEventName: '',
        mediaEventType: '',
      };
    }
    return {
      eventConfigId: value,
      eventDisplayName: event?.eventDisplayName || '',
      eventName: event?.eventName || '',
      mediaEventName: '',
      mediaEventType: '',
    };
  });
  emit('update:modelValue', next);
}

function onMediaEventChange(key: string, value: string) {
  const option = mediaEvents.value.find((item) => item.value === value);
  emit(
    'update:modelValue',
    props.modelValue.map((item) =>
      mappingKey(item) === key
        ? {
            ...item,
            mediaEventName: option?.label || '',
            mediaEventType: value || '',
          }
        : item,
    ),
  );
}

function removeMapping(key?: null | string) {
  emit(
    'update:modelValue',
    props.modelValue.filter((item) => mappingKey(item) !== String(key)),
  );
}

function selectedLabel(key?: null | string) {
  return (
    eventOptionMap.value.get(String(key || ''))?.label || key || ''
  );
}
</script>

<template>
  <div class="event-mappings">
    <div class="mapping-toolbar">
      <div class="toolbar-field">
        <div class="toolbar-label">系统事件（支持多选）</div>
        <Select
          :loading="loadingEvents"
          :options="eventOptions"
          :value="selectedEventValues"
          class="w-full"
          mode="multiple"
          :max-tag-count="2"
          :not-found-content="eventEmptyText"
          option-filter-prop="label"
          :placeholder="eventPlaceholder"
          show-search
          @change="onSelectionChange"
        />
      </div>
      <div class="source-card">
        <LinkOutlined />
        <div>
          <strong>媒体系统转化事件</strong>
          <span>system_behavior_type_list · {{ getMediaLabel(mediaType) }}</span>
        </div>
      </div>
    </div>

    <div class="mapping-note">
      {{ templateMode ? '系统事件来自全局事件模板库' : '系统事件来自当前项目事件库' }}；媒体事件按所选媒体从 OCPX
      系统转化事件接口获取，切换媒体会清空已选媒体事件。
    </div>

    <Alert
      v-if="mediaEventError"
      :message="mediaEventError"
      class="mb-3"
      show-icon
      type="error"
    />

    <div class="mapping-summary">
      <Tag :color="unmappedCount > 0 ? 'orange' : 'green'">
        已选 {{ modelValue.length }} 个 · 已映射
        {{ modelValue.length - unmappedCount }} 个
        <template v-if="unmappedCount > 0">
          · 待映射 {{ unmappedCount }} 个
        </template>
      </Tag>
      <span class="summary-hint">条件组对全部事件映射整体生效</span>
    </div>

    <Spin :spinning="loadingMediaEvents">
      <div v-if="modelValue.length === 0" class="mapping-empty">
        {{ mappingEmptyText }}
      </div>
      <div v-else class="mapping-list">
        <div
          v-for="mapping in modelValue"
          :key="mappingKey(mapping)"
          class="mapping-row"
          :class="{ 'is-unmapped': !mapping.mediaEventType }"
        >
          <div class="mapping-event">
            <Tag color="blue">系统事件</Tag>
            <span class="event-code">{{ mapping.eventName || '—' }}</span>
            <span class="event-name">
              {{
                mapping.eventDisplayName ||
                selectedLabel(mappingKey(mapping))
              }}
            </span>
          </div>
          <span class="mapping-arrow">→</span>
          <div class="mapping-select">
            <Select
              :disabled="!mediaType || mediaEvents.length === 0"
              :options="mediaEventOptions"
              :value="mapping.mediaEventType || undefined"
              class="w-full"
              option-filter-prop="label"
              :placeholder="mediaEventPlaceholder"
              show-search
              @change="(value: any) => onMediaEventChange(mappingKey(mapping), String(value))"
            />
          </div>
          <Tag :color="mapping.mediaEventType ? 'green' : 'orange'">
            {{ mapping.mediaEventType ? '已映射' : '待映射' }}
          </Tag>
          <Button
            danger
            size="small"
            type="text"
            @click="removeMapping(mappingKey(mapping))"
          >
            <template #icon><DeleteOutlined /></template>
          </Button>
        </div>
      </div>
    </Spin>
  </div>
</template>

<style scoped lang="scss">
.event-mappings {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mapping-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: flex-end;
}

.toolbar-field {
  flex: 1;
  min-width: 320px;
}

.toolbar-label {
  margin-bottom: 5px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.source-card {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px 12px;
  color: hsl(var(--primary));
  background: hsl(var(--primary) / 6%);
  border: 1px solid hsl(var(--primary) / 15%);
  border-radius: 8px;
}

.source-card div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.source-card strong {
  font-size: 12px;
}

.source-card span {
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.mapping-note {
  padding: 8px 10px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 30%);
  border: 1px dashed hsl(var(--border));
  border-radius: 8px;
}

.mapping-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.summary-hint {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.mapping-empty {
  padding: 20px 12px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  text-align: center;
  background: hsl(var(--muted) / 20%);
  border: 1px dashed hsl(var(--border));
  border-radius: 8px;
}

.mapping-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mapping-row {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) 24px minmax(200px, 1fr) auto auto;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  background: hsl(var(--muted) / 20%);
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.mapping-row.is-unmapped {
  background: hsl(35 90% 50% / 6%);
  border-color: hsl(35 90% 50% / 25%);
}

.mapping-event {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  min-width: 0;
}

.event-code {
  font-family: var(--font-mono, monospace);
  font-size: 11.5px;
  color: hsl(var(--foreground));
}

.event-name {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.mapping-arrow {
  color: hsl(var(--muted-foreground));
  text-align: center;
}

.mapping-select {
  min-width: 0;
}

@media (max-width: 900px) {
  .mapping-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .mapping-arrow {
    display: none;
  }
}
</style>
