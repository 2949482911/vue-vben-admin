<script lang="ts" setup name="CharacterAttributesField">
/**
 * 角色人物属性展示/编辑：默认把 attributes 的 JSON 拆成结构化标签，
 * 只有点击「编辑 JSON」才出现原始文本域，避免抽屉里直接铺一大段 JSON。
 */
import { computed, ref } from 'vue';

import { Button, Input, message } from 'ant-design-vue';

import { parseCharacterAttributes } from '../characterAttributes';

interface AttrChip {
  key: string;
  label: string;
  values: string[];
}

interface AttrBlock {
  key: string;
  title: string;
  chips: AttrChip[];
}

interface AttrSection {
  key: string;
  title: string;
  hint?: string;
  chips: AttrChip[];
  blocks?: AttrBlock[];
}

const props = defineProps<{ modelValue?: string; value?: string }>();
const emit = defineEmits<{
  'update:modelValue': [value: string];
  'update:value': [value: string];
}>();

const editing = ref(false);

const text = computed({
  get: () => props.value ?? props.modelValue ?? '',
  set: (value: string) => {
    emit('update:value', value);
    emit('update:modelValue', value);
  },
});

const parsed = computed(() => parseCharacterAttributes(text.value));
const attributes = computed<Record<string, any>>(() =>
  parsed.value.error ? {} : parsed.value.value,
);

const TOP_LABELS: Record<string, string> = {
  ability: '能力/特长',
  abilities: '能力/特长',
  affiliation: '所属/隶属',
  age: '年龄',
  ageGroup: '年龄段',
  ageStage: '年龄阶段',
  alias: '别名',
  appearance: '外貌（旧版文本）',
  background: '背景',
  catchphrase: '口头禅',
  count: '人数',
  description: '角色描述',
  faction: '阵营/势力',
  function: '职能/作用',
  gender: '性别',
  group: '是否群演',
  hidden: '是否隐藏',
  identity: '身份/来历',
  name: '姓名',
  occupation: '职业/身份',
  personality: '性格',
  role: '角色定位',
  voice: '音色/语速/口音',
};

/** 部分属性值仍是字典 code（如 gender=male、ageGroup=young），展示时一并转成中文 */
const VALUE_LABELS: Record<string, Record<string, string>> = {
  ageGroup: {
    aged: '老年',
    child: '儿童',
    middle: '中年',
    mixed: '混合年龄',
    old: '老年',
    senior: '老年',
    teen: '少年',
    unknown: '未知',
    young: '青年',
  },
  ageStage: {
    aged: '老年',
    child: '儿童',
    middle: '中年',
    mixed: '混合年龄',
    old: '老年',
    senior: '老年',
    teen: '少年',
    unknown: '未知',
    young: '青年',
  },
  gender: {
    female: '女',
    male: '男',
    mixed: '混合',
    other: '其他',
  },
  role: {
    antagonist: '反派',
    extra: '群演',
    functional: '功能性角色',
    protagonist: '主角',
    supporting: '配角',
  },
};

const VISUAL_LABELS: Record<string, string> = {
  ageCue: '年龄感/头身比',
  brows: '眉形',
  build: '体型',
  ears: '耳型/耳饰',
  expression: '常态表情',
  eyes: '眼型/眼神',
  face: '脸型',
  hair: '发型/发色',
  hands: '手部',
  height: '身高',
  lips: '唇形',
  marks: '固定标志',
  nose: '鼻形',
  posture: '姿态',
  skin: '肤色/肤质',
};

const VISUAL_ORDER = [
  'ageCue',
  'height',
  'build',
  'skin',
  'face',
  'brows',
  'eyes',
  'nose',
  'lips',
  'ears',
  'hair',
  'marks',
  'outfit',
  'hands',
  'posture',
  'expression',
];

const OUTFIT_LABELS: Record<string, string> = {
  accessories: '配饰',
  belt: '腰带/束带',
  bottom: '下装',
  colors: '主色',
  condition: '服装状态',
  materials: '材质',
  shoes: '鞋履',
  top: '上装',
};

const OUTFIT_ORDER = [
  'top',
  'bottom',
  'belt',
  'shoes',
  'accessories',
  'colors',
  'materials',
  'condition',
];

const LATER_LABELS: Record<string, string> = {
  ageCue: '年龄感/头身比',
  note: '备注',
  outfit: '服装',
  stage: '阶段',
};

/** 把任意标量/数组/对象值转成可展示的标签文本 */
function toValues(value: unknown): string[] {
  if (value === null || value === undefined) {
    return [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => toValues(item)).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value.trim() ? [value.trim()] : [];
  }
  if (typeof value === 'number') {
    return [String(value)];
  }
  if (typeof value === 'boolean') {
    return [value ? '是' : '否'];
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => {
        const values = toValues(item);
        return values.length ? `${key}：${values.join('、')}` : '';
      })
      .filter(Boolean);
  }
  return [];
}

