import type {
  AttributionCallbackConditionGroup,
  AttributionCallbackFilter,
  AttributionCallbackRatio,
} from '#/api/models/attribution';

export const MEDIA_TYPE_OPTIONS = [
  { label: 'Vivo', value: 'vivo' },
  { label: '巨量引擎', value: 'bytedance' },
  { label: '腾讯广告', value: 'tencent' },
  { label: 'OPPO', value: 'oppo' },
  { label: '快手', value: 'kuaishou' },
  { label: '华为', value: 'huawei' },
];

const MEDIA_LABEL_MAP: Record<string, string> = {
  bytedance: '巨量引擎',
  huawei: '华为',
  kuaishou: '快手',
  oppo: 'OPPO',
  tencent: '腾讯广告',
  vivo: 'Vivo',
};

const MEDIA_COLOR_MAP: Record<string, string> = {
  bytedance: 'orange',
  huawei: 'default',
  kuaishou: 'orange',
  oppo: 'green',
  tencent: 'blue',
  vivo: 'blue',
};

export function getMediaLabel(value?: null | string) {
  if (!value) return '—';
  return MEDIA_LABEL_MAP[value] || value;
}

export function getMediaColor(value?: null | string) {
  return MEDIA_COLOR_MAP[value || ''] || 'default';
}

export const CALLBACK_CONTENT_OPTIONS = [
  { label: '仅回传次数', value: 'COUNT_ONLY' },
  { label: '按原数值回传', value: 'ORIGINAL' },
];

export function getCallbackContentLabel(value?: null | string) {
  return (
    CALLBACK_CONTENT_OPTIONS.find((item) => item.value === value)?.label ||
    value ||
    '仅回传次数'
  );
}

export const RATIO_MODE_OPTIONS = [
  { label: '全部回传', value: 'ALL' },
  { label: '全部扣除', value: 'NONE' },
  { label: '随机回传', value: 'RANDOM' },
  { label: '循环回传', value: 'CYCLE' },
];

export const VALUE_MODE_OPTIONS = [
  { label: '跟随配置', value: '' },
  { label: '仅次数', value: 'COUNT_ONLY' },
  { label: '按原值', value: 'ORIGINAL' },
];

export const LOGIC_OPTIONS = [
  { label: '满足全部 AND', value: 'AND' },
  { label: '满足任一 OR', value: 'OR' },
];

export type FieldValueType = 'DATETIME' | 'NUMBER' | 'STRING';

export interface CallbackFieldOption {
  field: string;
  label: string;
  type: FieldValueType;
}

export const SYSTEM_FIELDS: CallbackFieldOption[] = [
  { field: 'eventValue', label: '事件值', type: 'NUMBER' },
  { field: 'eventCount', label: '事件次数', type: 'NUMBER' },
  { field: 'eventTime', label: '事件时间', type: 'DATETIME' },
  { field: 'campaignId', label: '广告计划 ID', type: 'STRING' },
  { field: 'adgroupId', label: '广告组 ID', type: 'STRING' },
  { field: 'promotionId', label: '广告 ID', type: 'STRING' },
  { field: 'creativeId', label: '创意 ID', type: 'STRING' },
  { field: 'materialId', label: '素材 ID', type: 'STRING' },
  { field: 'userUid', label: '用户全局 ID', type: 'STRING' },
];

export const USER_FIELDS: CallbackFieldOption[] = [
  { field: 'user.userId', label: '用户 ID', type: 'STRING' },
  { field: 'user.userKey', label: '用户 Key', type: 'STRING' },
  { field: 'user.anonymousId', label: '匿名 ID', type: 'STRING' },
  { field: 'user.eventCount', label: '用户事件数', type: 'NUMBER' },
  { field: 'user.firstSeen', label: '首次出现时间', type: 'DATETIME' },
  { field: 'user.lastSeen', label: '最近出现时间', type: 'DATETIME' },
  { field: 'user.lastEventName', label: '最近事件', type: 'STRING' },
];

