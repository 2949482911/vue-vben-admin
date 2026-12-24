<script lang="ts" setup name="AttributionConfigIndex">
import type { VbenFormProps } from '@vben/common-ui';

import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionConfigItem,
  AttributionConfigVersionItem,
} from '#/api/models/attribution';

import { ref } from 'vue';

import { Page, useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, Drawer, Empty, message, Modal, Spin, Switch } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import AppPageHeader from '#/components/app-page-header/AppPageHeader.vue';
import AppStatusTag from '#/components/app-status-tag/AppStatusTag.vue';
import { attributionConfigApi } from '#/api/core/attribution';
import { BatchOptionsType, TABLE_COMMON_COLUMNS } from '#/constants/locales';
import { trimStringEdges } from '#/views/attribution/utils/form';

import CreateAttributionConfig from './create.vue';
import { ATTRIBUTION_MODEL_OPTIONS, getAttributionModelLabel } from './enums';

const versionOpen = ref(false);
const versionLoading = ref(false);
const versions = ref<AttributionConfigVersionItem[]>([]);
const versionTitle = ref('配置版本');

const TRIGGER_LABELS: Record<string, string> = {
  CONFIG_CHANGE: '配置变更',
  LATE_CLICK: '迟到点击',
  MODEL_CHANGE: '模型变更',
};

function triggerLabels(triggers?: null | string[]) {
  if (!triggers?.length) return '—';
  return triggers.map((item) => TRIGGER_LABELS[item] || item).join(' / ');
}

const CHANNEL_POLICY_LABELS: Record<string, string> = {
  CLICK_ONLY: '仅点击',
  CLICK_OR_EXPOSURE: '点击 + 曝光',
};

function channelPolicyLabel(value?: null | string) {
  if (!value) return '仅点击';
  return CHANNEL_POLICY_LABELS[value] || value;
}

function weightPercent(value: unknown) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return `${Math.round(num * 100)}%`;
}

function multiTouchText(weights: any) {
  if (weights === null || weights === undefined || weights === '') return '—';
  let parsed = weights;
  if (typeof weights === 'string') {
    try {
      parsed = JSON.parse(weights);
    } catch {
      return weights;
    }
  }
  const position = parsed?.position;
  const jShaped = parsed?.jShaped;
  const parts: string[] = [];
  if (position) {
    parts.push(
      `POSITION ${weightPercent(position.first)}/${weightPercent(position.last)}`,
    );
  }
  if (jShaped) {
    parts.push(
      `J_SHAPED ${weightPercent(jShaped.first)}/${weightPercent(jShaped.middle)}/${weightPercent(jShaped.last)}`,
    );
  }
  return parts.length ? parts.join(' · ') : '—';
}

async function openVersions(row: AttributionConfigItem) {
  if (!row.id) return;
  versionTitle.value = `${row.name || '归因配置'} · 版本历史`;
  versions.value = [];
  versionOpen.value = true;
  versionLoading.value = true;
  try {
    const response = await attributionConfigApi.fetchConfigVersions(row.id);
    versions.value = (Array.isArray(response)
      ? response
      : (response as any)?.items || []) as AttributionConfigVersionItem[];
  } finally {
    versionLoading.value = false;
  }
}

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

function handlerDelete(row: AttributionConfigItem) {
  if (!row.id) return;
  Modal.confirm({
    content: `删除后该配置及版本历史将不可用，确认删除「${row.name || row.id}」？`,
    okButtonProps: { danger: true },
    okText: '确认删除',
    title: '删除归因配置',
    onOk: () => executeDelete(row),
  });
}

