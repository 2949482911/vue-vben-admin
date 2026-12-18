<script lang="ts" setup name="CallbackAlertPanel">
import type {
  AttributionCallbackAlertConfig,
  AttributionCallbackAlertRecord,
  AttributionCallbackAlertRule,
  AttributionCallbackAlertRuleType,
  AttributionCallbackAlertStatus,
} from '#/api/models/attribution';

import { computed, ref, watch } from 'vue';

import {
  Button,
  Card,
  Checkbox,
  Empty,
  InputNumber,
  message,
  Select,
  Spin,
  Switch,
  Tag,
} from 'ant-design-vue';

import { attributionDataApi } from '../../api';

const props = defineProps<{
  projectId: string;
}>();

const emit = defineEmits<{
  (e: 'changed'): void;
}>();

const loading = ref(false);
const saving = ref(false);
const recordsLoading = ref(false);
const ackingId = ref('');

const rules = ref<AttributionCallbackAlertRule[]>([]);
const channels = ref<AttributionCallbackAlertConfig['channels']>({
  dingtalk: true,
  email: false,
  feishu: true,
});
const feishuText = ref('');
const dingtalkText = ref('');
const emailText = ref('');

const records = ref<AttributionCallbackAlertRecord[]>([]);
const recordsTotal = ref(0);
const recordPage = ref(1);
const recordPageSize = 20;
const statusFilter = ref<AttributionCallbackAlertStatus | undefined>();
const ruleTypeFilter = ref<AttributionCallbackAlertRuleType | undefined>();

const RULE_META: Record<
  AttributionCallbackAlertRuleType,
  { desc: string; label: string }
> = {
  CHANNEL_ERROR: {
    desc: '窗口内回传通道失败率超过阈值时触发通道级告警。',
    label: '回传通道异常',
  },
  CONSECUTIVE_FAILURE: {
    desc: '同一归因事件在重试周期内连续失败达到 N 次触发预警；仅提示，不阻断重试。',
    label: '连续失败 N 次',
  },
  MAX_RETRY_DEAD: {
    desc: '达到最大重试次数仍失败时进入死信并触发高优告警，需要人工处理。',
    label: '达到最大重试次数（死信）',
  },
};

const STATUS_META: Record<AttributionCallbackAlertStatus, { color: string; label: string }> = {
  HANDLED: { color: 'green', label: '已处理' },
  NOTIFIED: { color: 'blue', label: '已通知' },
  PENDING: { color: 'orange', label: '待处理' },
  RECOVERED: { color: 'default', label: '已恢复' },
};

const statusOptions = [
  { label: '全部状态', value: undefined },
  { label: '待处理', value: 'PENDING' },
  { label: '已通知', value: 'NOTIFIED' },
  { label: '已处理', value: 'HANDLED' },
  { label: '已恢复', value: 'RECOVERED' },
];

const ruleFilterOptions = [
  { label: '全部规则', value: undefined },
  { label: '连续失败 N 次', value: 'CONSECUTIVE_FAILURE' },
  { label: '达到最大重试次数（死信）', value: 'MAX_RETRY_DEAD' },
  { label: '回传通道异常', value: 'CHANNEL_ERROR' },
];

const pendingCount = computed(
  () => records.value.filter((item) => item.status === 'PENDING').length,
);

function defaultRule(type: AttributionCallbackAlertRuleType): AttributionCallbackAlertRule {
  if (type === 'CONSECUTIVE_FAILURE') {
    return { enabled: true, params: { consecutiveFailures: 2 }, ruleType: type };
  }
  if (type === 'CHANNEL_ERROR') {
    return {
      enabled: false,
      params: { failureRatePercent: 50, windowMinutes: 5 },
      ruleType: type,
    };
  }
  return { enabled: true, params: {}, ruleType: type };
}

