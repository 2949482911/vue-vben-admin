<script lang="ts" setup name="CleanRoomOpenApiDrawer">
import type {
  OpenApiClientItem,
  SaveOpenApiClientRequest,
} from '#/api/models/attribution_clean_room';

import { computed, ref, watch } from 'vue';

import {
  Button,
  Card,
  Drawer,
  Empty,
  Input,
  InputNumber,
  message,
  Modal,
  Select,
  Spin,
  Tag,
} from 'ant-design-vue';

import { attributionCleanRoomApi } from '#/api/core/attribution_clean_room';

const props = defineProps<{
  open: boolean;
  projectId: string;
}>();

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const SCOPE_OPTIONS = [
  {
    label: 'clean_room:query（Clean Room 查询）',
    value: 'clean_room:query',
  },
  { label: 'clean_room:*（Clean Room 全部模板）', value: 'clean_room:*' },
  { label: '*（全部）', value: '*' },
  {
    label: 'ATTRIBUTION_PLATFORM_AGGREGATE',
    value: 'ATTRIBUTION_PLATFORM_AGGREGATE',
  },
  { label: 'USER_PROFILE_COUNT', value: 'USER_PROFILE_COUNT' },
  { label: 'PARTNER_HASH_OVERLAP', value: 'PARTNER_HASH_OVERLAP' },
];

const STATUS_OPTIONS = [
  { label: '启用', value: 1 },
  { label: '停用', value: 9 },
];

const STATUS_META: Record<number, { color: string; label: string }> = {
  1: { color: 'green', label: '启用' },
  9: { color: 'default', label: '停用' },
};

interface SecretInfo {
  clientKey?: null | string;
  clientSecret?: null | string;
  mode: 'create' | 'regenerate';
  name?: null | string;
}

const clients = ref<OpenApiClientItem[]>([]);
const listLoading = ref(false);
const formOpen = ref(false);
const editingId = ref('');
const editingProjectId = ref<string | undefined>();
const name = ref('');
const scopes = ref<string[]>(['clean_room:query']);
const rateLimitPerMinute = ref<number | undefined>(60);
const dailyQuota = ref<number | undefined>(10000);
const status = ref(1);
const saving = ref(false);
const actionLoadingId = ref('');
const secretModalOpen = ref(false);
const secretInfo = ref<SecretInfo | null>(null);

const formTitle = computed(() =>
  editingId.value ? '编辑 Open API 客户端' : '新建 Open API 客户端',
);

function pickItems<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function formatCount(value: unknown) {
  if (value === null || value === undefined || value === '') return '0';
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : String(value);
}

function statusMeta(value?: null | number) {
  return STATUS_META[Number(value ?? 1)] || { color: 'default', label: '—' };
}

function resetForm() {
  editingId.value = '';
  editingProjectId.value = undefined;
  name.value = '';
  scopes.value = ['clean_room:query'];
  rateLimitPerMinute.value = 60;
  dailyQuota.value = 10000;
  status.value = 1;
}

async function loadClients() {
  if (!props.projectId) {
    clients.value = [];
    return;
  }
  listLoading.value = true;
  try {
    const response = await attributionCleanRoomApi.fetchOpenApiClientList({
      projectId: props.projectId,
    });
    clients.value = pickItems<OpenApiClientItem>(response);
  } catch {
    clients.value = [];
  } finally {
    listLoading.value = false;
  }
}

function openCreate() {
  resetForm();
  formOpen.value = true;
}

function openEdit(item: OpenApiClientItem) {
  editingId.value = String(item.id || '');
  editingProjectId.value = item.projectId
    ? String(item.projectId)
    : undefined;
  name.value = item.name || '';
  scopes.value = Array.isArray(item.scopes)
    ? item.scopes.map((scope) => String(scope))
    : [];
  rateLimitPerMinute.value =
    item.rateLimitPerMinute === null || item.rateLimitPerMinute === undefined
      ? 60
      : Number(item.rateLimitPerMinute);
  dailyQuota.value =
    item.dailyQuota === null || item.dailyQuota === undefined
      ? 10000
      : Number(item.dailyQuota);
  status.value = Number(item.status ?? 1);
  formOpen.value = true;
}

function closeForm() {
  formOpen.value = false;
  resetForm();
}

function validateForm() {
  if (!props.projectId) {
    message.warning('请先选择项目');
    return false;
  }
  if (!name.value.trim()) {
    message.warning('请输入客户端名称');
    return false;
  }
  const rate = Number(rateLimitPerMinute.value ?? 60);
  if (!Number.isInteger(rate) || rate < 1) {
    message.warning('每分钟限流需为不小于 1 的整数');
    return false;
  }
  const quota = Number(dailyQuota.value ?? 10000);
  if (!Number.isInteger(quota) || quota < 1) {
    message.warning('日配额需为不小于 1 的整数');
    return false;
  }
  return true;
}

