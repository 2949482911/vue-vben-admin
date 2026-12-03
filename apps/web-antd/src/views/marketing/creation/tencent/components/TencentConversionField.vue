<script setup lang="ts" name="TencentConversionField">
// 营销单元表单里的「转化」字段：展示已选摘要 + 按钮，点击打开账户维度的转化抽屉
import type { AccountInfo } from "#/views/marketing/creation/creation";
import type {
  TencentConversionData,
  TencentConversionSelection
} from "#/views/marketing/creation/tencent/tencent";

import { computed, ref, watch } from "vue";

import { useVbenDrawer } from "@vben/common-ui";

import { Button } from "ant-design-vue";

import { RuleMethod } from "#/views/marketing/creation/creation_enums";

import TencentConversionDrawer from "./TencentConversionDrawer.vue";

const props = defineProps<{
  accountInfo: AccountInfo[];
  conversion?: TencentConversionData;
  /** vben form 会注入，忽略即可 */
  modelValue?: unknown;
  onChange?: (data: TencentConversionData) => void;
}>();

const [ConversionDrawerComp, drawerApi] = useVbenDrawer({
  connectedComponent: TencentConversionDrawer
});

function toMap(data: any): Map<string, TencentConversionSelection> {
  return data instanceof Map ? data : new Map(Object.entries(data || {}));
}

const localConversion = ref<TencentConversionData>({
  config: { method: RuleMethod.ACCOUNT },
  data: new Map()
});

watch(
  () => props.conversion,
  (newConversion) => {
    if (newConversion?.data) {
      localConversion.value = {
        config: { ...newConversion.config },
        data: toMap(newConversion.data)
      };
    }
  },
  { immediate: true, deep: true }
);

const selectedCount = computed(
  () => toMap(localConversion.value.data).size
);

const summary = computed(() => {
  const map = toMap(localConversion.value.data);
  const names = [
    ...new Set(
      [...map.values()].map((item) => item.conversionName).filter(Boolean)
    )
  ];
  if (names.length === 0) {
    return "未选择转化，按营销单元优化目标提交";
  }
  return `已选 ${map.size} 个账户：${names.join("、")}`;
});

function openDrawer() {
  drawerApi.setData(localConversion.value);
  drawerApi.open();
}

function updateConversion(data: TencentConversionData) {
  localConversion.value = {
    config: { ...data.config },
    data: toMap(data.data)
  };
  props.onChange?.(data);
}
</script>

<template>
  <div class="conversion-field">
    <span class="conversion-summary" :title="summary">{{ summary }}</span>
    <Button size="small" @click="openDrawer">
      {{ selectedCount > 0 ? "编辑转化" : "选择转化" }}
    </Button>
    <ConversionDrawerComp
      :account-info="accountInfo"
      @update:conversion="updateConversion"
    />
  </div>
</template>

<style scoped lang="scss">
.conversion-field {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
}

.conversion-summary {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
