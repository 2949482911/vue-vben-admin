<script setup lang="ts" name="AutoTaskList">
import type { VbenFormProps } from '@vben/common-ui';

import type { AutoTaskItem } from '../types';

import type { VxeGridProps } from '#/adapter/vxe-table';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import {
  Button,
  Card,
  Dropdown,
  Menu,
  MenuItem,
  message,
  Modal,
  Switch,
  Tag,
  Typography,
} from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { autoProxyAdsApi } from '#/api/core';
import LabelList from '#/components/label-list/LabelList.vue';
import { TABLE_COMMON_COLUMNS } from '#/constants/locales';

import {
  AUTO_TASK_STATUS_OPTIONS,
  formatPlatformLabel,
  LAST_EXECUTE_STATUS_META,
  PLATFORM_MODE_OPTIONS,
  queryAutoTasks,
} from '../data';
import AutoTaskEditorDrawer from './AutoTaskEditorDrawer.vue';
import AutoTaskPlanDrawer from './AutoTaskPlanDrawer.vue';

const emit = defineEmits<{ changed: [] }>();

type BatchAction = 'delete' | 'disable' | 'enable';

const BATCH_ACTION_META: Record<
  BatchAction,
  { confirmContent: string; label: string; successText: string }
> = {
  delete: {
    confirmContent: '逻辑删除后列表不再显示，历史执行记录保留',
    label: '批量删除',
    successText: '批量删除成功',
  },
  disable: {
    confirmContent: '任务将停止自动执行',
    label: '批量停用',
    successText: '批量停用成功',
  },
  enable: {
    confirmContent: '将重新计算下次执行时间',
    label: '批量启用',
    successText: '批量启用成功',
  },
};

/** 仅用于按钮可用态，操作时从表格选中行读取真实 ID */
const selectedRows = ref<AutoTaskItem[]>([]);
const statusLoadingId = ref('');

const batchAvailability = computed(() => {
  const rows = selectedRows.value;
  const hasSelection = rows.length > 0;
  return {
    canDelete:
      hasSelection &&
      rows.every((row) => row.status === 1 || row.status === 9),
    canDisable: hasSelection && rows.every((row) => row.status === 1),
    canEnable: hasSelection && rows.every((row) => row.status === 9),
  };
});

const [EditorDrawer, editorApi] = useVbenDrawer({
  connectedComponent: AutoTaskEditorDrawer,
});
const [PlanDrawer, planDrawerApi] = useVbenDrawer({
  connectedComponent: AutoTaskPlanDrawer,
});

function formatTime(value?: string) {
  if (!value) {
    return '—';
  }
  return value.replace('T', ' ').slice(0, 16);
}

const formOptions: VbenFormProps = {
  schema: [
    {
      component: 'Input',
      componentProps: { placeholder: '搜索任务名称' },
      fieldName: 'name',
      label: '任务名称',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: PLATFORM_MODE_OPTIONS,
      },
      fieldName: 'platformModeKey',
      label: '平台',
    },
    {
      component: 'Select',
      componentProps: { allowClear: true, options: AUTO_TASK_STATUS_OPTIONS },
      fieldName: 'status',
      label: '状态',
    },
  ],
  showCollapseButton: true,
  submitOnEnter: false,
};

const gridOptions: VxeGridProps<AutoTaskItem> = {
  border: true,
  height: 'auto',
  keepSource: true,
  checkboxConfig: {
    highlight: true,
    labelField: "id"
  },
  toolbarConfig: {
    custom: true,
    refresh: true,
  },
  columns: [
    {
      field: 'name',
      title: '任务名称',
      minWidth: 190,
      slots: { default: 'name' },
    },
    {
      field: 'platform',
      title: '平台',
      width: 104,
      slots: { default: 'platform' },
    },
    {
      field: 'tags',
      title: '标签',
      width: 128,
      slots: { default: 'tags' },
    },
    {
      field: 'scheduleText',
      title: '执行计划',
      width: 100,
      slots: { default: 'schedule' },
    },
    {
      field: 'nextExecuteTime',
      title: '下次执行',
      width: 143,
      slots: { default: 'nextExecute' },
    },
    {
      field: 'lastExecuteStatus',
      title: '最近执行状态',
      width: 96,
      slots: { default: 'lastExecuteStatus' },
    },
    {
      field: 'lastExecuteTime',
      title: '最近执行时间',
      width: 143,
      slots: { default: 'lastExecuteTime' },
    },
    ...(TABLE_COMMON_COLUMNS as any)
  ],
  pagerConfig: {
    pageSize: 20,
  },
  proxyConfig: {
    ajax: {
      query: async ({ page }, args) => {
        const params = (args ?? {}) as {
          name?: string;
          platformModeKey?: string;
          status?: number;
        };
        const [platform, platformMode] = String(
          params.platformModeKey ?? '',
        ).split('#');
        return await queryAutoTasks({
          name: params.name,
          page: page.currentPage,
          pageSize: page.pageSize,
          platform: platform || undefined,
          platformMode: platformMode || undefined,
          status: params.status,
        });
      },
    },
  },
};

const gridEvents = {
  checkboxAll: ({ records }: { records: AutoTaskItem[] }) => {
    selectedRows.value = records ?? [];
  },
  checkboxChange: ({ records }: { records: AutoTaskItem[] }) => {
    selectedRows.value = records ?? [];
  },
  proxyQuery: () => {
    selectedRows.value = [];
  },
};

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions,
  gridEvents,
  gridOptions,
});

function openEditor(row?: AutoTaskItem) {
  editorApi.setData(row ?? {});
  editorApi.open();
}

