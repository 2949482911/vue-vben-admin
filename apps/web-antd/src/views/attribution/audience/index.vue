<script lang="ts" setup name="AttributionAudience">
import type { VxeGridProps } from '#/adapter/vxe-table';
import type {
  AttributionAudienceItem,
  AudienceTaskItem,
} from '#/api/models/attribution_audience';

import { nextTick, onMounted, ref, watch } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Input, Select, Tabs, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import AppFilterCard from '#/components/app-filter-card/AppFilterCard.vue';
import AppPageHeader from '#/components/app-page-header/AppPageHeader.vue';
import AppStatusTag from '#/components/app-status-tag/AppStatusTag.vue';
import { attributionAudienceApi } from '#/api/core/attribution_audience';

import { useAttributionProject } from '../composables/useAttributionProject';
import AudienceEditDrawer from './AudienceEditDrawer.vue';
import AudienceExportDrawer from './AudienceExportDrawer.vue';
import AudienceVersionDrawer from './AudienceVersionDrawer.vue';

const { loadProjectOptions, projectId, projectSelectOptions } =
  useAttributionProject();

const keyword = ref('');
const statusFilter = ref<number | undefined>();
const activeTab = ref('audiences');
const taskAudienceId = ref<string | undefined>();
const audienceOptions = ref<Array<{ label: string; value: string }>>([]);

const editOpen = ref(false);
const editingAudience = ref<AttributionAudienceItem | null>(null);
const versionOpen = ref(false);
const versionAudienceId = ref('');
const versionAudienceName = ref('');
const versionCurrent = ref<null | number>(null);
const exportOpen = ref(false);
const exportingAudience = ref<AttributionAudienceItem | null>(null);

const REFRESH_POLICY_LABELS: Record<string, string> = {
  DAILY: '每日刷新',
  MANUAL: '手动刷新',
};

const ACTION_LABELS: Record<string, string> = {
  EXCLUDE: '排除',
  INCLUDE: '投放',
  LOOKALIKE: '扩量',
};

const PLATFORM_LABELS: Record<string, string> = {
  bytedance: '巨量引擎',
  oppo: 'OPPO',
  tencent: '腾讯广告',
  vivo: 'Vivo',
};

const TASK_STATE_META: Record<string, { color: string; label: string }> = {
  FAILED: { color: 'red', label: 'FAILED' },
  PENDING: { color: 'orange', label: 'PENDING' },
  READY: { color: 'green', label: 'READY' },
  RUNNING: { color: 'blue', label: 'RUNNING' },
};

function pickItems<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

