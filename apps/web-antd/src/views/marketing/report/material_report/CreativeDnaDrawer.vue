<script lang="ts" setup name="CreativeDnaDrawer">
import type {
  CreativeDnaPerformanceResponse,
  CreativeDnaProfileItem,
} from '#/api/models/creative_dna';

import { computed, reactive, ref, watch } from 'vue';

import {
  Button,
  Drawer,
  Empty,
  Input,
  InputNumber,
  message,
  RangePicker,
  Select,
  Spin,
  Switch,
  Tabs,
  Tag,
} from 'ant-design-vue';
import dayjs from 'dayjs';

import { creativeDnaApi } from '#/api/core/creative_dna';
import { projectApi } from '#/api/core/marketing';

const props = withDefaults(
  defineProps<{
    defaultDateRange?: string[];
    defaultProjectId?: string;
    open: boolean;
  }>(),
  { defaultDateRange: undefined, defaultProjectId: undefined },
);

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const DNA_TAG_FIELDS = [
  { key: 'hookType', label: 'Hook（开场钩子）' },
  { key: 'genre', label: '题材' },
  { key: 'character', label: '角色' },
  { key: 'scene', label: '场景' },
  { key: 'visualStyle', label: '画风' },
  { key: 'sellingPoint', label: '卖点' },
  { key: 'cta', label: 'CTA' },
  { key: 'durationBucket', label: '时长' },
  { key: 'shotCount', label: '镜头数' },
  { key: 'scriptTraits', label: '脚本特征（可选）' },
];

const TAG_SHORT_LABELS: Record<string, string> = {
  hookType: 'hook',
  genre: '题材',
  character: '角色',
  scene: '场景',
  visualStyle: '画风',
  sellingPoint: '卖点',
  cta: 'CTA',
  durationBucket: '时长',
  shotCount: '镜头数',
  scriptTraits: '脚本',
};

const MATCH_LEVEL_META: Record<string, { color: string; label: string }> = {
  CREATIVE_GROUP: { color: 'orange', label: '创意多素材模糊' },
  CREATIVE_SINGLE: { color: 'blue', label: '创意单素材' },
  DIRECT_MATERIAL: { color: 'green', label: '精准素材' },
  PLAN_GROUP: { color: 'red', label: '计划模糊' },
  UNMATCHED: { color: 'default', label: '未关联' },
};

const PRECISION_META: Record<string, { color: string; label: string }> = {
  EXACT: { color: 'green', label: '精准' },
  FUZZY: { color: 'orange', label: '估算' },
  UNMATCHED: { color: 'default', label: '未关联' },
};

const projects = ref<Array<{ label: string; value: string }>>([]);
const projectId = ref('');
const dateRange = ref<[string, string]>([
  dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
  dayjs().format('YYYY-MM-DD'),
]);
const includeFuzzy = ref(true);
const activeTab = ref<'performance' | 'profiles'>('performance');
const loading = ref(false);
const profilesLoading = ref(false);
const performance = ref<CreativeDnaPerformanceResponse | null>(null);
const profiles = ref<CreativeDnaProfileItem[]>([]);

const editing = ref(false);
const editLoading = ref(false);
const saving = ref(false);
const editMaterialId = ref('');
const editMaterialName = ref('');
const editFileMd5 = ref('');
const editVersion = ref<null | number>(null);
const editConfidence = ref<number | undefined>();
const editSource = ref('MANUAL');
const editExtractorVersion = ref('');
const editTags = reactive<Record<string, string>>({});
const extraTags = ref<Record<string, any>>({});

const summary = computed(() => performance.value?.summary || null);
const summaryCards = computed(() => {
  const s = summary.value;
  if (!s) return [];
  return [
    { key: 'total', label: '总事件', value: formatCount(s.totalEvents) },
    { key: 'exact', label: '精准事件', value: formatCount(s.exactEvents) },
    { key: 'fuzzy', label: '模糊事件', value: formatCount(s.fuzzyEvents) },
    { key: 'unmatched', label: '未关联事件', value: formatCount(s.unmatchedEvents) },
    {
      key: 'exactAttributed',
      label: '精准归因成功事件',
      value: formatCount(s.exactAttributedEvents),
    },
    {
      key: 'coverage',
      label: '覆盖率',
      value: s.coverageRate === null || s.coverageRate === undefined ? '—' : String(s.coverageRate),
    },
  ];
});

function formatCount(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : String(value);
}

function formatMoney(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  return Number.isFinite(num)
    ? `¥${num.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`
    : String(value);
}

