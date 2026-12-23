import type {
  AttributionCallbackStatus,
  AttributionBasis,
  AttributionModel,
  AttributionSourceType,
} from '#/api/models/attribution';

export const ATTRIBUTION_MODEL_OPTIONS: Array<{
  label: string;
  value: AttributionModel;
}> = [
  { label: 'LAST_CLICK', value: 'LAST_CLICK' },
  { label: 'FIRST_CLICK', value: 'FIRST_CLICK' },
  { label: 'TIME_DECAY', value: 'TIME_DECAY' },
  { label: 'LINEAR', value: 'LINEAR' },
  { label: 'POSITION', value: 'POSITION' },
  { label: 'J_SHAPED', value: 'J_SHAPED' },
];

export const ATTRIBUTION_BASIS_OPTIONS: Array<{
  color: string;
  label: string;
  value: AttributionBasis;
}> = [
  { color: 'blue', label: '点击归因', value: 'CLICK' },
  { color: 'purple', label: '曝光归因', value: 'EXPOSURE' },
  { color: 'green', label: '多触点归因', value: 'MULTI_TOUCH' },
];

export function attributionBasisMeta(value?: null | string) {
  return (
    ATTRIBUTION_BASIS_OPTIONS.find((item) => item.value === value) || {
      color: 'default',
      label: '—',
    }
  );
}

export const ATTRIBUTION_SOURCE_OPTIONS: Array<{
  color: string;
  label: string;
  value: AttributionSourceType;
}> = [
  { color: 'blue', label: '平台自有', value: 'PLATFORM' },
  { color: 'purple', label: 'MMP', value: 'MMP' },
  { color: 'green', label: '自然量', value: 'NATURAL' },
  { color: 'orange', label: '三方回传', value: 'THIRD_PARTY' },
];

export function attributionSourceMeta(value?: null | string) {
  return (
    ATTRIBUTION_SOURCE_OPTIONS.find((item) => item.value === value) || {
      color: 'default',
      label: value || '—',
    }
  );
}

export const CALLBACK_STATUS_OPTIONS: Array<{
  color: string;
  label: string;
  value: AttributionCallbackStatus;
}> = [
  { color: 'default', label: '待回传', value: 0 },
  { color: 'green', label: '成功', value: 1 },
  { color: 'red', label: '失败', value: 2 },
  { color: 'orange', label: '超窗', value: 3 },
  { color: 'purple', label: '已扣量', value: 5 },
];

export const MATCH_TYPE_OPTIONS = [
  { label: 'ID_MATCH', value: 'ID_MATCH' },
  { label: 'IP_MATCH', value: 'IP_MATCH' },
  { label: 'NO_MATCH', value: 'NO_MATCH' },
];

export const UNMATCHED_REASON_OPTIONS = [
  { label: '无点击记录', value: 'NO_CLICK' },
  { label: '超出归因窗口', value: 'OUT_OF_WINDOW' },
  { label: '多候选无法判定', value: 'MULTI_CANDIDATE' },
  { label: '设备/ID 缺失', value: 'ID_MISSING' },
  { label: '非法事件', value: 'INVALID' },
  { label: '迟到丢弃', value: 'LATE_DROPPED' },
];

export function callbackStatusMeta(status?: number) {
  return (
    CALLBACK_STATUS_OPTIONS.find((item) => item.value === status) ?? {
      color: 'default',
      label: '—',
      value: 0,
    }
  );
}

export function configVersionLabel(
  version?: null | number | string,
  name?: null | string,
) {
  return version !== null && version !== undefined && version !== ''
    ? String(version)
    : name || '—';
}

export function displayId(value?: null | string) {
  return value || '—';
}

export function reasonLabel(reason?: string) {
  return (
    UNMATCHED_REASON_OPTIONS.find((item) => item.value === reason)?.label ??
    reason ??
    '—'
  );
}

export function attributionResultMeta(record: {
  matchType?: null | string;
  unmatchedReason?: null | string;
}) {
  if (record.matchType === 'NO_MATCH') {
    return {
      color: 'red',
      label: '未归因',
      sub: reasonLabel(record.unmatchedReason || undefined) || 'NO_MATCH',
    };
  }
  if (record.matchType === 'ID_MATCH') {
    return { color: 'green', label: '归因成功', sub: 'ID_MATCH' };
  }
  if (record.matchType === 'IP_MATCH') {
    return { color: 'cyan', label: '归因成功', sub: 'IP_MATCH' };
  }
  return { color: 'default', label: '待归因', sub: '—' };
}

export const ATTRIBUTION_STATUS_OPTIONS = [
  { color: 'default', label: '不归因', value: 0 },
  { color: 'orange', label: '待归因', value: 1 },
  { color: 'blue', label: '归因中', value: 2 },
  { color: 'green', label: '成功', value: 3 },
  { color: 'red', label: '未匹配', value: 4 },
  { color: 'volcano', label: '失败', value: 5 },
];

export function attributionStatusMeta(status?: number) {
  return (
    ATTRIBUTION_STATUS_OPTIONS.find((item) => item.value === status) ?? {
      color: 'default',
      label: '—',
      value: 0,
    }
  );
}

export const REJECT_REASON_OPTIONS = [
  { label: 'SDK 策略不存在', value: 'SDK_APP_NOT_FOUND' },
  { label: '签名无效', value: 'INVALID_SIGNATURE' },
  { label: '参数非法', value: 'INVALID_PARAM' },
  { label: '事件未注册', value: 'EVENT_NOT_REGISTERED' },
  { label: '事件已停用', value: 'EVENT_DISABLED' },
  { label: '事件未绑定', value: 'EVENT_NOT_ENABLED' },
  { label: 'Schema 校验失败', value: 'SCHEMA_INVALID' },
];

export function rejectReasonLabel(reason?: string) {
  return (
    REJECT_REASON_OPTIONS.find((item) => item.value === reason)?.label ??
    reason ??
    '—'
  );
}
