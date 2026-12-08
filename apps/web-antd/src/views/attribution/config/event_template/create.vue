<script lang="ts" setup name="CreateEventTemplate">
import type { TransferItem } from 'ant-design-vue/es/transfer';

import type {
  CreateEventTemplateRequest,
  EventAttributeItem,
} from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useAccess } from '@vben/access';
import { useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { message, Transfer } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import { eventAttributeApi, eventConfigApi } from '#/api/core/attribution';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  extractGroupNav,
} from '#/views/marketing/creation/components/form_layout/schema';

import { EVENT_CATEGORY_OPTIONS, EVENT_TYPE_OPTIONS } from '../event/enums';

const emit = defineEmits(['pageReload']);

const { hasAccessByRoles } = useAccess();
const isSuperAdmin = computed(() => hasAccessByRoles(['1']));

const transferDataSource = ref<TransferItem[]>([]);
const transferTargetKeys = ref<string[]>([]);

async function loadAttributes() {
  const res = await eventAttributeApi.fetchTemplatePropertyOptions();
  transferDataSource.value = (res || []).map((item: EventAttributeItem) => ({
    key: String(item.id),
    title: item.displayName || item.name,
    description: `${item.type} | ${item.category}`,
  }));
}

const formSchema = [
  defineFormGroup('template-event-basic', '基础信息', [
    {
      component: 'Input',
      componentProps: { placeholder: $t('common.input') },
      fieldName: 'eventName',
      rules: 'required',
      label: $t('attribution.eventConfig.eventName'),
    },
    {
      component: 'Input',
      componentProps: { placeholder: $t('common.input') },
      fieldName: 'eventDisplayName',
      rules: 'required',
      label: $t('attribution.eventConfig.eventDisplayName'),
    },
    {
      component: 'Select',
      componentProps: {
        options: EVENT_TYPE_OPTIONS,
        placeholder: $t('common.choice'),
      },
      fieldName: 'eventType',
      rules: 'required',
      label: $t('attribution.eventConfig.eventType'),
    },
    {
      component: 'Select',
      componentProps: {
        options: EVENT_CATEGORY_OPTIONS,
        placeholder: $t('common.choice'),
      },
      defaultValue: 'CUSTOM',
      fieldName: 'eventCategory',
      rules: 'required',
      label: $t('attribution.eventConfig.eventCategory'),
    },
  ]),
  defineFormGroup('template-event-value', '事件值与计数', [
    {
      component: 'Input',
      componentProps: { placeholder: 'NONE' },
      defaultValue: 'NONE',
      fieldName: 'eventValueType',
      label: $t('attribution.eventConfig.eventValueType'),
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: false,
      fieldName: 'eventValueRequired',
      label: $t('attribution.eventConfig.eventValueRequired'),
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: false,
      fieldName: 'eventCountEnabled',
      label: $t('attribution.eventConfig.eventCountEnabled'),
    },
  ]),
  defineFormGroup('template-event-attribution', '归因与回传', [
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: true,
      fieldName: 'isAttributionEvent',
      label: $t('attribution.eventConfig.isAttributionEvent'),
    },
    {
      component: 'InputNumber',
      componentProps: { min: 0, placeholder: $t('common.input') },
      fieldName: 'attributionWindowOverride',
      label: $t('attribution.eventConfig.attributionWindowOverride'),
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: false,
      fieldName: 'isCallbackEvent',
      label: $t('attribution.eventConfig.isCallbackEvent'),
    },
    {
      component: 'Input',
      componentProps: { placeholder: $t('common.input') },
      fieldName: 'callbackEventType',
      label: $t('attribution.eventConfig.callbackEventType'),
      dependencies: {
        required: (values: Record<string, any>) =>
          Boolean(values.isCallbackEvent),
        show: (values: Record<string, any>) => Boolean(values.isCallbackEvent),
        triggerFields: ['isCallbackEvent'],
      },
    },
    {
      component: 'InputNumber',
      componentProps: { min: 0, placeholder: $t('common.input') },
      fieldName: 'callbackPriority',
      label: $t('attribution.eventConfig.callbackPriority'),
    },
  ]),
  defineFormGroup('template-event-attributes', '关联属性', [
    {
      component: 'Slot',
      fieldName: 'attributeTransfer',
      formItemClass: 'form-item-wide col-span-12',
      hideLabel: true,
    },
  ]),
  defineFormGroup('template-event-other', '其他设置', [
    {
      component: 'InputNumber',
      componentProps: { min: 0, placeholder: $t('common.input') },
      defaultValue: 0,
      fieldName: 'sortOrder',
      label: $t('attribution.eventConfig.sortOrder'),
    },
    {
      component: 'Textarea',
      componentProps: { placeholder: $t('common.input') },
      fieldName: 'description',
      label: $t('attribution.eventConfig.description'),
    },
  ]),
  defineFormGroup('template-event-advanced', '高级设置', [
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: false,
      fieldName: 'isSystem',
      label: $t('attribution.eventConfig.isSystem'),
      dependencies: {
        show: () => isSuperAdmin.value,
        triggerFields: ['*'],
      },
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
    if (formVal.isCallbackEvent && !formVal.callbackEventType) {
      message.warning($t('attribution.eventConfig.callbackEventTypeRequired'));
      return;
    }
    const payload: CreateEventTemplateRequest = {
      eventName: String(formVal.eventName || '').trim(),
      eventDisplayName: String(formVal.eventDisplayName || '').trim(),
      eventType: formVal.eventType,
      eventCategory: formVal.eventCategory,
      eventValueType: formVal.eventValueType,
      eventValueRequired: Boolean(formVal.eventValueRequired),
      eventCountEnabled: Boolean(formVal.eventCountEnabled),
      isCallbackEvent: Boolean(formVal.isCallbackEvent),
      callbackEventType: formVal.callbackEventType,
      callbackPriority: formVal.callbackPriority,
      isAttributionEvent: Boolean(formVal.isAttributionEvent),
      attributionWindowOverride:
        formVal.attributionWindowOverride === undefined ||
        formVal.attributionWindowOverride === null
          ? null
          : Number(formVal.attributionWindowOverride),
      attributeIds: transferTargetKeys.value.map(String),
      description: formVal.description || '',
      sortOrder: Number(formVal.sortOrder || 0),
    };
    if (isSuperAdmin.value) {
      payload.isSystem = Boolean(formVal.isSystem);
    }
    await eventConfigApi.fetchCreateTemplateEvent(payload);
  },
  schema: formSchema,
});

const [Drawer, drawerApi] = useVbenDrawer({
  closeOnPressEscape: true,
  async onCancel() {
    await formApi.resetForm();
    transferTargetKeys.value = [];
    await drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) return;
    await formApi.submitForm();
    emit('pageReload');
    transferTargetKeys.value = [];
    await formApi.resetForm();
    await drawerApi.close();
  },
  async onOpenChange(isOpen: boolean) {
    if (isOpen) {
      transferTargetKeys.value = [];
      await formApi.resetForm();
      await loadAttributes();
    }
  },
});
</script>

<template>
  <Drawer :title="$t('common.create')" class="w-[880px]">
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
          />
        </template>
      </Form>
    </GroupedFormShell>
  </Drawer>
</template>
