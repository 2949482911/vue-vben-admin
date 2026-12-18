<script setup lang="ts" name="CreateAttributionConfig">
import type {
  CreateAttributionConfigRequest,
  UpdateAttributionConfigRequest,
} from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { message } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import { attributionConfigApi } from '#/api/core/attribution';
import { trimStringEdges } from '#/views/attribution/utils/form';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  extractGroupNav,
} from '#/views/marketing/creation/components/form_layout/schema';

import { ATTRIBUTION_MODEL_OPTIONS } from './enums';

const emit = defineEmits(['pageReload']);

const isUpdate = ref(false);
const preparedIdMatchPriority = ref<Record<string, any>>({});

const title = computed(() =>
  isUpdate.value ? `${$t('common.edit')}` : `${$t('common.create')}`,
);

const formSchema = [
  {
    component: 'Input',
    fieldName: 'id',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  defineFormGroup('attribution-basic', '基础信息', [
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'name',
      rules: 'required',
      label: `${$t('attribution.attributionConfig.name')}`,
    },
    {
      component: 'Select',
      componentProps: {
        placeholder: `${$t('common.choice')}`,
        options: ATTRIBUTION_MODEL_OPTIONS,
      },
      fieldName: 'attributionModel',
      rules: 'required',
      label: `${$t('attribution.attributionConfig.attributionModel')}`,
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      fieldName: 'isDefault',
      label: `${$t('attribution.attributionConfig.isDefault')}`,
    },
  ]),
  defineFormGroup('attribution-window', '回溯与回传窗口', [
    {
      component: 'InputNumber',
      componentProps: { placeholder: `${$t('common.input')}`, min: 0 },
      fieldName: 'clickLookbackWindow',
      label: `${$t('attribution.attributionConfig.clickLookbackWindow')}`,
      defaultValue: 30,
    },
    {
      component: 'InputNumber',
      componentProps: { placeholder: `${$t('common.input')}`, min: 0 },
      fieldName: 'exposureLookbackWindow',
      label: `${$t('attribution.attributionConfig.exposureLookbackWindow')}`,
      defaultValue: 30,
    },
    {
      component: 'InputNumber',
      componentProps: { placeholder: `${$t('common.input')}`, min: 0 },
      fieldName: 'ipLookbackWindow',
      label: `${$t('attribution.attributionConfig.ipLookbackWindow')}`,
      defaultValue: 30,
    },
    {
      component: 'InputNumber',
      componentProps: { placeholder: `${$t('common.input')}`, min: 0 },
      fieldName: 'callbackWindow',
      label: `${$t('attribution.attributionConfig.callbackWindow')}`,
      defaultValue: 30,
    },
  ]),
  defineFormGroup('attribution-replay', '再归因与迟到窗口', [
    {
      component: 'InputNumber',
      componentProps: { placeholder: `${$t('common.input')}`, min: 0 },
      fieldName: 'lateWindowDays',
      label: '迟到窗口天数',
      defaultValue: 7,
    },
    {
      component: 'InputNumber',
      componentProps: { placeholder: `${$t('common.input')}`, min: 0 },
      fieldName: 'replayWindowDays',
      label: '重算窗口天数',
      defaultValue: 7,
    },
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      fieldName: 'autoReplayEnabled',
      label: '自动再归因',
      defaultValue: false,
    },
    {
      component: 'Select',
      componentProps: {
        mode: 'multiple',
        placeholder: '选择触发场景',
        options: [
          { label: '配置变更', value: 'CONFIG_CHANGE' },
          { label: '模型变更', value: 'MODEL_CHANGE' },
          { label: '迟到点击', value: 'LATE_CLICK' },
        ],
      },
      fieldName: 'autoReplayTriggers',
      label: '触发场景',
      defaultValue: ['CONFIG_CHANGE', 'MODEL_CHANGE'],
    },
  ]),
  defineFormGroup('attribution-match', '匹配与说明', [
    {
      component: 'Textarea',
      componentProps: {
        placeholder: $t('attribution.attributionConfig.idMatchPriorityHint'),
        rows: 4,
      },
      defaultValue: '{}',
      fieldName: 'idMatchPriority',
      label: `${$t('attribution.attributionConfig.idMatchPriority')}`,
    },
    {
      component: 'Textarea',
      componentProps: { placeholder: `${$t('common.input')}`, rows: 3 },
      fieldName: 'description',
      label: `${$t('attribution.attributionConfig.description')}`,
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
    const formVal = trimStringEdges(values as Record<string, any>);
    formVal.autoReplayEnabled = Boolean(formVal.autoReplayEnabled);
    formVal.autoReplayTriggers = Array.isArray(formVal.autoReplayTriggers)
      ? formVal.autoReplayTriggers
      : ['CONFIG_CHANGE', 'MODEL_CHANGE'];
    formVal.lateWindowDays = formVal.lateWindowDays ?? 7;
    formVal.replayWindowDays = formVal.replayWindowDays ?? 7;
    formVal.idMatchPriority = preparedIdMatchPriority.value;
    const params = formVal as
      | CreateAttributionConfigRequest
      | UpdateAttributionConfigRequest;

    await (isUpdate.value
      ? attributionConfigApi.fetchUpdateAttributionConfigRequest(
          params as UpdateAttributionConfigRequest,
        )
      : attributionConfigApi.fetchCreateAttributionConfigRequest(params));
  },
  schema: formSchema,
});

function parseIdMatchPriority(raw: unknown): Record<string, any> {
  if (raw === null || raw === undefined || raw === '') return {};
  if (typeof raw === 'object') return raw as Record<string, any>;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, any>;
      }
    } catch {
      // fall through to unified error
    }
  }
  throw new Error($t('attribution.attributionConfig.idMatchPriorityInvalid'));
}

const [Drawer, drawerApi] = useVbenDrawer<UpdateAttributionConfigRequest>({
  closeOnPressEscape: true,
  async onCancel() {
    await formApi.resetForm();
    isUpdate.value = false;
    await drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) return;

    const values = (await formApi.getValues()) as Record<string, any>;
    try {
      preparedIdMatchPriority.value = parseIdMatchPriority(
        values.idMatchPriority,
      );
    } catch (error) {
      message.error((error as Error).message);
      return;
    }

    await formApi.submitForm();
    isUpdate.value = false;
    emit('pageReload');
    await formApi.resetForm();
    await drawerApi.close();
  },
  onOpenChange(isOpen: boolean) {
    if (isOpen) {
      const data = drawerApi.getData();
      if (data?.id) {
        isUpdate.value = true;
        preparedIdMatchPriority.value =
          (data.idMatchPriority as Record<string, any>) || {};
        formApi.setValues({
          ...data,
          autoReplayEnabled: data.autoReplayEnabled ?? false,
          autoReplayTriggers: data.autoReplayTriggers?.length
            ? data.autoReplayTriggers
            : ['CONFIG_CHANGE', 'MODEL_CHANGE'],
          idMatchPriority: JSON.stringify(data.idMatchPriority || {}, null, 2),
          lateWindowDays: data.lateWindowDays ?? 7,
          replayWindowDays: data.replayWindowDays ?? 7,
        });
      } else {
        isUpdate.value = false;
        preparedIdMatchPriority.value = {};
        formApi.resetForm();
      }
    } else {
      isUpdate.value = false;
      preparedIdMatchPriority.value = {};
    }
  },
});
</script>

<template>
  <Drawer :title="title" class="w-[760px]">
    <GroupedFormShell :groups="formGroups">
      <Form />
    </GroupedFormShell>
  </Drawer>
</template>
