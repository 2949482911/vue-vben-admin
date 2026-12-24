<script lang="ts" setup name="AdvertiserManager">
import type { VbenFormProps } from "@vben/common-ui";

import type { ProjectItem } from "./advertiser";

import type { VxeGridProps } from "#/adapter/vxe-table";
import type { AdvertiserItem, DeveloperItem } from "#/api/models";

import { computed, onMounted, ref } from "vue";

import { Page, useVbenDrawer, useVbenModal } from "@vben/common-ui";
import { $t } from "@vben/locales";

import { UploadOutlined } from "@ant-design/icons-vue";
import { Button, Dropdown, Menu, MenuItem, message, SubMenu, Switch, Tag } from "ant-design-vue";

import { useVbenVxeGrid } from "#/adapter/vxe-table";
import { accountLabelApi, developerApi, projectApi } from "#/api";
import { advertiserApi, userApi } from "#/api/core";
import LabelList from "#/components/label-list/LabelList.vue";
import { Platform } from "#/constants/enums";
import {
  BatchOptionsType,
  PLATFORM,
  STATUS_SELECT,
  TABLE_COMMON_COLUMNS
} from "#/constants/locales";
import { getPlatformColor, getPlatformLabel } from "#/constants/platform";
import { trimObject } from "#/utils/trim";

import AuthAccount from "./authaccount.vue"; // 授权弹窗
import BatchImportCom from "./BatchImportCom.vue";
import BatchOperationComp from "./batchOperation.vue"; // 批量修改弹窗
import CreateObjectRequestComp from "./create.vue"; // 新增|修改弹窗
import HistoryList from "./historyList.vue";
import ImportChildAdvertiser from "./importchildadvertiser.vue";

const ADVERTISER_ROLE_TAG_COLORS: Record<string, string> = {
  admin: "gold",
  advertiser: "blue",
  bm: "orange",
  bp_admin: "volcano",
  bp_operator: "cyan",
  brand: "volcano",
  child_advertiser: "cyan",
  child_proxy: "geekblue",
  mdm: "purple",
  merchant: "green",
  operator: "green",
  personal: "lime",
  proxy: "purple",
  star_agent: "magenta",
  unit: "geekblue",
  zike: "orange",
};

function advertiserRoleColor(role?: string) {
  return ADVERTISER_ROLE_TAG_COLORS[role ?? ""] ?? "default";
}

const agentData = ref<{ label: string; value: string }[]>([]);

function advertiserTagLabels(row: AdvertiserItem) {
  const names = (row.tagNames ?? []).filter(Boolean);
  if (names.length > 0) return names;
  if (row.tagName) return [row.tagName];
  return (row.tagIds ?? []).map((id) => `#${id}`);
}
/**
 * 授权弹窗
 */
const [AuthAccountModal, authAccountModalApi] = useVbenModal({
  connectedComponent: AuthAccount,
  centered: true,
  modal: true
});

function openAuthAccountModal() {
  authAccountModalApi.open();
}

/**
 * 腾讯 userToken（实名认证令牌）授权
 * 仅腾讯的 商务管家(bm) / 业务单元(unit) / 客户主体(mdm) 账户支持
 */
const TENCENT_USER_TOKEN_ROLES = ["bm", "mdm", "unit"];
const TENCENT_USER_TOKEN_SUBTYPE = "user_token";

function canUserTokenAuth(row: AdvertiserItem) {
  return (
    row.platform === Platform.TENCENT &&
    TENCENT_USER_TOKEN_ROLES.includes(row.advertiserRole)
  );
}

function openUserTokenAuthModal(row: AdvertiserItem) {
  if (!row.id) return;
  // subType 非空 => 后端返回腾讯 userToken 授权地址，advertiserId 为被授权账户主键（字符串）
  authAccountModalApi.setData({
    advertiserId: row.id,
    subType: TENCENT_USER_TOKEN_SUBTYPE
  });
  authAccountModalApi.open();
}

/**
 * 创建弹窗
 */
const [CreateObjectModal, createObjectApi] = useVbenModal({
  connectedComponent: CreateObjectRequestComp,
  centered: true,
  modal: true
});

function openCreateModal(row?: AdvertiserItem) {
  if (row?.id) {
    createObjectApi.setData(row);
  } else {
    createObjectApi.setData({});
  }
  createObjectApi.open();
}

/**
 * 批量修改弹窗
 */
