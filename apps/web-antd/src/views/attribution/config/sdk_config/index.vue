<script lang="ts" setup name="SdkConfigIndex">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { ProjectItem } from '#/api/models';
import type {
  SdkAppConfigItem,
  SdkAppConfigListPageRequest,
} from '#/api/models/attribution';

import { onMounted, ref } from 'vue';

import { Page, useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, message, Modal, Switch, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { sdkConfigApi } from '#/api/core/attribution';
import { BatchOptionsType, TABLE_COMMON_COLUMNS } from '#/constants/locales';
import { trimStringEdges } from '#/views/attribution/utils/form';

import CreateSdkConfig from './create.vue';
import {
  getSdkAccessTypeLabel,
  getSdkEnvLabel,
  SDK_ACCESS_TYPE_OPTIONS,
  SDK_ENV_OPTIONS,
  SDK_STATUS_OPTIONS,
} from './enums';

const [CreateDrawer, createDrawerApi] = useVbenDrawer({
  connectedComponent: CreateSdkConfig,
});

const projectOptions = ref<Array<{ label: string; value: string }>>([]);

async function loadProjects() {
  const res = await sdkConfigApi.fetchAvailableProjects();
  projectOptions.value = (res || []).map((item: ProjectItem) => ({
    label: `${item.name}(${item.id})`,
    value: String(item.id),
  }));
}

function openCreateDrawer(row?: SdkAppConfigItem) {
  createDrawerApi.setData(row || {});
  createDrawerApi.open();
}

async function handlerState(row: SdkAppConfigItem) {
  await sdkConfigApi.fetchBatchOptions({
    targetIds: [row.id!],
    type: row.status === 1 ? BatchOptionsType.DISABLE : BatchOptionsType.Enable,
    values: {},
  });
  pageReload();
}

async function handlerDelete(row: SdkAppConfigItem) {
  await sdkConfigApi.fetchBatchOptions({
    targetIds: [row.id!],
    type: BatchOptionsType.Delete,
    values: {},
  });
  pageReload();
}

function confirmRegenerateKey(row: SdkAppConfigItem) {
  Modal.confirm({
    title: $t('attribution.sdkConfig.regenerateKey'),
    content: $t('attribution.sdkConfig.regenerateKeyDesc'),
    okText: $t('common.confirm'),
    cancelText: $t('common.cancel'),
    async onOk() {
      const sdkKey = await sdkConfigApi.regenerateSdkKey(String(row.id));
      message.success(
        `${$t('attribution.sdkConfig.regenerateKey')}: ${sdkKey}`,
      );
      pageReload();
    },
  });
}

function confirmRegenerateSecret(row: SdkAppConfigItem) {
  Modal.confirm({
    title: $t('attribution.sdkConfig.regenerateSecret'),
    content: $t('attribution.sdkConfig.regenerateSecretDesc'),
    okText: $t('common.confirm'),
    cancelText: $t('common.cancel'),
    async onOk() {
      const appSecret = await sdkConfigApi.regenerateAppSecret(String(row.id));
      Modal.info({
        title: $t('attribution.sdkConfig.secretRotated'),
        content: `${appSecret}\n${$t('attribution.sdkConfig.secretOnce')}`,
        okText: $t('common.confirm'),
        width: 560,
      });
      pageReload();
    },
  });
}

const formOptions: VbenFormProps = {
  schema: [
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: projectOptions,
        placeholder: `${$t('common.choice')}`,
        showSearch: true,
        optionFilterProp: 'label',
      },
      fieldName: 'projectId',
      label: `${$t('attribution.sdkConfig.projectId')}`,
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: SDK_ENV_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      fieldName: 'env',
      label: `${$t('attribution.sdkConfig.env')}`,
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: SDK_ACCESS_TYPE_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      fieldName: 'accessType',
      label: `${$t('attribution.sdkConfig.accessType')}`,
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: SDK_STATUS_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      fieldName: 'status',
      label: `${$t('core.columns.status')}`,
    },
  ],
  showCollapseButton: true,
  submitOnEnter: true,
  compact: true,
};