function prettyTime(value?: null | string) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '—';
}

function matchLevelMeta(level?: null | string) {
  return (
    MATCH_LEVEL_META[String(level || '')] || {
      color: 'default',
      label: level || '—',
    }
  );
}

function precisionMeta(value?: null | string) {
  return (
    PRECISION_META[String(value || '')] || {
      color: 'default',
      label: value || '—',
    }
  );
}

function tagSummary(tags?: null | Record<string, any>) {
  if (!tags) return '—';
  const entries = Object.entries(tags).filter(
    ([, value]) => value !== null && value !== undefined && value !== '',
  );
  if (!entries.length) return '—';
  const parts = entries.slice(0, 4).map(([key, value]) => {
    const label = TAG_SHORT_LABELS[key] || key;
    return `${label}: ${String(value)}`;
  });
  return entries.length > 4 ? `${parts.join(' · ')} +${entries.length - 4}` : parts.join(' · ');
}

async function loadProjects() {
  try {
    const response = (await projectApi.fetchProjectList({
      page: 1,
      pageSize: 9999,
      size: 9999,
    })) as any;
    const items = response?.items || response || [];
    projects.value = items.map((item: any) => ({
      label: item.name,
      value: String(item.id),
    }));
  } catch {
    projects.value = [];
  }
}

function resolveProjectId() {
  if (
    props.defaultProjectId &&
    projects.value.some((item) => item.value === String(props.defaultProjectId))
  ) {
    return String(props.defaultProjectId);
  }
  if (
    projectId.value &&
    projects.value.some((item) => item.value === String(projectId.value))
  ) {
    return projectId.value;
  }
  return projects.value[0]?.value || '';
}

async function loadPerformance() {
  if (!projectId.value) {
    performance.value = null;
    return;
  }
  loading.value = true;
  try {
    performance.value = await creativeDnaApi.fetchCreativeDnaPerformance({
      dateTimeRange: [...dateRange.value],
      includeFuzzy: includeFuzzy.value,
      projectId: projectId.value,
    });
  } finally {
    loading.value = false;
  }
}

async function loadProfiles() {
  if (!projectId.value) {
    profiles.value = [];
    return;
  }
  profilesLoading.value = true;
  try {
    const response = await creativeDnaApi.fetchCreativeDnaList({
      page: 1,
      pageSize: 100,
      projectId: projectId.value,
    });
    profiles.value = Array.isArray(response)
      ? response
      : ((response as any)?.items || []);
  } finally {
    profilesLoading.value = false;
  }
}

async function queryAll() {
  if (!projectId.value) return;
  await Promise.all([loadPerformance(), loadProfiles()]);
}

function resetEditForm() {
  for (const field of DNA_TAG_FIELDS) {
    editTags[field.key] = '';
  }
  extraTags.value = {};
  editConfidence.value = undefined;
  editSource.value = 'MANUAL';
  editExtractorVersion.value = '';
  editVersion.value = null;
  editMaterialName.value = '';
  editFileMd5.value = '';
}

function applyProfile(profile?: null | Partial<CreativeDnaProfileItem>) {
  resetEditForm();
  if (profile) {
    editMaterialName.value = profile.materialName || '';
    editFileMd5.value = profile.fileMd5 || '';
    editVersion.value = profile.dnaVersion ?? null;
    editConfidence.value =
      profile.confidence === null || profile.confidence === undefined
        ? undefined
        : Number(profile.confidence);
    editSource.value = profile.source || 'MANUAL';
    editExtractorVersion.value = profile.extractorVersion || '';
    const tags = (profile.tags || {}) as Record<string, any>;
    const knownKeys = new Set(DNA_TAG_FIELDS.map((field) => field.key));
    for (const field of DNA_TAG_FIELDS) {
      editTags[field.key] =
        tags[field.key] === null || tags[field.key] === undefined
          ? ''
          : String(tags[field.key]);
    }
    extraTags.value = Object.fromEntries(
      Object.entries(tags).filter(([key]) => !knownKeys.has(key)),
    );
  }
}