function showSecret(
  result: OpenApiClientItem,
  mode: SecretInfo['mode'],
  fallbackName?: string,
) {
  if (!result?.clientSecret) return;
  secretInfo.value = {
    clientKey: result.clientKey,
    clientSecret: result.clientSecret,
    mode,
    name: result.name || fallbackName,
  };
  secretModalOpen.value = true;
}

async function saveClient() {
  if (saving.value) return;
  if (!validateForm()) return;
  const savedName = name.value.trim();
  saving.value = true;
  try {
    const payload: SaveOpenApiClientRequest = {
      dailyQuota: Number(dailyQuota.value ?? 10000),
      id: editingId.value || undefined,
      name: savedName,
      projectId: editingId.value
        ? editingProjectId.value || undefined
        : props.projectId || undefined,
      rateLimitPerMinute: Number(rateLimitPerMinute.value ?? 60),
      scopes: scopes.value.length ? [...scopes.value] : undefined,
      status: status.value,
    };
    const result = await attributionCleanRoomApi.saveOpenApiClient(payload);
    const isEdit = Boolean(editingId.value);
    message.success(isEdit ? 'Open API 客户端已更新' : 'Open API 客户端已创建');
    closeForm();
    await loadClients();
    if (!isEdit) {
      showSecret(result, 'create', savedName);
    }
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    saving.value = false;
  }
}

async function executeToggleStatus(item: OpenApiClientItem) {
  actionLoadingId.value = String(item.id);
  try {
    const nextStatus = Number(item.status) === 1 ? 9 : 1;
    await attributionCleanRoomApi.saveOpenApiClient({
      dailyQuota: item.dailyQuota ?? 10000,
      id: String(item.id),
      name: item.name,
      projectId: item.projectId || undefined,
      rateLimitPerMinute: item.rateLimitPerMinute ?? 60,
      scopes: Array.isArray(item.scopes)
        ? item.scopes.map((scope) => String(scope))
        : ['clean_room:query'],
      status: nextStatus,
    });
    message.success(nextStatus === 1 ? '客户端已启用' : '客户端已停用');
    await loadClients();
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    actionLoadingId.value = '';
  }
}

function toggleStatus(item: OpenApiClientItem) {
  if (actionLoadingId.value) return;
  if (Number(item.status) === 1) {
    Modal.confirm({
      content: '停用后该客户端将无法调用外部 Open API，确认停用？',
      okText: '确认停用',
      title: '停用 Open API 客户端',
      onOk: () => executeToggleStatus(item),
    });
    return;
  }
  void executeToggleStatus(item);
}

async function executeRegenerateSecret(item: OpenApiClientItem) {
  actionLoadingId.value = String(item.id);
  try {
    const result = await attributionCleanRoomApi.regenerateOpenApiSecret(
      String(item.id),
    );
    message.success('Open API Secret 已重置，旧 Secret 立即失效');
    await loadClients();
    showSecret(result, 'regenerate', item.name);
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    actionLoadingId.value = '';
  }
}

function regenerateSecret(item: OpenApiClientItem) {
  if (actionLoadingId.value) return;
  Modal.confirm({
    content: '重置后旧 Secret 立即失效，新 Secret 仅展示一次，确认重置？',
    okText: '确认重置',
    okType: 'danger',
    title: '重置 Open API Secret',
    onOk: () => executeRegenerateSecret(item),
  });
}

function closeSecretModal() {
  secretModalOpen.value = false;
}

function close() {
  emit('update:open', false);
}

watch(secretModalOpen, (open) => {
  if (!open) {
    secretInfo.value = null;
  }
});

watch(
  () => [props.open, props.projectId],
  ([open]) => {
    if (!open) return;
    closeForm();
    void loadClients();
  },
  { immediate: true },
);
</script>

