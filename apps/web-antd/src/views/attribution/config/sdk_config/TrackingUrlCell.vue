<script setup lang="ts">
import { ref } from 'vue';

import { Button, message } from 'ant-design-vue';

const props = defineProps<{
  modelValue?: string;
}>();

const copying = ref(false);

function fallbackCopy(text: string) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  return copied;
}

async function copyLink() {
  if (!props.modelValue || copying.value) return;
  copying.value = true;
  try {
    try {
      await navigator.clipboard.writeText(props.modelValue);
    } catch {
      if (!fallbackCopy(props.modelValue)) {
        throw new Error('copy failed');
      }
    }
    message.success('监测链接已复制');
  } catch {
    message.error('复制失败，请手动复制');
  } finally {
    copying.value = false;
  }
}
</script>

<template>
  <Button
    v-if="modelValue"
    size="small"
    type="link"
    :loading="copying"
    title="复制完整链接"
    @click.stop="copyLink"
  >
    复制
  </Button>
  <span v-else class="text-xs text-muted-foreground">生成后展示</span>
</template>