function pickTotal(response: any, items: unknown[]) {
  return Array.isArray(response) ? items.length : Number(response?.total ?? items.length);
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function refreshPolicyLabel(value?: null | string) {
  if (!value) return '—';
  return REFRESH_POLICY_LABELS[String(value).toUpperCase()] || value;
}

function platformLabel(value?: null | string) {
  if (!value) return '—';
  return PLATFORM_LABELS[String(value).toLowerCase()] || value;
}

function taskMediaHint(row: AudienceTaskItem) {
  if (row.mediaAudienceId) return '';
  if (row.errorMessage) return `媒体同步未执行/失败：${row.errorMessage}`;
  if (String(row.taskState) === 'READY') {
    return '目标平台适配器待接入（当前已内置 VIVO 示例适配器）';
  }
  return '—';
}

function actionLabel(value?: null | string) {
  if (!value) return '—';
  return ACTION_LABELS[String(value).toUpperCase()] || value;
}

function taskStateMeta(value?: null | string) {
  return (
    TASK_STATE_META[String(value || '').toUpperCase()] || {
      color: 'default',
      label: value || '—',
    }
  );
}

function ruleModeLabel(rule: any) {
  if (rule && (rule.mode === 'TEMPLATE' || rule.templateId)) {
    return {
      isTemplate: true,
      text: `模板：${rule.templateName || rule.templateId || '—'}`,
    };
  }
  return { isTemplate: false, text: '手动筛选' };
}

function audienceLabel(id?: null | string) {
  if (!id) return '—';
  return (
    audienceOptions.value.find((item) => String(item.value) === String(id))
      ?.label || `#${id}`
  );
}

async function loadAudienceOptions() {
  if (!projectId.value) {
    audienceOptions.value = [];
    return;
  }
  try {
    const response = await attributionAudienceApi.fetchAudienceList({
      page: 1,
      pageSize: 9999,
      projectId: projectId.value,
    });
    const items = pickItems<AttributionAudienceItem>(response);
    audienceOptions.value = items.map((item) => ({
      label: `${item.name} (v${item.currentVersion ?? 1})`,
      value: String(item.id),
    }));
  } catch {
    audienceOptions.value = [];
  }
}

const audienceGridOptions: VxeGridProps<AttributionAudienceItem> = {
  border: true,
  height: 'auto',
  keepSource: true,
  pagerConfig: { pageSize: 20 },
  showOverflow: false,
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'name',
      minWidth: 230,
      slots: { default: 'name' },
      title: '名称',
    },
    {
      field: 'currentVersion',
      slots: { default: 'version' },
      title: '版本',
      width: 80,
    },
    {
      field: 'rule',
      minWidth: 170,
      slots: { default: 'rule' },
      title: '规则模式',
    },
    {
      field: 'coverageCount',
      slots: { default: 'coverage' },
      title: '覆盖用户数',
      width: 110,
    },
    {
      field: 'privacyThreshold',
      title: '隐私阈值',
      width: 100,
    },
    {
      field: 'refreshPolicy',
      slots: { default: 'refreshPolicy' },
      title: '刷新策略',
      width: 100,
    },
    {
      field: 'status',
      slots: { default: 'status' },
      title: '状态',
      width: 90,
    },
    {
      field: 'updateTime',
      slots: { default: 'updateTime' },
      title: '更新时间',
      width: 170,
    },
    {
      field: 'action',
      title: '操作',
      width: 190,
      fixed: 'right',
      slots: { default: 'action' },
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }) => {
        if (!projectId.value) return { items: [], total: 0 };
        const response = await attributionAudienceApi.fetchAudienceList({
          name: keyword.value.trim() || undefined,
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: projectId.value,
          status: statusFilter.value,
        });
        const items = pickItems<AttributionAudienceItem>(response);
        return { items, total: pickTotal(response, items) };
      },
    },
  },
};

const [AudienceGrid, audienceGridApi] = useVbenVxeGrid({
  gridOptions: audienceGridOptions,
});

const taskGridOptions: VxeGridProps<AudienceTaskItem> = {
  border: true,
  height: 'auto',
  keepSource: true,
  pagerConfig: { pageSize: 20 },
  showOverflow: false,
  toolbarConfig: {
    custom: true,
    export: false,
    refresh: true,
    zoom: true,
  },
  columns: [
    {
      field: 'taskState',
      slots: { default: 'taskState' },
      title: '状态',
      width: 120,
    },
    {
      field: 'audienceId',
      minWidth: 180,
      slots: { default: 'audience' },
      title: '人群包 / 版本',
    },
    {
      field: 'platform',
      minWidth: 150,
      slots: { default: 'platform' },
      title: '媒体 / 账户',
    },
    {
      field: 'action',
      minWidth: 130,
      slots: { default: 'action' },
      title: '动作 / 标识',
    },
    {
      field: 'treatmentCount',
      minWidth: 130,
      slots: { default: 'groups' },
      title: 'treatment / control',
    },
    {
      field: 'treatmentOssPath',
      minWidth: 320,
      slots: { default: 'oss' },
      title: 'OSS TXT 路径',
    },
    {
      field: 'checksum',
      minWidth: 160,
      slots: { default: 'checksum' },
      title: '校验 / 过期',
    },
    {
      field: 'mediaAudienceId',
      minWidth: 170,
      slots: { default: 'media' },
      title: '媒体人群 ID',
    },
    {
      field: 'createTime',
      slots: { default: 'createTime' },
      title: '创建时间',
      width: 170,
    },
  ],
  proxyConfig: {
    ajax: {
      query: async ({ page }) => {
        if (!projectId.value) return { items: [], total: 0 };
        const response = await attributionAudienceApi.fetchAudienceTaskList({
          audienceId: taskAudienceId.value || undefined,
          page: page.currentPage,
          pageSize: page.pageSize,
          projectId: projectId.value,
        });
        const items = pickItems<AudienceTaskItem>(response);
        return { items, total: pickTotal(response, items) };
      },
    },
  },
};

