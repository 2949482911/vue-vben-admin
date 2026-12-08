<script setup lang="ts" name="CreateSdkConfig">
import type { TransferItem } from 'ant-design-vue/es/transfer';

import type { ProjectItem } from '#/api/models';
import type {
  AttributionConfigItem,
  CreateSdkAppRequest,
  EventConfigItem,
  SdkAppConfigItem,
  SdkTrackingLinkRequest,
  UpdateSdkAppRequest,
} from '#/api/models/attribution';

import { computed, markRaw, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { Button, message, Modal, Transfer } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import {
  attributionConfigApi,
  eventConfigApi,
  sdkConfigApi,
} from '#/api/core/attribution';
import { PLATFORM } from '#/constants/locales';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  extractGroupNav,
} from '#/views/marketing/creation/components/form_layout/schema';

import { SDK_ACCESS_TYPE_OPTIONS, SDK_ENV_OPTIONS } from './enums';
import TrackingUrlCell from './TrackingUrlCell.vue';

interface TrackingLinkDraft {
  callbackUrl: string;
  channel: string;
  extraParams: string;
  id?: string;
  name: string;
  platform: string;
  remark: string;
  trackingUrl: string;
  exposureUrl: string;
}

const emit = defineEmits(['pageReload']);

const isUpdate = ref(false);
const currentDetail = ref<null | SdkAppConfigItem>(null);
const projectOptions = ref<Array<{ label: string; value: string }>>([]);
const configOptions = ref<Array<{ label: string; value: string }>>([]);

const transferDataSource = ref<TransferItem[]>([]);
const transferTargetKeys = ref<string[]>([]);

const initialTrackingJson = ref('[]');
const preparedTrackingLinks = ref<SdkTrackingLinkRequest[]>([]);
const shouldSendTrackingLinks = ref(false);

async function loadProjects() {
  const res = await sdkConfigApi.fetchAvailableProjects();
  projectOptions.value = (res || []).map((item: ProjectItem) => ({
    label: `${item.name}(${item.id})`,
    value: String(item.id),
  }));
}

async function loadConfigs() {
  const res = await attributionConfigApi.fetchConfigList({
    page: 1,
    pageSize: 9999,
  });
  const items = (res as any)?.items || res || [];
  configOptions.value = items.map((item: AttributionConfigItem) => ({
    label: item.name,
    value: String(item.id),
  }));
}

const eventsLoading = ref(false);
const eventsInitializing = ref(false);
const selectedProjectId = ref('');

async function loadEvents(projectId?: string) {
  if (!projectId) {
    transferDataSource.value = [];
    return;
  }
  eventsLoading.value = true;
  try {
    const res = await eventConfigApi.fetchGetEventConfigList({
      page: 1,
      pageSize: 9999,
      projectId,
    });
    const items = (res as any)?.items || res || [];
    transferDataSource.value = items.map((item: EventConfigItem) => ({
      key: String(item.id),
      title: item.eventDisplayName || item.eventName,
      description: `${item.eventType} | ${item.eventCategory}`,
    }));
  } finally {
    eventsLoading.value = false;
  }
}

async function handleProjectChange(value: unknown) {
  if (isUpdate.value) return;
  const pid = String(value || '');
  selectedProjectId.value = pid;
  transferTargetKeys.value = [];
  await loadEvents(pid);
}

async function handleInitTemplate() {
  const values = (await formApi.getValues()) as Record<string, any>;
  const pid = String(values.projectId || '');
  if (!pid) {
    message.warning($t('attribution.template.selectProjectFirst'));
    return;
  }
  Modal.confirm({
    title: $t('attribution.template.init'),
    content: $t('attribution.template.initConfirm'),
    okText: $t('common.confirm'),
    cancelText: $t('common.cancel'),
    async onOk() {
      eventsInitializing.value = true;
      try {
        const result = await eventConfigApi.fetchTemplateInit({
          projectId: pid,
        });
        message.success(
          `${$t('attribution.template.initSuccess')}：${
            $t('attribution.template.eventTemplates')
          } +${result.eventCreated}`,
        );
        await loadEvents(pid);
      } finally {
        eventsInitializing.value = false;
      }
    },
  });
}