function openPlan(row: AutoTaskItem) {
  planDrawerApi.setData(row);
  planDrawerApi.open();
}

function handlePlanEdit(task: AutoTaskItem) {
  planDrawerApi.close();
  editorApi.setData(task);
  editorApi.open();
}

async function toggleStatus(row: AutoTaskItem, checked: boolean) {
  if (!row.id || statusLoadingId.value) return;
  statusLoadingId.value = String(row.id);
  try {
    await autoProxyAdsApi.batchOptions({
      targetIds: [String(row.id)],
      type: checked ? 'enable' : 'disable',
      values: {},
    } as any);
    message.success(checked ? '已启用' : '已停用');
    await gridApi.reload();
    emit('changed');
  } catch (error: any) {
    message.error(error?.message ?? (checked ? '启用失败' : '停用失败'));
  } finally {
    statusLoadingId.value = '';
  }
}

function handleEditorSuccess() {
  gridApi.reload();
  emit('changed');
}

function handleBatchOptions(action: BatchAction) {
  const records: AutoTaskItem[] = gridApi.grid?.getCheckboxRecords?.() ?? [];
  const targetIds = records.map((row) => String(row.id));
  if (targetIds.length === 0) {
    message.warning('请先选择任务');
    return;
  }

  const meta = BATCH_ACTION_META[action];
  Modal.confirm({
    cancelText: '取消',
    content: meta.confirmContent,
    okButtonProps: action === 'delete' ? { danger: true } : undefined,
    okText: '确定',
    title: meta.label,
    async onOk() {
      try {
        await autoProxyAdsApi.batchOptions({
          targetIds,
          type: action,
          values: {},
        });
        message.success(meta.successText);
        const planTask = planDrawerApi.getData() as AutoTaskItem | undefined;
        if (planTask && targetIds.includes(String(planTask.id))) {
          planDrawerApi.close();
        }
        await gridApi.reload();
        emit('changed');
      } catch (error: any) {
        message.error(error?.message ?? '批量操作失败');
      }
    },
  });
}

defineExpose({ createTask: () => openEditor() });
</script>

<template>
  <Card :bordered="false" class="auto-task-list-card h-full" title="任务列表">
    <Grid class="h-full">
      <template #toolbar-tools>
        <Dropdown trigger="click" placement="bottomCenter">
          <Button
            class="mr-2"
            :disabled="selectedRows.length === 0"
          >
            批量操作
          </Button>
          <template #overlay>
            <Menu>
              <MenuItem
                :disabled="!batchAvailability.canEnable"
                @click="handleBatchOptions('enable')"
              >
                批量启用
              </MenuItem>
              <MenuItem
                :disabled="!batchAvailability.canDisable"
                @click="handleBatchOptions('disable')"
              >
                批量停用
              </MenuItem>
              <MenuItem
                danger
                :disabled="!batchAvailability.canDelete"
                @click="handleBatchOptions('delete')"
              >
                批量删除
              </MenuItem>
            </Menu>
          </template>
        </Dropdown>
        <Button type="primary" @click="openEditor()">+ 新建自动任务</Button>
      </template>

      <template #name="{ row }">
        <div class="flex min-w-0 flex-col">
          <Typography.Text class="truncate font-medium" :title="row.name">
            {{ row.name }}
          </Typography.Text>
          <Typography.Text
            class="truncate text-xs"
            type="secondary"
            :title="row.projectName"
          >
            {{ row.projectName || '—' }}
          </Typography.Text>
        </div>
      </template>

      <template #platform="{ row }">
        <Tag :bordered="false">
          {{ formatPlatformLabel(row.platform, row.platformMode) }}
        </Tag>
      </template>

      <template #tags="{ row }">
        <LabelList :labels="row.tags" />
      </template>

      <template #status="{ row }">
        <Switch
          :checked="row.status === 1"
          :loading="statusLoadingId === String(row.id)"
          :checked-children="$t('common.enable')"
          :un-checked-children="$t('common.disable')"
          @change="(checked) => toggleStatus(row, Boolean(checked))"
        />
      </template>

      <template #schedule="{ row }">
        <span class="block truncate" :title="row.scheduleText">
          {{ row.scheduleText }}
        </span>
      </template>

      <template #nextExecute="{ row }">
        <Typography.Text class="text-xs" type="secondary">
          {{ formatTime(row.nextExecuteTime) }}
        </Typography.Text>
      </template>

      <template #lastExecuteStatus="{ row }">
        <Tag
          v-if="row.lastExecuteStatus"
          :bordered="false"
          :color="
            LAST_EXECUTE_STATUS_META[row.lastExecuteStatus]?.color || 'default'
          "
        >
          {{
            LAST_EXECUTE_STATUS_META[row.lastExecuteStatus]?.label ||
            row.lastExecuteStatus
          }}
        </Tag>
        <Typography.Text v-else type="secondary" class="text-xs">
          未执行
        </Typography.Text>
      </template>

      <template #lastExecuteTime="{ row }">
        <Typography.Text class="text-xs" type="secondary">
          {{ formatTime(row.lastExecuteTime) }}
        </Typography.Text>
      </template>

      <template #action="{ row }">
        <Button type="link" size="small" @click="openPlan(row)">
          计划卡
        </Button>
      </template>
    </Grid>

    <EditorDrawer @success="handleEditorSuccess" />
    <PlanDrawer @changed="handleEditorSuccess" @edit="handlePlanEdit" />
</Card>
</template>

<style scoped lang="scss">
.auto-task-list-card {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.auto-task-list-card :deep(.ant-card-head) {
  flex: none;
}

.auto-task-list-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0 16px 16px;
}
</style>