function makeChip(key: string, label: string, value: unknown): AttrChip | null {
  const values = toValues(value).map(
    (item) => VALUE_LABELS[key]?.[item] ?? item,
  );
  return values.length ? { key, label, values } : null;
}

function chipsOf(
  source: Record<string, unknown>,
  labels: Record<string, string>,
  order: string[] = [],
): AttrChip[] {
  const keys = [
    ...order,
    ...Object.keys(source).filter((key) => !order.includes(key)),
  ];
  return keys
    .map((key) => {
      if (!(key in source)) {
        return null;
      }
      return makeChip(key, labels[key] ?? key, source[key]);
    })
    .filter((item): item is AttrChip => Boolean(item));
}

function visualChips(visual: Record<string, unknown>): AttrChip[] {
  const keys = [
    ...VISUAL_ORDER,
    ...Object.keys(visual).filter(
      (key) => key !== 'laterChanges' && !VISUAL_ORDER.includes(key),
    ),
  ];
  const chips: AttrChip[] = [];
  for (const key of keys) {
    if (!(key in visual)) {
      continue;
    }
    if (key === 'outfit') {
      const outfit = visual.outfit;
      if (outfit && typeof outfit === 'object' && !Array.isArray(outfit)) {
        chips.push(
          ...chipsOf(outfit as Record<string, unknown>, OUTFIT_LABELS, OUTFIT_ORDER).map(
            (item) => ({ ...item, key: `outfit.${item.key}` }),
          ),
        );
      } else {
        const item = makeChip('outfit', '服装', outfit);
        if (item) {
          chips.push(item);
        }
      }
      continue;
    }
    const item = makeChip(key, VISUAL_LABELS[key] ?? key, visual[key]);
    if (item) {
      chips.push(item);
    }
  }
  return chips;
}

function relationChips(relations: unknown): AttrChip[] {
  if (!Array.isArray(relations)) {
    return [];
  }
  const values = relations
    .map((item) => {
      if (item && typeof item === 'object') {
        const source = item as Record<string, unknown>;
        const target = toValues(source.target ?? source.name).join('');
        const relation = toValues(
          source.relation ?? source.relationType ?? source.type,
        ).join('');
        return [target, relation].filter(Boolean).join(' · ');
      }
      return toValues(item).join('、');
    })
    .filter(Boolean);
  return values.length
    ? [{ key: 'relations', label: '人物关系', values }]
    : [];
}

function laterBlocks(laterChanges: unknown): AttrBlock[] {
  if (!Array.isArray(laterChanges)) {
    return [];
  }
  return laterChanges
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item),
    )
    .map((item, index) => {
      const stage = toValues(item.stage).join('');
      return {
        chips: chipsOf(
          Object.fromEntries(
            Object.entries(item).filter(([key]) => key !== 'stage'),
          ),
          LATER_LABELS,
        ),
        key: `later.${index}`,
        title: stage || `后续阶段 ${index + 1}`,
      };
    })
    .filter((block) => block.chips.length > 0);
}

const sections = computed<AttrSection[]>(() => {
  const attrs = attributes.value;
  const result: AttrSection[] = [];

  const basicSource = Object.fromEntries(
    Object.entries(attrs).filter(
      ([key]) =>
        !['laterChanges', 'relations', 'schemaVersion', 'visual'].includes(key),
    ),
  );
  const basicChips = chipsOf(basicSource, TOP_LABELS);
  if (basicChips.length > 0) {
    result.push({ chips: basicChips, key: 'basic', title: '基础信息' });
  }

  const visual = attrs.visual;
  if (visual && typeof visual === 'object' && !Array.isArray(visual)) {
    const chips = visualChips(visual as Record<string, unknown>);
    if (chips.length > 0) {
      result.push({
        chips,
        hint: '当前阶段',
        key: 'visual',
        title: '外形档案',
      });
    }
  }

  const relations = relationChips(attrs.relations);
  if (relations.length > 0) {
    result.push({
      chips: relations,
      key: 'relations',
      title: '人物关系',
    });
  }

  const laterChanges =
    attrs.laterChanges ??
    (visual && typeof visual === 'object'
      ? (visual as Record<string, unknown>).laterChanges
      : undefined);
  const later = laterBlocks(laterChanges);
  if (later.length > 0) {
    result.push({
      blocks: later,
      chips: [],
      hint: '不进入当前立绘',
      key: 'later',
      title: '后续阶段',
    });
  }

  return result;
});

const attrCount = computed(() =>
  sections.value.reduce(
    (count, section) =>
      count +
      section.chips.length +
      (section.blocks?.reduce(
        (blockCount, block) => blockCount + block.chips.length,
        0,
      ) ?? 0),
    0,
  ),
);

function toggleEditing() {
  if (!editing.value) {
    editing.value = true;
    return;
  }
  if (parsed.value.error) {
    message.warning(parsed.value.error);
    return;
  }
  editing.value = false;
}
</script>

