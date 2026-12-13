<script lang="ts" setup name="AttributionConditionGroupsEditor">
import type {
  AttributionCallbackConditionGroup,
  AttributionCallbackFilter,
} from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import {
  DeleteOutlined,
  PlusOutlined,
} from '@ant-design/icons-vue';
import {
  Button,
  DatePicker,
  Empty,
  Input,
  InputNumber,
  Radio,
  Select,
  Switch,
  Tag,
} from 'ant-design-vue';

import { eventAttributeApi } from '#/api/core/attribution';

import {
  createEmptyFilter,
  createEmptyGroup,
  getOperatorsByType,
  isMultiValueOperator,
  isNoValueOperator,
  LOGIC_OPTIONS,
  SYSTEM_FIELDS,
  USER_FIELDS,
} from './constants';
import RatioEditor from './RatioEditor.vue';

const props = defineProps<{
  modelValue: AttributionCallbackConditionGroup[];
  projectId?: string;
  templateMode?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: AttributionCallbackConditionGroup[]];
}>();

const eventAttributes = ref<any[]>([]);

watch(
  [() => props.templateMode, () => props.projectId],
  async ([templateMode, projectId]) => {
    if (templateMode) {
      try {
        eventAttributes.value =
          (await eventAttributeApi.fetchTemplatePropertyOptions()) || [];
      } catch {
        eventAttributes.value = [];
      }
      return;
    }
    if (!projectId) {
      eventAttributes.value = [];
      return;
    }
    try {
      const res = (await eventAttributeApi.fetchAttributeList({
        category: '',
        displayName: '',
        name: '',
        type: '',
        page: 1,
        pageSize: 9999,
        projectId,
      })) as unknown as any[] | { items?: any[] };
      eventAttributes.value = Array.isArray(res) ? res : (res.items ?? []);
    } catch {
      eventAttributes.value = [];
    }
  },
  { immediate: true },
);

const fieldGroups = computed(() => [
  { label: '系统字段', options: SYSTEM_FIELDS.map(toOption) },
  {
    label: '事件属性',
    options: eventAttributes.value.map((item) => ({
      label: item.displayName || item.name,
      value: `properties.${item.name}`,
      type: String(item.type || 'STRING').toUpperCase(),
    })),
  },
  { label: '用户属性', options: USER_FIELDS.map(toOption) },
]);

const flatFields = computed(() =>
  fieldGroups.value.flatMap((group) => group.options),
);

function toOption(field: { field: string; label: string; type: string }) {
  return { label: field.label, value: field.field, type: field.type };
}

function getField(field?: string) {
  return flatFields.value.find((item) => item.value === field);
}

function fieldType(field?: string) {
  const type = getField(field)?.type || 'STRING';
  return ['DATETIME', 'NUMBER'].includes(type)
    ? (type as 'DATETIME' | 'NUMBER')
    : 'STRING';
}

function operatorOptions(filter: AttributionCallbackFilter) {
  return getOperatorsByType(fieldType(filter.field));
}

function patchGroup(
  index: number,
  patch: Partial<AttributionCallbackConditionGroup>,
) {
  const next = props.modelValue.map((group, idx) =>
    idx === index ? { ...group, ...patch } : group,
  );
  emit('update:modelValue', next);
}

function patchFilter(
  groupIndex: number,
  filterIndex: number,
  patch: Partial<AttributionCallbackFilter>,
) {
  const group = props.modelValue[groupIndex];
  const filters = (group?.filters || []).map((filter, idx) =>
    idx === filterIndex ? { ...filter, ...patch } : filter,
  );
  patchGroup(groupIndex, { filters });
}

function onFieldChange(groupIndex: number, filterIndex: number, field: string) {
  const operators = getOperatorsByType(fieldType(field));
  patchFilter(groupIndex, filterIndex, {
    field,
    operator: operators[0]?.value || 'EQ',
    value: undefined,
    value2: undefined,
  });
}

function onOperatorChange(
  groupIndex: number,
  filterIndex: number,
  operator: string,
) {
  const filter = props.modelValue[groupIndex]?.filters[filterIndex];
  patchFilter(groupIndex, filterIndex, {
    operator,
    value: isMultiValueOperator(operator)
      ? normalizeMultiValue(filter?.value)
      : filter?.value,
    value2: undefined,
  });
}