<template>
  <Drawer :open="open" :title="'Open API 客户端'" :width="900" @close="close">
    <div class="openapi-drawer">
      <div class="openapi-notice">
        数据红线：Open API 客户端只存配置、密钥哈希与调用治理信息；Secret 仅在创建/重置时返回一次，列表不返回、不持久化、不打印；外部调用强制 scope、每分钟限流、日配额与调用审计，只复用 Clean Room 白名单只读聚合，不返回原始设备或事件明细。
      </div>

      <div class="call-guide">
        <strong>外部调用说明</strong>
        <div class="guide-line">
          <b>POST</b> <code>/openapi/clean_room/query</code>
        </div>
        <div class="guide-line">
          <span>Headers</span>
          <code>X-Open-Api-Key: &lt;clientKey&gt;</code>
          <code>X-Open-Api-Secret: &lt;clientSecret&gt;</code>
        </div>
        <div class="guide-line">
          <span>Body</span>
          <span>同 Clean Room query（projectId / templateKey / partnerId / matchKeyType / minK 等）；minK 不能低于模板默认阈值。</span>
        </div>
      </div>

      <div class="drawer-toolbar">
        <div class="toolbar-left">
          <strong>Open API 客户端</strong>
          <span>项目 ID：{{ projectId || '—' }} · 共 {{ clients.length }} 个</span>
        </div>
        <div class="toolbar-actions">
          <Button size="small" @click="loadClients">刷新</Button>
          <Button
            :disabled="!projectId"
            size="small"
            type="primary"
            @click="openCreate"
          >
            + 新建客户端
          </Button>
        </div>
      </div>

      <Card v-if="formOpen" :bordered="false" class="client-form-card">
        <div class="form-head">
          <strong>{{ formTitle }}</strong>
          <span>Secret 仅在新建/重置时返回一次，请勿重复提交</span>
        </div>
        <div class="form-grid">
          <label class="field full">
            <span>客户端名称 <em>*</em></span>
            <Input
              v-model:value="name"
              :maxlength="128"
              placeholder="如：合作方 A Clean Room 客户端"
            />
          </label>
          <label class="field full">
            <span>Scopes（允许调用的 scope / 模板 Key）</span>
            <Select
              v-model:value="scopes"
              :options="SCOPE_OPTIONS"
              class="w-full"
              mode="tags"
              option-filter-prop="label"
              placeholder="选择或输入 scope，如 clean_room:query / PARTNER_HASH_OVERLAP"
              show-search
            />
            <small class="field-hint">
              支持 clean_room:query、*、具体模板 Key 或 clean_room:&lt;templateKey&gt;；为空时后端默认 clean_room:query。
            </small>
          </label>
          <label class="field">
            <span>每分钟限流（rateLimitPerMinute）</span>
            <InputNumber
              v-model:value="rateLimitPerMinute"
              :min="1"
              :step="10"
              class="w-full"
            />
          </label>
          <label class="field">
            <span>日配额（dailyQuota）</span>
            <InputNumber
              v-model:value="dailyQuota"
              :min="1"
              :step="100"
              class="w-full"
            />
          </label>
          <label class="field">
            <span>状态</span>
            <Select v-model:value="status" :options="STATUS_OPTIONS" />
          </label>
        </div>
        <div class="form-actions">
          <Button @click="closeForm">取消</Button>
          <Button :loading="saving" type="primary" @click="saveClient">
            {{ editingId ? '保存修改' : '创建客户端' }}
          </Button>
        </div>
      </Card>

      <Spin :spinning="listLoading">
        <div v-if="clients.length" class="client-list">
          <div v-for="item in clients" :key="item.id" class="client-card">
            <div class="client-head">
              <div class="client-title">
                <strong>{{ item.name }}</strong>
                <Tag :color="statusMeta(item.status).color">
                  {{ statusMeta(item.status).label }}
                </Tag>
                <Tag color="purple">Open API</Tag>
              </div>
              <div class="client-actions">
                <Button size="small" type="link" @click="openEdit(item)">
                  编辑
                </Button>
                <Button
                  :loading="actionLoadingId === String(item.id)"
                  size="small"
                  type="link"
                  @click="toggleStatus(item)"
                >
                  {{ Number(item.status) === 1 ? '停用' : '启用' }}
                </Button>
                <Button
                  :loading="actionLoadingId === String(item.id)"
                  danger
                  size="small"
                  type="link"
                  @click="regenerateSecret(item)"
                >
                  重置 Secret
                </Button>
              </div>
            </div>

            <div class="client-key-line">
              <span>clientKey</span>
              <code>{{ item.clientKey || '—' }}</code>
            </div>

            <div class="client-scopes">
              <span>scopes</span>
              <div v-if="item.scopes?.length" class="key-tags">
                <Tag
                  v-for="scope in item.scopes"
                  :key="String(scope)"
                  color="cyan"
                >
                  {{ scope }}
                </Tag>
              </div>
              <span v-else class="muted">未配置</span>
            </div>

            <div class="client-meta-grid">
              <div>
                <span>限流 / 分钟</span>
                <b>{{ formatCount(item.rateLimitPerMinute ?? 60) }}</b>
              </div>
              <div>
                <span>日配额</span>
                <b>{{ formatCount(item.dailyQuota ?? 10000) }}</b>
              </div>
              <div>
                <span>今日已用</span>
                <b>
                  {{ formatCount(item.usedCount ?? 0) }} /
                  {{ formatCount(item.dailyQuota ?? 10000) }}
                </b>
                <small v-if="item.usedDay">{{ item.usedDay }}</small>
              </div>
              <div>
                <span>更新时间</span>
                <b>{{ prettyTime(item.updateTime || item.createTime) }}</b>
              </div>
            </div>

            <div class="client-foot">
              <span class="mono">ID {{ item.id }}</span>
              <span v-if="item.projectId">
                项目 <span class="mono">{{ item.projectId }}</span>
              </span>
            </div>
          </div>
        </div>
        <Empty
          v-else-if="!listLoading"
          :image-style="{ height: '56px' }"
          description="当前项目暂无 Open API 客户端"
        />
      </Spin>
    </div>
  </Drawer>

  <Modal
    v-model:open="secretModalOpen"
    :footer="null"
    title="请保存 Open API 密钥（仅本次展示）"
    :width="560"
    @cancel="closeSecretModal"
  >
    <div v-if="secretInfo" class="secret-modal">
      <div class="secret-warning">
        以下 clientKey / clientSecret 仅本次展示，关闭后不再显示；请立即妥善保存，不要截图外传或写入日志。
      </div>
      <div class="secret-row">
        <span>客户端名称</span>
        <code>{{ secretInfo.name || '—' }}</code>
      </div>
      <div class="secret-row">
        <span>X-Open-Api-Key（clientKey）</span>
        <code>{{ secretInfo.clientKey || '—' }}</code>
      </div>
      <div class="secret-row">
        <span>X-Open-Api-Secret（clientSecret，仅展示一次）</span>
        <code>{{ secretInfo.clientSecret || '—' }}</code>
      </div>
      <div class="secret-actions">
        <Button type="primary" @click="closeSecretModal">我已保存，关闭</Button>
      </div>
    </div>
  </Modal>
