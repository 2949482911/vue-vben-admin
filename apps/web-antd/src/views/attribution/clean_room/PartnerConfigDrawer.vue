<script lang="ts" setup name="CleanRoomPartnerDrawer">
import type {
  CleanRoomHashImportResult,
  CleanRoomHashSummaryItem,
  CleanRoomPartnerItem,
  SaveCleanRoomPartnerRequest,
} from '#/api/models/attribution_clean_room';

import { computed, ref, watch } from 'vue';

import {
  Button,
  Card,
  Drawer,
  Empty,
  Input,
  message,
  Select,
  Spin,
  Switch,
  Tag,
} from 'ant-design-vue';

import { attributionCleanRoomApi } from '#/api/core/attribution_clean_room';

import {
  CLEAN_ROOM_MATCH_KEY_OPTIONS,
  cleanRoomMatchKeyLabel,
} from './constants';

const props = defineProps<{
  open: boolean;
  projectId: string;
}>();

const emit = defineEmits<{
  (e: 'saved'): void;
  (e: 'update:open', value: boolean): void;
}>();

const PARTNER_TYPE_OPTIONS = [
  { label: '合作方（PARTNER）', value: 'PARTNER' },
  { label: '归因服务商（MMP）', value: 'MMP' },
  { label: '第三方数据源（THIRD_PARTY）', value: 'THIRD_PARTY' },
  { label: '自然流量 / 数据源（NATURAL）', value: 'NATURAL' },
];

const HASH_ALGO_OPTIONS = [
  { label: 'HMAC_SHA256', value: 'HMAC_SHA256' },
  { label: 'SHA256', value: 'SHA256' },
  { label: 'MD5', value: 'MD5' },
];

const PARTNER_TYPE_LABELS: Record<string, string> = {
  MMP: '归因服务商',
  NATURAL: '自然流量/数据源',
  PARTNER: '合作方',
  THIRD_PARTY: '第三方数据源',
};

const partners = ref<CleanRoomPartnerItem[]>([]);
const hashSummaryMap = ref<Record<string, CleanRoomHashSummaryItem[]>>({});
const listLoading = ref(false);
const saving = ref(false);
const formOpen = ref(false);
const editingId = ref('');
const editingHasSecret = ref(false);
const name = ref('');
const partnerType = ref('PARTNER');
const hashAlgo = ref('HMAC_SHA256');
const hashSecret = ref('');
const matchKeyTypes = ref<string[]>([]);
const description = ref('');

const importPartnerId = ref('');
const importMatchKeyType = ref<string | undefined>();
const importHashesText = ref('');
const importReplace = ref(false);
const importSourceTag = ref('');
const importSubmitting = ref(false);
const importResult = ref<CleanRoomHashImportResult | null>(null);

const formTitle = computed(() =>
  editingId.value ? '编辑合作方连接' : '新建合作方连接',
);

function pickItems<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

function formatCount(value: unknown) {
  if (value === null || value === undefined || value === '') return '0';
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : String(value);
}