function parseExtraParams(value: unknown) {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined || value === '') return [];
  if (typeof value === 'string') {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object') return [parsed];
  }
  throw new Error($t('attribution.sdkConfig.extraParamsInvalid'));
}

function buildTrackingPayload(rows: TrackingLinkDraft[]) {
  return rows.map((link) => {
    if (!link.name?.trim()) {
      throw new Error($t('attribution.sdkConfig.trackingNameRequired'));
    }
    return {
      id: link.id,
      name: link.name.trim(),
      channel: link.channel || '',
      platform: link.platform || '',
      extraParams: parseExtraParams(link.extraParams),
      callbackUrl: link.callbackUrl || '',
      remark: link.remark || '',
    };
  });
}

function toDraft(item: any): TrackingLinkDraft {
  return {
    id: item.id ? String(item.id) : undefined,
    name: item.name || '',
    channel: item.channel || '',
    platform: item.platform || '',
    extraParams:
      typeof item.extraParams === 'string'
        ? item.extraParams
        : item.extraParams
          ? JSON.stringify(item.extraParams)
          : '',
    callbackUrl: item.callbackUrl || '',
    remark: item.remark || '',
    trackingUrl: item.trackingUrl || '',
    exposureUrl: item.exposureUrl || '',
  };
}

const title = computed(() =>
  isUpdate.value ? `${$t('common.edit')}` : `${$t('common.create')}`,
);