function normalizeMultiValue(value: any): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (value === null || value === undefined || value === '') return [];
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function addFilter(groupIndex: number) {
  const group = props.modelValue[groupIndex];
  patchGroup(groupIndex, {
    filters: [...(group?.filters || []), createEmptyFilter()],
  });
}

function removeFilter(groupIndex: number, filterIndex: number) {
  const group = props.modelValue[groupIndex];
  patchGroup(groupIndex, {
    filters: (group?.filters || []).filter((_, idx) => idx !== filterIndex),
  });
}

function addGroup() {
  emit('update:modelValue', [
    ...props.modelValue,
    createEmptyGroup(props.modelValue.length),
  ]);
}

function removeGroup(index: number) {
  emit(
    'update:modelValue',
    props.modelValue.filter((_, idx) => idx !== index),
  );
}

function onRatioChange(
  groupIndex: number,
  ratio: AttributionCallbackConditionGroup['ratio'],
) {
  patchGroup(groupIndex, { ratio });
}
</script>

<template>
  <div class="condition-groups">
    <div v-if="modelValue.length === 0" class="condition-empty">
      <Empty :image-style="{ height: '48px' }" description="未配置条件组，所有事件使用默认比例" />
    </div>

    <div
      v-for="(group, groupIndex) in modelValue"
      :key="groupIndex"
      class="condition-card"
      :class="{ 'is-disabled': !group.enabled }"
    >
      <div class="condition-card-header">
        <div class="flex items-center gap-2">
          <Input
            :value="group.name"
            class="!w-40"
            size="small"
            @change="(e: any) => patchGroup(groupIndex, { name: e.target.value })"
          />
          <Radio.Group
            :options="LOGIC_OPTIONS"
            :value="group.logic"
            button-style="solid"
            option-type="button"
            size="small"
            @change="(e: any) => patchGroup(groupIndex, { logic: e.target.value })"
          />
        </div>
        <div class="flex items-center gap-3">
          <span class="text-xs text-gray-400">
            {{ group.enabled ? '启用' : '已停用' }}
          </span>
          <Switch
            :checked="group.enabled"
            size="small"
            @change="(checked: any) => patchGroup(groupIndex, { enabled: Boolean(checked) })"
          />
          <Button danger size="small" type="text" @click="removeGroup(groupIndex)">
            <template #icon><DeleteOutlined /></template>
            删除
          </Button>
        </div>
      </div>

      <div class="condition-card-body">
        <div class="condition-filters">
          <div
            v-for="(filter, filterIndex) in group.filters"
            :key="filterIndex"
            class="filter-row"
          >
            <div class="filter-index">{{ filterIndex + 1 }}</div>
            <Select
              :options="fieldGroups"
              :value="filter.field"
              class="filter-field"
              option-filter-prop="label"
              placeholder="选择字段"
              show-search
              size="small"
              @change="(v: any) => onFieldChange(groupIndex, filterIndex, String(v))"
            />
            <Tag
              v-if="filter.field?.startsWith('user.')"
              color="orange"
              class="filter-hint"
            >
              依赖用户画像
            </Tag>
            <Select
              :options="operatorOptions(filter)"
              :value="filter.operator"
              class="filter-operator"
              size="small"
              @change="(v: any) => onOperatorChange(groupIndex, filterIndex, String(v))"
            />

            <template v-if="!isNoValueOperator(filter.operator)">
              <DatePicker
                v-if="fieldType(filter.field) === 'DATETIME' && filter.operator !== 'BETWEEN'"
                :value="filter.value as any"
                class="filter-value"
                show-time
                size="small"
                value-format="YYYY-MM-DD HH:mm:ss"
                @change="(v: any) => patchFilter(groupIndex, filterIndex, { value: v })"
              />
              <InputNumber
                v-else-if="fieldType(filter.field) === 'NUMBER' && filter.operator !== 'BETWEEN'"
                :value="filter.value as any"
                class="filter-value"
                size="small"
                @change="(v: any) => patchFilter(groupIndex, filterIndex, { value: v })"
              />
              <Select
                v-else-if="isMultiValueOperator(filter.operator)"
                mode="tags"
                :value="normalizeMultiValue(filter.value)"
                class="filter-value"
                placeholder="输入后回车，可多值"
                size="small"
                @change="(v: any) => patchFilter(groupIndex, filterIndex, { value: v })"
              />
              <div
                v-else-if="filter.operator === 'BETWEEN'"
                class="filter-range"
              >
                <Input
                  :value="filter.value as any"
                  placeholder="下界"
                  size="small"
                  @change="(e: any) => patchFilter(groupIndex, filterIndex, { value: e.target.value })"
                />
                <span class="text-xs text-gray-400">至</span>
                <Input
                  :value="filter.value2 as any"
                  placeholder="上界"
                  size="small"
                  @change="(e: any) => patchFilter(groupIndex, filterIndex, { value2: e.target.value })"
                />
              </div>
              <Input
                v-else
                :value="filter.value as any"
                class="filter-value"
                placeholder="条件值"
                size="small"
                @change="(e: any) => patchFilter(groupIndex, filterIndex, { value: e.target.value })"
              />
            </template>

            <div class="filter-window">
              <InputNumber
                :max="720"
                :min="0"
                :value="filter.windowHours"
                placeholder="时间窗"
                size="small"
                @change="(v: any) => patchFilter(groupIndex, filterIndex, { windowHours: v })"
              />
              <span class="text-xs text-gray-400">小时内</span>
            </div>

            <Button
              danger
              size="small"
              type="text"
              @click="removeFilter(groupIndex, filterIndex)"
            >
              <template #icon><DeleteOutlined /></template>
            </Button>
          </div>

          <Button
            class="add-filter"
            size="small"
            type="dashed"
            @click="addFilter(groupIndex)"
          >
            <template #icon><PlusOutlined /></template>
            添加条件
          </Button>
        </div>

        <div class="condition-ratio">
          <div class="condition-ratio-title">命中后的回传比例</div>
          <RatioEditor
            :model-value="group.ratio"
            @update:model-value="(v) => onRatioChange(groupIndex, v)"
          />
          <Input
            :value="group.remark"
            class="mt-2"
            placeholder="该条件组备注（可选）"
            size="small"
            @change="(e: any) => patchGroup(groupIndex, { remark: e.target.value })"
          />
        </div>
      </div>
    </div>

    <Button block type="dashed" @click="addGroup">
      <template #icon><PlusOutlined /></template>
      新增条件组
    </Button>
    <div class="condition-tip">
      条件组对全部事件映射整体生效；多个条件组按顺序评估，首个命中的组生效，均未命中时使用下方默认比例。
    </div>
  </div>