async function openEdit(item: {
  dnaVersion?: null | number;
  fileMd5?: null | string;
  localMaterialId?: null | string;
  materialId?: null | string;
  materialName?: null | string;
  tags?: null | Record<string, any>;
}) {
  const materialId = String(item.localMaterialId || item.materialId || '');
  if (!projectId.value || !materialId) return;
  editMaterialId.value = materialId;
  editing.value = true;
  editLoading.value = true;
  resetEditForm();
  editMaterialName.value = item.materialName || '';
  editFileMd5.value = item.fileMd5 || '';
  editVersion.value = item.dnaVersion ?? null;
  try {
    const detail = await creativeDnaApi.fetchCreativeDnaDetail({
      materialId,
      projectId: projectId.value,
    });
    applyProfile(detail);
  } catch {
    applyProfile({
      dnaVersion: item.dnaVersion ?? null,
      fileMd5: item.fileMd5 ?? '',
      materialName: item.materialName ?? '',
      tags: item.tags ?? {},
    });
  } finally {
    editLoading.value = false;
  }
}

async function saveEdit() {
  if (saving.value) return;
  if (!projectId.value || !editMaterialId.value) {
    message.warning('缺少项目或素材 ID');
    return;
  }
  const tags: Record<string, any> = { ...extraTags.value };
  for (const field of DNA_TAG_FIELDS) {
    const value = (editTags[field.key] || '').trim();
    if (value) tags[field.key] = value;
  }
  saving.value = true;
  try {
    await creativeDnaApi.saveCreativeDna({
      confidence:
        editConfidence.value === null || editConfidence.value === undefined
          ? undefined
          : Number(editConfidence.value),
      extractorVersion: editExtractorVersion.value.trim() || undefined,
      materialId: editMaterialId.value,
      projectId: projectId.value,
      source: editSource.value.trim() || undefined,
      tags,
    });
    message.success('DNA 标签已保存，版本已递增');
    editing.value = false;
    await queryAll();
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
  () => props.open,
  async (open) => {
    if (!open) {
      editing.value = false;
      return;
    }
    editing.value = false;
    activeTab.value = 'performance';
    includeFuzzy.value = true;
    if (!projects.value.length) {
      await loadProjects();
    }
    projectId.value = resolveProjectId();
    if (
      Array.isArray(props.defaultDateRange) &&
      props.defaultDateRange.length >= 2 &&
      props.defaultDateRange[0] &&
      props.defaultDateRange[1]
    ) {
      dateRange.value = [
        String(props.defaultDateRange[0]),
        String(props.defaultDateRange[1]),
      ];
    } else {
      dateRange.value = [
        dayjs().subtract(6, 'day').format('YYYY-MM-DD'),
        dayjs().format('YYYY-MM-DD'),
      ];
    }
    if (projectId.value) {
      await queryAll();
    }
  },
);
</script>

<template>
  <Drawer :open="open" title="创意 DNA" :width="1080" @close="close">
    <div class="dna-drawer">
      <div class="dna-redline">
        数据红线：DNA 只存本地素材标签元数据；效果由现有 attribution_result + event_fact + platform_material_state + material 实时 SQL 聚合，不建 DNA 事实表；候选多素材权重 / 媒体消耗关联下一步补齐；模糊 / 未关联行明显标记，不静默混入精准指标。
      </div>

      <template v-if="!editing">
        <div class="dna-filter-row">
          <Select
            v-model:value="projectId"
            :options="projects"
            allow-clear
            class="project-select"
            option-filter-prop="label"
            placeholder="选择项目"
            show-search
            @change="queryAll"
          />
          <RangePicker
            v-model:value="dateRange"
            :allow-clear="false"
            value-format="YYYY-MM-DD"
          />
          <label class="include-fuzzy">
            <Switch v-model:checked="includeFuzzy" size="small" @change="loadPerformance" />
            <span>{{ includeFuzzy ? '含模糊回退（includeFuzzy）' : '仅精准（includeFuzzy=false）' }}</span>
          </label>
          <Button :loading="loading || profilesLoading" type="primary" @click="queryAll">
            查询
          </Button>
        </div>

        <Tabs v-model:active-key="activeTab">
          <Tabs.TabPane key="performance" tab="DNA 效果面板">
            <Spin :spinning="loading">
              <div v-if="summaryCards.length" class="dna-summary-grid">
                <div v-for="item in summaryCards" :key="item.key" class="dna-summary-item">
                  <span>{{ item.label }}</span>
                  <strong>{{ item.value }}</strong>
                </div>
              </div>
              <div v-if="performance?.items?.length" class="dna-table-wrap">
                <table class="dna-table">
                  <thead>
                    <tr>
                      <th>关联素材</th>
                      <th>匹配层级</th>
                      <th>精准 / 估算</th>
                      <th>候选素材数</th>
                      <th>DNA 版本</th>
                      <th>标签摘要</th>
                      <th>事件数</th>
                      <th>归因成功数</th>
                      <th>未关联数</th>
                      <th>归因用户数</th>
                      <th>归因转化价值</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="item in performance?.items || []"
                      :key="String(item.materialKey || item.localMaterialId)"
                      :class="{ fuzzy: item.precision === 'FUZZY', unmatched: item.precision === 'UNMATCHED' }"
                    >
                      <td>
                        <div class="t-bold">{{ item.materialName || item.materialKey || '—' }}</div>
                        <div class="t-sub mono">{{ item.fileMd5 || '—' }}</div>
                        <div class="t-sub">
                          {{ item.platform || '—' }} · {{ item.platformMaterialId || '—' }}
                        </div>
                      </td>
                      <td>
                        <Tag :color="matchLevelMeta(item.matchLevel).color">
                          {{ matchLevelMeta(item.matchLevel).label }}
                        </Tag>
                        <div class="t-sub mono">{{ item.matchLevel || '—' }}</div>
                      </td>
                      <td>
                        <Tag :color="precisionMeta(item.precision).color">
                          {{ precisionMeta(item.precision).label }}
                        </Tag>
                      </td>
                      <td class="num">{{ item.candidateCount ?? '—' }}</td>
                      <td>{{ item.dnaVersion ? `v${item.dnaVersion}` : '—' }}</td>
                      <td class="tag-cell" :title="tagSummary(item.tags)">{{ tagSummary(item.tags) }}</td>
                      <td class="num">{{ formatCount(item.eventCount) }}</td>
                      <td class="num">{{ formatCount(item.attributedCount) }}</td>
                      <td class="num">{{ formatCount(item.unmatchedCount) }}</td>
                      <td class="num">{{ formatCount(item.attributionUserCount) }}</td>
                      <td class="num">{{ formatMoney(item.conversionValue) }}</td>
                      <td>
                        <Button
                          v-if="item.localMaterialId"
                          size="small"
                          type="link"
                          @click="openEdit(item)"
                        >
                          编辑 DNA
                        </Button>
                        <span v-else class="muted">无本地素材</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <Empty
                v-else
                :image-style="{ height: '48px' }"
                description="当前时间范围暂无 DNA 效果数据"
              />
              <div class="dna-note">
                模糊（CREATIVE_GROUP / PLAN_GROUP）与未关联（UNMATCHED）行带明显标记，不计入精准指标口径；媒体素材精度报表扩展（候选多素材权重）下一步补齐。
              </div>
            </Spin>
          </Tabs.TabPane>

          <Tabs.TabPane key="profiles" tab="DNA 档案">
            <Spin :spinning="profilesLoading">
              <div v-if="profiles.length" class="dna-table-wrap">
                <table class="dna-table">
                  <thead>
                    <tr>
                      <th>本地素材</th>
                      <th>DNA 版本</th>
                      <th>置信度</th>
                      <th>来源 / 提取器</th>
                      <th>标签摘要</th>
                      <th>更新时间</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in profiles" :key="item.id">
                      <td>
                        <div class="t-bold">{{ item.materialName || item.materialId || '—' }}</div>
                        <div class="t-sub mono">materialId {{ item.materialId || '—' }}</div>
                        <div class="t-sub mono">{{ item.fileMd5 || '—' }}</div>
                      </td>
                      <td>{{ item.dnaVersion ? `v${item.dnaVersion}` : '—' }}</td>
                      <td>{{ item.confidence ?? '—' }}</td>
                      <td>
                        <div>{{ item.source || '—' }}</div>
                        <div class="t-sub">{{ item.extractorVersion || '—' }}</div>
                      </td>
                      <td class="tag-cell" :title="tagSummary(item.tags)">{{ tagSummary(item.tags) }}</td>
                      <td>{{ prettyTime(item.updateTime || item.createTime) }}</td>
                      <td>
                        <Button
                          v-if="item.materialId"
                          size="small"
                          type="link"
                          @click="openEdit(item)"
                        >
                          编辑 DNA
                        </Button>
                        <span v-else class="muted">—</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <Empty v-else :image-style="{ height: '48px' }" description="暂无 DNA 档案" />
            </Spin>
          </Tabs.TabPane>
        </Tabs>
      </template>

      <template v-else>
        <div class="edit-head">
          <Button size="small" @click="editing = false">← 返回</Button>
          <div class="edit-title">
            <strong>编辑 DNA · {{ editMaterialName || editMaterialId }}</strong>
            <span class="mono">
              materialId {{ editMaterialId }} · fileMd5 {{ editFileMd5 || '—' }} · 当前 DNA
              {{ editVersion ? `v${editVersion}` : '未建档' }}
            </span>
          </div>
        </div>
        <Spin :spinning="editLoading">
          <div class="edit-card">
            <div class="edit-grid">
              <label v-for="field in DNA_TAG_FIELDS" :key="field.key" class="edit-field">
                <span>{{ field.label }}</span>
                <Input v-model:value="editTags[field.key]" placeholder="自由文本" />
              </label>
              <label class="edit-field">
                <span>置信度（0~1）</span>
                <InputNumber
                  v-model:value="editConfidence"
                  :max="1"
                  :min="0"
                  :step="0.01"
                  class="w-full"
                />
              </label>
              <label class="edit-field">
                <span>来源 source</span>
                <Input v-model:value="editSource" placeholder="MANUAL / AUTO / LLM" />
              </label>
              <label class="edit-field">
                <span>提取器版本 extractorVersion</span>
                <Input v-model:value="editExtractorVersion" placeholder="如 dna-rule-v1" />
              </label>
            </div>
            <div class="dna-note">
              保存后同一本地素材递增 DNA 版本；只存本地素材标签元数据，效果仍由既有归因/素材映射链实时聚合，不复制归因数据。
            </div>
            <div class="edit-actions">
              <Button @click="editing = false">取消</Button>
              <Button :loading="saving" type="primary" @click="saveEdit">保存 DNA</Button>
            </div>
          </div>
        </Spin>
      </template>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.dna-drawer {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dna-redline {
  padding: 9px 11px;
  font-size: 11px;
  line-height: 1.6;
  color: hsl(32 95% 38%);
  background: hsl(32 95% 44% / 8%);
  border: 1px solid hsl(32 95% 44% / 22%);
  border-radius: 8px;
}

.dna-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.project-select {
  width: 190px;
}

.include-fuzzy {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-size: 11px;
  color: hsl(var(--muted-foreground));
}

.dna-summary-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 9px;
  margin-bottom: 12px;
}

.dna-summary-item {
  padding: 9px 10px;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
  background: hsl(var(--muted) / 25%);
}

.dna-summary-item span {
  display: block;
  font-size: 9.5px;
  color: hsl(var(--muted-foreground));
}

.dna-summary-item strong {
  display: block;
  margin-top: 3px;
  font-size: 16px;
  font-weight: 650;
  color: hsl(var(--foreground));
  font-variant-numeric: tabular-nums;
}

.dna-table-wrap {
  overflow: auto;
  border: 1px solid hsl(var(--border));
  border-radius: 8px;
}

.dna-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10px;
}