const [BatchOperationModal, BatchOperationApi] = useVbenModal({
  connectedComponent: BatchOperationComp,
  centered: true,
  modal: true
});

function openBatchOptions(modalType: string) {
  BatchOperationApi.setData({
    selectedRows: selectedRows.value, // 原有选中行数据
    modalType // 新增的弹窗类型
  });
  BatchOperationApi.open();
}

const [ImportChildAdvertiserDrawer, importChildApi] = useVbenDrawer({
  connectedComponent: ImportChildAdvertiser
});

async function exportAllData() {
  const params = trimObject(await gridApi.formApi.getValues());
  await advertiserApi.fetchExportAllData(params);
  await message.success("导出成功，请前往下载中心查看");
}

async function cancelBatchOptions(opType: string) {
  const targetIds = selectedRows.value.map((item) => item.id) as string[];
  let values = {};
  let type = "";
  if (opType === "edit") {
    type = "update_advertiser_project";
    values = {
      projectId: null
    };
  } else if (opType === "bind") {
    type = "update_advertiser_tag";
    values = {
      tag_id: null
    };
  } else if (opType === "org") {
    type = "update_advertiser_organization";
    values = {
      org_id: null,
      org_code: null
    };
  } else if (opType === "sale") {
    type = "update_advertiser_sale";
    values = {
      sale_id: null
    };
  }
  await advertiserApi.fetchBatchOptions({
    targetIds,
    type,
    values
  });
  pageReload();
}

/**
 * 当前操作行的媒体账户角色（归一化值 bm / mdm / unit ...）。
 * 决定导入子账户抽屉里是否展示「手动选择 / 手动导入」切换，需在 open 之前赋值。
 * 注意不能用 row.roleType：后端 role_type 存的是媒体原始角色码
 */
const advertiserRole = ref<string>("");
function openImportChildDrawer(row: AdvertiserItem) {
  advertiserRole.value = row.advertiserRole;
  importChildApi.setData({ id: row.id });
  importChildApi.open();
}

// 导入
const [ImportModal, importModalApi] = useVbenModal({
  connectedComponent: BatchImportCom,
  centered: true,
  modal: true
});

function openHistoryModal(row: AdvertiserItem) {
  historyModalApi.setData(row);
  historyModalApi.open();
}

// 导入
const [HistoryModal, historyModalApi] = useVbenModal({
  connectedComponent: HistoryList,
  centered: true,
  modal: true
});

function openImportModal() {
  importModalApi.open();
}

// 复制token
async function copyToken(text: string) {
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    message.success("已复制");
  });
}

async function handlerState(row: AdvertiserItem) {
  await (row.status === 1
    ? advertiserApi.fetchBatchOptions({
      targetIds: [row.id!],
      type: BatchOptionsType.DISABLE,
      values: new Map<string, any>()
    })
    : advertiserApi.fetchBatchOptions({
      targetIds: [row.id!],
      type: BatchOptionsType.Enable,
      values: new Map<string, any>()
    }));
  pageReload();
}

async function handlerDelete(row: AdvertiserItem) {
  await advertiserApi.fetchBatchOptions({
    targetIds: [row.id!],
    type: BatchOptionsType.Delete,
    values: new Map<string, any>()
  });
  pageReload();
}

async function handlerPutState(row: AdvertiserItem) {
  const putStatue: string = row.putStatue == 1 ? "stop_put_status" : "start_put_status";
  await advertiserApi.fetchBatchOptions({
    targetIds: [row.id!],
    type: putStatue,
    values: new Map<string, any>()
  });
  pageReload();
}

async function handlerHourlyState(row: AdvertiserItem) {
  const hourlyState = row.hourlyState === 1 ? 9 : 1;
  await advertiserApi.fetchBatchOptions({
    targetIds: [row.id!],
    type: "update_advertiser_hourly",
    values: {
      hourly_state: hourlyState
    }
  });
  pageReload();
}

// 定义接受项目名称数组
const projectOptions = ref<ProjectItem[]>([]);

interface DeveloperOption {
  label: string;
  value: string;
}

const developerOption = ref<DeveloperOption[]>([]);
// 页面加载时请求数据
onMounted(async () => {
  const res = await projectApi.fetchProjectList({
    page: 1,
    pageSize: 1000
  });
  projectOptions.value = res.items;
  const resOption = await developerApi.fetchDeveloperList({ page: 1, pageSize: 200 });
  developerOption.value = resOption.items.map((item: DeveloperItem) => ({
    label: `${item.name}-${item.id}`,
    value: item.id!
  }));
});

