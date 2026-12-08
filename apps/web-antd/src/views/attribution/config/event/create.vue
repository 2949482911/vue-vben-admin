<script setup lang="ts" name="CreateEvent">
import type {
  TransferDirection,
  TransferItem,
} from 'ant-design-vue/es/transfer';

import type {
  CreateEventConfigRequest,
  EventAttributeItem,
  EventConfigItem,
  UpdateEventConfigRequest,
} from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useAccess } from '@vben/access';
import { useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { message, Transfer } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import { eventAttributeApi, eventConfigApi } from '#/api/core/attribution';
import { trimStringEdges } from '#/views/attribution/utils/form';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  extractGroupNav,
} from '#/views/marketing/creation/components/form_layout/schema';

import { EVENT_CATEGORY_OPTIONS, EVENT_TYPE_OPTIONS } from './enums';

const emit = defineEmits(['pageReload']);

const { hasAccessByRoles } = useAccess();

const isUpdate = ref(false);
const currentVersion = ref(0);
const currentLatest = ref(true);
const currentSourceType = ref('');
const currentTemplateVersion = ref<null | number>(null);
const eventNameLocked = ref(false);

const title = computed(() =>
  isUpdate.value ? `${$t('common.edit')}` : `${$t('common.create')}`,
);

const transferDataSource = ref<TransferItem[]>([]);
const transferTargetKeys = ref<string[]>([]);

async function loadAttributes(projectId: string) {
  if (!projectId) {
    transferDataSource.value = [];
    return;
  }
  // 该接口实际返回分页结构 { items, total }（类型声明成数组，与实现不符），按真实结构取值
  const { items } = (await eventAttributeApi.fetchAttributeList({
    category: '',
    displayName: '',
    name: '',
    type: '',
    page: 1,
    pageSize: 9999,
    projectId,
  })) as unknown as { items: EventAttributeItem[] };
  transferDataSource.value = (items || []).map((item: EventAttributeItem) => ({
    key: item.id,
    title: item.displayName || item.name,
    description: `${item.type} | ${item.category}`,
  }));
}

function onTransferChange(
  _targetKeys: string[],
  _direction: TransferDirection,
  _moveKeys: string[],
) {
  transferTargetKeys.value = _targetKeys;
}

const formSchema = [
  {
    component: 'Input',
    fieldName: 'id',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  {
    component: 'Input',
    fieldName: 'projectId',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  defineFormGroup('event-basic', '基础信息', [
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'eventName',
      rules: 'required',
      label: `${$t('attribution.eventConfig.eventName')}`,
      dependencies: {
        disabled: () => eventNameLocked.value,
        triggerFields: ['*'],
      },
    },
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'eventDisplayName',
      rules: 'required',
      label: `${$t('attribution.eventConfig.eventDisplayName')}`,
    },
    {
      component: 'Select',
      componentProps: {
        placeholder: `${$t('common.choice')}`,
        options: EVENT_TYPE_OPTIONS,
      },
      fieldName: 'eventType',
      rules: 'required',
      label: `${$t('attribution.eventConfig.eventType')}`,
    },
    {
      component: 'Select',
      componentProps: {
        placeholder: `${$t('common.choice')}`,
        options: EVENT_CATEGORY_OPTIONS,
      },
      fieldName: 'eventCategory',
      rules: 'required',
      label: `${$t('attribution.eventConfig.eventCategory')}`,
    },
  ]),
  defineFormGroup('event-value', '事件值与计数', [
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'eventValueType',
      label: `${$t('attribution.eventConfig.eventValueType')}`,
      dependencies: {
        show: () => hasAccessByRoles(['1']),
        triggerFields: ['*'],
      },
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      fieldName: 'eventValueRequired',
      label: `${$t('attribution.eventConfig.eventValueRequired')}`,
      dependencies: {
        show: () => hasAccessByRoles(['1']),
        triggerFields: ['*'],
      },
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      fieldName: 'eventCountEnabled',
      label: `${$t('attribution.eventConfig.eventCountEnabled')}`,
    },
  ]),
  defineFormGroup('event-attribution', '归因与回传', [
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      fieldName: 'isAttributionEvent',
      label: `${$t('attribution.eventConfig.isAttributionEvent')}`,
    },
    {
      component: 'InputNumber',
      componentProps: { placeholder: `${$t('common.input')}`, min: 0 },
      fieldName: 'attributionWindowOverride',
      label: `${$t('attribution.eventConfig.attributionWindowOverride')}`,
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      fieldName: 'isCallbackEvent',
      label: `${$t('attribution.eventConfig.isCallbackEvent')}`,
    },
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'callbackEventType',
      label: `${$t('attribution.eventConfig.callbackEventType')}`,
      dependencies: {
        show: (values: Record<string, any>) => Boolean(values.isCallbackEvent),
        required: (values: Record<string, any>) =>
          Boolean(values.isCallbackEvent),
        triggerFields: ['isCallbackEvent'],
      },
    },
    {
      component: 'InputNumber',
      componentProps: { placeholder: `${$t('common.input')}`, min: 0 },
      fieldName: 'callbackPriority',
      label: `${$t('attribution.eventConfig.callbackPriority')}`,
    },
  ]),
  defineFormGroup('event-attributes', '关联属性', [
    {
      component: 'Slot',
      fieldName: 'attributeTransfer',
      hideLabel: true,
      formItemClass: 'form-item-wide col-span-12',
    },
  ]),
  defineFormGroup('event-other', '其他设置', [
    {
      component: 'Textarea',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'description',
      label: `${$t('attribution.eventConfig.description')}`,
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
    delete formVal.version;
    delete formVal.boundStrategyCount;
    delete formVal.boundStrategyNames;
    formVal.projectId = String(formVal.projectId || '');
    // 事件/属性配置页只创建项目自定义项，系统内置项统一由模板创建
    delete formVal.isSystem;
    formVal.attributeIds = transferTargetKeys.value.map(String).filter(Boolean);
    const params = trimStringEdges(formVal) as
      | CreateEventConfigRequest
      | UpdateEventConfigRequest;
    await (isUpdate.value
      ? eventConfigApi.fetchUpdateEventConfigRequest(
          params as UpdateEventConfigRequest,
        )
      : eventConfigApi.fetchCreateEventConfigRequest(params));
  },
  schema: formSchema,
});

