export const CLEAN_ROOM_MATCH_KEY_OPTIONS = [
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

export const CLEAN_ROOM_MATCH_KEY_LABELS: Record<string, string> = Object.fromEntries(
  CLEAN_ROOM_MATCH_KEY_OPTIONS.map((item) => [item.value, item.label]),
);

export function cleanRoomMatchKeyLabel(value?: null | string) {
  if (!value) return '—';
  return CLEAN_ROOM_MATCH_KEY_LABELS[String(value)] || String(value);
}
