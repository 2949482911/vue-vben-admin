<script lang="ts" setup name="AnalysisFilterRows">
import type {
  AnalysisFieldMeta,
  AnalysisFilter,
} from '#/api/models/attribution_analysis';

import { computed } from 'vue';

import { Button, Input, Select } from 'ant-design-vue';

const props = defineProps<{
  fields: AnalysisFieldMeta[];
  modelValue: AnalysisFilter[];
}>();

const emit = defineEmits<{
  'update:modelValue': [AnalysisFilter[]];
}>();

const OPERATOR_LABELS: Record<string, string> = {
  BETWEEN: '范围',
  CONTAINS: '包含',
  ENDS_WITH: '结尾是',
  EQ: '等于',
  GT: '大于',
  GTE: '大于等于',
  IN: '属于',
  IS_NOT_NULL: '不为空',
  IS_NULL: '为空',
  LIKE: '模糊匹配',
  LT: '小于',
  LTE: '小于等于',
  NE: '不等于',
  NOT_IN: '不属于',
  NOT_LIKE: '不匹配',
  REGEX: '正则',
  STARTS_WITH: '开头是',
};

const SCOPE_LABELS: Record<string, string> = {
  ATTRIBUTION: '归因维度',
  EVENT: '事件 / 事件属性',
  USER: '用户属性',
};

const fieldOptions = computed(() => {
  const groups = new Map<string, Array<{ label: string; value: string }>>();
  for (const field of props.fields) {
    const label = field.displayName || field.key;
    const groupKey = field.field.type === 'attribution' ? 'ATTRIBUTION' : field.scope;
    const list = groups.get(groupKey) || [];
    list.push({ label, value: field.key });
    groups.set(groupKey, list);
  }
  return [...groups.entries()].map(([scope, options]) => ({
    label: SCOPE_LABELS[scope] || scope,
    options,
  }));
});

function fieldMeta(key: string) {
  return props.fields.find((field) => field.key === key);
}

function fieldKey(filter: AnalysisFilter) {
  return `${filter.field.type}:${filter.field.id}`;
}

function operatorOptions(fieldKey: string) {
  const meta = fieldMeta(fieldKey);
  const operators = meta?.operators?.length
    ? meta.operators
    : ['EQ', 'NE', 'GT', 'GTE', 'LT', 'LTE', 'IN', 'NOT_IN', 'IS_NULL', 'IS_NOT_NULL'];
  return operators.map((code) => ({
    label: OPERATOR_LABELS[code] || code,
    value: code,
  }));
}

function isNoValue(operator: string) {
  return operator === 'IS_NULL' || operator === 'IS_NOT_NULL';
}

function isMultiValue(operator: string) {
  return ['BETWEEN', 'IN', 'NOT_IN'].includes(operator);
}

function updateFilter(index: number, patch: Partial<AnalysisFilter>) {
  const next = props.modelValue.map((filter, idx) =>
    idx === index ? { ...filter, ...patch } : filter,
  );
  emit('update:modelValue', next);
}

function onFieldChange(index: number, key: string) {
  const meta = fieldMeta(key);
  if (!meta) return;
  const operators = operatorOptions(key);
  updateFilter(index, {
    field: meta.field,
    operator: operators[0]?.value || 'EQ',
    values: [],
  });
}

function onOperatorChange(index: number, operator: string) {
  updateFilter(index, {
    operator,
    values: isNoValue(operator) ? [] : props.modelValue[index]?.values || [],
  });
}

function onValueChange(index: number, raw: string) {
  const filter = props.modelValue[index];
  const values = isMultiValue(filter?.operator || '')
    ? raw
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : raw
      ? [raw]
      : [];
  updateFilter(index, { values });
}

function valueText(filter: AnalysisFilter) {
  return (filter.values || []).join(', ');
}

function addFilter() {
  const field = props.fields.find((item) => item.filterable) || props.fields[0];
  if (!field) return;
  const operators = operatorOptions(field.key);
  emit('update:modelValue', [
    ...props.modelValue,
    {
      field: field.field,
      operator: operators[0]?.value || 'EQ',
      values: [],
    },
  ]);
}

function removeFilter(index: number) {
  emit(
    'update:modelValue',
    props.modelValue.filter((_, idx) => idx !== index),
  );
}
</script>

<template>
  <div class="filter-editor">
    <div v-if="!fields.length" class="editor-empty">
      当前项目暂无可筛选字段
    </div>
    <div v-else-if="modelValue.length === 0" class="editor-empty">
      暂未添加筛选条件
    </div>
    <div
      v-for="(filter, index) in modelValue"
      :key="index"
      class="filter-row"
    >
      <Select
        :options="fieldOptions"
        :value="fieldKey(filter)"
        class="field-select"
        option-filter-prop="label"
        show-search
        size="small"
        @change="(value) => onFieldChange(index, String(value))"
      />
      <Select
        :options="operatorOptions(fieldKey(filter))"
        :value="filter.operator"
        class="op-select"
        size="small"
        @change="(value) => onOperatorChange(index, String(value))"
      />
      <Input
        v-if="!isNoValue(filter.operator)"
        :value="valueText(filter)"
        class="value-input"
        placeholder="值，多个用逗号分隔"
        size="small"
        @change="(event) => onValueChange(index, (event.target as HTMLInputElement).value)"
      />
      <Button
        danger
        size="small"
        type="text"
        @click="removeFilter(index)"
      >
        ×
      </Button>
    </div>
    <Button
      block
      :disabled="!fields.length"
      size="small"
      type="dashed"
      @click="addFilter"
    >
      + 添加筛选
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

.filter-editor {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.filter-row {
  display: flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
}

.field-select {
  flex: 1.2;
  min-width: 0;
}

.op-select {
  width: 92px;
  flex: none;
}

.value-input {
  flex: 1;
  min-width: 0;
}
</style>