function normalizeConfig(
  response?: Partial<AttributionCallbackAlertConfig> | null,
): {
  channels: AttributionCallbackAlertConfig['channels'];
  rules: AttributionCallbackAlertRule[];
} {
  const responseRules = Array.isArray(response?.rules) ? response.rules : [];
  const normalizedRules = (
    ['CONSECUTIVE_FAILURE', 'MAX_RETRY_DEAD', 'CHANNEL_ERROR'] as AttributionCallbackAlertRuleType[]
  ).map((type) => {
    const found = responseRules.find((rule) => rule.ruleType === type);
    const fallback = defaultRule(type);
    return {
      enabled: found?.enabled ?? fallback.enabled,
      params: { ...fallback.params, ...(found?.params || {}) },
      ruleType: type,
    };
  });
  return {
    channels: {
      dingtalk: response?.channels?.dingtalk ?? true,
      email: response?.channels?.email ?? false,
      feishu: response?.channels?.feishu ?? true,
    },
    rules: normalizedRules,
  };
}

function parseLines(value: string) {
  return value
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinLines(value?: null | string[]) {
  return (value || []).join('\n');
}

async function loadConfig() {
  if (!props.projectId) return;
  loading.value = true;
  try {
    const response = await attributionDataApi.fetchCallbackAlertConfig(props.projectId);
    const normalized = normalizeConfig(response);
    rules.value = normalized.rules;
    channels.value = normalized.channels;
    feishuText.value = joinLines(response?.feishuWebhooks);
    dingtalkText.value = joinLines(response?.dingtalkWebhooks);
    emailText.value = joinLines(response?.emailRecipients);
  } finally {
    loading.value = false;
  }
}

function updateRuleParam(
  type: AttributionCallbackAlertRuleType,
  key: string,
  value: null | number | string | undefined,
) {
  rules.value = rules.value.map((rule) =>
    rule.ruleType === type
      ? {
          ...rule,
          params: { ...rule.params, [key]: value === null ? undefined : Number(value) },
        }
      : rule,
  );
}

async function saveConfig() {
  if (!props.projectId || saving.value) return;
  saving.value = true;
  try {
    const payload: AttributionCallbackAlertConfig = {
      channels: { ...channels.value },
      dingtalkWebhooks: parseLines(dingtalkText.value),
      emailRecipients: parseLines(emailText.value),
      feishuWebhooks: parseLines(feishuText.value),
      projectId: props.projectId,
      rules: rules.value.map((rule) => ({
        enabled: rule.enabled,
        params: { ...rule.params },
        ruleType: rule.ruleType,
      })),
    };
    const response = await attributionDataApi.saveCallbackAlertConfig(payload);
    const normalized = normalizeConfig(response || payload);
    rules.value = normalized.rules;
    channels.value = normalized.channels;
    if (response?.feishuWebhooks) feishuText.value = joinLines(response.feishuWebhooks);
    if (response?.dingtalkWebhooks) dingtalkText.value = joinLines(response.dingtalkWebhooks);
    if (response?.emailRecipients) emailText.value = joinLines(response.emailRecipients);
    message.success('告警配置已保存');
    emit('changed');
  } finally {
    saving.value = false;
  }
}

async function loadRecords() {
  if (!props.projectId) return;
  recordsLoading.value = true;
  try {
    const response = await attributionDataApi.fetchCallbackAlertRecords({
      page: recordPage.value,
      pageSize: recordPageSize,
      projectId: props.projectId,
      ruleType: ruleTypeFilter.value,
      status: statusFilter.value,
    });
    records.value = response.items || [];
    recordsTotal.value = Number(response.total ?? records.value.length);
  } finally {
    recordsLoading.value = false;
  }
}

async function ackRecord(record: AttributionCallbackAlertRecord) {
  if (!record.id || ackingId.value) return;
  ackingId.value = record.id;
  try {
    await attributionDataApi.ackCallbackAlertRecord(record.id);
    message.success('告警已标记处理');
    await loadRecords();
    emit('changed');
  } finally {
    ackingId.value = '';
  }
}

function statusOf(status?: null | string) {
  return (
    STATUS_META[(status || 'PENDING') as AttributionCallbackAlertStatus] ||
    STATUS_META.PENDING
  );
}

function ruleNameOf(record: AttributionCallbackAlertRecord) {
  if (record.ruleName) return record.ruleName;
  return (
    RULE_META[record.ruleType as AttributionCallbackAlertRuleType]?.label ||
    record.ruleType ||
    '回传告警'
  );
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

watch(
  () => props.projectId,
  (pid) => {
    if (!pid) return;
    recordPage.value = 1;
    void loadConfig();
    void loadRecords();
  },
  { immediate: true },
);

</script>

<template>
  <div class="alert-panel">
    <div class="alert-grid">
      <Card :bordered="false" class="alert-card" title="告警规则配置">
        <template #extra>
          <Button :loading="saving" size="small" type="primary" @click="saveConfig">
            保存配置
          </Button>
        </template>
        <Spin :spinning="loading">
          <div class="rule-list">
            <div v-for="rule in rules" :key="rule.ruleType" class="rule-item">
              <Switch v-model:checked="rule.enabled" size="small" />
              <div class="rule-main">
                <div class="rule-head">
                  <strong>{{ RULE_META[rule.ruleType]?.label || rule.ruleType }}</strong>
                  <Tag :color="rule.enabled ? 'green' : 'default'">
                    {{ rule.enabled ? '已启用' : '已停用' }}
                  </Tag>
                </div>
                <p>{{ RULE_META[rule.ruleType]?.desc }}</p>
                <div v-if="rule.ruleType === 'CONSECUTIVE_FAILURE'" class="rule-param">
                  <span>连续失败次数 N</span>
                  <InputNumber
                    :max="20"
                    :min="1"
                    :value="rule.params?.consecutiveFailures"
                    size="small"
                    @change="(value) => updateRuleParam(rule.ruleType, 'consecutiveFailures', value as number)"
                  />
                </div>
                <div v-else-if="rule.ruleType === 'CHANNEL_ERROR'" class="rule-param">
                  <span>窗口（分钟）</span>
                  <InputNumber
                    :max="1440"
                    :min="1"
                    :value="rule.params?.windowMinutes"
                    size="small"
                    @change="(value) => updateRuleParam(rule.ruleType, 'windowMinutes', value as number)"
                  />
                  <span>失败率阈值（%）</span>
                  <InputNumber
                    :max="100"
                    :min="1"
                    :value="rule.params?.failureRatePercent"
                    size="small"
                    @change="(value) => updateRuleParam(rule.ruleType, 'failureRatePercent', value as number)"
                  />
                </div>
                <div v-else class="rule-param">
                  <span>达到最大重试次数后进入死信并告警</span>
                </div>
              </div>
            </div>
          </div>

          <div class="notify-block">
            <div class="notify-title">通知方式</div>
            <div class="notify-channels">
              <Checkbox v-model:checked="channels.feishu">飞书</Checkbox>
              <Checkbox v-model:checked="channels.dingtalk">钉钉</Checkbox>
              <Checkbox v-model:checked="channels.email">邮件</Checkbox>
            </div>
            <div v-if="channels.feishu" class="notify-field">
              <span>飞书 Webhook 地址（每行一个）</span>
              <textarea
                v-model="feishuText"
                class="alert-textarea"
                placeholder="https://open.feishu.cn/open-apis/bot/v2/hook/..."
                rows="2"
              ></textarea>
            </div>
            <div v-if="channels.dingtalk" class="notify-field">
              <span>钉钉 Webhook 地址（每行一个）</span>
              <textarea
                v-model="dingtalkText"
                class="alert-textarea"
                placeholder="https://oapi.dingtalk.com/robot/send?access_token=..."
                rows="2"
              ></textarea>
            </div>
            <div v-if="channels.email" class="notify-field">
              <span>邮件收件人（每行或逗号分隔）</span>
              <textarea
                v-model="emailText"
                class="alert-textarea"
                placeholder="ops@example.com"
                rows="2"
              ></textarea>
            </div>
          </div>
        </Spin>
      </Card>

      <Card :bordered="false" class="alert-card" title="最近告警记录">
        <template #extra>
          <div class="record-actions">
            <Tag v-if="pendingCount" color="orange">{{ pendingCount }} 条待处理</Tag>
            <Select
              :options="statusOptions"
              :value="statusFilter"
              class="record-filter"
              placeholder="状态"
              size="small"
              @change="(value) => { statusFilter = value as AttributionCallbackAlertStatus | undefined; recordPage = 1; loadRecords(); }"
            />
            <Select
              :options="ruleFilterOptions"
              :value="ruleTypeFilter"
              class="record-filter record-filter-wide"
              placeholder="规则"
              size="small"
              @change="(value) => { ruleTypeFilter = value as AttributionCallbackAlertRuleType | undefined; recordPage = 1; loadRecords(); }"
            />
            <Button size="small" @click="loadRecords">刷新</Button>
          </div>
        </template>
        <Spin :spinning="recordsLoading">
          <div v-if="records.length" class="record-list">
            <div v-for="record in records" :key="record.id" class="record-item">
              <div class="record-head">
                <strong>{{ ruleNameOf(record) }}</strong>
                <span>{{ prettyTime(record.createdAt) }}</span>
              </div>
              <div class="record-meta">
                <Tag :color="statusOf(record.status).color">
                  {{ statusOf(record.status).label }}
                </Tag>
                <span v-if="record.platform">{{ record.platform }}</span>
                <span v-if="record.eventId" class="mono">{{ record.eventId }}</span>
              </div>
              <div v-if="record.alertContent" class="record-content">
                {{ record.alertContent }}
              </div>
              <div v-if="record.suggestion" class="record-advice">
                <b>处理建议</b>：{{ record.suggestion }}
              </div>
              <div class="record-foot">
                <span v-if="record.handledAt">处理于 {{ prettyTime(record.handledAt) }}</span>
                <span v-else></span>
                <Button
                  v-if="record.status === 'PENDING' || record.status === 'NOTIFIED'"
                  :loading="ackingId === record.id"
                  size="small"
                  @click="ackRecord(record)"
                >
                  标记已处理
                </Button>
              </div>
            </div>
          </div>
          <Empty
            v-else
            :image-style="{ height: '48px' }"
            description="暂无告警记录"
          />
          <div v-if="recordsTotal > recordPageSize" class="record-pager">
            共 {{ recordsTotal }} 条 · 当前第 {{ recordPage }} 页
          </div>
        </Spin>
      </Card>
    </div>
  </div>
</template>

<style scoped lang="scss">
.alert-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.alert-grid {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: 12px;
  min-height: 0;
  height: 100%;
}

.alert-card {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid hsl(var(--border));

  :deep(.ant-card-head) {
    flex: none;
  }

  :deep(.ant-card-body) {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 12px 14px;
  }
}

.rule-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rule-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px;
  background: hsl(var(--muted) / 25%);
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.rule-main {
  flex: 1;
  min-width: 0;
}

.rule-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.rule-head strong {
  font-size: 11.5px;
  color: hsl(var(--foreground));
}

.rule-main p {
  margin: 4px 0 0;
  font-size: 10px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
}

.rule-param {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 7px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.notify-block {
  padding-top: 11px;
  margin-top: 11px;
  border-top: 1px dashed hsl(var(--border));
}

.notify-title {
  margin-bottom: 7px;
  font-size: 11px;
  font-weight: 600;
  color: hsl(var(--foreground));
}

.notify-channels {
  display: flex;
  gap: 14px;
}

.notify-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 9px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.alert-textarea {
  width: 100%;
  padding: 6px 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  line-height: 1.5;
  color: hsl(var(--foreground));
  background: hsl(var(--card));
  border: 1px solid hsl(var(--border));
  border-radius: 6px;
  outline: none;
  resize: vertical;
}

.record-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.record-filter {
  width: 92px;
}

.record-filter-wide {
  width: 150px;
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.record-item {
  padding: 10px;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  background: hsl(var(--card));
}

.record-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}

.record-head strong {
  font-size: 11px;
  color: hsl(var(--foreground));
}

.record-head span {
  flex: none;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.record-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 6px;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.record-content {
  margin-top: 6px;
  font-size: 10px;
  line-height: 1.55;
  color: hsl(var(--foreground));
}

.record-advice {
  padding: 6px 7px;
  margin-top: 6px;
  font-size: 9.5px;
  line-height: 1.5;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 35%);
  border-radius: 6px;
}

.record-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.record-pager {
  margin-top: 9px;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
  text-align: center;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 9.5px;
}

@media (max-width: 1080px) {
  .alert-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