// computed是响应式的，如果直接赋值projectOptions已经晚了，schema已经初始化完成了异步数据没有触发表单更新
const projectSelectOptions = computed(() =>
  projectOptions.value.map((item: ProjectItem) => ({
    label: item.name,
    value: item.id
  }))
);

const formOptions: VbenFormProps = {
  schema: [
    {
      component: "Input",
      fieldName: "id",
      label: `id`
    },
    {
      component: "Select",
      componentProps: {
        allowClear: true,
        options: PLATFORM,
        placeholder: `${$t("common.choice")}`
      },
      fieldName: "platform",
      label: `${$t("ocpx.platform.title")}`
    },
    {
      component: "Select",
      componentProps: {
        allowClear: true,
        placeholder: `${$t("common.choice")}`,
        options: developerOption
      },
      // 字段名
      fieldName: "developerId",
      label: "开发者"
    },
    {
      component: "Select",
      componentProps: {
        allowClear: true,
        mode: "multiple",
        options: [
          {
            label: `${$t("marketing.advertiser.advertiserRole.proxy")}`,
            value: "proxy"
          },
          {
            label: `${$t("marketing.advertiser.advertiserRole.advertiser")}`,
            value: "advertiser"
          },
          {
            label: `${$t("marketing.advertiser.advertiserRole.personal")}`,
            value: "personal"
          },
          {
            label: `${$t("marketing.advertiser.advertiserRole.bm")}`,
            value: "bm"
          },
          {
            label: `${$t("marketing.advertiser.advertiserRole.admin")}`,
            value: "admin"
          },
          {
            label: `${$t("marketing.advertiser.advertiserRole.bp_admin")}`,
            value: "bp_admin"
          },
          {
            label: `${$t("marketing.advertiser.advertiserRole.bp_operator")}`,
            value: "bp_operator"
          },
          {
            label: `${$t("marketing.advertiser.advertiserRole.unit")}`,
            value: "unit"
          },
          {
            label: `${$t("marketing.advertiser.advertiserRole.mdm")}`,
            value: "mdm"
          }
        ],
        placeholder: `${$t("common.choice")}`
      },
      fieldName: "advertiserRole",
      label: `${$t("marketing.advertiser.columns.advertiserRole")}`
    },

    {
      component: "Input",
      fieldName: "advertiserName",
      label: `${$t("marketing.developer.columns.name")}`
    },


    {
      component: "Select",
      fieldName: "authStatus",
      label: `${$t("marketing.advertiser.columns.authStatus")}`,
      componentProps: {
        options: [
          {
            value: 1,
            label: `${$t("marketing.advertiser.authStatus.auth")}`
          },
          {
            value: 9,
            label: `${$t("marketing.advertiser.authStatus.authExp")}`
          }
        ]
      }
    },

    {
      component: "Input",
      fieldName: "advertiserId",
      label: `${$t("marketing.advertiser.columns.advertiserId")}`
    },

    {
      component: "Select",
      componentProps: {
        allowClear: true,
        options: STATUS_SELECT,
        placeholder: `${$t("common.choice")}`
      },
      fieldName: "putStatue",
      label: `${$t("marketing.advertiser.columns.putStatue")}`
    },

    {
      component: "DatePicker",
      fieldName: "createTime",
      label: "Date"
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
    },
    {
      component: "Select",
      componentProps: {
        allowClear: true,
        options: STATUS_SELECT,
        placeholder: `${$t("common.choice")}`
      },
      fieldName: "hourlyState",
      label: `${$t("marketing.advertiser.columns.hourlyState")}`
    },
    {
      component: "Select",
      componentProps: {
        allowClear: true,
        showSearch: true,
        filterOption: (inputValue: string, option: { label: string }) => {
          return option.label.toLowerCase().includes(inputValue.toLowerCase());
        },
        options: projectSelectOptions, // options不能直接传ref
        placeholder: `${$t("common.choice")}`
      },
      fieldName: "projectId",
      label: "项目"
    },
    {
      component: "Select",
      componentProps: {
        allowClear: true,
        showSearch: true,
        placeholder: `${$t("common.choice")}`,
        options: agentData,
        filterOption: (inputValue: string, option: { label: string }) => {
          return option.label.toLowerCase().includes(inputValue.toLowerCase());
        }
      },
      // 字段名
      fieldName: "parentId",
      label: "代理商",
      dependencies: {
        show: true,
        triggerFields: ["platform"],
        if: (value) => {
          if (value.platform) {
            loadAgentData(value.platform);
          } else {
            agentData.value = [];
          }
          return true;
        }
      }
    },
    {
      component: "ApiSelect",
      componentProps: {
        showSearch: true,
        placeholder: `${$t("common.input")}`,
        filterOption: (inputValue: string, option: { label: string }) => {
          return option.label.toLowerCase().includes(inputValue.toLowerCase());
        },
        params: {
          page: 1,
          pageSize: 1000
        },
        valueField: "nickname",
        labelField: "nickname", // 两个接口返回的数据都有 name 字段，直接固定
        resultField: "items",
        api: async (params: any) => {
          return await userApi.fetchUserList(params);
        }
      },
      fieldName: "createUsername",
      label: "创建人"
    },
    {
      component: "ApiSelect",
      componentProps: {
        allowClear: true,
        showSearch: true,
        filterOption: (inputValue: string, option: { label: string }) => {
          return option.label.toLowerCase().includes(inputValue.toLowerCase());
        },
        api: async (params: any) => {
          return await accountLabelApi.fetchGetAccountLabelList(params);
        },
        params: {
          page: 1,
          pageSize: 1000
        },
        valueField: "id",
        labelField: "name",
        resultField: "items",
        placeholder: `${$t("common.choice")}`
      },
      fieldName: "advertiserTagId",
      label: "账户标签"
    }
  ],
  // 控制表单是否显示折叠按钮
  showCollapseButton: true,
  // 按下回车时是否提交表单
  submitOnEnter: true,
  compact: true,
  collapsed: true
};

