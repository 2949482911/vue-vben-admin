<script lang="ts" setup name="AttributionProperties">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  EventAttributeItem,
  EventAttributePageRequest,
} from '#/api/models/attribution';

import { onMounted, ref } from 'vue';

import { Page, useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, message, Modal, Switch, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { eventAttributeApi, eventConfigApi } from '#/api/core/attribution';
import { BatchOptionsType, TABLE_COMMON_COLUMNS } from '#/constants/locales';
import { useAttributionProject } from '#/views/attribution/composables/useAttributionProject';
import { trimStringEdges } from '#/views/attribution/utils/form';

import CreateAttribute from './create.vue';
import {
  ATTRIBUTE_CATEGORY_OPTIONS,
  ATTRIBUTE_TYPE_OPTIONS,
  getAttributeCategoryLabel,
  getAttributeTypeLabel,
} from './enums';

const [CreateAttributeDrawer, createAttributeApi] = useVbenDrawer({
  connectedComponent: CreateAttribute,
});

const {
  loadProjectOptions,
  projectId,
  projectSelectOptions,
} = useAttributionProject();

const initializing = ref(false);

async function resolveProjectId() {
  const values = (await gridApi.formApi?.getValues()) as
    | Record<string, any>
    | undefined;
  const pid = String(values?.projectId || projectId.value || '');
  if (pid) projectId.value = pid;
  return pid;
}

async function openCreateDrawer(row?: EventAttributeItem) {
  const pid = row?.projectId || (await resolveProjectId());
  if (!pid) {
    message.warning($t('attribution.template.selectProjectFirst'));
    return;
  }
  createAttributeApi.setData({ ...(row || {}), projectId: pid });
  createAttributeApi.open();
}

async function confirmInit() {
  if (!(await resolveProjectId())) {
    message.warning($t('attribution.template.selectProjectFirst'));
    return;
  }
  Modal.confirm({
    title: $t('attribution.template.init'),
    content: $t('attribution.template.initConfirm'),
    okText: $t('common.confirm'),
    cancelText: $t('common.cancel'),
    async onOk() {
      initializing.value = true;
      try {
        const result = await eventConfigApi.fetchTemplateInit({
          projectId: projectId.value,
        });
        message.success(
          `${$t('attribution.template.initSuccess')}：${
            $t('attribution.template.eventTemplates')
          } +${result.eventCreated}，${$t('attribution.template.propertyTemplates')} +${result.attributeCreated}`,
        );
        pageReload();
      } finally {
        initializing.value = false;
      }
    },
  });
}

function sourceTypeLabel(row: EventAttributeItem) {
  if (row.sourceType === 'TEMPLATE') return $t('attribution.template.sourceTemplate');
  if (row.sourceType === 'SYSTEM') return $t('attribution.template.sourceSystem');
  return $t('attribution.template.sourceCustom');
}

async function handlerState(row: EventAttributeItem) {
  await eventAttributeApi.fetchBatchOptionsVO({
    targetIds: [row.id!],
    type: row.status === 1 ? BatchOptionsType.DISABLE : BatchOptionsType.Enable,
    values: {},
  });
  pageReload();
}

async function handlerDelete(row: EventAttributeItem) {
  await eventAttributeApi.fetchBatchOptionsVO({
    targetIds: [row.id!],
    type: BatchOptionsType.Delete,
    values: {},
  });
  pageReload();
}

const formOptions: VbenFormProps = {
  schema: [
    {
      component: 'Select',
      componentProps: {
        options: projectSelectOptions,
        placeholder: `${$t('common.choice')}`,
        showSearch: true,
        optionFilterProp: 'label',
      },
      fieldName: 'projectId',
      label: `${$t('attribution.template.project')}`,
      rules: 'required',
    },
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
  collapsed: true,
};

const gridOptions: VxeGridProps<EventAttributeItem> = {
  border: true,
  checkboxConfig: {
    highlight: true,
    labelField: 'id',
  },
  height: 'auto',
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'name',
      title: `${$t('attribution.properties.name')}`,
      width: 'auto',
    },
    {
      field: 'displayName',
      title: `${$t('attribution.properties.displayName')}`,
      width: 'auto',
    },
    {
      field: 'type',
      title: `${$t('attribution.properties.type')}`,
      width: 'auto',
      slots: { default: 'type' },
    },
    {
      field: 'category',
      title: `${$t('attribution.properties.category')}`,
      width: 'auto',
      slots: { default: 'category' },
    },
    {
      field: 'sourceType',
      title: $t('attribution.template.source'),
      width: 110,
      slots: { default: 'sourceType' },
    },
    {
      field: 'latest',
      title: $t('attribution.template.templateSync'),
      width: 130,
      slots: { default: 'templateSync' },
    },
    {
      field: 'version',
      title: $t('attribution.template.version'),
      width: 100,
    },
    {
      field: 'isRequired',
      title: `${$t('attribution.properties.isRequired')}`,
      width: 'auto',
      slots: { default: 'isRequired' },
    },
    {
      field: 'isSystem',
      title: `${$t('attribution.properties.isSystem')}`,
      width: 'auto',
      slots: { default: 'isSystem' },
    },
    {
      field: 'defaultValue',
      title: `${$t('attribution.properties.defaultValue')}`,
      width: 'auto',
    },
    {
      field: 'validationRegex',
      title: `${$t('attribution.properties.validationRegex')}`,
      width: 'auto',
    },
    ...(TABLE_COMMON_COLUMNS as any),
  ],
  keepSource: true,
  pagerConfig: {},
  proxyConfig: {
    ajax: {
      query: async ({ page }, args) => {
        const values = (args ?? {}) as Record<string, any>;
        const pid = String(values.projectId || '');
        if (!pid) {
          return { items: [], total: 0 };
        }
        projectId.value = pid;
        const params = trimStringEdges({ ...values, projectId: pid });
        return await eventAttributeApi.fetchAttributeList({
          page: page.currentPage,
          pageSize: page.pageSize,
          category: '',
          displayName: '',
          name: '',
          type: '',
          ...params,
        } as EventAttributePageRequest);
      },
    },
  },
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

function pageReload() {
  gridApi.reload();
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
  <Page>
    <Grid>
      <template #type="{ row }">
        <Tag>{{ getAttributeTypeLabel(row.type) }}</Tag>
      </template>

      <template #category="{ row }">
        <Tag color="blue">{{ getAttributeCategoryLabel(row.category) }}</Tag>
      </template>

      <template #sourceType="{ row }">
        <Tag :color="row.sourceType === 'SYSTEM' ? 'purple' : 'default'">
          {{ sourceTypeLabel(row) }}
        </Tag>
      </template>

      <template #templateSync="{ row }">
        <template v-if="row.sourceType === 'SYSTEM'">
          <Tag :color="row.latest ? 'green' : 'orange'">
            {{
              row.latest
                ? $t('attribution.template.latest')
                : $t('attribution.template.outdated')
            }}
          </Tag>
          <div class="text-xs text-gray-400">
            {{ $t('attribution.template.version') }}
            {{ row.templateVersion ?? '—' }}
          </div>
        </template>
        <span v-else>—</span>
      </template>

      <template #isRequired="{ row }">
        <Tag :color="row.isRequired ? 'red' : 'default'">
          {{ row.isRequired ? $t('common.yes') : $t('common.no') }}
        </Tag>
      </template>

      <template #isSystem="{ row }">
        <Tag :color="row.isSystem ? 'orange' : 'default'">
          {{ row.isSystem ? $t('common.yes') : $t('common.no') }}
        </Tag>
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

      <template #empty>
        <div class="empty-state">
          <span>
            {{
              projectId
                ? $t('attribution.template.emptyAttributeHint')
                : $t('attribution.template.selectProjectFirst')
            }}
          </span>
          <Button
            v-if="projectId"
            size="small"
            type="primary"
            :loading="initializing"
            @click="confirmInit"
          >
            {{ $t('attribution.template.init') }}
          </Button>
        </div>
      </template>

      <template #toolbar-tools>
        <Button :disabled="!projectId" :loading="initializing" @click="confirmInit">
          {{ $t('attribution.template.init') }}
        </Button>
        <Button type="primary" @click="() => openCreateDrawer()">
          {{ $t('common.create') }}
        </Button>
      </template>
    </Grid>
    <CreateAttributeDrawer @page-reload="pageReload" />
  </Page>
</template>

<style scoped>
.empty-state {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: center;
  padding: 24px 0;
  font-size: 13px;
  color: hsl(var(--muted-foreground));
}
</style>
