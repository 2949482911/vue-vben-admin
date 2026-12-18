<script lang="ts" setup name="AnalysisDimensionRows">
import type {
  AnalysisDimension,
  AnalysisFieldMeta,
} from '#/api/models/attribution_analysis';

import { computed } from 'vue';

import { Button, Select } from 'ant-design-vue';

const props = defineProps<{
  fields: AnalysisFieldMeta[];
  modelValue: AnalysisDimension[];
}>();

const emit = defineEmits<{
  'update:modelValue': [AnalysisDimension[]];
}>();

const SCOPE_LABELS: Record<string, string> = {
  ATTRIBUTION: '归因维度',
  EVENT: '事件 / 事件属性',
  USER: '用户属性',
};

const fieldOptions = computed(() => {
  const groups = new Map<string, Array<{ label: string; value: string }>>();
  for (const field of props.fields) {
    const groupKey = field.field.type === 'attribution' ? 'ATTRIBUTION' : field.scope;
    const list = groups.get(groupKey) || [];
    list.push({ label: field.displayName || field.key, value: field.key });
    groups.set(groupKey, list);
  }
  return [...groups.entries()].map(([scope, options]) => ({
    label: SCOPE_LABELS[scope] || scope,
    options,
  }));
});

function dimensionKey(dim: AnalysisDimension) {
  return `${dim.field.type}:${dim.field.id}`;
}

function updateDimension(index: number, key: string) {
  const meta = props.fields.find((item) => item.key === key);
  if (!meta) return;
  const next = props.modelValue.map((dim, idx) =>
    idx === index
      ? {
          ...dim,
          field: meta.field,
          key: meta.key,
          label: meta.displayName || meta.key,
        }
      : dim,
  );
  emit('update:modelValue', next);
}

function addDimension() {
  const field = props.fields.find((item) => item.groupable);
  if (!field) return;
  emit('update:modelValue', [
    ...props.modelValue,
    { field: field.field, key: field.key, label: field.displayName },
  ]);
}

function removeDimension(index: number) {
  emit(
    'update:modelValue',
    props.modelValue.filter((_, idx) => idx !== index),
  );
}
</script>

<template>
  <div class="dimension-editor">
    <div v-if="!fields.length" class="editor-empty">
      当前项目暂无可分组字段
    </div>
    <div v-else-if="modelValue.length === 0" class="editor-empty">
      暂未设置分组维度，将按整体汇总
    </div>
    <div
      v-for="(dim, index) in modelValue"
      :key="dim.key"
      class="dimension-row"
    >
      <Select
        :options="fieldOptions"
        :value="dimensionKey(dim)"
        class="dimension-select"
        option-filter-prop="label"
        show-search
        size="small"
        @change="(value) => updateDimension(index, String(value))"
      />
      <Button
        danger
        size="small"
        type="text"
        @click="removeDimension(index)"
      >
        ×
      </Button>
    </div>
    <Button
      block
      :disabled="!fields.length"
      size="small"
      type="dashed"
      @click="addDimension"
    >
      + 添加分组维度
    </Button>
  </div>
</template>

<style scoped lang="scss">
.editor-empty {
  padding: 8px 9px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  text-align: center;
  border: 1px dashed hsl(var(--border));
  border-radius: 6px;
}

.dimension-editor {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dimension-row {
  display: flex;
  gap: 4px;
  align-items: center;
}

.dimension-select {
  flex: 1;
  min-width: 0;
}
</style>