</template>

<style scoped lang="scss">
.openapi-drawer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.openapi-notice {
  padding: 9px 11px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.call-guide {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 11px;
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 25%);
  border-radius: 8px;

  strong {
    font-size: 11.5px;
    color: hsl(var(--foreground));
  }

  code {
    padding: 1px 5px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px;
    color: hsl(var(--foreground));
    background: hsl(var(--card));
    border-radius: 4px;
  }
}

.guide-line {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.drawer-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.toolbar-left {
  display: flex;
  gap: 8px;
  align-items: baseline;

  strong {
    font-size: 13px;
    color: hsl(var(--foreground));
  }

  span {
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }
}

.toolbar-actions {
  display: flex;
  gap: 6px;
}

.client-form-card {
  border: 1px solid hsl(var(--border));
  border-radius: 9px;

  :deep(.ant-card-body) {
    padding: 12px;
  }
}

.form-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;

  strong {
    font-size: 12px;
    color: hsl(var(--foreground));
  }

  span {
    font-size: 10px;
    color: hsl(var(--muted-foreground));
  }
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;

  > span {
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }

  em {
    color: hsl(var(--destructive));
    font-style: normal;
  }

  &.full {
    grid-column: 1 / -1;
  }
}

.field-hint {
  font-size: 10px;
  line-height: 1.45;
  color: hsl(var(--muted-foreground));
}

.form-actions,
.secret-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 11px;
}

.client-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.client-card {
  padding: 11px 12px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.client-head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.client-title {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;

  strong {
    font-size: 12.5px;
    color: hsl(var(--foreground));
  }
}

.client-actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 0;
  align-items: center;
}

.client-key-line,
.client-scopes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 7px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));

  code {
    padding: 2px 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px;
    color: hsl(var(--foreground));
    word-break: break-all;
    background: hsl(var(--muted) / 30%);
    border-radius: 4px;
  }
}

.key-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.muted {
  color: hsl(var(--muted-foreground));
}

.client-meta-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 8px;

  > div {
    padding: 7px 8px;
    background: hsl(var(--muted) / 25%);
    border-radius: 7px;
  }

  span {
    display: block;
    font-size: 9.5px;
    color: hsl(var(--muted-foreground));
  }

  b {
    display: block;
    margin-top: 2px;
    font-size: 11px;
    font-weight: 550;
    color: hsl(var(--foreground));
    font-variant-numeric: tabular-nums;
  }

  small {
    display: block;
    margin-top: 2px;
    font-size: 9.5px;
    color: hsl(var(--muted-foreground));
  }
}

.client-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 7px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.secret-modal {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.secret-warning {
  padding: 9px 10px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.secret-row {
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));

  span {
    display: block;
    margin-bottom: 3px;
  }

  code {
    display: block;
    padding: 7px 9px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    line-height: 1.5;
    color: hsl(var(--foreground));
    word-break: break-all;
    background: hsl(var(--muted) / 30%);
    border-radius: 6px;
    user-select: all;
  }
}

@media (max-width: 720px) {
  .form-grid,
  .client-meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
