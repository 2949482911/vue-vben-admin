<script setup lang="ts" name="TitleSelector">
import type { TitlePackageItem } from '#/api/models';
// 标题包选择组件 - 供后续全媒体批投公用
import type {
  AccountInfo,
  TitlePackageConfigData,
} from '#/views/marketing/creation/creation';

import { computed, ref, watch } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { Alert, Button, Card } from 'ant-design-vue';

import TitlePackageDrawer from '#/views/marketing/creation/components/title/TitlePackageDrawer.vue';
import TitlePackageShow from '#/views/marketing/creation/components/title/TitlePackageShow.vue';
import { RuleMethod } from '#/views/marketing/creation/creation_enums';

const props = defineProps<{
  titlePackage: null | TitlePackageConfigData;
  accountInfo: AccountInfo[];
  platform?: string;
}>();

const emit = defineEmits(['update:titlePackage']);

const [TitlePackageDrawerComp, titlePackageDrawerApi] = useVbenDrawer({
  connectedComponent: TitlePackageDrawer,
});

// 本地标题包数据
const localTitlePackage = ref<TitlePackageConfigData>({
  config: { method: props.titlePackage?.config?.method || 'ALL' },
  data: new Map(),
});

// 计算总标题包数量
const totalCount = computed(() => {
  let total = 0;
  localTitlePackage.value.data.forEach((items) => {
    total += items.length;
  });
  return total;
});

// 打开抽屉
function openTitlePackageDrawerModal() {
  titlePackageDrawerApi.setData({
    config: { method: localTitlePackage.value.config.method },
    data: new Map(localTitlePackage.value.data),
  });
  titlePackageDrawerApi.open();
}

/**
 * 接收抽屉确认回调，更新本地数据并 emit 到最外层
 */
function updateTitlePackage(data: TitlePackageConfigData) {
  localTitlePackage.value = {
    config: { ...data.config },
    data: new Map(data.data),
  };
  emit('update:titlePackage', {
    config: { ...localTitlePackage.value.config },
    data: new Map(localTitlePackage.value.data),
  });
}

/**
 * 清空标题包
 */
function handleClear() {
  localTitlePackage.value.data.clear();
  localTitlePackage.value.config.method = 'ALL';
  emit('update:titlePackage', {
    config: { ...localTitlePackage.value.config },
    data: new Map(),
  });
}

// 监听父组件传入的 titlePackage 变化，实现回显
watch(
  () => props.titlePackage,
  (newPackage) => {
    if (newPackage && newPackage.data) {
      // 处理普通对象转换为 Map（复用策略组时 JSON 序列化后 Map 变成普通对象）
      const dataMap =
        newPackage.data instanceof Map
          ? newPackage.data
          : new Map<string, TitlePackageItem[]>(
              Object.entries(newPackage.data || {}) as Array<
                [string, TitlePackageItem[]]
              >,
            );

      localTitlePackage.value = {
        ...newPackage,
        config: { ...newPackage.config },
        data: dataMap,
      };
    }
  },
  { immediate: true, deep: true },
);
</script>

<template>
  <div class="title-selector-container">
    <Card title="标题包" class="info-card">
      <div class="card-content">
        <template v-if="totalCount > 0">
          <TitlePackageShow
            :data="localTitlePackage.data"
            :method="localTitlePackage.config.method as RuleMethod"
          />
        </template>

        <template v-else>
          <Alert
            type="error"
            message="请选择标题包"
            show-icon
            class="empty-alert"
          />
        </template>
      </div>
      <div class="card-footer">
        <Button v-if="totalCount > 0" type="link" danger @click="handleClear">
清空
</Button>
        <Button type="primary" @click="openTitlePackageDrawerModal">
          {{ totalCount > 0 ? '编辑' : '添加' }}
        </Button>
      </div>
    </Card>

    <TitlePackageDrawerComp
      :account-info="accountInfo"
      :platform="platform"
      @update:title-package="updateTitlePackage"
    />
  </div>
</template>

<style scoped lang="scss">
.title-selector-container {
  display: flex;
  flex: 1; // 让容器高度自适应，匹配父容器的高度
  flex-direction: column;
  width: 100%;
  min-height: 0; // 允许容器收缩，防止内容被挤压
}

.info-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  overflow: hidden;

  // Card 样式优化
  &.ant-card {
    border-radius: 8px;
    box-shadow: 0 2px 8px rgb(0 0 0 / 8%);
    transition: box-shadow 0.3s ease;

    &:hover {
      box-shadow: 0 4px 12px rgb(0 0 0 / 12%);
    }
  }

  :deep(.ant-card-head) {
    min-height: 57px;
    padding: 12px 16px;
    border-bottom: 1px solid rgb(0 0 0 / 6%);
  }

  :deep(.ant-card-body) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: 16px;
    overflow: hidden;
  }
}

.card-content {
  flex: 1;
  padding-bottom: 16px;
  overflow-y: auto;
}

.card-footer {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  justify-content: center; // 居中对齐
  padding-top: 16px;
  border-top: 1px solid rgb(0 0 0 / 6%);
}

.empty-alert {
  margin: 8px 0;
}
</style>