</template>

<style scoped lang="scss">
.condition-groups {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.condition-empty {
  padding: 12px;
  background: hsl(var(--muted) / 30%);
  border: 1px dashed hsl(var(--border));
  border-radius: 8px;
}

.condition-card {
  overflow: hidden;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 10px;
  transition: opacity 0.2s;
}

.condition-card.is-disabled {
  opacity: 0.6;
}

.condition-card-header {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: hsl(var(--muted) / 45%);
  border-bottom: 1px solid hsl(var(--border));
}

.condition-card-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  padding: 12px;
}

.condition-filters {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px;
  background: hsl(var(--muted) / 25%);
  border-radius: 8px;
}

.filter-index {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 50%;
}

.filter-field {
  min-width: 150px;
  flex: 1;
}

.filter-operator {
  width: 116px;
  flex: none;
}

.filter-hint {
  flex: none;
  margin-inline-end: 0;
  font-size: 11px;
}

.filter-value {
  min-width: 120px;
  flex: 1;
}

.filter-range {
  display: flex;
  flex: 1;
  gap: 6px;
  align-items: center;
  min-width: 160px;
}

.filter-window {
  display: flex;
  flex: none;
  gap: 4px;
  align-items: center;
}

.filter-window :deep(.ant-input-number) {
  width: 84px;
}

.add-filter {
  align-self: flex-start;
}

.condition-ratio {
  min-width: 0;
  padding-left: 16px;
  border-left: 1px dashed hsl(var(--border));
}

.condition-ratio-title {
  margin-bottom: 8px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.condition-tip {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

@media (max-width: 1100px) {
  .condition-card-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .condition-ratio {
    padding-top: 12px;
    padding-left: 0;
    border-top: 1px dashed hsl(var(--border));
    border-left: 0;
  }
}
</style>
