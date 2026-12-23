export const GUARDRAIL_KEY_OPTIONS = [
  { label: 'CPA（获客成本）', value: 'CPA' },
  { label: 'ROAS', value: 'ROAS' },
  { label: 'iROAS（INCREMENTAL_ROAS）', value: 'INCREMENTAL_ROAS' },
  { label: '转化率 Lift（CONVERSION_RATE_LIFT）', value: 'CONVERSION_RATE_LIFT' },
  { label: '价值 Lift（VALUE_LIFT）', value: 'VALUE_LIFT' },
  { label: '归因匹配率（ATTR_MATCH_RATE）', value: 'ATTR_MATCH_RATE' },
  { label: '回传成功率（CALLBACK_SUCCESS_RATE）', value: 'CALLBACK_SUCCESS_RATE' },
];

export const GUARDRAIL_KEY_LABELS: Record<string, string> = Object.fromEntries(
  GUARDRAIL_KEY_OPTIONS.map((item) => [item.value, item.label]),
);

export const GUARDRAIL_OPERATOR_OPTIONS = [
  { label: '>=', value: '>=' },
  { label: '<=', value: '<=' },
  { label: '>', value: '>' },
  { label: '<', value: '<' },
  { label: '=', value: '=' },
];

export const GUARDRAIL_SEVERITY_OPTIONS = [
  { label: 'BLOCK（阻断）', value: 'BLOCK' },
  { label: 'WARN（仅提醒）', value: 'WARN' },
];

export const GUARDRAIL_STATUS_META: Record<
  string,
  { color: string; label: string }
> = {
  FAIL: { color: 'red', label: 'FAIL · 不通过' },
  NOT_AVAILABLE: { color: 'default', label: 'NOT_AVAILABLE · 不可用' },
  PASS: { color: 'green', label: 'PASS · 通过' },
  WARN: { color: 'orange', label: 'WARN · 警告' },
};

export function guardrailKeyLabel(value?: null | string) {
  if (!value) return '—';
  return GUARDRAIL_KEY_LABELS[String(value)] || String(value);
}

export function guardrailStatusMeta(value?: null | string) {
  return (
    GUARDRAIL_STATUS_META[String(value || '').toUpperCase()] || {
      color: 'default',
      label: value || '—',
    }
  );
}
