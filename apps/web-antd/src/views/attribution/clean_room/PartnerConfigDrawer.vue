<script lang="ts" setup name="CleanRoomPartnerDrawer">
import type {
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
  Tag,
} from 'ant-design-vue';

import { attributionCleanRoomApi } from '#/api/core/attribution_clean_room';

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
];

const MATCH_KEY_OPTIONS = [
  { label: 'device_id', value: 'device_id' },
  { label: 'OAID（oaid）', value: 'oaid' },
  { label: 'OAID MD5（oaid_md5）', value: 'oaid_md5' },
  { label: 'IMEI（imei）', value: 'imei' },
  { label: 'IMEI MD5（imei_md5）', value: 'imei_md5' },
  { label: 'IDFA（idfa）', value: 'idfa' },
  { label: 'IDFA MD5（idfa_md5）', value: 'idfa_md5' },
  { label: 'Android ID（android_id）', value: 'android_id' },
  { label: 'Android ID MD5（android_id_md5）', value: 'android_id_md5' },
  { label: 'CAID（caid）', value: 'caid' },
  { label: '手机号 MD5（phone_md5）', value: 'phone_md5' },
];

const PARTNER_TYPE_LABELS: Record<string, string> = {
  MMP: '归因服务商',
  NATURAL: '自然流量/数据源',
  PARTNER: '合作方',
  THIRD_PARTY: '第三方数据源',
};

const partners = ref<CleanRoomPartnerItem[]>([]);
const listLoading = ref(false);
const saving = ref(false);
const formOpen = ref(false);
const editingId = ref('');
const name = ref('');
const partnerType = ref('PARTNER');
const hashAlgo = ref('HMAC_SHA256');
const matchKeyTypes = ref<string[]>([]);
const description = ref('');

const formTitle = computed(() =>
  editingId.value ? '编辑合作方连接' : '新建合作方连接',
);

function pickItems<T>(response: any): T[] {
  return (Array.isArray(response) ? response : response?.items || []) as T[];
}

function partnerTypeLabel(value?: null | string) {
  if (!value) return '—';
  return PARTNER_TYPE_LABELS[String(value).toUpperCase()] || value;
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function resetForm() {
  editingId.value = '';
  name.value = '';
  partnerType.value = 'PARTNER';
  hashAlgo.value = 'HMAC_SHA256';
  matchKeyTypes.value = [];
  description.value = '';
}

async function loadPartners() {
  if (!props.projectId) {
    partners.value = [];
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
  } catch {
    partners.value = [];
  } finally {
    listLoading.value = false;
  }
}

function openCreate() {
  resetForm();
  formOpen.value = true;
}

function openEdit(item: CleanRoomPartnerItem) {
  editingId.value = String(item.id || '');
  name.value = item.name || '';
  partnerType.value = String(item.partnerType || 'PARTNER').toUpperCase();
  hashAlgo.value = String(item.hashAlgo || 'HMAC_SHA256').toUpperCase();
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

function close() {
  emit('update:open', false);
}

watch(
  () => [props.open, props.projectId],
  ([open]) => {
    if (!open) return;
    closeForm();
    void loadPartners();
  },
  { immediate: true },
);
</script>

<template>
  <Drawer :open="open" :width="780" title="合作方连接配置" @close="close">
    <div class="partner-drawer">
      <div class="partner-notice">
        合作方连接只保存名称、类型、哈希算法、匹配标识类型与描述等配置元数据；不存合作方原始数据、原始设备标识或查询明细。哈希数据实体接入、MMP 融合与跨方交集能力为下一批。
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
              :options="MATCH_KEY_OPTIONS"
              class="w-full"
              mode="multiple"
              option-filter-prop="label"
              placeholder="选择哈希匹配标识类型"
              show-search
            />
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
            :class="{ active: editingId === String(item.id) && formOpen }"
          >
            <div class="partner-head">
              <div class="partner-title">
                <strong>{{ item.name }}</strong>
                <Tag color="blue">{{ partnerTypeLabel(item.partnerType) }}</Tag>
                <Tag color="purple">{{ item.hashAlgo || '—' }}</Tag>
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
              <span v-else class="muted">未配置匹配标识</span>
            </div>
            <div v-if="item.description" class="partner-desc">
              {{ item.description }}
            </div>
            <div class="partner-foot">
              <span class="mono">ID {{ item.id }}</span>
              <span>更新 {{ prettyTime(item.updateTime || item.createTime) }}</span>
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
        说明：本页当前只维护连接配置元数据；实际合作方哈希数据导入 / 跨方交集权限待下一批接入。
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

.form-actions {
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