const gridOptions: VxeGridProps<SdkAppConfigItem> = {
  border: true,
  height: 'auto',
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
      title: `${$t('attribution.sdkConfig.name')}`,
      minWidth: 180,
    },
    {
      field: 'projectName',
      title: `${$t('attribution.sdkConfig.projectName')}`,
      minWidth: 180,
    },
    {
      field: 'env',
      title: `${$t('attribution.sdkConfig.env')}`,
      slots: { default: 'env' },
      width: 100,
    },
    {
      field: 'accessType',
      title: `${$t('attribution.sdkConfig.accessType')}`,
      slots: { default: 'accessType' },
      width: 120,
    },
    {
      field: 'sdkKey',
      title: `${$t('attribution.sdkConfig.sdkKey')}`,
      minWidth: 220,
    },
    {
      field: 'sdkEnabled',
      title: `${$t('attribution.sdkConfig.sdkEnabled')}`,
      slots: { default: 'sdkEnabled' },
      width: 100,
    },
    {
      field: 'appSecretConfigured',
      title: `${$t('attribution.sdkConfig.appSecret')}`,
      slots: { default: 'appSecret' },
      width: 150,
    },
    {
      field: 'attributionConfigName',
      title: `${$t('attribution.sdkConfig.attributionConfigName')}`,
      minWidth: 160,
    },
    {
      field: 'enabledEventIds',
      title: `${$t('attribution.sdkConfig.enabledEventIds')}`,
      formatter: ({ cellValue }) => (cellValue as unknown[])?.length ?? 0,
      width: 110,
    },
    ...(TABLE_COMMON_COLUMNS as any),
  ],
  keepSource: true,
  pagerConfig: {},
  proxyConfig: {
    ajax: {
      query: async ({ page }, args) => {
        const {
          page: _page,
          pageSize: _pageSize,
          ...filters
        } = trimStringEdges(args) as SdkAppConfigListPageRequest;
        return await sdkConfigApi.fetchSdkConfigList({
          page: page.currentPage,
          pageSize: page.pageSize,
          ...filters,
        });
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

function pageReload() {
  gridApi.reload();
}

onMounted(loadProjects);
</script>

<template>
  <Page>
    <Grid>
      <template #env="{ row }">
        <Tag :color="row.env === 'prod' ? 'blue' : 'default'">
          {{ getSdkEnvLabel(row.env) }}
        </Tag>
      </template>

      <template #accessType="{ row }">
        <Tag>{{ getSdkAccessTypeLabel(row.accessType) }}</Tag>
      </template>

      <template #sdkEnabled="{ row }">
        <Tag :color="row.sdkEnabled ? 'green' : 'default'">
          {{ row.sdkEnabled ? $t('common.yes') : $t('common.no') }}
        </Tag>
      </template>

      <template #appSecret="{ row }">
        <Tag :color="row.appSecretConfigured ? 'green' : 'default'">
          {{ row.appSecretConfigured ? $t('common.yes') : $t('common.no') }}
        </Tag>
        <div class="text-xs text-gray-400">
          {{ row.appSecretUpdatedAt || '—' }}
        </div>
      </template>

      <template #action="{ row }">
        <Button type="link" @click="openCreateDrawer(row)">
          {{ $t('common.edit') }}
        </Button>
        <Button type="link" @click="confirmRegenerateKey(row)">
          {{ $t('attribution.sdkConfig.regenerateKey') }}
        </Button>
        <Button type="link" @click="confirmRegenerateSecret(row)">
          {{ $t('attribution.sdkConfig.regenerateSecret') }}
        </Button>
        <Button type="link" danger @click="handlerDelete(row)">
          {{ $t('common.delete') }}
        </Button>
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
    <CreateDrawer @page-reload="pageReload" />
  </Page>
</template>
