<script lang="ts" setup name="AttributionEventCenter">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionEventItem,
  AttributionEventStatus,
} from '#/api/models/attribution';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';

import { attributionDataApi } from '../../api';
import { notifyExportTask } from '../../utils/exportTask';
import { useAttributionProject } from '../../composables/useAttributionProject';
import {
  ATTRIBUTION_STATUS_OPTIONS,
  attributionStatusMeta,
  displayId,
} from '../../utils/display';
import EventDetailDrawer from './EventDetailDrawer.vue';

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const detailOpen = ref(false);
const activeEventId = ref('');
const exporting = ref(false);

const spanClass = 'col-span-12 md:col-span-6 xl:col-span-4 2xl:col-span-3';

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
        options: projectSelectOptions,
        placeholder: '请选择项目',
        showSearch: true,
        optionFilterProp: 'label',
      },
      fieldName: 'projectId',
      formItemClass: spanClass,
      label: '项目',
      rules: 'required',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '事件名称' },
      fieldName: 'eventName',
      formItemClass: spanClass,
      label: '事件名称',
    },
    {
      component: 'Input',
      componentProps: { allowClear: true, placeholder: '事件类型' },
      fieldName: 'eventType',
      formItemClass: spanClass,
      label: '事件类型',
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: ATTRIBUTION_STATUS_OPTIONS.map((item) => ({
          label: item.label,
          value: item.value,
        })),
        placeholder: '全部状态',
      },
      fieldName: 'attributionStatus',
      formItemClass: spanClass,
      label: '归因状态',
    },
    {
      component: 'RangePicker',
      componentProps: {
        allowClear: true,
        showTime: true,
        valueFormat: 'YYYY-MM-DD HH:mm:ss',
      },
      fieldName: 'timeRange',
      formItemClass: 'col-span-12 md:col-span-6 xl:col-span-4',
      label: '时间',
    },
  ],
};

const gridOptions: VxeGridProps<AttributionEventItem> = {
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
      field: 'eventName',
      minWidth: 220,
      slots: { default: 'event' },
      title: '事件',
    },
    {
      field: 'attributionStatus',
      slots: { default: 'status' },
      title: '归因状态',
      width: 105,
    },
    {
      field: 'eventTime',
      minWidth: 185,
      slots: { default: 'eventTime' },
      title: '时间',
    },
    {
      field: 'deviceMasked',
      minWidth: 160,
      slots: { default: 'device' },
      title: '设备',
    },
    {
      minWidth: 190,
      slots: { default: 'user' },
      title: '用户',
    },
    {
      field: 'sdkAppId',
      minWidth: 180,
      slots: { default: 'strategy' },
      title: 'SDK 策略',
    },
    {
      minWidth: 110,
      slots: { default: 'value' },
      title: '事件值 / 次数',
    },
    {
      field: 'isTest',
      slots: { default: 'isTest' },
      title: '环境',
      width: 80,
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        const values = (formValues ?? {}) as Record<string, any>;
        const pid = String(values.projectId || projectId.value || '');
        if (!pid) return { items: [], total: 0 };
        projectId.value = pid;
        const timeRange = (values.timeRange ?? []) as string[];
        const result = await attributionDataApi.fetchEventList({
          attributionStatus: values.attributionStatus as
            | AttributionEventStatus
            | undefined,
          endTime: timeRange[1],
          eventName: values.eventName?.trim() || undefined,
          eventType: values.eventType?.trim() || undefined,
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: pid,
          startTime: timeRange[0],
        });
        return { items: result.items, total: result.total };
      },
    },
  },
};

const gridEvents = {
  cellClick: ({ row }: { row: AttributionEventItem }) =>
    openDetail(row.eventId),
};

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions,
  gridEvents,
  gridOptions,
});

function openDetail(eventId: string) {
  activeEventId.value = eventId;
  detailOpen.value = true;
}

function userText(row: AttributionEventItem) {
  return (
    row.resolvedUserId ||
    row.userId ||
    row.userUid ||
    row.anonymousId ||
    '—'
  );
}

async function exportEvents() {
  if (exporting.value) return;
  const values = ((await gridApi.formApi?.getValues()) || {}) as Record<string, any>;
  const pid = String(values.projectId || projectId.value || '');
  if (!pid) return;
  const timeRange = (values.timeRange ?? []) as string[];
  exporting.value = true;
  try {
    const response = await attributionDataApi.fetchEventExport({
      attributionStatus: values.attributionStatus as
        | AttributionEventStatus
        | undefined,
      endTime: timeRange[1],
      eventName: values.eventName?.trim() || undefined,
      eventType: values.eventType?.trim() || undefined,
      page: 1,
      projectId: pid,
      startTime: timeRange[0],
    });
    notifyExportTask(response);
  } finally {
    exporting.value = false;
  }
}

async function initProjectFilter() {
  await loadProjectOptions();
  if (!projectId.value) return;
  await gridApi.formApi?.updateSchema([
    {
      componentProps: { options: projectSelectOptions.value },
      fieldName: 'projectId',
    },
  ]);
  const values = { projectId: projectId.value };
  await gridApi.formApi?.setValues(values);
  gridApi.formApi?.setLatestSubmissionValues(values as any);
  gridApi.reload();
}

onMounted(initProjectFilter);
</script>

<template>
  <Page content-class="p-5">
    <div class="events-page">
      <Grid>
        <template #toolbar-tools>
          <Button :loading="exporting" :disabled="!projectId" @click="exportEvents">
            导出事件 CSV
          </Button>
        </template>
        <template #event="{ row }">
          <div class="table-primary">
            {{ row.eventName }}
            <Tag color="blue">{{ row.eventType }}</Tag>
          </div>
          <div class="table-sub">
            {{ row.eventId }} · {{ row.eventCategory }}
          </div>
        </template>
        <template #status="{ row }">
          <Tag :color="attributionStatusMeta(row.attributionStatus).color">
            {{ attributionStatusMeta(row.attributionStatus).label }}
          </Tag>
        </template>
        <template #eventTime="{ row }">
          <div>{{ row.eventTime }}</div>
          <div class="table-sub mono">server: {{ row.serverTime }}</div>
        </template>
        <template #device="{ row }">
          <div class="mono">{{ row.deviceMasked || '—' }}</div>
          <div class="table-sub mono">oaid: {{ row.oaidMasked || '—' }}</div>
        </template>
        <template #user="{ row }">
          <div>{{ userText(row) }}</div>
          <div v-if="row.userName" class="table-sub">{{ row.userName }}</div>
          <div class="table-sub">
            userId: {{ displayId(row.userId) }} · anonymousId:
            {{ displayId(row.anonymousId) }}
          </div>
        </template>
        <template #strategy="{ row }">
          <span class="mono">{{ displayId(row.sdkAppId) }}</span>
        </template>
        <template #value="{ row }">
          <div>{{ row.eventValue ?? '—' }}</div>
          <div class="table-sub">count: {{ row.eventCount ?? '—' }}</div>
        </template>
        <template #isTest="{ row }">
          <Tag :color="row.isTest ? 'orange' : 'green'">
            {{ row.isTest ? '测试' : '生产' }}
          </Tag>
        </template>
      </Grid>

      <EventDetailDrawer
        v-model:open="detailOpen"
        :event-id="activeEventId"
        :project-id="projectId"
      />
    </div>
  </Page>
</template>

<style scoped lang="scss">
.events-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;
  min-height: 0;
}

.page-head h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.table-primary {
  font-weight: 500;
}

.table-sub {
  margin-top: 3px;
  font-size: 12px;
  color: hsl(var(--muted-foreground));
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
</style>
