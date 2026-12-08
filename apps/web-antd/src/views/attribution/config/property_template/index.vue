<script lang="ts" setup name="AttributionPropertyTemplates">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { EventAttributeItem } from '#/api/models/attribution';

import { computed } from 'vue';

import { useAccess } from '@vben/access';
import { Page, useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { eventAttributeApi } from '#/api/core/attribution';
import { trimStringEdges } from '#/views/attribution/utils/form';

import CreateTemplate from './create.vue';

import {
  ATTRIBUTE_CATEGORY_OPTIONS,
  ATTRIBUTE_TYPE_OPTIONS,
  getAttributeCategoryLabel,
  getAttributeTypeLabel,
} from '../properties/enums';

const { hasAccessByRoles } = useAccess();
const canCreate = computed(() => hasAccessByRoles(['1']));
const [CreateDrawer, createDrawerApi] = useVbenDrawer({
  connectedComponent: CreateTemplate,
});

const formOptions: VbenFormProps = {
  schema: [
    {
      component: 'Input',
      fieldName: 'name',
      label: `${$t('attribution.properties.name')}`,
    },
    {
      component: 'Input',
      fieldName: 'displayName',
      label: `${$t('attribution.properties.displayName')}`,
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: ATTRIBUTE_TYPE_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      fieldName: 'type',
      label: `${$t('attribution.properties.type')}`,
    },
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: ATTRIBUTE_CATEGORY_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      fieldName: 'category',
      label: `${$t('attribution.properties.category')}`,
    },
  ],
  showCollapseButton: true,
  submitOnEnter: true,
  compact: true,
};

const gridOptions: VxeGridProps<EventAttributeItem> = {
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
      field: 'name',
      title: $t('attribution.properties.name'),
      minWidth: 240,
    },
    {
      field: 'displayName',
      title: $t('attribution.properties.displayName'),
      minWidth: 180,
    },
    {
      field: 'type',
      title: $t('attribution.properties.type'),
      width: 120,
      slots: { default: 'type' },
    },
    {
      field: 'category',
      title: $t('attribution.properties.category'),
      width: 120,
      slots: { default: 'category' },
    },
    {
      field: 'version',
      title: $t('attribution.template.version'),
      width: 110,
    },
    {
      field: 'defaultValue',
      title: $t('attribution.properties.defaultValue'),
      minWidth: 160,
    },
    {
      field: 'validationRegex',
      title: $t('attribution.properties.validationRegex'),
      minWidth: 200,
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }, values) => {
        const filters = trimStringEdges(
          (values ?? {}) as Record<string, any>,
        );
        return await eventAttributeApi.fetchTemplatePropertyList({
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
      <template #type="{ row }">
        <Tag>{{ getAttributeTypeLabel(row.type) }}</Tag>
      </template>
      <template #category="{ row }">
        <Tag color="blue">{{ getAttributeCategoryLabel(row.category) }}</Tag>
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
