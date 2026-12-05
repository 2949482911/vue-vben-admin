<script lang="ts" setup name="AttributionEvents">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { EventConfigItem } from '#/api/models/attribution';

import { Page, useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, Modal, Switch, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { eventConfigApi } from '#/api/core/attribution';
import { BatchOptionsType, TABLE_COMMON_COLUMNS } from '#/constants/locales';
import { trimStringEdges } from '#/views/attribution/utils/form';

import CreateEvent from './create.vue';
import {
  EVENT_CATEGORY_OPTIONS,
  EVENT_TYPE_OPTIONS,
  getEventCategoryLabel,
  getEventTypeLabel,
} from './enums';

const [CreateEventDrawer, createEventApi] = useVbenDrawer({
  connectedComponent: CreateEvent,
});

function openCreateDrawer(row?: EventConfigItem) {
  if (row?.id) {
    createEventApi.setData(row);
  } else {
    createEventApi.setData({});
  }
  createEventApi.open();
}

/** 状态切换：停用前展示影响面，启停走专用接口 */
async function handlerState(row: EventConfigItem) {
  if (!row.id) return;
  if (row.status !== 1) {
    await eventConfigApi.fetchEnableEvent(String(row.id));
    pageReload();
    return;
  }

  const impact = await eventConfigApi.fetchEventImpact(String(row.id));
  Modal.confirm({
    title: $t('attribution.eventConfig.disableImpact'),
    content: `${$t('attribution.eventConfig.boundStrategyCount')}: ${impact.boundStrategyCount || 0}，${$t('attribution.eventConfig.projectCount')}: ${impact.projectCount || 0}。${$t('attribution.eventConfig.impact7dUnavailable')}`,
    okText: $t('common.confirm'),
    cancelText: $t('common.cancel'),
    async onOk() {
      await eventConfigApi.fetchDisableEvent(String(row.id));
      pageReload();
    },
  });
}

/** 删除 */
async function handlerDelete(row: EventConfigItem) {
  await eventConfigApi.fetchBatchOptions({
    targetIds: [row.id!],
    type: BatchOptionsType.Delete,
    values: {},
  });
  pageReload();
}

const formOptions: VbenFormProps = {
  schema: [
    {
      component: 'Input',
      fieldName: 'eventName',
      label: `${$t('attribution.eventConfig.eventName')}`,
    },
    {
      component: 'Input',
      fieldName: 'eventDisplayName',
      label: `${$t('attribution.eventConfig.eventDisplayName')}`,
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: EVENT_TYPE_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      fieldName: 'eventType',
      label: `${$t('attribution.eventConfig.eventType')}`,
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: EVENT_CATEGORY_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      fieldName: 'eventCategory',
      label: `${$t('attribution.eventConfig.eventCategory')}`,
    },
  ],
  showCollapseButton: true,
  submitOnEnter: true,
  compact: true,
  collapsed: true,
};

const gridOptions: VxeGridProps<EventConfigItem> = {
  border: true,
  checkboxConfig: {
    highlight: true,
    labelField: 'id',
  },
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'eventName',
      title: `${$t('attribution.eventConfig.eventName')}`,
      width: 'auto',
    },
    {
      field: 'eventDisplayName',
      title: `${$t('attribution.eventConfig.eventDisplayName')}`,
      width: 'auto',
    },
    {
      field: 'eventType',
      title: `${$t('attribution.eventConfig.eventType')}`,
      width: 'auto',
      slots: { default: 'eventType' },
    },
    {
      field: 'eventCategory',
      title: `${$t('attribution.eventConfig.eventCategory')}`,
      width: 'auto',
      slots: { default: 'eventCategory' },
    },
    {
      field: 'version',
      title: `${$t('attribution.eventConfig.version')}`,
      width: 80,
    },
    {
      field: 'boundStrategyCount',
      title: `${$t('attribution.eventConfig.boundStrategyCount')}`,
      width: 110,
      slots: { default: 'boundStrategies' },
    },
    {
      field: 'eventValueRequired',
      title: `${$t('attribution.eventConfig.eventValueRequired')}`,
      width: 100,
      slots: { default: 'eventValueRequired' },
    },
    {
      field: 'eventCountEnabled',
      title: `${$t('attribution.eventConfig.eventCountEnabled')}`,
      width: 100,
      slots: { default: 'eventCountEnabled' },
    },
    {
      field: 'callbackPriority',
      title: `${$t('attribution.eventConfig.callbackPriority')}`,
      width: 110,
    },
    {
      field: 'attributionWindowOverride',
      title: `${$t('attribution.eventConfig.attributionWindowOverride')}`,
      width: 120,
    },
    {
      field: 'eventValueType',
      title: `${$t('attribution.eventConfig.eventValueType')}`,
      width: 'auto',
    },
    {
      field: 'isCallbackEvent',
      title: `${$t('attribution.eventConfig.isCallbackEvent')}`,
      width: 'auto',
      slots: { default: 'isCallbackEvent' },
    },
    {
      field: 'isAttributionEvent',
      title: `${$t('attribution.eventConfig.isAttributionEvent')}`,
      width: 'auto',
      slots: { default: 'isAttributionEvent' },
    },
    {
      field: 'isSystem',
      title: `${$t('attribution.eventConfig.isSystem')}`,
      width: 'auto',
      slots: { default: 'isSystem' },
    },
    {
      field: 'sortOrder',
      title: `${$t('attribution.eventConfig.sortOrder')}`,
      width: 'auto',
    },
    {
      field: 'attributeIds',
      title: `${$t('attribution.eventConfig.attributeIds')}`,
      width: 'auto',
      formatter: ({ cellValue }) => (cellValue as any[])?.length ?? 0,
    },
    ...(TABLE_COMMON_COLUMNS as any),
  ],
  height: 'auto',
  keepSource: true,
  pagerConfig: {},
  proxyConfig: {
    ajax: {
      query: async ({ page }, args) => {
        const params = trimStringEdges(args);
        return await eventConfigApi.fetchGetEventConfigList({
          page: page.currentPage,
          pageSize: page.pageSize,
          ...params,
        });
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

function pageReload() {
  gridApi.reload();
}
</script>

<template>
  <Page content-class="p-5" auto-content-height>
    <Grid>
      <template #action="{ row }">
        <Button type="link" @click="openCreateDrawer(row)">
          {{ $t('common.edit') }}
        </Button>
        <Button type="link" danger @click="handlerDelete(row)">
          {{ $t('common.delete') }}
        </Button>
      </template>

      <template #eventType="{ row }">
        <Tag>{{ getEventTypeLabel(row.eventType) }}</Tag>
      </template>

      <template #eventCategory="{ row }">
        <Tag color="blue">{{ getEventCategoryLabel(row.eventCategory) }}</Tag>
      </template>

      <template #isCallbackEvent="{ row }">
        <Tag :color="row.isCallbackEvent ? 'green' : 'default'">
          {{ row.isCallbackEvent ? $t('common.yes') : $t('common.no') }}
        </Tag>
      </template>

      <template #isAttributionEvent="{ row }">
        <Tag :color="row.isAttributionEvent ? 'purple' : 'default'">
          {{ row.isAttributionEvent ? $t('common.yes') : $t('common.no') }}
        </Tag>
      </template>

      <template #isSystem="{ row }">
        <Tag :color="row.isSystem ? 'orange' : 'default'">
          {{ row.isSystem ? $t('common.yes') : $t('common.no') }}
        </Tag>
      </template>

      <template #boundStrategies="{ row }">
        <Tag :color="row.boundStrategyCount ? 'blue' : 'default'">
          {{ row.boundStrategyCount || 0 }}
        </Tag>
        <span
          class="ml-1 text-xs text-gray-400"
          :title="(row.boundStrategyNames || []).join('、')"
        >
          {{ (row.boundStrategyNames || []).slice(0, 1).join('') || '—' }}
        </span>
      </template>

      <template #eventValueRequired="{ row }">
        <Tag :color="row.eventValueRequired ? 'red' : 'default'">
          {{ row.eventValueRequired ? $t('common.yes') : $t('common.no') }}
        </Tag>
      </template>

      <template #eventCountEnabled="{ row }">
        <Tag :color="row.eventCountEnabled ? 'green' : 'default'">
          {{ row.eventCountEnabled ? $t('common.yes') : $t('common.no') }}
        </Tag>
      </template>

      <template #status="{ row }">
        <Switch :checked="row.status === 1" @click="handlerState(row)" />
      </template>

      <template #toolbar-tools>
        <Button type="primary" @click="() => openCreateDrawer()">
          {{ $t('common.create') }}
        </Button>
      </template>
    </Grid>
    <CreateEventDrawer @page-reload="pageReload" />
  </Page>
</template>
