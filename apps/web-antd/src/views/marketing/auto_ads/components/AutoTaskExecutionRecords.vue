<script setup lang="ts" name="AutoTaskExecutionRecords">
import type { VxeGridProps } from '#/adapter/vxe-table';
import type { AutoProxyExecutionRecord } from '#/api/models/auto_proxy_ads';

import { ref } from 'vue';

import { Alert, Button, Card, Empty, Space, Tag, Typography } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { autoProxyAdsApi } from '#/api/core';
import { getLabelColor } from '#/views/marketing/account/label/constants';

const props = defineProps<{
  taskId: number | string;
}>();

const DETAIL_STATUS_META: Record<string, { color: string; text: string }> = {
  blocked: { color: 'orange', text: '已阻断' },
  failed: { color: 'red', text: '失败' },
  partial: { color: 'orange', text: '部分成功' },
  pending: { color: 'default', text: '待执行' },
  running: { color: 'blue', text: '执行中' },
  skipped: { color: 'default', text: '已跳过' },
  success: { color: 'green', text: '成功' },
};

const total = ref(0);
const loadError = ref('');

const gridOptions: VxeGridProps<AutoProxyExecutionRecord> = {
  border: true,
  height: 320,
  keepSource: true,
  columns: [
    { field: 'executeTime', title: '执行时间', width: 140 },
    {
      field: 'labelId',
      title: '产品标签',
      width: 120,
      slots: { default: 'label' },
    },
    {
      field: 'detailStatus',
      title: '状态',
      width: 76,
      slots: { default: 'detailStatus' },
    },
    {
      field: 'batchTaskId',
      title: '批创任务',
      width: 180,
      showOverflow: 'tooltip',
    },
    {
      align: 'right',
      field: 'totalAdCount',
      title: '广告数',
      width: 68,
    },
    {
      align: 'right',
      field: 'advertiserIds',
      title: '账户数',
      width: 68,
      slots: { default: 'advertiserIds' },
    },
    {
      field: 'links',
      title: '配置 / 广告 JSON',
      width: 120,
      slots: { default: 'links' },
    },
    {
      field: 'errorMsg',
      minWidth: 130,
      showOverflow: 'tooltip',
      slots: { default: 'errorMsg' },
      title: '失败原因',
    },
  ],
  pagerConfig: {
    pageSize: 10,
    pageSizes: [10, 20, 50],
  },
  proxyConfig: {
    ajax: {
      query: async ({ page }) => {
        loadError.value = '';
        if (!props.taskId) {
          total.value = 0;
          return { items: [], total: 0 };
        }
        try {
          const res = await autoProxyAdsApi.fetchExecuteRecords({
            page: page.currentPage,
            pageSize: page.pageSize,
            taskId: props.taskId,
          });
          total.value = res?.total ?? 0;
          return { items: res?.items ?? [], total: res?.total ?? 0 };
        } catch (error: any) {
          total.value = 0;
          loadError.value = error?.message ?? '执行记录加载失败';
          return { items: [], total: 0 };
        }
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ gridOptions });

function reload() {
  void gridApi.query();
}

defineExpose({ reload });
</script>

<template>
  <Card title="执行记录">
    <template #extra>
      <Space :size="8">
        <Typography.Text type="secondary" class="text-xs">
          共 {{ total }} 条
        </Typography.Text>
        <Button size="small" @click="reload">刷新</Button>
      </Space>
    </template>

    <Alert
      v-if="loadError"
      class="mb-3"
      show-icon
      type="warning"
      :message="loadError"
    />

    <Grid>
      <template #label="{ row }">
        <Tag
          :bordered="false"
          :color="getLabelColor(row.labelName || String(row.labelId ?? ''))"
        >
          {{ row.labelName || row.labelId || '—' }}
        </Tag>
      </template>

      <template #detailStatus="{ row }">
        <Tag
          :bordered="false"
          :color="DETAIL_STATUS_META[row.detailStatus]?.color ?? 'default'"
        >
          {{ DETAIL_STATUS_META[row.detailStatus]?.text ?? row.detailStatus }}
        </Tag>
      </template>

      <template #advertiserIds="{ row }">
        {{ row.advertiserIds?.length ?? 0 }}
      </template>

      <template #links="{ row }">
        <Space v-if="row.configArea || row.fullParamsData" :size="8">
          <Typography.Link
            v-if="row.configArea"
            :href="row.configArea"
            target="_blank"
          >
            配置区
          </Typography.Link>
          <Typography.Link
            v-if="row.fullParamsData"
            :href="row.fullParamsData"
            target="_blank"
          >
            FullParams
          </Typography.Link>
        </Space>
        <Typography.Text v-else type="secondary">—</Typography.Text>
      </template>

      <template #errorMsg="{ row }">
        <Typography.Text v-if="row.errorMsg" class="text-xs" type="danger">
          {{ row.errorMsg }}
        </Typography.Text>
        <Typography.Text v-else type="secondary">—</Typography.Text>
      </template>

      <template #empty>
        <Empty
          :image="Empty.PRESENTED_IMAGE_SIMPLE"
          description="暂无执行记录"
        />
      </template>
    </Grid>
  </Card>
</template>