const formSchema = [
  {
    component: 'Input',
    fieldName: 'id',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  defineFormGroup('sdk-basic', '基础信息', [
    {
      component: 'Select',
      componentProps: {
        placeholder: `${$t('common.choice')}`,
        options: projectOptions,
        showSearch: true,
        optionFilterProp: 'label',
      },
      fieldName: 'projectId',
      rules: 'required',
      label: `${$t('attribution.sdkConfig.projectId')}`,
    },
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'name',
      rules: 'required',
      label: `${$t('attribution.sdkConfig.name')}`,
    },
    {
      component: 'Select',
      componentProps: {
        options: SDK_ENV_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      defaultValue: 'prod',
      fieldName: 'env',
      rules: 'required',
      label: `${$t('attribution.sdkConfig.env')}`,
    },
    {
      component: 'Select',
      componentProps: {
        options: SDK_ACCESS_TYPE_OPTIONS,
        placeholder: `${$t('common.choice')}`,
      },
      defaultValue: 'app',
      fieldName: 'accessType',
      rules: 'required',
      label: `${$t('attribution.sdkConfig.accessType')}`,
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: true,
      fieldName: 'sdkEnabled',
      label: `${$t('attribution.sdkConfig.sdkEnabled')}`,
    },
    {
      component: 'Select',
      componentProps: {
        placeholder: `${$t('common.choice')}`,
        options: configOptions,
        showSearch: true,
        optionFilterProp: 'label',
      },
      fieldName: 'attributionConfigId',
      rules: 'required',
      label: `${$t('attribution.sdkConfig.attributionConfigId')}`,
    },
  ]),
  defineFormGroup('sdk-events', '启用事件', [
    {
      component: 'Slot',
      fieldName: 'enabledEvents',
      hideLabel: true,
      formItemClass: 'form-item-wide col-span-12',
    },
  ]),
  defineFormGroup('sdk-tracking', '监测链接', [
    {
      type: 'array',
      fieldName: 'trackingLinks',
      defaultValue: [],
      hideLabel: true,
      formItemClass: 'form-item-wide col-span-12',
      arrayProps: {
        addButtonText: '新增链接',
        emptyText: '暂无监测链接',
        showIndex: true,
        createRow: () => ({
          name: '',
          channel: '',
          platform: 'vivo',
          extraParams: '',
          callbackUrl: '',
          remark: '',
          trackingUrl: '',
          exposureUrl: '',
        }),
      },
      children: [
        {
          component: 'Input',
          fieldName: 'name',
          label: $t('attribution.sdkConfig.trackingName'),
          rules: 'required',
          colWidth: 'minmax(90px, 0.8fr)',
        },
        {
          component: markRaw(TrackingUrlCell),
          fieldName: 'trackingUrl',
          label: $t('attribution.sdkConfig.trackingUrl'),
          hideLabel: false,
          colWidth: '92px',
        },
        {
          component: markRaw(TrackingUrlCell),
          fieldName: 'exposureUrl',
          label: $t('attribution.sdkConfig.exposureUrl'),
          hideLabel: false,
          colWidth: '92px',
        },
        {
          component: 'Input',
          fieldName: 'channel',
          label: $t('attribution.sdkConfig.trackingChannel'),
          colWidth: 'minmax(70px, 0.6fr)',
        },
        {
          component: 'Select',
          fieldName: 'platform',
          label: $t('attribution.sdkConfig.trackingPlatform'),
          componentProps: { options: PLATFORM },
          colWidth: '100px',
        },
        {
          component: 'Input',
          fieldName: 'callbackUrl',
          label: $t('attribution.sdkConfig.trackingCallbackUrl'),
          colWidth: 'minmax(130px, 1.3fr)',
        },
        {
          component: 'Input',
          fieldName: 'extraParams',
          label: $t('attribution.sdkConfig.trackingExtraParams'),
          componentProps: {
            placeholder: $t('attribution.sdkConfig.extraParamsHint'),
          },
          colWidth: 'minmax(120px, 1.1fr)',
        },
        {
          component: 'Input',
          fieldName: 'remark',
          label: $t('attribution.sdkConfig.trackingRemark'),
          colWidth: 'minmax(80px, 0.7fr)',
        },
      ],
    },
  ]),
  defineFormGroup('sdk-credentials', '凭证信息', [
    {
      component: 'Slot',
      fieldName: 'credentials',
      hideLabel: true,
      formItemClass: 'form-item-wide col-span-12',
    },
  ]),
];

const formGroups = extractGroupNav(formSchema);

const [Form, formApi] = useVbenForm({
  showDefaultActions: false,
  wrapperClass: 'grid-cols-12',
  commonConfig: {
    componentProps: { class: 'w-full' },
    labelClass: 'whitespace-nowrap pr-3',
    labelWidth: 128,
  },
  layout: 'horizontal',
  handleSubmit: async (values) => {
    const formVal = values as Record<string, any>;
    const payload: CreateSdkAppRequest | UpdateSdkAppRequest = {
      projectId: String(formVal.projectId),
      name: formVal.name,
      env: formVal.env,
      accessType: formVal.accessType,
      sdkEnabled: Boolean(formVal.sdkEnabled),
      attributionConfigId: String(formVal.attributionConfigId),
      enabledEventIds: transferTargetKeys.value.map(String),
    };

    if (isUpdate.value) {
      (payload as UpdateSdkAppRequest).id = String(formVal.id);
    }
    if (shouldSendTrackingLinks.value) {
      payload.trackingLinks = preparedTrackingLinks.value;
    }

    await (isUpdate.value
      ? sdkConfigApi.fetchUpdateSdkAppRequest(payload as UpdateSdkAppRequest)
      : sdkConfigApi.fetchCreateSdkAppRequest(payload));
  },
  handleValuesChange: (values, fieldsChanged) => {
    if (fieldsChanged?.includes('projectId')) {
      void handleProjectChange((values as Record<string, any>).projectId);
    }
  },
  schema: formSchema,
});

const [Drawer, drawerApi] = useVbenDrawer<SdkAppConfigItem>({
  closeOnPressEscape: true,
  async onCancel() {
    resetDrawerState();
    await formApi.resetForm();
    await drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) return;

    if (transferTargetKeys.value.filter(Boolean).length === 0) {
      message.warning($t('attribution.sdkConfig.atLeastOneEvent'));
      return;
    }

    const values = (await formApi.getValues()) as Record<string, any>;
    const rows = (values.trackingLinks || []) as TrackingLinkDraft[];
    shouldSendTrackingLinks.value =
      !isUpdate.value || JSON.stringify(rows) !== initialTrackingJson.value;
    if (shouldSendTrackingLinks.value) {
      try {
        preparedTrackingLinks.value = buildTrackingPayload(rows);
      } catch (error) {
        message.error((error as Error).message);
        return;
      }
    } else {
      preparedTrackingLinks.value = [];
    }

    await formApi.submitForm();
    resetDrawerState();
    emit('pageReload');
    await formApi.resetForm();
    await drawerApi.close();
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      resetDrawerState();
      return;
    }

    await Promise.all([loadProjects(), loadConfigs()]);
    const data = drawerApi.getData();
    if (!data?.id) {
      isUpdate.value = false;
      resetDrawerState();
      await formApi.resetForm();
      formApi.updateSchema([
        {
          componentProps: {
            disabled: false,
            optionFilterProp: 'label',
            options: projectOptions,
            placeholder: `${$t('common.choice')}`,
            showSearch: true,
          },
          fieldName: 'projectId',
        } as any,
      ]);
      return;
    }

    isUpdate.value = true;
    formApi.updateSchema([
      {
        componentProps: {
          disabled: true,
          optionFilterProp: 'label',
          options: projectOptions,
          placeholder: `${$t('common.choice')}`,
          showSearch: true,
        },
        fieldName: 'projectId',
      } as any,
    ]);
    const detail = await sdkConfigApi.fetchSdkConfigDetail(String(data.id));
    currentDetail.value = detail;
    selectedProjectId.value = String(detail.projectId);
    await loadEvents(String(detail.projectId));
    const trackingRows = (detail.trackingLinkItems || []).map(toDraft);
    initialTrackingJson.value = JSON.stringify(trackingRows);
    await formApi.setValues({
      id: String(detail.id),
      projectId: String(detail.projectId),
      name: detail.name,
      env: detail.env,
      accessType: detail.accessType,
      sdkEnabled: detail.sdkEnabled,
      attributionConfigId: String(detail.attributionConfigId),
      trackingLinks: trackingRows,
    });
    transferTargetKeys.value = (detail.enabledEventIds || []).map(String);
  },
});

