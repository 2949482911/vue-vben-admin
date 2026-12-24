<script lang="ts" setup name="AttributionSourceFusionDrawer">
import type {
  AttributionSourceRuleItem,
  SourceEvidenceIngestItem,
  SourceEvidenceIngestResult,
  SourceEvidenceItem,
} from '#/api/models/attribution_source';

import { ref, watch } from 'vue';

import {
  Button,
  Card,
  Drawer,
  Input,
  InputNumber,
  message,
  Select,
  Spin,
  Tabs,
  Tag,
} from 'ant-design-vue';
import AppEmptyState from '#/components/app-empty-state/AppEmptyState.vue';

import { attributionSourceApi } from '#/api/core/attribution_source';

import {
  ATTRIBUTION_SOURCE_OPTIONS,
  attributionSourceMeta,
} from '../../utils/display';

const props = defineProps<{
  open: boolean;
  projectId: string;
}>();

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const SOURCE_SELECT_OPTIONS = ATTRIBUTION_SOURCE_OPTIONS.map((item) => ({
  label: item.label,
  value: item.value,
}));

const EVIDENCE_SOURCE_OPTIONS = ATTRIBUTION_SOURCE_OPTIONS.filter((item) =>
  ['MMP', 'THIRD_PARTY'].includes(item.value),
).map((item) => ({
  label: item.label,
  value: item.value,
}));

const DEDUP_KEY_OPTIONS = [
  { label: 'EVENT_ID（事件 ID）', value: 'EVENT_ID' },
  { label: 'CLICK_ID（点击 ID）', value: 'CLICK_ID' },
  { label: 'REQUEST_ID（请求 ID）', value: 'REQUEST_ID' },
  { label: 'USER_UID（用户 UID）', value: 'USER_UID' },
];

const STATUS_OPTIONS = [
  { label: '启用', value: 1 },
  { label: '停用', value: 0 },
];

interface EvidenceDraft {
  clickId: string;
  confidence?: number;
  eventId: string;
  evidenceTime: string;
  requestId: string;
  userUid: string;
}

const activeTab = ref<'evidence' | 'rules'>('rules');

const rules = ref<AttributionSourceRuleItem[]>([]);
const rulesLoading = ref(false);
const ruleFormOpen = ref(false);
const editingRuleId = ref('');
const ruleName = ref('');
const ruleSourceType = ref('MMP');
const rulePriority = ref<number | undefined>(10);
const ruleDedupKey = ref('EVENT_ID');
const ruleDedupWindowHours = ref<number | undefined>(24);
const ruleStatus = ref(1);
const savingRule = ref(false);

const evidence = ref<SourceEvidenceItem[]>([]);
const evidenceLoading = ref(false);
const evidenceSourceType = ref<string | undefined>();
const evidenceEventId = ref('');
const ingestSourceType = ref('MMP');
const ingestSourceName = ref('');
const evidenceDrafts = ref<EvidenceDraft[]>([emptyDraft()]);
const evidenceSubmitting = ref(false);
const evidenceResult = ref<SourceEvidenceIngestResult | null>(null);

function emptyDraft(): EvidenceDraft {
  return {
    clickId: '',
    confidence: undefined,
    eventId: '',
    evidenceTime: '',
    requestId: '',
    userUid: '',
  };
}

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

function formatConfidence(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(4) : String(value);
}

function sourceMeta(value?: null | string) {
  return attributionSourceMeta(value);
}

function dedupKeyLabel(value?: null | string) {
  return (
    DEDUP_KEY_OPTIONS.find((item) => item.value === value)?.label ||
    value ||
    '—'
  );
}

function resetRuleForm() {
  editingRuleId.value = '';
  ruleName.value = '';
  ruleSourceType.value = 'MMP';
  rulePriority.value = 10;
  ruleDedupKey.value = 'EVENT_ID';
  ruleDedupWindowHours.value = 24;
  ruleStatus.value = 1;
}