const [TaskGrid, taskGridApi] = useVbenVxeGrid({
  gridOptions: taskGridOptions,
});

function gridReady(api: any) {
  return typeof api?.grid?.commitProxy === 'function';
}

async function reloadGridWhenReady(api: any, retries = 10) {
  await nextTick();
  const attempt = () => {
    if (gridReady(api)) {
      void api.reload();
      return;
    }
    if (retries > 0) {
      setTimeout(() => {
        retries -= 1;
        attempt();
      }, 50);
    }
  };
  attempt();
}

function reloadAudiences() {
  if (gridReady(audienceGridApi)) {
    void audienceGridApi.reload();
  }
  void loadAudienceOptions();
}

function reloadTasks() {
  if (gridReady(taskGridApi)) {
    void taskGridApi.reload();
  }
}

function openCreate() {
  editingAudience.value = null;
  editOpen.value = true;
}

function openEdit(row: AttributionAudienceItem) {
  editingAudience.value = row;
  editOpen.value = true;
}

function openVersions(row: AttributionAudienceItem) {
  versionAudienceId.value = String(row.id);
  versionAudienceName.value = row.name || '';
  versionCurrent.value = row.currentVersion ?? null;
  versionOpen.value = true;
}

function openExport(row: AttributionAudienceItem) {
  exportingAudience.value = row;
  exportOpen.value = true;
}

function onAudienceSaved() {
  reloadAudiences();
  reloadTasks();
}

function onExportSubmitted() {
  reloadTasks();
}

let lastProjectId = '';

async function handleProjectChange(pid?: string) {
  if (!pid || pid === lastProjectId) return;
  lastProjectId = pid;
  taskAudienceId.value = undefined;
  void loadAudienceOptions();
  await reloadGridWhenReady(audienceGridApi);
  if (activeTab.value === 'tasks') {
    await reloadGridWhenReady(taskGridApi);
  }
}

watch(projectId, (pid) => {
  void handleProjectChange(pid);
});

watch(taskAudienceId, () => {
  if (projectId.value) reloadTasks();
});

watch(activeTab, (tab) => {
  if (tab === 'tasks' && projectId.value) {
    void reloadGridWhenReady(taskGridApi);
  }
});

onMounted(async () => {
  await loadProjectOptions();
  if (projectId.value) {
    await handleProjectChange(projectId.value);
  }
});
</script>

