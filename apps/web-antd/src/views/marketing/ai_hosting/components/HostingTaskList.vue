<script setup lang="ts" name="HostingTaskList">
/**
 * AI 智能托管 — 托管任务列表（统一工作台左栏）
 *
 * vxe-grid（useVbenVxeGrid）承载任务表，沿用现有接口与全部操作：
 * 创建 / 编辑 / 日志 / 启用停用 / 删除；按原型收敛展示列与筛选。
 * 头部只保留紧凑计数（运行中 / 已暂停 / 异常 / 今日执行）。
 */
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { HostingTask } from '#/api/models/ai_hosting';
import type { BatchOptions } from '#/api/models/core';

import { onMounted, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import {
  EllipsisOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons-vue';
import {
  Badge,
  Button,
  Card,
  Dropdown,
  Flex,
  Menu,
  MenuItem,
  message,
  Modal,
  Space, Switch,
  Tag,
  Typography
} from "ant-design-vue";

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { aiHostingApi } from '#/api/core';
import AppEmptyState from '#/components/app-empty-state/AppEmptyState.vue';
import { BatchOptionsType, TABLE_COMMON_COLUMNS } from "#/constants/locales";
import { getPlatformColor, getPlatformLabel } from '#/constants/platform';
import { trimObject } from '#/utils/trim';

import { $t } from "../../../../../../../packages/locales/src";
import {
  EXECUTION_MODE_MAP,
  HOSTING_STATUS_MAP,
  HOSTING_STATUS_OPTIONS,
  HOSTING_PLATFORM_OPTIONS,
  TARGET_LEVEL_LABEL,
} from '../constants';
import CreateHostingTask from '../create.vue';
import HostingLogDrawer from '../HostingLogDrawer.vue';

// ==================== 创建/编辑抽屉 ====================

const [CreateDrawer, createApi] = useVbenDrawer({
  connectedComponent: CreateHostingTask,
});

function openCreateDrawer(row?: HostingTask) {
  createApi.setData(row?.id ? row : {});
  createApi.open();
}

// ==================== 日志抽屉 ====================

const [LogDrawer, logApi] = useVbenDrawer({
  connectedComponent: HostingLogDrawer,
});

function viewLog(row: HostingTask) {
  logApi.setData({ taskId: row.id, taskName: row.name });
  logApi.open();
}

// ==================== 紧凑计数 ====================

const summary = ref({ error: 0, paused: 0, running: 0, todayExec: 0 });
const summaryLoading = ref(false);
/** 当前已提交的筛选条件是否生效（仅用于空态文案） */
const hasFilters = ref(false);

async function fetchSummary() {
  summaryLoading.value = true;
  try {
    const [runningRes, pausedRes, errorRes, statsRes] = await Promise.all([
      aiHostingApi.fetchTaskList({
        page: 1,
        pageSize: 1,
        taskStatus: 'running',
      }),
      aiHostingApi.fetchTaskList({ page: 1, pageSize: 1, taskStatus: 'paused' }),
      aiHostingApi.fetchTaskList({ page: 1, pageSize: 1, taskStatus: 'error' }),
      aiHostingApi.fetchStats({}).catch(() => null),
    ]);
    summary.value = {
      error: errorRes?.total ?? 0,
      paused: pausedRes?.total ?? 0,
      running: runningRes?.total ?? 0,
      todayExec: statsRes?.todayExecCount ?? 0,
    };
  } catch {
    // 计数失败不影响任务表主流程，保留上一次读数
  } finally {
    summaryLoading.value = false;
  }
}

// ==================== 状态操作 ====================

/** 启用 / 停用（按 status 字段：1 启用，9 停用） */
async function toggleStatus(row: HostingTask) {
  if (!row.id) {
    return;
  }
  const enabled = row.status === 1;
  const action = enabled
    ? BatchOptionsType.DISABLE
    : BatchOptionsType.Enable;
  await aiHostingApi.fetchBatchOptions({
    targetIds: [row.id],
    type: action,
    values: {},
  } as BatchOptions);
  message.success(enabled ? '已停用' : '已启用');
  await gridApi.reload();
  await fetchSummary();
}

/** 删除（二次确认） */
function handleDelete(row: HostingTask) {
  if (!row.id) {
    return;
  }
  Modal.confirm({
    title: '删除托管任务',
    content: `确认删除「${row.name}」？删除后任务不再执行。`,
    okText: '删除',
    okButtonProps: { danger: true },
    cancelText: '取消',
    async onOk() {
      await aiHostingApi.fetchBatchOptions({
        targetIds: [row.id as string],
        type: BatchOptionsType.Delete,
        values: {},
      } as BatchOptions);
      message.success('删除成功');
      await gridApi.reload();
      await fetchSummary();
    },
  });
}

// ==================== 表格配置 ====================

const formOptions: VbenFormProps = {
  schema: [
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '搜索任务名称' },
      fieldName: 'name',
      hideLabel: true,
      label: '任务名称',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: HOSTING_PLATFORM_OPTIONS,
        placeholder: '全部平台',
      },
      fieldName: 'platform',
      hideLabel: true,
      label: '平台',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: HOSTING_STATUS_OPTIONS,
        placeholder: '全部状态',
      },
      fieldName: 'taskStatus',
      hideLabel: true,
      label: '状态',
    },
  ],
  actionLayout: 'inline',
  compact: true,
  resetButtonOptions: { content: '重置' },
  showCollapseButton: false,
  submitButtonOptions: { content: '搜索' },
  submitOnEnter: false,
  wrapperClass: 'grid-cols-[minmax(0,1fr)_132px_124px_auto]',
};