function resetEvidenceForm() {
  ingestSourceType.value = 'MMP';
  ingestSourceName.value = '';
  evidenceDrafts.value = [emptyDraft()];
  evidenceResult.value = null;
}

async function loadRules() {
  if (!props.projectId) {
    rules.value = [];
    return;
  }
  rulesLoading.value = true;
  try {
    const response = await attributionSourceApi.fetchRuleList({
      projectId: props.projectId,
    });
    rules.value = pickItems<AttributionSourceRuleItem>(response);
  } catch {
    rules.value = [];
  } finally {
    rulesLoading.value = false;
  }
}

async function loadEvidence() {
  if (!props.projectId) {
    evidence.value = [];
    return;
  }
  evidenceLoading.value = true;
  try {
    const response = await attributionSourceApi.fetchEvidenceList({
      eventId: evidenceEventId.value.trim() || undefined,
      projectId: props.projectId,
      sourceType: evidenceSourceType.value || undefined,
    });
    evidence.value = pickItems<SourceEvidenceItem>(response);
  } catch {
    evidence.value = [];
  } finally {
    evidenceLoading.value = false;
  }
}

function queryEvidence() {
  const eventId = evidenceEventId.value.trim();
  if (eventId && !/^\d+$/.test(eventId)) {
    message.warning('eventId 需为数字');
    return;
  }
  void loadEvidence();
}

function openCreateRule() {
  resetRuleForm();
  ruleFormOpen.value = true;
}

function openEditRule(item: AttributionSourceRuleItem) {
  editingRuleId.value = String(item.id || '');
  ruleName.value = item.name || '';
  ruleSourceType.value = String(item.sourceType || 'MMP').toUpperCase();
  rulePriority.value =
    item.priority === null || item.priority === undefined
      ? 100
      : Number(item.priority);
  ruleDedupKey.value = String(item.dedupKey || 'EVENT_ID').toUpperCase();
  ruleDedupWindowHours.value =
    item.dedupWindowHours === null || item.dedupWindowHours === undefined
      ? 24
      : Number(item.dedupWindowHours);
  ruleStatus.value = Number(item.status ?? 1);
  ruleFormOpen.value = true;
}

function closeRuleForm() {
  ruleFormOpen.value = false;
  resetRuleForm();
}

async function saveRule() {
  if (savingRule.value) return;
  if (!props.projectId) {
    message.warning('请先选择项目');
    return;
  }
  if (!ruleName.value.trim()) {
    message.warning('请输入规则名称');
    return;
  }
  const priority = Number(rulePriority.value ?? 100);
  if (!Number.isInteger(priority) || priority < 0) {
    message.warning('priority 需为不小于 0 的整数（越小优先级越高）');
    return;
  }
  const windowHours = Number(ruleDedupWindowHours.value ?? 24);
  if (!Number.isInteger(windowHours) || windowHours < 0) {
    message.warning('去重窗口小时需为不小于 0 的整数');
    return;
  }
  savingRule.value = true;
  try {
    await attributionSourceApi.saveRule({
      dedupKey: ruleDedupKey.value,
      dedupWindowHours: windowHours,
      id: editingRuleId.value || undefined,
      name: ruleName.value.trim(),
      priority,
      projectId: props.projectId,
      sourceType: ruleSourceType.value,
      status: ruleStatus.value,
    });
    message.success(editingRuleId.value ? '来源规则已更新' : '来源规则已创建');
    closeRuleForm();
    await loadRules();
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    savingRule.value = false;
  }
}

function addEvidenceDraft() {
  evidenceDrafts.value.push(emptyDraft());
}

function removeEvidenceDraft(index: number) {
  evidenceDrafts.value.splice(index, 1);
  if (!evidenceDrafts.value.length) {
    evidenceDrafts.value.push(emptyDraft());
  }
}