function resetDrawerState() {
  isUpdate.value = false;
  currentDetail.value = null;
  selectedProjectId.value = '';
  transferDataSource.value = [];
  transferTargetKeys.value = [];
  initialTrackingJson.value = '[]';
  preparedTrackingLinks.value = [];
  shouldSendTrackingLinks.value = false;
}
</script>

<template>
  <Drawer :title="title" class="w-[1120px]">
    <GroupedFormShell :groups="formGroups">
      <Form>
        <template #enabledEvents>
          <div class="w-full">
            <Transfer
              v-model:target-keys="transferTargetKeys"
              :data-source="transferDataSource"
              :render="(item: TransferItem) => item.title || ''"
              :titles="[
                $t('attribution.sdkConfig.available'),
                $t('attribution.sdkConfig.selected'),
              ]"
              class="w-full"
              show-search
            />
            <div class="mt-1 text-xs text-muted-foreground">
              {{ $t('attribution.sdkConfig.atLeastOneEvent') }}
            </div>
            <div
              v-if="selectedProjectId && !eventsLoading && !transferDataSource.length"
              class="mt-2 flex items-center gap-2 text-xs text-muted-foreground"
            >
              <span>{{ $t('attribution.template.emptyHint') }}</span>
              <Button
                size="small"
                :loading="eventsInitializing"
                @click="handleInitTemplate"
              >
                {{ $t('attribution.template.init') }}
              </Button>
            </div>
          </div>
        </template>

        <template #credentials>
          <div v-if="isUpdate && currentDetail" class="space-y-2 text-sm">
            <div class="flex items-center gap-2">
              <span class="text-muted-foreground">
                {{ $t('attribution.sdkConfig.sdkKey') }}
              </span>
              <span class="font-mono">{{ currentDetail.sdkKey || '—' }}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-muted-foreground">
                {{ $t('attribution.sdkConfig.appSecret') }}
              </span>
              <span>
                {{
                  currentDetail.appSecretConfigured
                    ? $t('attribution.sdkConfig.configured')
                    : $t('attribution.sdkConfig.notConfigured')
                }}
              </span>
              <span class="text-xs text-muted-foreground">
                {{ currentDetail.appSecretUpdatedAt || '—' }}
              </span>
            </div>
          </div>
          <div v-else class="text-sm text-muted-foreground">
            保存后由系统生成 SDK Key 与服务端密钥。
          </div>
        </template>
      </Form>
    </GroupedFormShell>
  </Drawer>
</template>

<style scoped>
:deep(#sdk-tracking .border-dashed) {
  width: 180px;
}
</style>