const OPERATOR_LABELS: Record<string, string> = {
  BETWEEN: '范围',
  CONTAINS: '包含',
  ENDS_WITH: '结尾是',
  EQ: '等于',
  GT: '大于',
  GTE: '大于等于',
  IN: '属于',
  IS_NOT_NULL: '不为空',
  IS_NULL: '为空',
  LIKE: '模糊匹配',
  LT: '小于',
  LTE: '小于等于',
  NE: '不等于',
  NOT_IN: '不属于',
  NOT_LIKE: '不匹配',
  REGEX: '正则匹配',
  STARTS_WITH: '开头是',
};

const OPERATORS_BY_TYPE: Record<FieldValueType, string[]> = {
  DATETIME: [
    'EQ',
    'NE',
    'GT',
    'GTE',
    'LT',
    'LTE',
    'BETWEEN',
    'IS_NULL',
    'IS_NOT_NULL',
  ],
  NUMBER: [
    'EQ',
    'NE',
    'GT',
    'GTE',
    'LT',
    'LTE',
    'BETWEEN',
    'IN',
    'NOT_IN',
    'IS_NULL',
    'IS_NOT_NULL',
  ],
  STRING: [
    'EQ',
    'NE',
    'IN',
    'NOT_IN',
    'CONTAINS',
    'LIKE',
    'NOT_LIKE',
    'STARTS_WITH',
    'ENDS_WITH',
    'REGEX',
    'IS_NULL',
    'IS_NOT_NULL',
  ],
};

export function getOperatorLabel(code?: null | string) {
  return OPERATOR_LABELS[code || ''] || code || '—';
}

export function getOperatorsByType(type: FieldValueType) {
  return (OPERATORS_BY_TYPE[type] || OPERATORS_BY_TYPE.STRING).map((code) => ({
    label: OPERATOR_LABELS[code] || code,
    value: code,
  }));
}

export function isNoValueOperator(operator?: string) {
  return operator === 'IS_NULL' || operator === 'IS_NOT_NULL';
}

export function isMultiValueOperator(operator?: string) {
  return operator === 'IN' || operator === 'NOT_IN';
}

export function createEmptyFilter(): AttributionCallbackFilter {
  return { field: 'eventValue', operator: 'EQ', value: undefined };
}

export function createEmptyGroup(index: number): AttributionCallbackConditionGroup {
  return {
    name: `条件${toChineseNumber(index)}`,
    enabled: true,
    logic: 'AND',
    filters: [createEmptyFilter()],
    ratio: { mode: 'ALL', randomPercent: 100 },
    callbackContent: null,
    remark: '',
  };
}

const CHINESE_NUMBERS = [
  '一',
  '二',
  '三',
  '四',
  '五',
  '六',
  '七',
  '八',
  '九',
  '十',
];

function toChineseNumber(index: number) {
  return CHINESE_NUMBERS[index] || String(index + 1);
}

export function normalizeRatio(
  ratio?: AttributionCallbackRatio | null,
): AttributionCallbackRatio {
  return {
    mode: ratio?.mode || 'ALL',
    randomPercent: ratio?.randomPercent ?? 100,
    cycleSize: ratio?.cycleSize ?? 10,
    cycleCount: ratio?.cycleCount ?? 1,
    valueMode: ratio?.valueMode || undefined,
  };
}

export function describeRatio(ratio?: AttributionCallbackRatio | null) {
  const value = normalizeRatio(ratio);
  if (value.mode === 'ALL') return '全部回传';
  if (value.mode === 'NONE') return '全部扣除';
  if (value.mode === 'RANDOM') return `随机回传 ${value.randomPercent ?? 0}%`;
  return `循环回传 每 ${value.cycleSize ?? '-'} 条回传 ${value.cycleCount ?? '-'} 条`;
}