const [Drawer, drawerApi] = useVbenDrawer<EventConfigItem>({
  closeOnPressEscape: true,
  async onCancel() {
    await formApi.resetForm();
    transferTargetKeys.value = [];
    isUpdate.value = false;
    currentVersion.value = 0;
    eventNameLocked.value = false;
    await drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) return;

    const values = (await formApi.getValues()) as Record<string, any>;
    if (values.isCallbackEvent && !values.callbackEventType) {
      message.warning($t('attribution.eventConfig.callbackEventTypeRequired'));
      return;
    }

    await formApi.submitForm();
    transferTargetKeys.value = [];
    isUpdate.value = false;
    currentVersion.value = 0;
    eventNameLocked.value = false;
    emit('pageReload');
    await formApi.resetForm();
    await drawerApi.close();
  },
  async onOpenChange(isOpen: boolean) {
    if (isOpen) {
      const data = drawerApi.getData();
      await loadAttributes(String(data?.projectId || ''));
      if (data?.id) {
        isUpdate.value = true;
        currentVersion.value = data.version || 1;
        currentLatest.value = data.latest !== false;
        currentSourceType.value = data.sourceType || '';
        currentTemplateVersion.value = data.templateVersion ?? null;
        eventNameLocked.value = data.status === 1;
        await formApi.setValues({
          ...data,
          id: String(data.id),
          projectId: String(data.projectId || ''),
          attributeIds: (data.attributeIds || []).map(String),
        });
        transferTargetKeys.value = (data.attributeIds || []).map(String);
      } else {
        isUpdate.value = false;
        currentVersion.value = 0;
        currentLatest.value = true;
        currentSourceType.value = '';
        currentTemplateVersion.value = null;
        eventNameLocked.value = false;
        transferTargetKeys.value = [];
        await formApi.resetForm();
        await formApi.setValues({
          projectId: String(data?.projectId || ''),
        });
      }
    } else {
      isUpdate.value = false;
      currentVersion.value = 0;
      currentLatest.value = true;
      currentSourceType.value = '';
      currentTemplateVersion.value = null;
      eventNameLocked.value = false;
    }
  },
});
</script>

<template>
  <Drawer :title="title" class="w-[820px]">
    <div v-if="isUpdate" class="mb-3 text-xs text-gray-500">
      {{ $t('attribution.eventConfig.currentVersion') }}: v{{ currentVersion }}
      <span v-if="eventNameLocked" class="ml-2">
        {{ $t('attribution.eventConfig.eventNameLocked') }}
      </span>
      <span v-if="currentSourceType === 'SYSTEM'" class="ml-2">
        · {{ $t('attribution.template.sourceSystem') }}
        {{ $t('attribution.template.version') }}
        {{ currentTemplateVersion ?? '—' }}
        ·
        {{
          currentLatest
            ? $t('attribution.template.latest')
            : $t('attribution.template.outdated')
        }}
      </span>
    </div>
    <GroupedFormShell :groups="formGroups">
      <Form>
        <template #attributeTransfer>
          <Transfer
            v-model:target-keys="transferTargetKeys"
            :data-source="transferDataSource"
            :render="(item: TransferItem) => item.title || ''"
            :titles="['可选属性', '已选属性']"
            class="w-full"
            show-search
            @change="onTransferChange"
          />
        </template>
      </Form>
    </GroupedFormShell>
  </Drawer>
</template>
