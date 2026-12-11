<script lang="ts" setup name="AttributionCallbackRatioEditor">
import type { AttributionCallbackRatio } from '#/api/models/attribution';

import { computed } from 'vue';

import { Alert, InputNumber, Radio } from 'ant-design-vue';

import { RATIO_MODE_OPTIONS, VALUE_MODE_OPTIONS } from './constants';

const props = withDefaults(
  defineProps<{
    modelValue?: AttributionCallbackRatio;
    showValueMode?: boolean;
  }>(),
  { modelValue: () => ({ mode: 'ALL' }), showValueMode: true },
);

const emit = defineEmits<{
  'update:modelValue': [value: AttributionCallbackRatio];
}>();

const ratio = computed(
  () =>
    ({
      randomPercent: 100,
      cycleSize: 10,
      cycleCount: 1,
      ...props.modelValue,
      mode: props.modelValue?.mode || 'ALL',
    }) as AttributionCallbackRatio,
);

function patch(values: Partial<AttributionCallbackRatio>) {
  emit('update:modelValue', { ...ratio.value, ...values });
}
</script>

<template>
  <div class="ratio-editor">
    <Radio.Group
      :options="RATIO_MODE_OPTIONS"
      :value="ratio.mode"
      button-style="solid"
      option-type="button"
      size="small"
      @change="(e: any) => patch({ mode: e.target.value })"
    />

    <div v-if="ratio.mode === 'NONE'" class="ratio-warning">
      <Alert
        message="全部扣除即扣量：该组命中的事件不会产生媒体回传。"
        show-icon
        type="warning"
      />
    </div>

    <div v-else-if="ratio.mode === 'RANDOM'" class="ratio-row">
      <span class="ratio-label">随机系数</span>
      <InputNumber
        :max="100"
        :min="0"
        :precision="0"
        :value="ratio.randomPercent"
        addon-after="%"
        class="!w-36"
        size="small"
        @change="(v: any) => patch({ randomPercent: Number(v) || 0 })"
      />
      <span class="ratio-hint">按概率回传，其余扣除</span>
    </div>

    <div v-else-if="ratio.mode === 'CYCLE'" class="ratio-row">
      <span class="ratio-label">每</span>
      <InputNumber
        :min="1"
        :precision="0"
        :value="ratio.cycleSize"
        class="!w-24"
        size="small"
        @change="(v: any) => patch({ cycleSize: Number(v) || 1 })"
      />
      <span class="ratio-label">条回传</span>
      <InputNumber
        :min="1"
        :precision="0"
        :value="ratio.cycleCount"
        class="!w-24"
        size="small"
        @change="(v: any) => patch({ cycleCount: Number(v) || 1 })"
      />
      <span class="ratio-label">条</span>
    </div>

    <div v-if="showValueMode" class="ratio-value">
      <span class="ratio-label">回传内容</span>
      <Radio.Group
        :options="VALUE_MODE_OPTIONS"
        :value="ratio.valueMode || ''"
        option-type="button"
        size="small"
        @change="(e: any) => patch({ valueMode: e.target.value || undefined })"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.ratio-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: hsl(var(--muted) / 40%);
  border-radius: 8px;
}

.ratio-row,
.ratio-value {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.ratio-label {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.ratio-hint {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.ratio-warning {
  font-size: 12px;
}
</style>