const gridOptions: VxeGridProps<AdvertiserItem> = {
  pagerConfig: {},
  border: true,
  columns: [
    {
      field: "platform",
      title: `${$t("ocpx.platform.title")}`,
      width: "auto",
      // 媒体列渲染成中文带色标签，映射取自 constants/platform
      slots: { default: "platform" }
    },
    {
      field: "developerName",
      title: "开发者",
      width: "auto"
    },
    {
      field: "advertiserId",
      title: `${$t("marketing.advertiser.columns.advertiserId")}`,
      width: "auto"
    },

    {
      field: "advertiserName",
      title: `${$t("marketing.advertiser.columns.advertiserName")}`,
      width: "auto"
    },
    {
      field: "accessToken",
      title: `${$t("marketing.advertiser.columns.accessToken")}`,
      width: "auto",
      slots: { default: "accessToken" }
    },

    {
      field: "projectName",
      title: `${$t("marketing.advertiser.columns.projectId")}`,
      width: "auto"
    },
    {
      field: "orgName",
      title: `${$t("marketing.advertiser.columns.orgName")}`,
      width: "auto"
    },
    {
      field: "saleName",
      title: "销售",
      width: "auto"
    },
    {
      field: "advertiserRole",
      title: `${$t("marketing.advertiser.columns.advertiserRole")}`,
      width: "auto",
      slots: { default: "advertiserRole" }
    },
    {
      field: "customer",
      title: "客户系",
      width: "auto"
    },
    {
      field: "hourlyState",
      title: `${$t("marketing.advertiser.columns.hourlyState")}`,
      width: "auto",
      slots: { default: "hourlyState" }
    },
    {
      field: "remark",
      title: `${$t("marketing.advertiser.columns.remark")}`,
      width: "auto"
    },

    {
      field: "platformRemark",
      title: `${$t("marketing.advertiser.columns.platformRemark")}`,
      width: "auto"
    },

    {
      field: "putStatue",
      title: `${$t("marketing.advertiser.columns.putStatue")}`,
      width: "auto",
      slots: { default: "putStatue" }
    },
    {
      field: "authStatusName",
      title: `${$t("marketing.advertiser.columns.authStatus")}`,
      width: "auto",
      slots: { default: "authStatus" }
    },

    {
      field: "platformStatus",
      title: `${$t("marketing.advertiser.columns.platformStatus")}`,
      width: "auto",
      slots: { default: "platformStatus" }
    },

    {
      field: "balance",
      title: `${$t("marketing.advertiser.columns.balance")}`,
      width: "auto"
    },

    {
      field: "dailyBudget",
      title: `${$t("marketing.advertiser.columns.dailyBudget")}`,
      width: "auto"
    },

    {
      field: "companyName",
      title: `${$t("marketing.advertiser.columns.companyName")}`,
      width: "auto"
    },

    {
      field: "platformAuditState",
      title: `${$t("marketing.advertiser.columns.platformAuditState")}`,
      width: "auto",
      slots: { default: "platformAuditState" }
    },
    {
      field: "tagName",
      title: `${$t("marketing.advertiser.columns.tagName")}`,
      width: 220,
      slots: { default: "tagName" }
    },
    {
      field: "lockedMoney",
      title: "锁定金额",
      width: "auto"
    },
    {
      field: "publicCash",
      title: "公共金额",
      width: "auto"
    },
    {
      field: "cash",
      title: "现金余额",
      width: "auto"
    },
    {
      field: "exchange",
      title: "置换金额",
      width: "auto"
    },
    {
      field: "gift",
      title: "赠送金额",
      width: "auto"
    },
    {
      field: "coupon",
      title: "优惠券金额",
      width: "auto"
    },

    ...(TABLE_COMMON_COLUMNS as any)
  ],
  keepSource: true,
  proxyConfig: {
    ajax: {
      query: async ({ page }, args) => {
        const params = trimObject(args);
        return await advertiserApi.fetchAdvertiserList({
          page: page.currentPage,
          pageSize: page.pageSize,
          ...params
        });
      }
    }
  },
  checkboxConfig: {
    highlight: true,
    labelField: "id"
  },
  toolbarConfig: {
    custom: true,
    export: true,
    refresh: true,
    zoom: true
  },
  height: "auto",
};
// 勾选的数组
const selectedRows = ref<AdvertiserItem[]>([]);
const gridEvents = {
  checkboxChange: ({ records }: { records: AdvertiserItem[] }) => {
    selectedRows.value = records;
  },
  // 全选事件
  checkboxAll: ({ records }: { records: AdvertiserItem[] }) => {
    selectedRows.value = records;
  },
  // 当分页时也需要置灰批量操作按钮
  proxyQuery: ({}) => {
    selectedRows.value = [];
  }
};