<template>
  <Page auto-content-height content-class="p-5">
    <div class="audience-page">
      <AppPageHeader
        description="规则化圈选用户并生成设备标识 OSS TXT，用于媒体人群同步与内部 holdout 对照。"
        title="人群包 / 用户人群"
      >
        <template #actions>
          <Button type="primary" @click="openCreate">+ 新建人群包</Button>
        </template>
      </AppPageHeader>

      <div class="audience-notice">
        可引用用户分析已保存模板（复用用户分析条件），也可手动筛选；数据库只存规则 / 模板引用快照 / 版本 / 覆盖统计 / 同步元数据，不存成员或设备信息；导出 / 同步时才按规则实时解析设备标识并生成 OSS TXT（treatment 上传媒体，control 仅内部 OSS、不上传媒体）。本页仅对接 <code>attribution/audience</code>，不混用媒体侧 audience_package。
      </div>

      <AppFilterCard>
        <div class="filter-row">
          <Select
            v-model:value="projectId"
            :options="projectSelectOptions"
            class="project-select"
            option-filter-prop="label"
            placeholder="选择项目"
            show-search
          />
          <Input
            v-model:value="keyword"
            allow-clear
            class="keyword-input"
            placeholder="搜索人群包名称"
            @press-enter="reloadAudiences"
          />
          <Select
            v-model:value="statusFilter"
            :options="[
              { label: '全部状态', value: undefined },
              { label: '启用', value: 1 },
              { label: '停用', value: 0 },
            ]"
            allow-clear
            class="status-select"
            placeholder="全部状态"
            @change="reloadAudiences"
          />
          <Button @click="reloadAudiences">搜索</Button>
        </div>
      </AppFilterCard>

      <div class="audience-tabs">
        <Tabs v-model:active-key="activeTab" class="audience-tabs-inner">
          <Tabs.TabPane key="audiences" tab="人群包">
            <div class="tab-pane">
              <AudienceGrid>
                <template #name="{ row }">
                  <div class="table-primary">{{ row.name }}</div>
                  <div v-if="row.description" class="table-sub" :title="row.description">
                    {{ row.description }}
                  </div>
                </template>
                <template #version="{ row }">
                  <Tag color="blue">v{{ row.currentVersion ?? 1 }}</Tag>
                </template>
                <template #rule="{ row }">
                  <AppStatusTag
                    :label="ruleModeLabel(row.rule).isTemplate ? '模板' : '手动'"
                    :tone="ruleModeLabel(row.rule).isTemplate ? 'purple' : 'neutral'"
                  />
                  <div class="table-sub" :title="ruleModeLabel(row.rule).text">
                    {{ ruleModeLabel(row.rule).text }}
                  </div>
                </template>
                <template #coverage="{ row }">
                  <span class="num-text">{{ Number(row.coverageCount ?? 0).toLocaleString('zh-CN') }}</span>
                </template>
                <template #refreshPolicy="{ row }">
                  {{ refreshPolicyLabel(row.refreshPolicy) }}
                </template>
                <template #status="{ row }">
                  <AppStatusTag
                    :label="row.status === 1 ? '启用' : '停用'"
                    :tone="row.status === 1 ? 'success' : 'neutral'"
                  />
                </template>
                <template #updateTime="{ row }">
                  {{ prettyTime(row.updateTime || row.createTime) }}
                </template>
                <template #action="{ row }">
                  <Button size="small" type="link" @click="openEdit(row)">编辑</Button>
                  <Button size="small" type="link" @click="openVersions(row)">版本</Button>
                  <Button size="small" type="link" @click="openExport(row)">导出</Button>
                </template>
              </AudienceGrid>
            </div>
          </Tabs.TabPane>

          <Tabs.TabPane key="tasks" tab="导出任务">
            <div class="tab-pane">
              <div class="task-toolbar">
                <Select
                  v-model:value="taskAudienceId"
                  :options="audienceOptions"
                  allow-clear
                  class="task-audience-select"
                  option-filter-prop="label"
                  placeholder="全部人群包"
                  show-search
                />
                <Button size="small" @click="reloadTasks">刷新任务</Button>
                <span class="hint">
                  任务由“导出”生成；导出时实时解析设备标识生成 OSS TXT，control 文件不上传媒体。
                </span>
              </div>
              <div class="task-grid">
                <TaskGrid>
                  <template #taskState="{ row }">
                    <Tag :color="taskStateMeta(row.taskState).color">
                      {{ taskStateMeta(row.taskState).label }}
                    </Tag>
                    <div v-if="row.errorMessage" class="table-sub error-text" :title="row.errorMessage">
                      {{ row.errorMessage }}
                    </div>
                  </template>
                  <template #audience="{ row }">
                    <div class="table-primary">{{ audienceLabel(row.audienceId) }}</div>
                    <div class="table-sub">v{{ row.audienceVersion ?? '—' }}</div>
                  </template>
                  <template #platform="{ row }">
                    <div>{{ platformLabel(row.platform) }}</div>
                    <div class="table-sub mono">{{ row.platformAccountId || '—' }}</div>
                  </template>
                  <template #action="{ row }">
                    <div>{{ actionLabel(row.action) }}</div>
                    <div class="table-sub mono">{{ row.identityType || '—' }}</div>
                  </template>
                  <template #groups="{ row }">
                    <div>treatment {{ Number(row.treatmentCount ?? 0).toLocaleString('zh-CN') }}</div>
                    <div class="table-sub">control {{ Number(row.controlCount ?? 0).toLocaleString('zh-CN') }}</div>
                  </template>
                  <template #oss="{ row }">
                    <div class="oss-line" :title="row.treatmentOssPath || ''">
                      <b>treatment</b> <span class="mono">{{ row.treatmentOssPath || '—' }}</span>
                    </div>
                    <div class="oss-line" :title="row.controlOssPath || ''">
                      <b>control</b> <span class="mono">{{ row.controlOssPath || '—' }}</span>
                    </div>
                  </template>
                  <template #checksum="{ row }">
                    <div class="mono checksum-text" :title="row.checksum || ''">{{ row.checksum || '—' }}</div>
                    <div class="table-sub">过期 {{ prettyTime(row.expireAt) }}</div>
                  </template>
                  <template #media="{ row }">
                    <template v-if="row.mediaAudienceId">
                      <span class="mono">{{ row.mediaAudienceId }}</span>
                      <div class="table-sub">VIVO crowdId</div>
                    </template>
                    <span
                      v-else
                      :class="row.errorMessage ? 'sync-warning' : 'muted'"
                      :title="taskMediaHint(row)"
                    >
                      {{ taskMediaHint(row) }}
                    </span>
                  </template>
                  <template #createTime="{ row }">
                    {{ prettyTime(row.createTime) }}
                  </template>
                </TaskGrid>
              </div>
            </div>
          </Tabs.TabPane>
        </Tabs>
      </div>

      <AudienceEditDrawer
        v-model:open="editOpen"
        :audience="editingAudience"
        :project-id="projectId"
        @saved="onAudienceSaved"
      />
      <AudienceVersionDrawer
        v-model:open="versionOpen"
        :audience-id="versionAudienceId"
        :audience-name="versionAudienceName"
        :current-version="versionCurrent"
      />
      <AudienceExportDrawer
        v-model:open="exportOpen"
        :audience="exportingAudience"
        :project-id="projectId"
        @submitted="onExportSubmitted"
      />
    </div>
  </Page>
