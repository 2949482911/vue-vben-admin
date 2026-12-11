<script lang="ts" setup name="CallbackTemplateIndex">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type { AttributionCallbackTemplateItem } from '#/api/models/attribution';

import { Page, useVbenDrawer } from '@vben/common-ui';

import { Button, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { attributionCallbackConfigApi } from '#/api/core/attribution';

import ApplyTemplateDrawer from '../callback_config/ApplyTemplateDrawer.vue';
import {
  getCallbackContentLabel,
  getMediaColor,
  getMediaLabel,
  MEDIA_TYPE_OPTIONS,
} from '../callback_config/constants';
import TemplateDetail from './template_detail.vue';

const [DetailDrawer, detailDrawerApi] = useVbenDrawer({
  connectedComponent: TemplateDetail,
});
const [ApplyDrawer, applyDrawerApi] = useVbenDrawer({
  connectedComponent: ApplyTemplateDrawer,
});

function openDetail(row: AttributionCallbackTemplateItem) {
  detailDrawerApi.setData({ ...row });
  detailDrawerApi.open();
}

function openApply(row: AttributionCallbackTemplateItem) {
  applyDrawerApi.setData({ templateId: String(row.id) });
  applyDrawerApi.open();
}

function formatDateTime(value?: string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

const formOptions: VbenFormProps = {
  schema: [
    {
      component: 'Select',
      componentProps: {
        allowClear: true,
        options: MEDIA_TYPE_OPTIONS,
        placeholder: '全部媒体',
      },
      fieldName: 'mediaType',
      label: '媒体平台',
    },
    {
      component: 'Input',
      componentProps: {
        allowClear: true,
        placeholder: '模板名称 / 投放产品 / 系统事件',
      },
      fieldName: 'keyword',
      label: '关键字',
    },
  ],
  showCollapseButton: true,
  submitOnEnter: true,
  compact: true,
};

const gridOptions: VxeGridProps<AttributionCallbackTemplateItem> = {
  border: true,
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
      title: '模板名称',
      minWidth: 220,
      slots: { default: 'name' },
    },
    {
      field: 'productName',
      title: '投放产品',
      minWidth: 130,
    },
    {
      field: 'mediaType',
      title: '媒体平台',
      width: 110,
      slots: { default: 'mediaType' },
    },
    {
      field: 'eventMappings',
      title: '事件映射',
      minWidth: 260,
      slots: { default: 'eventMappings' },
    },
    {
      field: 'callbackContent',
      title: '回传内容',
      width: 120,
      formatter: ({ cellValue }) =>
        getCallbackContentLabel(cellValue as string),
    },
    {
      field: 'conditions',
      title: '条件组',
      width: 90,
      formatter: ({ cellValue }) => (cellValue as unknown[])?.length ?? 0,
    },
    { field: 'version', title: '版本', width: 70 },
    {
      field: 'createTime',
      title: '创建时间',
      width: 170,
      formatter: ({ cellValue }) => formatDateTime(cellValue as string),
    },
    {
      field: 'action',
      title: '操作',
      fixed: 'right',
      width: 150,
      slots: { default: 'action' },
    },
  ],
  keepSource: true,
  pagerConfig: {},
  proxyConfig: {
    ajax: {
      query: async ({ page }, formValues) => {
        const values = (formValues || {}) as Record<string, any>;
        const list =
          (await attributionCallbackConfigApi.fetchTemplateList({
            mediaType: values.mediaType || undefined,
          })) || [];
        const keyword = String(values.keyword || '').trim().toLowerCase();
        const filtered = keyword
          ? list.filter((item) =>
              [
                item.name,
                item.productName,
                ...(item.eventMappings || []).flatMap((mapping) => [
                  mapping.eventName,
                  mapping.eventDisplayName,
                  mapping.mediaEventName,
                  mapping.mediaEventType,
                ]),
              ]
                .filter(Boolean)
                .some((text) => String(text).toLowerCase().includes(keyword)),
            )
          : list;
        const start = (page.currentPage - 1) * page.pageSize;
        return {
          items: filtered.slice(start, start + page.pageSize),
          total: filtered.length,
        };
      },
    },
  },
};

const [Grid, _gridApi] = useVbenVxeGrid({ formOptions, gridOptions });
</script>

<template>
  <Page>
    <Grid>
      <template #name="{ row }">
        <div class="flex items-center gap-2">
          <span class="template-name">{{ row.name }}</span>
          <Tag v-if="row.builtIn" color="blue">系统预置</Tag>
          <Tag v-else>自定义</Tag>
        </div>
        <div v-if="row.remark" class="template-remark">{{ row.remark }}</div>
      </template>

      <template #eventMappings="{ row }">
        <div class="mapping-pairs">
          <span
            v-for="mapping in (row.eventMappings || []).slice(0, 2)"
            :key="mapping.eventName"
            class="mapping-pair"
          >
            <code>{{ mapping.eventName }}</code>
            <span>→</span>
            <b>{{ mapping.mediaEventName || mapping.mediaEventType }}</b>
          </span>
          <Tag v-if="(row.eventMappings || []).length > 2">
            +{{ row.eventMappings.length - 2 }}
          </Tag>
        </div>
      </template>

      <template #mediaType="{ row }">
        <Tag :color="getMediaColor(row.mediaType)">
          {{ getMediaLabel(row.mediaType) }}
        </Tag>
      </template>

      <template #action="{ row }">
        <Button type="link" size="small" @click="openDetail(row)">
          详情
        </Button>
        <Button type="link" size="small" @click="openApply(row)">
          应用
        </Button>
      </template>

      <template #toolbar-tools>
        <Button disabled>新建模板（规划中）</Button>
      </template>
    </Grid>
    <DetailDrawer />
    <ApplyDrawer />
  </Page>
</template>

<style scoped lang="scss">
.template-name {
  font-weight: 500;
}

.template-remark {
  max-width: 360px;
  overflow: hidden;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mapping-pairs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.mapping-pair {
  display: inline-flex;
  gap: 3px;
  align-items: center;
  padding: 2px 6px;
  font-size: 11px;
  background: hsl(var(--muted) / 35%);
  border-radius: 5px;
}

.mapping-pair code {
  font-size: 10.5px;
}

.mapping-pair b {
  font-weight: 500;
}
</style>