const [Grid, gridApi] = useVbenVxeGrid({ formOptions, gridOptions, gridEvents });

function pageReload() {
  gridApi.reload();
  // 在批量操作修改项目后，把数组设置为空，控制按钮置灰
  selectedRows.value = [];
}

async function loadAgentData(platform: string) {
  if (!platform) {
    agentData.value = [];
    return;
  }
  const res = await advertiserApi.fetchAdvertiserList({
    page: 1,
    pageSize: 1000,
    platform,
    // @ts-ignore
    advertiserRole: "proxy"
  });
  // @ts-ignore
  agentData.value = res.items.map((item: AdvertiserItem) => ({
    label: `${item.advertiserName}-${item.advertiserId}`,
    value: item.id
  }));
}
</script>

<template>
  <Page>
    <Grid>
      <template #platform="{ row }">
        <Tag :bordered="false" :color="getPlatformColor(row.platform)">
          {{ getPlatformLabel(row.platform) }}
        </Tag>
      </template>
      <template #putStatue="{ row }">
        <Switch :checked="row.putStatue === 1" @click="handlerPutState(row)" />
      </template>
      <template #hourlyState="{ row }">
        <Switch
          v-if="row.advertiserRole === 'advertiser'"
          :checked="row.hourlyState === 1"
          :checked-children="$t('common.enable')"
          :un-checked-children="$t('common.disable')"
          @click="handlerHourlyState(row)"
        />
        <span v-else>-</span>
      </template>
      <template #advertiserRole="{ row }">
        <Tag :color="advertiserRoleColor(row.advertiserRole)">
          {{ row.advertiserRoleName }}
        </Tag>
      </template>
      <template #accessToken="{ row }">
        <div style="display: flex; flex-direction: column; gap: 6px">
          <Button type="link" @click="copyToken(row.accessToken)"> 一键复制</Button>
        </div>
      </template>

      <template #platformStatus="{ row }">
        <Tag color="green">{{ row.platformStatus }}</Tag>
      </template>

      <template #authStatus="{ row }">
        <Tag color="green" v-if="row.authStatus === 1">{{ row.authStatusName }}</Tag>
        <Tag color="error" v-else>{{ row.authStatusName }}</Tag>
      </template>

      <template #platformAuditState="{ row }">
        <Tag color="orange">{{ row.platformAuditState }}</Tag>
      </template>
      <template #tagName="{ row }">
        <LabelList :labels="advertiserTagLabels(row)" />
      </template>

      <template #action="{ row }">
        <Button type="link" @click="openCreateModal(row)">
          {{ $t("common.edit") }}
        </Button>
        <Button type="link" @click="handlerDelete(row)">
          {{ $t("common.delete") }}
        </Button>

        <Dropdown>
          <Button type="link">
            {{ $t("core.more") }}
          </Button>
          <template #overlay>
            <Menu>
              <MenuItem> 投放</MenuItem>
              <MenuItem
                v-if="row.advertiserRole === 'proxy' || row.advertiserRole === 'bm'
                  || row.advertiserRole === 'bp_admin' || row.advertiserRole === 'admin'
                  || row.advertiserRole === 'operator'
                  || row.advertiserRole === 'mdm'
                  || row.advertiserRole === 'unit'"
                @click="openImportChildDrawer(row)"
              >
                {{ $t("core.import") }}
              </MenuItem>
              <MenuItem
                v-if="canUserTokenAuth(row)"
                @click="openUserTokenAuthModal(row)"
              >
                userToken 授权
              </MenuItem>
              <MenuItem @click="openHistoryModal(row)"> 同步历史</MenuItem>
            </Menu>
          </template>
        </Dropdown>
      </template>
      <template #status="{ row }">
        <Switch
          :checked="row.status === 1"
          :checked-children="$t('common.enable')"
          :un-checked-children="$t('common.disable')"
                @click="handlerState(row)" />
      </template>

      <template #toolbar-tools>
        <Dropdown trigger="click" placement="bottomCenter">
          <Button class="mr-2" type="primary" :disabled="selectedRows.length === 0">
            {{ $t("common.batch_options") }}
          </Button>
          <template #overlay>
            <Menu>
              <SubMenu title="修改项目">
                <MenuItem @click="openBatchOptions('edit')"> 绑定项目</MenuItem>
                <MenuItem @click="cancelBatchOptions('edit')"> 取消绑定</MenuItem>
              </SubMenu>
              <SubMenu title="修改标签">
                <MenuItem @click="openBatchOptions('bind')"> 绑定标签</MenuItem>
                <MenuItem @click="cancelBatchOptions('bind')"> 取消绑定</MenuItem>
              </SubMenu>
              <SubMenu title="修改部门">
                <MenuItem @click="openBatchOptions('org')"> 绑定部门</MenuItem>
                <MenuItem @click="cancelBatchOptions('org')"> 取消绑定</MenuItem>
              </SubMenu>
              <SubMenu title="修改销售">
                <MenuItem @click="openBatchOptions('sale')"> 绑定销售</MenuItem>
                <MenuItem @click="cancelBatchOptions('sale')"> 取消绑定</MenuItem>
              </SubMenu>
              <MenuItem @click="openBatchOptions('creator')"> 修改创建人</MenuItem>
              <MenuItem @click="openBatchOptions('status')"> 修改投放状态</MenuItem>
              <MenuItem @click="openBatchOptions('hourlyState')"> 修改分时状态</MenuItem>
            </Menu>
          </template>
        </Dropdown>
        <Button class="mr-2" type="primary" @click="() => openCreateModal()">
          {{ $t("common.create") }}
        </Button>
        <Button class="mr-2" type="primary" @click="exportAllData">
          {{ $t("marketing.advertiser.exportAll") }}
        </Button>
        <Button class="mr-2" type="primary" danger @click="openAuthAccountModal">
          {{ $t("marketing.advertiser.authAccount") }}
        </Button>
        <Button @click="openImportModal" class="importBtn">
          <template #icon>
            <UploadOutlined />
          </template>
        </Button>
      </template>
    </Grid>
    <CreateObjectModal @page-reload="pageReload" />
    <AuthAccountModal />
    <BatchOperationModal @page-reload="pageReload" />
    <ImportModal @page-reload="pageReload" />
    <ImportChildAdvertiserDrawer
      :advertiser-role="advertiserRole"
      :project-options="projectOptions"
      @page-reload="pageReload"
    />
    <HistoryModal />
  </Page>
</template>