</template>

<style scoped lang="scss">
.audience-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
}

.page-head {
  display: flex;
  flex: none;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;

  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: hsl(var(--foreground));
  }

  p {
    margin: 4px 0 0;
    font-size: 11.5px;
    color: hsl(var(--muted-foreground));
  }
}

.page-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.audience-notice {
  flex: none;
  padding: 9px 12px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.audience-notice code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
}

.filter-card {
  flex: none;
  border: 1px solid hsl(var(--border));

  :deep(.ant-card-body) {
    padding: 11px 13px;
  }
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.project-select {
  width: 190px;
}

.keyword-input {
  width: 220px;
}

.status-select {
  width: 130px;
}

.audience-tabs {
  display: flex;
  flex: 1;
  min-height: 0;
}

.audience-tabs-inner {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  width: 100%;

  :deep(.ant-tabs-content-holder) {
    flex: 1;
    min-height: 0;
  }

  :deep(.ant-tabs-content) {
    height: 100%;
  }

  :deep(.ant-tabs-tabpane-active) {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
}

.tab-pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  min-height: 0;
}

.task-toolbar {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.task-audience-select {
  width: 240px;
}

.task-toolbar .hint {
  margin-left: 4px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.task-grid {
  flex: 1;
  min-height: 0;
  height: 100%;
}

.table-primary {
  font-weight: 500;
  color: hsl(var(--foreground));
}

.table-sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
}

.sync-warning {
  display: inline-block;
  font-size: 10.5px;
  line-height: 1.45;
  color: hsl(32 95% 38%);
  white-space: normal;
  word-break: break-word;
}

.muted {
  color: hsl(var(--muted-foreground));
}

.num-text {
  font-variant-numeric: tabular-nums;
}

.error-text {
  max-width: 150px;
  color: hsl(var(--destructive));
}

.oss-line {
  display: flex;
  gap: 6px;
  max-width: 320px;
  font-size: 10.5px;
  line-height: 1.45;
}

.oss-line b {
  flex: none;
  color: hsl(var(--muted-foreground));
  font-weight: 600;
}

.oss-line .mono {
  overflow: hidden;
  color: hsl(var(--foreground));
  text-overflow: ellipsis;
  white-space: nowrap;
}

.checksum-text {
  max-width: 170px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