<template>
  <div class="char-attrs" :class="{ 'is-editing': editing }">
    <div class="char-attrs__toolbar">
      <span class="char-attrs__meta">
        {{
          editing
            ? '编辑人物属性 JSON'
            : attrCount > 0
              ? `${attrCount} 项人物属性`
              : '暂无人物属性'
        }}
      </span>
      <Button type="link" size="small" @click="toggleEditing">
        {{ editing ? '完成' : '编辑 JSON' }}
      </Button>
    </div>

    <template v-if="editing">
      <Input.TextArea
        v-model:value="text"
        class="font-mono text-xs"
        :rows="14"
      />
      <div v-if="parsed.error" class="char-attrs__error">
        {{ parsed.error }}
      </div>
      <div v-else class="char-attrs__edit-hint">
        按 JSON 对象编辑；键值会解析为标签展示，保存由抽屉底部按钮完成。
      </div>
    </template>

    <template v-else>
      <div v-if="parsed.error" class="char-attrs__error">
        当前属性 JSON 格式有误：{{ parsed.error }}
      </div>
      <div v-else-if="sections.length === 0" class="char-attrs__empty">
        暂未抽取人物属性，可点击「编辑 JSON」补充。
      </div>
      <div v-else class="char-attrs__sections">
        <section
          v-for="section in sections"
          :key="section.key"
          class="char-attrs__section"
        >
          <div class="char-attrs__section-title">
            <span>{{ section.title }}</span>
            <span v-if="section.hint" class="char-attrs__section-hint">
              {{ section.hint }}
            </span>
          </div>

          <div v-if="section.chips.length > 0" class="char-attrs__chips">
            <span
              v-for="item in section.chips"
              :key="item.key"
              class="char-attrs__chip"
            >
              <span class="char-attrs__chip-key">{{ item.label }}</span>
              <span class="char-attrs__chip-values">
                <span
                  v-for="(itemValue, index) in item.values"
                  :key="index"
                  class="char-attrs__chip-value"
                >
                  {{ itemValue }}
                </span>
              </span>
            </span>
          </div>

          <div
            v-if="section.blocks && section.blocks.length > 0"
            class="char-attrs__blocks"
          >
            <div
              v-for="block in section.blocks"
              :key="block.key"
              class="char-attrs__block"
            >
              <div class="char-attrs__block-title">{{ block.title }}</div>
              <div class="char-attrs__chips">
                <span
                  v-for="item in block.chips"
                  :key="item.key"
                  class="char-attrs__chip"
                >
                  <span class="char-attrs__chip-key">{{ item.label }}</span>
                  <span class="char-attrs__chip-values">
                    <span
                      v-for="(itemValue, index) in item.values"
                      :key="index"
                      class="char-attrs__chip-value"
                    >
                      {{ itemValue }}
                    </span>
                  </span>
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.char-attrs {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  padding: 12px;
  background: color-mix(in srgb, hsl(var(--accent)) 36%, transparent);
  border: 1px solid hsl(var(--border));
  border-radius: 10px;

  &__toolbar {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
  }

  &__meta {
    font-size: 12px;
    color: hsl(var(--muted-foreground));
  }

  &__sections {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  &__section-title {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 600;
    color: hsl(var(--foreground));

    &::before {
      width: 3px;
      height: 12px;
      content: '';
      background: hsl(var(--primary));
      border-radius: 2px;
    }
  }

  &__section-hint {
    font-size: 11px;
    font-weight: 400;
    color: hsl(var(--muted-foreground));
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__chip {
    display: inline-flex;
    gap: 6px;
    align-items: flex-start;
    max-width: 100%;
    padding: 5px 9px;
    font-size: 12px;
    line-height: 1.5;
    color: hsl(var(--foreground));
    background: hsl(var(--background));
    border: 1px solid hsl(var(--border));
    border-radius: 8px;
  }

  &__chip-key {
    flex: none;
    padding: 0 6px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.7;
    color: hsl(var(--primary));
    background: color-mix(in srgb, hsl(var(--primary)) 10%, transparent);
    border-radius: 999px;
  }

  &__chip-values {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 6px;
    min-width: 0;
  }

  &__chip-value {
    overflow-wrap: anywhere;
  }

  &__chip-value + &__chip-value::before {
    margin-right: 6px;
    color: hsl(var(--muted-foreground));
    content: '·';
  }

  &__blocks {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__block {
    padding: 8px 10px;
    background: color-mix(in srgb, hsl(var(--background)) 72%, transparent);
    border: 1px dashed hsl(var(--border));
    border-radius: 8px;
  }

  &__block-title {
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 600;
    color: hsl(var(--foreground));
  }

  &__empty,
  &__edit-hint {
    font-size: 12px;
    color: hsl(var(--muted-foreground));
  }

  &__error {
    font-size: 12px;
    color: hsl(var(--destructive));
  }
}
</style>