async function executeDelete(row: AttributionConfigItem) {
  if (!row.id) return;
  await attributionConfigApi.fetchBatchOptions({
    targetIds: [row.id],
    type: BatchOptionsType.Delete,
    values: {},
  });
  message.success('删除成功');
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
  emptyText: '暂无归因配置',
  rowConfig: { isHover: true },
  stripe: true,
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
      field: 'viewThroughEnabled',
      title: '曝光归因',
      slots: { default: 'viewThrough' },
      width: 160,
    },
    {
      field: 'multiTouchWeights',
      title: '多触点权重',
      slots: { default: 'multiTouch' },
      minWidth: 220,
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
      field: 'lateWindowDays',
      title: '迟到窗口',
      slots: { default: 'lateWindow' },
      width: 100,
    },
    {
      field: 'autoReplayEnabled',
      title: '自动再归因',
      slots: { default: 'autoReplay' },
      width: 190,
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
  pagerConfig: {
    currentPage: 1,
    enabled: true,
    pageSize: 20,
    pageSizes: [20, 50, 100],
    total: 0,
  },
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
  <Page auto-content-height content-class="p-5">
    <div class="config-page">
      <AppPageHeader
        description="配置归因模型、曝光归因、回溯/回传窗口与自动再归因；配置变更保留版本历史，默认生效版本用于实时归因。"
        title="归因配置"
      >
        <template #actions>
          <Button type="primary" @click="() => openCreateDrawer()">
            新建配置
          </Button>
        </template>
      </AppPageHeader>
      <div class="config-grid">
        <Grid>
          <template #isDefault="{ row }">
            <AppStatusTag
              :label="row.isDefault ? '默认' : '普通'"
              :tone="row.isDefault ? 'info' : 'neutral'"
            />
          </template>

          <template #attributionModel="{ row }">
            <AppStatusTag
              :label="getAttributionModelLabel(row.attributionModel)"
              tone="purple"
            />
          </template>

          <template #viewThrough="{ row }">
            <AppStatusTag
              :label="row.viewThroughEnabled ? '开启' : '关闭'"
              :tone="row.viewThroughEnabled ? 'success' : 'neutral'"
            />
            <div class="trigger-sub">{{ channelPolicyLabel(row.viewThroughChannelPolicy) }}</div>
          </template>

      <template #multiTouch="{ row }">
        <span class="weight-text">{{ multiTouchText(row.multiTouchWeights) }}</span>
      </template>

      <template #status="{ row }">
        <Switch :checked="row.status === 1" @click="handlerState(row)" />
      </template>

      <template #lateWindow="{ row }">
        {{ row.lateWindowDays ?? 7 }} 天
      </template>

      <template #autoReplay="{ row }">
        <AppStatusTag
          :label="row.autoReplayEnabled ? '开启' : '关闭'"
          :tone="row.autoReplayEnabled ? 'success' : 'neutral'"
        />
        <div v-if="row.autoReplayEnabled" class="trigger-sub">
          {{ triggerLabels(row.autoReplayTriggers) }}
        </div>
      </template>

      <template #action="{ row }">
        <Button type="link" @click="openVersions(row)">版本</Button>
        <Button type="link" @click="openCreateDrawer(row)">
          {{ $t('common.edit') }}
        </Button>
        <Button type="link" danger @click="handlerDelete(row)">
          {{ $t('common.delete') }}
        </Button>
      </template>

      <template #toolbar-tools></template>
        </Grid>
      </div>
      <CreateDrawer @page-reload="pageReload" />
      <Drawer v-model:open="versionOpen" :title="versionTitle" :width="760">
      <Spin :spinning="versionLoading">
        <div v-if="versions.length" class="version-list">
          <div v-for="item in versions" :key="String(item.id)" class="version-card">
            <div class="version-head">
              <strong>v{{ item.configVersion ?? '—' }} · {{ item.name || '—' }}</strong>
              <AppStatusTag v-if="item.isDefault" label="默认" tone="info" />
            </div>
            <div class="version-grid">
              <span>模型 <b>{{ getAttributionModelLabel(item.attributionModel || '') }}</b></span>
              <span>点击 / IP / 回传窗口 <b>{{ item.clickLookbackWindow ?? '—' }} / {{ item.ipLookbackWindow ?? '—' }} / {{ item.callbackWindow ?? '—' }} 天</b></span>
              <span>迟到窗口 <b>{{ item.lateWindowDays ?? 7 }} 天</b></span>
              <span>重算窗口 <b>{{ item.replayWindowDays ?? 7 }} 天</b></span>
              <span>自动再归因 <b>{{ item.autoReplayEnabled ? '开启' : '关闭' }}</b></span>
              <span>触发场景 <b>{{ triggerLabels(item.autoReplayTriggers) }}</b></span>
              <span>曝光归因 <b>{{ item.viewThroughEnabled ? '开启' : '关闭' }}（{{ channelPolicyLabel(item.viewThroughChannelPolicy) }}）</b></span>
              <span>多触点权重 <b>{{ multiTouchText(item.multiTouchWeights) }}</b></span>
              <span>创建时间 <b>{{ item.createTime || '—' }}</b></span>
            </div>
          </div>
        </div>
        <Empty v-else :image-style="{ height: '48px' }" description="暂无配置版本" />
      </Spin>
      </Drawer>
    </div>
  </Page>
</template>

<style scoped lang="scss">
.config-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
}

.config-grid {
  flex: 1;
  min-height: 0;
}

.weight-text {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  white-space: normal;
}

.trigger-sub {
  margin-top: 2px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}
.version-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.version-card {
  padding: 11px 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
  background: hsl(var(--card));
}
.version-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.version-head strong { font-size: 12px; color: hsl(var(--foreground)); }
.version-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}
.version-grid b { color: hsl(var(--foreground)); font-weight: 550; }
</style>