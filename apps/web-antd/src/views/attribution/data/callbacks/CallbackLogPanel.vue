<script lang="ts" setup name="CallbackLogPanel">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionCallbackLogExportRequest,
  AttributionCallbackLogItem,
  AttributionCallbackLogQuery,
  AttributionCallbackRetryState,
} from '#/api/models/attribution';

import { onMounted, ref, watch } from 'vue';

import { Button, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';

import { attributionDataApi } from '../../api';
import { getMediaLabel } from '../../config/callback_config/constants';
import { notifyExportTask } from '../../utils/exportTask';
import CallbackLogDetailDrawer from './CallbackLogDetailDrawer.vue';

const props = defineProps<{
  endTime?: string;
  projectId: string;
  refreshKey?: number;
  startTime?: string;
}>();

const spanClass = 'col-span-12 md:col-span-6 xl:col-span-4';

const detailOpen = ref(false);
const activeLog = ref<AttributionCallbackLogItem | null>(null);
const activeProjectId = ref('');
const exporting = ref(false);

const formOptions: VbenFormProps = {
  collapsed: false,
  compact: true,
  showCollapseButton: true,
  submitOnEnter: true,
  wrapperClass: 'grid-cols-12',
  schema: [
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: [
          { label: '巨量引擎', value: 'bytedance' },
          { label: '腾讯广告', value: 'tencent' },
          { label: 'OPPO', value: 'oppo' },
          { label: 'Vivo', value: 'vivo' },
          { label: '快手', value: 'kuaishou' },
          { label: '华为', value: 'huawei' },
        ],
        placeholder: '全部平台',
      },
      fieldName: 'platform',
      formItemClass: spanClass,
      label: '媒体平台',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '归因事件名称' },
      fieldName: 'eventName',
      formItemClass: spanClass,
      label: '归因事件',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '如 PURCHASE / 2' },
      fieldName: 'mediaEventType',
      formItemClass: spanClass,
      label: '媒体事件',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: [
          { label: '成功', value: true },
          { label: '失败', value: false },
        ],
        placeholder: '全部结果',
      },
      fieldName: 'success',
      formItemClass: spanClass,
      label: '回传结果',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: [
          { label: '已成功', value: 'SUCCESS' },
          { label: '待重试', value: 'RETRYING' },
          { label: '已达最大次数-死信', value: 'DEAD' },
        ],
        placeholder: '全部重试状态',
      },
      fieldName: 'retryState',
      formItemClass: spanClass,
      label: '重试状态',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: [
          { label: '已告警', value: true },
          { label: '未告警', value: false },
        ],
        placeholder: '全部告警',
      },
      fieldName: 'alerted',
      formItemClass: spanClass,
      label: '告警标记',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: [
          { label: '已扣量', value: true },
          { label: '未扣量', value: false },
        ],
        placeholder: '全部',
      },
      fieldName: 'deducted',
      formItemClass: spanClass,
      label: '扣量',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '错误码' },
      fieldName: 'errorCode',
      formItemClass: spanClass,
      label: '错误码',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '配置 ID' },
      fieldName: 'configId',
      formItemClass: spanClass,
      label: '配置 ID',
    },
  ],
};

function formFilterValues(values: Record<string, any>) {
  const retryState = values.retryState
    ? (String(values.retryState) as AttributionCallbackRetryState)
    : undefined;
  return {
    alerted:
      values.alerted === true || values.alerted === false
        ? Boolean(values.alerted)
        : undefined,
    configId: values.configId?.trim() || undefined,
    deducted:
      values.deducted === true || values.deducted === false
        ? Boolean(values.deducted)
        : undefined,
    endTime: props.endTime,
    errorCode: values.errorCode?.trim() || undefined,
    eventName: values.eventName?.trim() || undefined,
    mediaEventType: values.mediaEventType?.trim() || undefined,
    platform: values.platform || undefined,
    projectId: props.projectId,
    retryState,
    startTime: props.startTime,
    success:
      values.success === true || values.success === false
        ? Boolean(values.success)
        : undefined,
  };
}

