<script lang="ts" setup name="AttributionEventTemplates">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { EventConfigItem } from '#/api/models/attribution';

import { computed } from 'vue';

import { useAccess } from '@vben/access';
import { Page, useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { eventConfigApi } from '#/api/core/attribution';
import { trimStringEdges } from '#/views/attribution/utils/form';

import CreateTemplate from './create.vue';

import {
  EVENT_CATEGORY_OPTIONS,
  EVENT_TYPE_OPTIONS,
  getEventCategoryLabel,
  getEventTypeLabel,
} from '../event/enums';

const { hasAccessByRoles } = useAccess();
const canCreate = computed(() => hasAccessByRoles(['1']));
const [CreateDrawer, createDrawerApi] = useVbenDrawer({
  connectedComponent: CreateTemplate,
});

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
};

const gridOptions: VxeGridProps<EventConfigItem> = {
  border: true,
  height: 'auto',
  keepSource: true,
  pagerConfig: { pageSize: 20 },
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'eventName',
      title: $t('attribution.eventConfig.eventName'),
      minWidth: 240,
    },
    {
      field: 'eventDisplayName',
      title: $t('attribution.eventConfig.eventDisplayName'),
      minWidth: 180,
    },
    {
      field: 'eventType',
      title: $t('attribution.eventConfig.eventType'),
      width: 120,
      slots: { default: 'eventType' },
    },
    {
      field: 'eventCategory',
      title: $t('attribution.eventConfig.eventCategory'),
      width: 120,
      slots: { default: 'eventCategory' },
    },
    {
      field: 'version',
      title: $t('attribution.template.version'),
      width: 110,
    },
    {
      field: 'description',
      title: $t('attribution.eventConfig.description'),
      minWidth: 280,
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }, values) => {
        const filters = trimStringEdges(
          (values ?? {}) as Record<string, any>,
        );
        return await eventConfigApi.fetchTemplateEventList({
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
</script>

<template>
  <Page auto-content-height>
    <Grid>
      <template #eventType="{ row }">
        <Tag>{{ getEventTypeLabel(row.eventType) }}</Tag>
      </template>
      <template #eventCategory="{ row }">
        <Tag color="blue">{{ getEventCategoryLabel(row.eventCategory) }}</Tag>
      </template>

      <template #toolbar-tools>
        <Button v-if="canCreate" type="primary" @click="createDrawerApi.open()">
          {{ $t('common.create') }}
        </Button>
      </template>
    </Grid>
    <CreateDrawer @page-reload="pageReload" />
  </Page>
</template>
