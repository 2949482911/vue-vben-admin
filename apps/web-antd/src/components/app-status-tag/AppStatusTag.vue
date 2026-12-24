<script setup lang="ts" name="AppStatusTag">
import { computed } from 'vue';

import { Tag } from 'ant-design-vue';

const TONE_COLORS: Record<string, string> = {
  cyan: 'cyan',
  danger: 'red',
  info: 'blue',
  neutral: 'default',
  purple: 'purple',
  success: 'green',
  warning: 'orange',
};

const props = withDefaults(
  defineProps<{
    bordered?: boolean;
    color?: string;
    hint?: string;
    label?: string;
    tone?: string;
  }>(),
  {
    bordered: false,
    color: '',
    hint: '',
    label: '',
    tone: 'neutral',
  },
);

const tagColor = computed(
  () => props.color || TONE_COLORS[props.tone] || 'default',
);
</script>

<template>
  <Tag
    :bordered="bordered"
    :color="tagColor"
    :title="hint || undefined"
  >
    <slot>{{ label }}</slot>
  </Tag>
</template>