const gridOptions: VxeGridProps<AttributionCallbackLogItem> = {
  border: true,
  height: 'auto',
  keepSource: true,
  pagerConfig: { pageSize: 20 },
  showOverflow: false,
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'createTime',
      title: '回传时间',
      width: 170,
      slots: { default: 'createTime' },
    },
    {
      field: 'attributionEventName',
      minWidth: 190,
      title: '归因事件',
      slots: { default: 'event' },
    },
    {
      field: 'platform',
      title: '媒体 / 事件',
      minWidth: 145,
      slots: { default: 'media' },
    },
    {
      field: 'attempt',
      title: '尝试',
      width: 120,
      slots: { default: 'attempt' },
    },
    {
      field: 'retryState',
      title: '重试状态',
      width: 175,
      slots: { default: 'retryState' },
    },
    {
      field: 'success',
      title: '结果 / HTTP',
      width: 150,
      slots: { default: 'result' },
    },
    {
      field: 'errorCode',
      title: '错误码',
      minWidth: 140,
      slots: { default: 'errorCode' },
    },
    {
      field: 'nextRetryTime',
      title: '重试调度',
      width: 180,
      slots: { default: 'nextRetryTime' },
    },
    {
      field: 'alerted',
      title: '告警',
      width: 95,
      slots: { default: 'alerted' },
    },
    {
      field: 'action',
      title: '操作',
      width: 82,
      fixed: 'right',
      slots: { default: 'action' },
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        if (!props.projectId) return { items: [], total: 0 };
        const values = (formValues ?? {}) as Record<string, any>;
        const params: AttributionCallbackLogQuery = {
          ...formFilterValues(values),
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: props.projectId,
        };
        const result = await attributionDataApi.fetchCallbackLogList(params);
        return { items: result.items, total: Number(result.total ?? 0) };
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

async function openDetail(row: AttributionCallbackLogItem) {
  activeLog.value = row;
  activeProjectId.value = props.projectId;
  detailOpen.value = true;
}

async function exportLogs() {
  if (!props.projectId || exporting.value) return;
  const values = ((await gridApi.formApi?.getValues?.()) || {}) as Record<string, any>;
  const payload: AttributionCallbackLogExportRequest = {
    ...formFilterValues(values),
    projectId: props.projectId,
  };
  exporting.value = true;
  try {
    const response = await attributionDataApi.exportCallbackLogs(payload);
    notifyExportTask(response);
  } finally {
    exporting.value = false;
  }
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function retryMeta(row: AttributionCallbackLogItem) {
  if (row.retryState === 'SUCCESS') return { color: 'green', label: '已成功' };
  if (row.retryState === 'RETRYING') return { color: 'orange', label: '待重试' };
  if (row.retryState === 'DEAD') return { color: 'red', label: '已达最大次数-死信' };
  if (row.deducted) return { color: 'orange', label: '已扣量' };
  if (row.success) return { color: 'green', label: '已成功' };
  return { color: 'default', label: '—' };
}

function retrySchedule(row: AttributionCallbackLogItem) {
  if (row.retryState !== 'RETRYING') return '—';
  if (row.nextRetryTime) return prettyTime(row.nextRetryTime);
  return '自动重试中（无固定时间）';
}

function attemptText(row: AttributionCallbackLogItem) {
  if (row.attempt === null || row.attempt === undefined) return '—';
  return row.maxAttempts
    ? `第 ${row.attempt}/${row.maxAttempts} 次`
    : `第 ${row.attempt} 次`;
}

watch(
  () => [props.projectId, props.startTime, props.endTime, props.refreshKey],
  () => {
    if (props.projectId) gridApi.reload();
  },
);

onMounted(() => {
  if (props.projectId) gridApi.reload();
});
</script>

<template>
  <div class="callback-log-panel">
    <div class="log-head">
      <div>
        <strong>回传尝试与重试观测</strong>
        <span>每次条件评估 / 扣量 / 回传尝试记录 attempt、重试状态与告警标记；点击「详情」查看请求与响应报文</span>
      </div>
      <Button :loading="exporting" :disabled="!projectId" size="small" @click="exportLogs">
        导出回传尝试 CSV
      </Button>
    </div>
    <div class="log-grid">
      <Grid>
        <template #createTime="{ row }">
          <span class="mono">{{ prettyTime(row.createTime) }}</span>
        </template>
        <template #event="{ row }">
          <div class="table-primary">
            {{ row.attributionEventName || '—' }}
          </div>
          <div class="table-sub mono" :title="row.eventId">
            {{ row.eventId }}
          </div>
        </template>
        <template #media="{ row }">
          <div>{{ getMediaLabel(row.platform) }}</div>
          <div class="table-sub">
            {{ row.mediaEventType || '—' }} · {{ row.callbackMode || '—' }}
          </div>
        </template>
        <template #attempt="{ row }">
          <span class="attempt-text">{{ attemptText(row) }}</span>
          <div class="table-sub">
            {{ row.latencyMs == null ? '—' : `${row.latencyMs} ms` }}
          </div>
        </template>
        <template #retryState="{ row }">
          <Tag :color="retryMeta(row).color">{{ retryMeta(row).label }}</Tag>
          <div v-if="row.retryState === 'RETRYING'" class="table-sub">
            自动重试中
          </div>
        </template>
        <template #result="{ row }">
          <Tag :color="row.success ? 'green' : 'red'">
            {{ row.success ? '成功' : '失败' }}
          </Tag>
          <div class="table-sub">HTTP {{ row.httpStatus ?? '—' }}</div>
        </template>
        <template #errorCode="{ row }">
          <template v-if="row.errorCode !== null && row.errorCode !== undefined && row.errorCode !== '' && row.errorCode !== 0">
            <span class="mono">{{ row.errorCode }}</span>
            <div v-if="row.errorMsg" class="table-sub" :title="row.errorMsg">
              {{ row.errorMsg }}
            </div>
          </template>
          <span v-else>—</span>
        </template>
        <template #nextRetryTime="{ row }">
          <span :class="{ muted: row.retryState !== 'RETRYING' }">
            {{ retrySchedule(row) }}
          </span>
        </template>
        <template #alerted="{ row }">
          <Tag :color="row.alerted ? 'red' : 'default'">
            {{ row.alerted ? '已告警' : '未告警' }}
          </Tag>
        </template>
        <template #action="{ row }">
          <Button size="small" type="link" @click.stop="openDetail(row)">
            详情
          </Button>
        </template>
      </Grid>
    </div>

    <CallbackLogDetailDrawer
      v-model:open="detailOpen"
      :log="activeLog"
      :project-id="activeProjectId"
    />
  </div>
</template>

<style scoped lang="scss">
.callback-log-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  gap: 10px;
}

.log-head {
  display: flex;
  flex: none;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
}

.log-head strong {
  display: block;
  font-size: 12px;
  color: hsl(var(--foreground));
}

.log-head span {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.log-grid {
  flex: 1;
  min-height: 0;
  height: 100%;
}

.table-primary {
  font-weight: 500;
  color: hsl(var(--foreground));
}

.table-sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attempt-text {
  font-size: 11px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}
</style>
