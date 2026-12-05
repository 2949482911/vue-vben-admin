export const SDK_ENV_OPTIONS = [
  { label: '生产', value: 'prod' },
  { label: '测试', value: 'test' },
];

export const SDK_ACCESS_TYPE_OPTIONS = [
  { label: 'APP', value: 'app' },
  { label: '小程序', value: 'mini_program' },
  { label: '落地页', value: 'landing_page' },
  { label: '服务端', value: 'server' },
];

export const SDK_STATUS_OPTIONS = [
  { label: '启用', value: 1 },
  { label: '停用', value: 9 },
];

export function getSdkEnvLabel(value?: string) {
  return SDK_ENV_OPTIONS.find((item) => item.value === value)?.label ?? '—';
}

export function getSdkAccessTypeLabel(value?: string) {
  return (
    SDK_ACCESS_TYPE_OPTIONS.find((item) => item.value === value)?.label ?? '—'
  );
}