.dna-table th,
.dna-table td {
  padding: 7px 8px;
  text-align: left;
  vertical-align: top;
  white-space: nowrap;
  border-bottom: 1px solid hsl(var(--border));
}

.dna-table th {
  font-size: 9.5px;
  font-weight: 600;
  color: hsl(var(--muted-foreground));
  background: hsl(var(--muted) / 35%);
}

.dna-table tr:last-child td {
  border-bottom: 0;
}

.dna-table tr.fuzzy td {
  background: hsl(32 95% 44% / 6%);
}

.dna-table tr.unmatched td {
  background: hsl(var(--muted) / 35%);
  color: hsl(var(--muted-foreground));
}

.dna-table .t-bold {
  font-weight: 600;
  color: hsl(var(--foreground));
}

.dna-table .t-sub {
  margin-top: 2px;
  font-size: 9px;
  color: hsl(var(--muted-foreground));
}

.dna-table .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 9px;
}

.dna-table .num {
  font-variant-numeric: tabular-nums;
}

.dna-table .tag-cell {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dna-table .muted {
  color: hsl(var(--muted-foreground));
}

.dna-note {
  margin-top: 9px;
  font-size: 10px;
  line-height: 1.55;
  color: hsl(var(--muted-foreground));
}

.edit-head {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.edit-title strong {
  display: block;
  font-size: 13px;
  color: hsl(var(--foreground));
}

.edit-title .mono {
  display: block;
  margin-top: 3px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  color: hsl(var(--muted-foreground));
}

.edit-card {
  padding: 12px;
  border: 1px solid hsl(var(--border));
  border-radius: 9px;
}

.edit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}

.edit-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.edit-field > span {
  font-size: 10.5px;
  color: hsl(var(--muted-foreground));
}

.edit-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 8px;
}

@media (max-width: 900px) {
  .dna-summary-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .edit-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