async function submitEvidence() {
  if (evidenceSubmitting.value) return;
  if (!props.projectId) {
    message.warning('请先选择项目');
    return;
  }
  const events: SourceEvidenceIngestItem[] = [];
  for (const [index, row] of evidenceDrafts.value.entries()) {
    const hasKey =
      row.eventId.trim() ||
      row.clickId.trim() ||
      row.requestId.trim() ||
      row.userUid.trim();
    if (!hasKey) continue;
    const item: SourceEvidenceIngestItem = {};
    if (row.eventId.trim()) {
      const eventId = Number(row.eventId.trim());
      if (!Number.isInteger(eventId) || eventId <= 0) {
        message.warning(`第 ${index + 1} 行 eventId 需为正整数`);
        return;
      }
      item.eventId = eventId;
    }
    if (row.userUid.trim()) {
      const userUid = Number(row.userUid.trim());
      if (!Number.isInteger(userUid) || userUid <= 0) {
        message.warning(`第 ${index + 1} 行 userUid 需为正整数`);
        return;
      }
      item.userUid = userUid;
    }
    if (row.clickId.trim()) item.clickId = row.clickId.trim();
    if (row.requestId.trim()) item.requestId = row.requestId.trim();
    if (row.confidence !== undefined && row.confidence !== null) {
      item.confidence = Number(row.confidence);
    }
    if (row.evidenceTime.trim()) {
      item.evidenceTime = row.evidenceTime.trim();
    }
    events.push(item);
  }
  if (!events.length) {
    message.warning('请至少填写一行证据（eventId/clickId/requestId/userUid 任一）');
    return;
  }
  evidenceSubmitting.value = true;
  try {
    const response = await attributionSourceApi.ingestEvidence({
      events,
      projectId: props.projectId,
      sourceName: ingestSourceName.value.trim() || undefined,
      sourceType: ingestSourceType.value,
    });
    evidenceResult.value = response || null;
    message.success(
      `证据已接入：接收 ${formatCount(response?.receivedCount)} 条，写入 ${formatCount(response?.insertedCount)} 条`,
    );
    evidenceDrafts.value = [emptyDraft()];
    await loadEvidence();
  } catch {
    // 错误信息由全局 request 拦截器展示
  } finally {
    evidenceSubmitting.value = false;
  }
}

function close() {
  emit('update:open', false);
}

watch(
  () => [props.open, props.projectId],
  ([open]) => {
    if (!open) return;
    resetRuleForm();
    resetEvidenceForm();
    evidenceSourceType.value = undefined;
    evidenceEventId.value = '';
    void loadRules();
    void loadEvidence();
  },
  { immediate: true },
);
</script>

