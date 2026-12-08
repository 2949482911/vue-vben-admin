<script lang="ts" setup name="AttributionEvents">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { EventConfigItem } from '#/api/models/attribution';

import { onMounted, ref } from 'vue';

import { Page, useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, message, Modal, Switch, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { eventConfigApi } from '#/api/core/attribution';
import { BatchOptionsType, TABLE_COMMON_COLUMNS } from '#/constants/locales';
import { useAttributionProject } from '#/views/attribution/composables/useAttributionProject';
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

async function openCreateDrawer(row?: EventConfigItem) {
  const pid = row?.projectId || (await resolveProjectId());
  if (!pid) {
    message.warning($t('attribution.template.selectProjectFirst'));
    return;
  }
  createEventApi.setData({ ...(row || {}), projectId: pid });
  createEventApi.open();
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

function sourceTypeLabel(row: EventConfigItem) {
  if (row.sourceType === 'TEMPLATE') return $t('attribution.template.sourceTemplate');
  if (row.sourceType === 'SYSTEM') return $t('attribution.template.sourceSystem');
  return $t('attribution.template.sourceCustom');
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
        const values = (args ?? {}) as Record<string, any>;
        const pid = String(values.projectId || '');
        if (!pid) {
          return { items: [], total: 0 };
        }
        projectId.value = pid;
        const params = trimStringEdges({ ...values, projectId: pid });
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

      <template #empty>
        <div class="empty-state">
          <span>
            {{
              projectId
                ? $t('attribution.template.emptyHint')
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
    <CreateEventDrawer @page-reload="pageReload" />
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
