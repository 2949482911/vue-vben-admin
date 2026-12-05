<script lang="ts" setup name="AttributionConfigIndex">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { AttributionConfigItem } from '#/api/models/attribution';

import { Page, useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, Switch, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { attributionConfigApi } from '#/api/core/attribution';
import { BatchOptionsType, TABLE_COMMON_COLUMNS } from '#/constants/locales';
import { trimStringEdges } from '#/views/attribution/utils/form';

import CreateAttributionConfig from './create.vue';
import { ATTRIBUTION_MODEL_OPTIONS, getAttributionModelLabel } from './enums';

const [CreateDrawer, createDrawerApi] = useVbenDrawer({
  connectedComponent: CreateAttributionConfig,
});

function openCreateDrawer(row?: AttributionConfigItem) {
  createDrawerApi.setData(row || {});
  createDrawerApi.open();
}

async function handlerState(row: AttributionConfigItem) {
  await attributionConfigApi.fetchBatchOptions({
    targetIds: [row.id!],
    type: row.status === 1 ? BatchOptionsType.DISABLE : BatchOptionsType.Enable,
    values: {},
  });
  pageReload();
}

async function handlerDelete(row: AttributionConfigItem) {
  await attributionConfigApi.fetchBatchOptions({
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
      fieldName: 'name',
      label: `${$t('attribution.attributionConfig.name')}`,
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: ATTRIBUTION_MODEL_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      fieldName: 'attributionModel',
      label: `${$t('attribution.attributionConfig.attributionModel')}`,
    },
  ],
  showCollapseButton: true,
  submitOnEnter: true,
  compact: true,
  collapsed: true,
};

const gridOptions: VxeGridProps<AttributionConfigItem> = {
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
      field: 'name',
      title: `${$t('attribution.attributionConfig.name')}`,
      width: 'auto',
    },
    {
      field: 'version',
      title: `${$t('attribution.attributionConfig.version')}`,
      width: 80,
    },
    {
      field: 'attributionModel',
      title: `${$t('attribution.attributionConfig.attributionModel')}`,
      width: 'auto',
      slots: { default: 'attributionModel' },
    },
    {
      field: 'clickLookbackWindow',
      title: `${$t('attribution.attributionConfig.clickLookbackWindow')}`,
      width: 'auto',
    },
    {
      field: 'exposureLookbackWindow',
      title: `${$t('attribution.attributionConfig.exposureLookbackWindow')}`,
      width: 'auto',
    },
    {
      field: 'ipLookbackWindow',
      title: `${$t('attribution.attributionConfig.ipLookbackWindow')}`,
      width: 'auto',
    },
    {
      field: 'callbackWindow',
      title: `${$t('attribution.attributionConfig.callbackWindow')}`,
      width: 'auto',
    },
    {
      field: 'isDefault',
      title: `${$t('attribution.attributionConfig.isDefault')}`,
      width: 'auto',
      slots: { default: 'isDefault' },
    },
    {
      field: 'idMatchPriority',
      title: `${$t('attribution.attributionConfig.idMatchPriority')}`,
      width: 'auto',
      formatter: ({ cellValue }) =>
        cellValue ? JSON.stringify(cellValue) : '—',
    },
    {
      field: 'description',
      title: `${$t('attribution.attributionConfig.description')}`,
      width: 'auto',
    },
    ...(TABLE_COMMON_COLUMNS as any),
  ],
  keepSource: true,
  pagerConfig: {},
  height: 'auto',
  proxyConfig: {
    ajax: {
      query: async ({ page }, args) => {
        const params = trimStringEdges(args);
        return await attributionConfigApi.fetchConfigList({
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
  <Page>
    <Grid>
      <template #isDefault="{ row }">
        <Tag :color="row.isDefault ? 'blue' : 'default'">
          {{ row.isDefault ? $t('common.yes') : $t('common.no') }}
        </Tag>
      </template>

      <template #attributionModel="{ row }">
        <Tag>{{ getAttributionModelLabel(row.attributionModel) }}</Tag>
      </template>

      <template #status="{ row }">
        <Switch :checked="row.status === 1" @click="handlerState(row)" />
      </template>

      <template #action="{ row }">
        <Button type="link" @click="openCreateDrawer(row)">
          {{ $t('common.edit') }}
        </Button>
        <Button type="link" danger @click="handlerDelete(row)">
          {{ $t('common.delete') }}
        </Button>
      </template>

      <template #toolbar-tools>
        <Button type="primary" @click="() => openCreateDrawer()">
          {{ $t('common.create') }}
        </Button>
      </template>
    </Grid>
    <CreateDrawer @page-reload="pageReload" />
  </Page>
</template>