function partnerTypeLabel(value?: null | string) {
  if (!value) return '—';
  return PARTNER_TYPE_LABELS[String(value).toUpperCase()] || value;
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function partnerHashSummary(partnerId?: null | string) {
  if (!partnerId) return [];
  return hashSummaryMap.value[String(partnerId)] || [];
}

function partnerMatchKeyOptions(item?: CleanRoomPartnerItem) {
  const configured = (item?.matchKeyTypes || [])
    .map((key) => String(key))
    .filter(Boolean);
  if (!configured.length) {
    return CLEAN_ROOM_MATCH_KEY_OPTIONS;
  }
  return configured.map((key) => ({
    label: cleanRoomMatchKeyLabel(key),
    value: key,
  }));
}

function resetForm() {
  editingId.value = '';
  editingHasSecret.value = false;
  name.value = '';
  partnerType.value = 'PARTNER';
  hashAlgo.value = 'HMAC_SHA256';
  hashSecret.value = '';
  matchKeyTypes.value = [];
  description.value = '';
}

function resetImport() {
  importPartnerId.value = '';
  importMatchKeyType.value = undefined;
  importHashesText.value = '';
  importReplace.value = false;
  importSourceTag.value = '';
  importSubmitting.value = false;
  importResult.value = null;
}

async function loadHashSummary() {
  if (!props.projectId || !partners.value.length) {
    hashSummaryMap.value = {};
    return;
  }
  const entries = await Promise.all(
    partners.value.map(async (partner) => {
      try {
        const response = await attributionCleanRoomApi.fetchPartnerHashSummary({
          partnerId: String(partner.id),
          projectId: props.projectId,
        });
        return [
          String(partner.id),
          pickItems<CleanRoomHashSummaryItem>(response),
        ] as const;
      } catch {
        return [String(partner.id), []] as const;
      }
    }),
  );
  hashSummaryMap.value = Object.fromEntries(entries);
}

async function loadPartners() {
  if (!props.projectId) {
    partners.value = [];
    hashSummaryMap.value = {};
    return;
  }
  listLoading.value = true;
  try {
    const response = await attributionCleanRoomApi.fetchPartnerList({
      page: 1,
      pageSize: 9999,
      projectId: props.projectId,
    });
    partners.value = pickItems<CleanRoomPartnerItem>(response);
    await loadHashSummary();
  } catch {
    partners.value = [];
    hashSummaryMap.value = {};
  } finally {
    listLoading.value = false;
  }
}

function openCreate() {
  resetForm();
  resetImport();
  formOpen.value = true;
}

function openEdit(item: CleanRoomPartnerItem) {
  resetImport();
  editingId.value = String(item.id || '');
  editingHasSecret.value = Boolean(item.hasSecret);
  name.value = item.name || '';
  partnerType.value = String(item.partnerType || 'PARTNER').toUpperCase();
  hashAlgo.value = String(item.hashAlgo || 'HMAC_SHA256').toUpperCase();
  hashSecret.value = '';
  matchKeyTypes.value = Array.isArray(item.matchKeyTypes)
    ? item.matchKeyTypes.map((key) => String(key))
    : [];
  description.value = item.description || '';
  formOpen.value = true;
}

function closeForm() {
  formOpen.value = false;
  resetForm();
}

async function save() {
  if (saving.value) return;
  if (!props.projectId) {
    message.warning('请先选择项目');
    return;
  }
  if (!name.value.trim()) {
    message.warning('请输入合作方/数据源名称');
    return;
  }
  saving.value = true;
  try {
    const payload: SaveCleanRoomPartnerRequest = {
      description: description.value.trim() || undefined,
      hashAlgo: hashAlgo.value,
      hashSecret: hashSecret.value.trim() ? hashSecret.value.trim() : undefined,
      id: editingId.value || undefined,
      matchKeyTypes: matchKeyTypes.value.length
        ? [...matchKeyTypes.value]
        : undefined,
      name: name.value.trim(),
      partnerType: partnerType.value,
      projectId: props.projectId,
    };
    await attributionCleanRoomApi.savePartner(payload);
    message.success(editingId.value ? '合作方连接已更新' : '合作方连接已创建');
    closeForm();
    await loadPartners();
    emit('saved');
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    saving.value = false;
  }
}

function openImport(item: CleanRoomPartnerItem) {
  closeForm();
  importPartnerId.value = String(item.id);
  const options = partnerMatchKeyOptions(item);
  importMatchKeyType.value =
    options.length === 1 ? String(options[0]!.value) : undefined;
  importHashesText.value = '';
  importReplace.value = false;
  importSourceTag.value = '';
  importResult.value = null;
}

function closeImport() {
  resetImport();
}

async function submitImport(item: CleanRoomPartnerItem) {
  if (importSubmitting.value) return;
  if (!importMatchKeyType.value) {
    message.warning('请选择匹配标识类型');
    return;
  }
  const hashes = importHashesText.value
    .split(/[\s,]+/)
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  if (!hashes.length) {
    message.warning('请粘贴至少一个哈希值');
    return;
  }
  if (hashes.length > 100000) {
    message.warning('单次导入哈希数量不能超过 100000');
    return;
  }
  const invalid = hashes.find((hash) => !/^[0-9a-f]{16,128}$/.test(hash));
  if (invalid) {
    message.warning(
      '仅允许十六进制哈希值（16~128 位），禁止粘贴原始设备/账号标识',
    );
    return;
  }
  importSubmitting.value = true;
  try {
    const response = await attributionCleanRoomApi.importPartnerHashes({
      hashes,
      matchKeyType: importMatchKeyType.value,
      partnerId: String(item.id),
      projectId: props.projectId,
      replace: importReplace.value,
      sourceTag: importSourceTag.value.trim() || undefined,
    });
    importResult.value = response || {};
    message.success(
      `哈希数据已提交：接收 ${formatCount(response?.receivedCount)} 条，新增 ${formatCount(response?.insertedCount)} 条`,
    );
    importHashesText.value = '';
    await loadHashSummary();
    emit('saved');
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    importSubmitting.value = false;
  }
}

function close() {
  emit('update:open', false);
}

watch(
  () => [props.open, props.projectId],
  ([open]) => {
    if (!open) return;
    closeForm();
    resetImport();
    void loadPartners();
  },
  { immediate: true },
);
</script>

<template>
  <Drawer :open="open" :width="820" title="合作方连接配置" @close="close">
    <div class="partner-drawer">
      <div class="partner-notice">
        合作方连接只保存名称、类型、哈希算法、匹配标识类型、HMAC 密钥等配置元数据与合作方哈希标识值（仅十六进制哈希）；不存原始设备/账号标识，不存查询明细。hashSecret 不回显，仅用于 HMAC_SHA256 交集计算。
      </div>

      <div class="drawer-toolbar">
        <div class="toolbar-left">
          <strong>合作方 / 数据连接</strong>
          <span>共 {{ partners.length }} 个</span>
        </div>
        <div class="toolbar-actions">
          <Button size="small" @click="loadPartners">刷新</Button>
          <Button size="small" type="primary" @click="openCreate">
            + 新建合作方
          </Button>
        </div>
      </div>

      <Card v-if="formOpen" :bordered="false" class="partner-form-card">
        <div class="form-head">
          <strong>{{ formTitle }}</strong>
          <span>项目 ID：{{ projectId || '—' }}</span>
        </div>
        <div class="form-grid">
          <label class="field full">
            <span>名称 <em>*</em></span>
            <Input
              v-model:value="name"
              :maxlength="255"
              placeholder="如：某 MMP / 合作方数据源"
            />
          </label>
          <label class="field">
            <span>合作方类型</span>
            <Select
              v-model:value="partnerType"
              :options="PARTNER_TYPE_OPTIONS"
              option-filter-prop="label"
            />
          </label>
          <label class="field">
            <span>哈希算法</span>
            <Select v-model:value="hashAlgo" :options="HASH_ALGO_OPTIONS" />
          </label>
          <label class="field full">
            <span>匹配标识类型（matchKeyTypes）</span>
            <Select
              v-model:value="matchKeyTypes"
              :options="CLEAN_ROOM_MATCH_KEY_OPTIONS"
              class="w-full"
              mode="multiple"
              option-filter-prop="label"
              placeholder="选择哈希匹配标识类型"
              show-search
            />
          </label>
          <label class="field full">
            <span>HMAC 密钥（hashSecret）</span>
            <Input.Password
              v-model:value="hashSecret"
              :maxlength="255"
              autocomplete="new-password"
              :placeholder="
                editingId
                  ? editingHasSecret
                    ? '已配置，留空表示不修改'
                    : '未配置，请输入 HMAC 密钥'
                  : 'HMAC_SHA256 交集计算需要，可稍后配置'
              "
            />
            <small class="field-hint">
              HMAC_SHA256 交集计算需要；更新时不回显原值，留空表示不修改。
            </small>
          </label>
          <label class="field full">
            <span>描述</span>
            <textarea
              v-model="description"
              class="partner-textarea"
              maxlength="1024"
              placeholder="连接用途 / 数据范围说明"
              rows="2"
            ></textarea>
          </label>
        </div>
        <div class="form-actions">
          <Button @click="closeForm">取消</Button>
          <Button :loading="saving" type="primary" @click="save">
            {{ editingId ? '保存修改' : '创建合作方' }}
          </Button>
        </div>
      </Card>

      <Spin :spinning="listLoading">
        <div v-if="partners.length" class="partner-list">
          <div
            v-for="item in partners"
            :key="item.id"
            class="partner-card"
            :class="{
              active:
                (editingId === String(item.id) && formOpen) ||
                importPartnerId === String(item.id),
            }"
          >
            <div class="partner-head">
              <div class="partner-title">
                <strong>{{ item.name }}</strong>
                <Tag color="blue">{{ partnerTypeLabel(item.partnerType) }}</Tag>
                <Tag color="purple">{{ item.hashAlgo || '—' }}</Tag>
                <Tag :color="item.hasSecret ? 'green' : 'default'">
                  {{ item.hasSecret ? '密钥已配置' : '密钥未配置' }}
                </Tag>
              </div>
              <Button size="small" type="link" @click="openEdit(item)">
                编辑
              </Button>
            </div>
            <div class="partner-keys">
              <span>匹配标识</span>
              <div v-if="item.matchKeyTypes?.length" class="key-tags">
                <Tag
                  v-for="key in item.matchKeyTypes"
                  :key="String(key)"
                  color="cyan"
                >
                  {{ key }}
                </Tag>
              </div>
              <span v-else class="muted">未配置匹配标识（不限制导入类型）</span>
            </div>
            <div class="partner-keys">
              <span>哈希数据</span>
              <div
                v-if="partnerHashSummary(item.id).length"
                class="key-tags"
              >
                <Tag
                  v-for="summary in partnerHashSummary(item.id)"
                  :key="summary.matchKeyType || 'unknown'"
                  color="geekblue"
                >
                  {{ cleanRoomMatchKeyLabel(summary.matchKeyType) }}：{{
                    formatCount(summary.hashCount)
                  }} 条
                </Tag>
              </div>
              <span v-else class="muted">暂无哈希数据</span>
              <Button size="small" type="link" @click="openImport(item)">
                导入哈希数据
              </Button>
            </div>
            <div v-if="item.description" class="partner-desc">
              {{ item.description }}
            </div>
            <div class="partner-foot">
              <span class="mono">ID {{ item.id }}</span>
              <span>更新 {{ prettyTime(item.updateTime || item.createTime) }}</span>
            </div>

            <div
              v-if="importPartnerId === String(item.id)"
              class="import-panel"
            >
              <div class="import-head">
                <strong>导入哈希数据 · {{ item.name }}</strong>
                <Button size="small" type="link" @click="closeImport">
                  收起
                </Button>
              </div>
              <div class="import-notice">
                仅允许十六进制哈希值（[0-9a-f]{{ '{16,128}' }}，如 SHA256 / HMAC_SHA256 / MD5）；禁止粘贴原始设备或账号标识；数据库只存哈希，不存原始标识与明细。
              </div>
              <div class="form-grid">
                <label class="field">
                  <span>匹配标识类型 <em>*</em></span>
                  <Select
                    v-model:value="importMatchKeyType"
                    :options="partnerMatchKeyOptions(item)"
                    allow-clear
                    option-filter-prop="label"
                    placeholder="选择 matchKeyType"
                    show-search
                  />
                </label>
                <label class="field">
                  <span>导入模式</span>
                  <div class="switch-line">
                    <Switch v-model:checked="importReplace" />
                    <span>
                      {{
                        importReplace
                          ? '覆盖该合作方同类型旧哈希数据'
                          : '增量追加并自动去重'
                      }}
                    </span>
                  </div>
                </label>
                <label class="field full">
                  <span>哈希标识（多行文本，一行一个或逗号分隔）<em>*</em></span>
                  <textarea
                    v-model="importHashesText"
                    class="partner-textarea import-textarea"
                    rows="5"
                    placeholder="粘贴十六进制哈希值，例如 64 位 SHA256 / HMAC_SHA256 或 32 位 MD5"
                  ></textarea>
                </label>
                <label class="field full">
                  <span>sourceTag（可选）</span>
                  <Input
                    v-model:value="importSourceTag"
                    :maxlength="64"
                    placeholder="来源标记，如 partner-upload-202612"
                  />
                </label>
              </div>
              <div v-if="importResult" class="import-result">
                本次提交：接收 {{ formatCount(importResult.receivedCount) }} 条，
                新增 {{ formatCount(importResult.insertedCount) }} 条；标识类型
                {{ cleanRoomMatchKeyLabel(importResult.matchKeyType) }}，模式
                {{ importResult.replaced ? '覆盖' : '增量' }}。
              </div>
              <div class="import-actions">
                <Button @click="closeImport">取消</Button>
                <Button
                  :loading="importSubmitting"
                  type="primary"
                  @click="submitImport(item)"
                >
                  导入哈希数据
                </Button>
              </div>
            </div>
          </div>
        </div>
        <Empty
          v-else-if="!listLoading"
          :image-style="{ height: '56px' }"
          description="当前项目暂无合作方连接配置"
        />
      </Spin>

      <div class="drawer-footnote">
        说明：合作方哈希标识仅用于 Clean Room 只读聚合交集计算；支持增量去重或按同标识类型覆盖导入；hashSecret 等敏感配置不回显、不落日志。
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.partner-drawer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.partner-notice {
  padding: 9px 11px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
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

.partner-form-card {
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

.partner-textarea {
  width: 100%;
  padding: 6px 8px;
  font-size: 12px;
  line-height: 1.5;
  color: hsl(var(--foreground));
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 6px;
  outline: none;
  resize: vertical;
}

.import-textarea {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
}

.form-actions,
.import-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 11px;
}

.partner-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.partner-card {
  padding: 10px 11px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
  transition: border-color 0.15s ease;

  &.active {
    border-color: hsl(var(--primary) / 55%);
  }
}

.partner-head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.partner-title {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;

  strong {
    font-size: 12.5px;
    color: hsl(var(--foreground));
  }
}

.partner-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 7px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.key-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.muted {
  color: hsl(var(--muted-foreground));
}

.partner-desc {
  margin-top: 6px;
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
  word-break: break-word;
}

.partner-foot {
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

.import-panel {
  padding: 10px;
  margin-top: 10px;
  background: hsl(var(--muted) / 25%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.import-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;

  strong {
    font-size: 11.5px;
    color: hsl(var(--foreground));
  }
}

.import-notice {
  padding: 8px 10px;
  margin-bottom: 9px;
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 7px;
}

.switch-line {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 32px;
  font-size: 11px;
  color: hsl(var(--foreground));
}

.import-result {
  padding: 8px 10px;
  margin-top: 9px;
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(152 57% 30%);
  background: hsl(152 57% 36% / 8%);
  border: 1px solid hsl(152 57% 36% / 22%);
  border-radius: 7px;
}

.drawer-footnote {
  font-size: 10px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
}

@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