<template>
  <Drawer :open="open" :width="920" title="多源融合规则" @close="close">
    <div class="source-drawer">
      <div class="source-notice">
        多源融合仅保存来源规则与 eventId/clickId/requestId/userUid 关联证据，不复制归因结果或事件明细；归因来源按项目规则优先级（整数越小越高）与去重键/窗口实时解析；平台自有与自然量为内置来源，证据接入仅支持 MMP / 三方回传。来源标签统一：PLATFORM=平台自有、MMP=MMP、NATURAL=自然量、THIRD_PARTY=三方回传。
      </div>

      <Tabs v-model:active-key="activeTab">
        <Tabs.TabPane key="rules" tab="来源规则">
          <div class="tab-pane">
            <div class="toolbar-row">
              <div class="toolbar-left">
                <strong>来源优先级 / 去重规则</strong>
                <span>共 {{ rules.length }} 条 · 默认优先级 MMP(10) &gt; 三方回传(20) &gt; 平台自有(30) &gt; 自然量(90)</span>
              </div>
              <div class="toolbar-actions">
                <Button size="small" @click="loadRules">刷新</Button>
                <Button size="small" type="primary" @click="openCreateRule">
                  + 新建规则
                </Button>
              </div>
            </div>

            <Card v-if="ruleFormOpen" :bordered="false" class="form-card">
              <div class="form-head">
                <strong>{{ editingRuleId ? '编辑来源规则' : '新建来源规则' }}</strong>
                <span>项目 ID：{{ projectId || '—' }}</span>
              </div>
              <div class="form-grid">
                <label class="field full">
                  <span>规则名称 <em>*</em></span>
                  <Input
                    v-model:value="ruleName"
                    :maxlength="255"
                    placeholder="如：MMP 来源优先 / 三方回传兜底"
                  />
                </label>
                <label class="field">
                  <span>来源类型 <em>*</em></span>
                  <Select
                    v-model:value="ruleSourceType"
                    :options="SOURCE_SELECT_OPTIONS"
                    option-filter-prop="label"
                  />
                </label>
                <label class="field">
                  <span>优先级 priority（越小越高）</span>
                  <InputNumber
                    v-model:value="rulePriority"
                    :min="0"
                    :step="10"
                    class="w-full"
                  />
                </label>
                <label class="field">
                  <span>去重键 dedupKey</span>
                  <Select
                    v-model:value="ruleDedupKey"
                    :options="DEDUP_KEY_OPTIONS"
                    option-filter-prop="label"
                  />
                </label>
                <label class="field">
                  <span>去重窗口（小时）</span>
                  <InputNumber
                    v-model:value="ruleDedupWindowHours"
                    :min="0"
                    :step="1"
                    class="w-full"
                  />
                </label>
                <label class="field">
                  <span>状态</span>
                  <Select v-model:value="ruleStatus" :options="STATUS_OPTIONS" />
                </label>
              </div>
              <div class="form-actions">
                <Button @click="closeRuleForm">取消</Button>
                <Button :loading="savingRule" type="primary" @click="saveRule">
                  {{ editingRuleId ? '保存修改' : '创建规则' }}
                </Button>
              </div>
            </Card>

            <Spin :spinning="rulesLoading">
              <div v-if="rules.length" class="rule-list">
                <div v-for="item in rules" :key="item.id" class="rule-card">
                  <div class="rule-head">
                    <div class="rule-title">
                      <strong>{{ item.name }}</strong>
                      <Tag :color="sourceMeta(item.sourceType).color">
                        {{ sourceMeta(item.sourceType).label }}
                      </Tag>
                      <Tag :color="item.status === 1 ? 'green' : 'default'">
                        {{ item.status === 1 ? '启用' : '停用' }}
                      </Tag>
                    </div>
                    <Button
                      size="small"
                      type="link"
                      @click="openEditRule(item)"
                    >
                      编辑
                    </Button>
                  </div>
                  <div class="meta-grid">
                    <div>
                      <span>优先级（越小越高）</span>
                      <b>{{ item.priority ?? '—' }}</b>
                    </div>
                    <div>
                      <span>去重键</span>
                      <b>{{ dedupKeyLabel(item.dedupKey) }}</b>
                    </div>
                    <div>
                      <span>去重窗口</span>
                      <b>{{ item.dedupWindowHours ?? '—' }} 小时</b>
                    </div>
                    <div>
                      <span>更新时间</span>
                      <b>{{ prettyTime(item.updateTime || item.createTime) }}</b>
                    </div>
                  </div>
                </div>
              </div>
              <AppEmptyState
                v-else-if="!rulesLoading"
                image-height="52px"
                description="当前项目暂无来源规则，将使用默认来源优先级"
              />
            </Spin>
          </div>
        </Tabs.TabPane>

        <Tabs.TabPane key="evidence" tab="来源证据">
          <div class="tab-pane">
            <Card :bordered="false" class="form-card">
              <div class="form-head">
                <strong>来源证据接入（MMP / 三方回传）</strong>
                <span>仅关联证据，不复制归因结果或事件明细</span>
              </div>
              <div class="ingest-head">
                <label class="field">
                  <span>sourceType <em>*</em></span>
                  <Select
                    v-model:value="ingestSourceType"
                    :options="EVIDENCE_SOURCE_OPTIONS"
                  />
                </label>
                <label class="field">
                  <span>sourceName（可选）</span>
                  <Input
                    v-model:value="ingestSourceName"
                    :maxlength="128"
                    placeholder="如：某 MMP 回传"
                  />
                </label>
              </div>
              <div class="draft-list">
                <div
                  v-for="(row, index) in evidenceDrafts"
                  :key="index"
                  class="draft-item"
                >
                  <div class="draft-head">
                    <span>证据 #{{ index + 1 }}</span>
                    <Button
                      danger
                      size="small"
                      type="link"
                      @click="removeEvidenceDraft(index)"
                    >
                      删除
                    </Button>
                  </div>
                  <div class="draft-grid">
                    <label class="field">
                      <span>eventId</span>
                      <Input
                        v-model:value="row.eventId"
                        placeholder="数字事件 ID"
                      />
                    </label>
                    <label class="field">
                      <span>clickId</span>
                      <Input v-model:value="row.clickId" placeholder="点击 ID" />
                    </label>
                    <label class="field">
                      <span>requestId</span>
                      <Input
                        v-model:value="row.requestId"
                        placeholder="请求 ID"
                      />
                    </label>
                    <label class="field">
                      <span>userUid</span>
                      <Input
                        v-model:value="row.userUid"
                        placeholder="数字用户 UID"
                      />
                    </label>
                    <label class="field">
                      <span>confidence（0~1，可选）</span>
                      <InputNumber
                        v-model:value="row.confidence"
                        :max="1"
                        :min="0"
                        :step="0.1"
                        class="w-full"
                      />
                    </label>
                    <label class="field">
                      <span>evidenceTime（可选）</span>
                      <Input
                        v-model:value="row.evidenceTime"
                        placeholder="YYYY-MM-DD HH:mm:ss"
                      />
                    </label>
                  </div>
                </div>
              </div>
              <div class="draft-actions">
                <Button size="small" @click="addEvidenceDraft">
                  + 添加一行证据
                </Button>
                <Button
                  :loading="evidenceSubmitting"
                  type="primary"
                  @click="submitEvidence"
                >
                  提交证据接入
                </Button>
              </div>
              <div v-if="evidenceResult" class="ingest-result">
                本次接入：来源 {{ sourceMeta(evidenceResult.sourceType).label }}
                （{{ evidenceResult.sourceType || '—' }}），接收
                {{ formatCount(evidenceResult.receivedCount) }} 条，写入
                {{ formatCount(evidenceResult.insertedCount) }} 条。
              </div>
              <div class="hint">
                每行至少填写 eventId / clickId / requestId / userUid 之一；eventId、userUid 需为数字；单次最多 10000 条。
              </div>
            </Card>

            <div class="toolbar-row">
              <div class="evidence-filter">
                <Select
                  v-model:value="evidenceSourceType"
                  :options="EVIDENCE_SOURCE_OPTIONS"
                  allow-clear
                  class="source-filter"
                  placeholder="全部证据来源"
                />
                <Input
                  v-model:value="evidenceEventId"
                  allow-clear
                  class="event-filter"
                  placeholder="eventId"
                  @press-enter="queryEvidence"
                />
                <Button @click="queryEvidence">查询证据</Button>
                <Button @click="loadEvidence">刷新</Button>
              </div>
              <span class="count-text">当前展示 {{ evidence.length }} 条（最多 500 条）</span>
            </div>

            <Spin :spinning="evidenceLoading">
              <div v-if="evidence.length" class="evidence-table-wrap">
                <table class="evidence-table">
                  <thead>
                    <tr>
                      <th>来源</th>
                      <th>来源名称</th>
                      <th>eventId</th>
                      <th>clickId</th>
                      <th>requestId</th>
                      <th>userUid</th>
                      <th>confidence</th>
                      <th>证据时间</th>
                      <th>接入时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in evidence" :key="`${item.sourceType || ''}-${item.eventId || ''}-${item.clickId || ''}-${item.requestId || ''}-${item.userUid || ''}`">
                      <td>
                        <Tag :color="sourceMeta(item.sourceType).color">
                          {{ sourceMeta(item.sourceType).label }}
                        </Tag>
                      </td>
                      <td>{{ item.sourceName || '—' }}</td>
                      <td class="mono">{{ item.eventId || '—' }}</td>
                      <td class="mono">{{ item.clickId || '—' }}</td>
                      <td class="mono">{{ item.requestId || '—' }}</td>
                      <td class="mono">{{ item.userUid || '—' }}</td>
                      <td class="num">{{ formatConfidence(item.confidence) }}</td>
                      <td>{{ prettyTime(item.evidenceTime) }}</td>
                      <td>{{ prettyTime(item.createTime) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <AppEmptyState
                v-else-if="!evidenceLoading"
                image-height="48px"
                description="暂无来源证据"
              />
            </Spin>
          </div>
        </Tabs.TabPane>
      </Tabs>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.source-drawer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.source-notice {
  padding: 9px 11px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.tab-pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.toolbar-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.toolbar-left {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;

  strong {
    font-size: 12px;
    color: hsl(var(--foreground));
  }

  span {
    font-size: 11px;
    color: hsl(var(--muted-foreground));
  }
}

.toolbar-actions {
  display: flex;
  gap: 6px;
}

.form-card {
  border: 1px solid hsl(var(--border));
  border-radius: 9px;

  :deep(.ant-card-body) {
    padding: 12px;
  }
}

.form-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;

  strong {
    font-size: 12px;
    color: hsl(var(--foreground));
  }

  span {
    font-size: 11px;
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
    font-size: 10.5px;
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

.form-actions,
.draft-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 11px;
}

.draft-actions {
  justify-content: space-between;
}

.ingest-head {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}

.draft-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}

.draft-item {
  padding: 9px;
  background: hsl(var(--muted) / 25%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.draft-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 7px;
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.draft-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.ingest-result {
  padding: 8px 10px;
  margin-top: 9px;
  font-size: 10.5px;
  line-height: 1.55;
  color: hsl(152 57% 30%);
  background: hsl(152 57% 36% / 8%);
  border: 1px solid hsl(152 57% 36% / 22%);
  border-radius: 7px;
}

.hint {
  margin-top: 8px;
  font-size: 11px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
}

.rule-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rule-card {
  padding: 10px 11px;
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.rule-head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.rule-title {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;

  strong {
    font-size: 12.5px;
    color: hsl(var(--foreground));
  }
}

.meta-grid {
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
    font-size: 10.5px;
    color: hsl(var(--muted-foreground));
  }

  b {
    display: block;
    margin-top: 2px;
    font-size: 11px;
    font-weight: 550;
    color: hsl(var(--foreground));
  }
}

.evidence-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.source-filter {
  width: 150px;
}

.event-filter {
  width: 160px;
}

.count-text {
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.evidence-table-wrap {
  overflow-x: auto;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.evidence-table {
  width: 100%;
  min-width: 980px;
  font-size: 10.5px;
  color: hsl(var(--foreground));
  border-collapse: separate;
  border-spacing: 0;

  th,
  td {
    padding: 7px 9px;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid hsl(var(--border) / 70%);
  }

  th {
    font-size: 11px;
    font-weight: 600;
    color: hsl(var(--muted-foreground));
    background: hsl(var(--muted) / 45%);
  }

  tbody tr:hover td {
    background: hsl(var(--muted) / 22%);
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  .num {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
}

@media (max-width: 720px) {
  .form-grid,
  .ingest-head,
  .draft-grid,
  .meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
