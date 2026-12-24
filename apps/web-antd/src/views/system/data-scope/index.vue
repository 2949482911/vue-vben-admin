<script lang="ts" setup name="DataRangeManager">
import type { VbenFormProps } from "@vben/common-ui";
import { Page, useVbenDrawer } from "@vben/common-ui";

import type { VxeGridProps } from "#/adapter/vxe-table";
import { useVbenVxeGrid } from "#/adapter/vxe-table";
import type {
  CreateDataRangeRequest,
  DataRangeItem,
  OrgItem,
  UpdateDataRangeRequest
} from "#/api/models/users";

import { onMounted, ref } from "vue";
import { $t } from "@vben/locales";

import { Button, Switch, Tag } from "ant-design-vue";
import { dataRangeApi, orgApi } from "#/api";
import {
  BatchOptionsType,
  DATA_SCOPE,
  STATUS_SELECT,
  TABLE_COMMON_COLUMNS
} from "#/constants/locales";

import Create from "./create.vue";

const [CreateDrawer, createDrawerApi] = useVbenDrawer({
  connectedComponent: Create
});

const orgTreeData = ref<OrgItem[]>([]);

function openBaseDrawer(row?: CreateDataRangeRequest | UpdateDataRangeRequest | null) {
  if (row) {
    createDrawerApi.setData(row);
  } else {
    createDrawerApi.setData({});
  }
  createDrawerApi.open();
}

async function handlerState(row: DataRangeItem) {
  await (row.status == 1
    ? dataRangeApi.fetchBatchOptions({
      targetIds: [row.id!],
      type: BatchOptionsType.DISABLE,
      values: new Map<string, any>()
    })
    : dataRangeApi.fetchBatchOptions({
      targetIds: [row.id!],
      type: BatchOptionsType.Enable,
      values: new Map<string, any>()

    }));
  pageReload();
}

async function handlerDelete(id: string) {
  await dataRangeApi.fetchBatchOptions({
    targetIds: [id],
    type: BatchOptionsType.Delete,
    values: new Map<string, any>()

  });
  pageReload();
}

const formOptions: VbenFormProps = {
  // 默认展开
  schema: [
    {
      component: "Input",
      fieldName: "id",
      label: `id`
    },
    {
      component: "Input",
      fieldName: "name",
      label: `${$t("system.user.columns.nickname")}`
    },
    {
      component: "Select",
      componentProps: {
        allowClear: true,
        options: STATUS_SELECT,
        placeholder: `${$t("common.choice")}`
      },
      fieldName: "status",
      label: `${$t("core.columns.status")}`
    }
  ],
  // 控制表单是否显示折叠按钮
  showCollapseButton: true,
  // 按下回车时是否提交表单
  submitOnEnter: true,
  compact: true,
  collapsed: true
};

const gridOptions: VxeGridProps<DataRangeItem> = {
  height: "auto",
  columns: [
    {
      field: "name",
      title: `${$t("system.data_scope.columns.name")}`,
      width: "auto"
    },
    {
      field: "type",
      title: `${$t("system.data_scope.columns.type")}`,
      slots: { default: "type" },
      width: "auto"
    },
    {
      field: "code",
      title: `${$t("system.data_scope.columns.code")}`,
      width: "auto"
    },
    {
      field: "remark",
      title: `${$t("system.data_scope.columns.remark")}`,
      width: "auto"
    },
    ...TABLE_COMMON_COLUMNS as any
  ],
  checkboxConfig: {
    highlight: true,
    labelField: "id"
  },
  proxyConfig: {
    autoLoad: true,
    ajax: {
      query: async ({ page }, args) => {
        return await dataRangeApi.fetchDataRangeList({
          page: page.currentPage,
          pageSize: page.pageSize,
          ...args
        });
      }
    }
  },
  pagerConfig: {
    enabled: true
  },
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true
  }
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions });

const pageReload = () => {
  gridApi.reload();
};

onMounted(() => {
  orgApi.fetchOrgTree().then((res) => {
    orgTreeData.value = res;
  });
});
</script>

<template>
  <Page>
    <Grid>
      <template #status="{ row }">
        <Switch :checked="row.status == 1"
                :checked-children="$t('common.enable')"
                :un-checked-children="$t('common.disable')"
                @click="handlerState(row)" />
      </template>

      <template #type="{ row }">
        <Tag>
          {{ DATA_SCOPE.filter((x) => x.value == row.type)[0]!.label }}
        </Tag>
      </template>

      <template #sex="{ row }">
        <Tag v-if="(row as { sex?: number }).sex == 1">{{ $t("common.boy") }}</Tag>
        <Tag v-else>{{ $t("common.girl") }}</Tag>
      </template>

      <template #action="{ row }">
        <Button type="link" @click="openBaseDrawer(row)">
          {{ $t("common.edit") }}
        </Button>

        <Button type="link" @click="handlerDelete(row.id!)">
          {{ $t("common.delete") }}
        </Button>
      </template>

      <template #toolbar-tools>
        <Button class="mr-2" type="primary" @click="openBaseDrawer(null)">
          {{ $t("common.create") }}
        </Button>
      </template>
    </Grid>
  </Page>
  <CreateDrawer @page-reload="pageReload" />
</template>