const gridOptions: VxeGridProps<HostingTask> = {
  border: true,
  height: 'auto',
  keepSource: true,
  // 显式开启响应式：父容器（两栏栅格比例）变化时重新计算列宽
  autoResize: true,
  // 任务列是「名称 + 平台/层级/规则/广告数」两行，需放开默认单行省略按内容自适应行高
  showOverflow: false,
  columns: [
    {
      field: 'name',
      title: '任务',
      // 使用 minWidth：剩余宽度由任务列吸收，其他列保持各自的紧凑宽度
      slots: { default: 'task' },
      width: 'auto',
      align: 'left',
    },
    {
      field: 'taskStatus',
      title: '状态',
      width: 'auto',
      slots: { default: 'taskStatus' },
      align: 'left',
    },
    {
      field: 'executionMode',
      title: '模式',
      width: 'auto',
      slots: { default: 'executionMode' },
      align: 'left',
    },
    {
      field: 'stats.todayExecCount',
      title: '今日执行',
      width: 'auto',
      slots: { default: 'todayExec' },
      align: 'left',
    },
    {
      field: 'nextPollTime',
      title: '执行时间',
      width: 'auto',
      slots: { default: 'pollTime' },
      align: 'left',
    },
    ...TABLE_COMMON_COLUMNS as any
  ],
  pagerConfig: {},
  proxyConfig: {
    ajax: {
      query: async ({ page }, args) => {
        const params = trimObject(args);
        hasFilters.value = Object.values(params ?? {}).some(
          (value) => value !== undefined && value !== null && value !== '',
        );
        return await aiHostingApi.fetchTaskList({
          page: page.currentPage,
          pageSize: page.pageSize,
          ...params,
        });
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

/** 空态「清空筛选」：重置表单后同步最新提交值，再刷新表格 */
async function resetFilters() {
  await gridApi.formApi?.reset();
  const values = (await gridApi.formApi?.getValues()) ?? {};
  gridApi.formApi?.setLatestSubmissionValues(values as any);
  gridApi.reload();
}

function pageReload() {
  gridApi.reload();
  void fetchSummary();
}

function refreshAll() {
  gridApi.reload();
  void fetchSummary();
}

/** 执行时间：统一到 MM-DD HH:mm */
function formatTaskTime(value?: string): string {
  if (!value) {
    return '';
  }
  const text = String(value).replace('T', ' ');
  const date = text.match(/\d{4}-(\d{2})-(\d{2})/);
  const clock = text.match(/\d{2}:\d{2}/);
  if (date && clock) {
    return `${date[1]}-${date[2]} ${clock[0]}`;
  }
  return clock ? clock[0] : text;
}

/** 状态小圆点（antd Badge status） */
const HOSTING_BADGE_STATUS: Record<
  string,
  'default' | 'error' | 'success'
> = {
  error: 'error',
  paused: 'default',
  running: 'success',
};

onMounted(() => {
  void fetchSummary();
});
</script>

<template>
  <Card class="task-card">
    <template #title>
      <Space :size="10" align="center" wrap>
        <Typography.Text strong>托管任务</Typography.Text>
        <Space :size="12" align="center" wrap class="task-summary">
          <Badge status="success" :text="`运行中 ${summary.running}`" />
          <Badge status="default" :text="`已暂停 ${summary.paused}`" />
          <Badge status="error" :text="`异常 ${summary.error}`" />
          <Typography.Text type="secondary">
            今日执行 {{ summary.todayExec }} 次
          </Typography.Text>
        </Space>
      </Space>
    </template>
    <template #extra>
      <Space :size="8">
        <Button
          aria-label="刷新托管任务"
          :loading="summaryLoading"
          size="small"
          type="text"
          @click="refreshAll"
        >
          <template #icon><ReloadOutlined /></template>
        </Button>
        <Button size="small" type="primary" @click="openCreateDrawer()">
          <template #icon><PlusOutlined /></template>
          创建托管任务
        </Button>
      </Space>
    </template>

    <Grid class="task-grid">
      <!-- 任务：名称 + 平台 / 监控层级 / 规则数 / 管理广告数 -->
      <template #task="{ row }">
        <Flex vertical :gap="2" class="min-w-0">
          <Typography.Text class="truncate" strong :title="row.name">
            {{ row.name }}
          </Typography.Text>
          <Space :size="4" wrap class="task-meta">
            <Tag :bordered="false" :color="getPlatformColor(row.platform)">
              {{ getPlatformLabel(row.platform) }}
            </Tag>
            <Typography.Text
              :title="(row.rules || []).map((rule) => rule.name).join('、')"
              type="secondary"
            >
              {{ TARGET_LEVEL_LABEL[row.target] || row.target || '-' }} ·
              {{ (row.rules || []).length }} 条规则 · 管理
              {{ row.stats?.managedAdCount ?? 0 }} 广告
            </Typography.Text>
          </Space>
        </Flex>
      </template>

      <template #status="{ row }">
        <Switch
          :checked="row.status === 1"
          :checked-children="$t('common.enable')"
          :un-checked-children="$t('common.disable')"
          @change="() => toggleStatus(row)"
        />
      </template>

      <!-- 状态：小圆点 + 文案 -->
      <template #taskStatus="{ row }">
        <Badge
          :status="HOSTING_BADGE_STATUS[row.taskStatus] || 'default'"
          :text="
            HOSTING_STATUS_MAP[row.taskStatus]?.label || row.taskStatus || '-'
          "
        />
      </template>

      <!-- 模式：低饱和中性 Tag -->
      <template #executionMode="{ row }">
        <Tag :bordered="false">
          {{ EXECUTION_MODE_MAP[row.executionMode] || row.executionMode || '-' }}
        </Tag>
      </template>

      <!-- 今日执行 -->
      <template #todayExec="{ row }">
        <span class="num-cell">
          {{ row.stats?.todayExecCount ?? 0 }}<span class="num-unit"> 次</span>
        </span>
      </template>

      <!-- 执行时间：下次 / 上次 -->
      <template #pollTime="{ row }">
        <Flex vertical :gap="0">
          <Typography.Text
            :type="row.nextPollTime ? undefined : 'secondary'"
            class="text-xs"
          >
            {{ row.nextPollTime ? `下次 ${formatTaskTime(row.nextPollTime)}` : '下次 —' }}
          </Typography.Text>
          <Typography.Text class="text-xs" type="secondary">
            {{ row.lastPollTime ? `上次 ${formatTaskTime(row.lastPollTime)}` : '上次 —' }}
          </Typography.Text>
        </Flex>
      </template>

      <!-- 操作：编辑 / 日志 / 更多（启用停用、删除） -->
      <template #action="{ row }">
        <Space :size="0">
          <Button size="small" type="link" @click="openCreateDrawer(row)">
            编辑
          </Button>
          <Button size="small" type="link" @click="viewLog(row)">
            日志
          </Button>
          <Dropdown placement="bottomRight" trigger="click">
            <Button aria-label="更多操作" size="small" type="text">
              <EllipsisOutlined />
            </Button>
            <template #overlay>
              <Menu>
                <MenuItem @click="toggleStatus(row)">
                  {{ row.status === 1 ? '停用' : '启用' }}
                </MenuItem>
                <MenuItem danger @click="handleDelete(row)">删除</MenuItem>
              </Menu>
            </template>
          </Dropdown>
        </Space>
      </template>

      <!-- 空态：Ant Design Vue Empty（AppEmptyState） -->
      <template #empty>
        <AppEmptyState
          :description="hasFilters ? '没有匹配的托管任务' : '暂无托管任务'"
        >
          <Space v-if="hasFilters" :size="4" direction="vertical">
            <Typography.Text type="secondary">
              换个关键词或清空筛选条件试试
            </Typography.Text>
            <Button size="small" @click="resetFilters">清空筛选</Button>
          </Space>
        </AppEmptyState>
      </template>
    </Grid>
  </Card>

  <!-- 创建/编辑抽屉 -->
  <CreateDrawer @page-reload="pageReload" />

  <!-- 日志抽屉 -->
  <LogDrawer />
</template>

<style scoped lang="scss">
/* 仅保留锁定高度所需的布局声明，其余视觉由 antd 组件 + 主题 token 承担 */
.task-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.task-card :deep(.ant-card-head) {
  flex: none;
  min-height: 44px;
  padding: 0 12px;
}

.task-card :deep(.ant-card-head-title) {
  overflow: visible;
  white-space: normal;
}

.task-card :deep(.ant-card-body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0 12px 8px;
}

.task-grid {
  flex: 1;
  min-height: 0;
}

.task-summary {
  font-size: 12px;
  font-weight: 400;
}

.task-meta {
  font-size: 12px;
}

.num-cell {
  font-variant-numeric: tabular-nums;
}

.num-unit {
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}
</style>
