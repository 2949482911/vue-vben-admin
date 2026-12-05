<script setup lang="ts" name="CreateAttribute">
import type {
  CreateEventAttributeRequest,
  UpdateEventAttributeRequest,
} from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { useVbenForm } from '#/adapter/form';
import { eventAttributeApi } from '#/api/core/attribution';
import { trimStringEdges } from '#/views/attribution/utils/form';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  extractGroupNav,
} from '#/views/marketing/creation/components/form_layout/schema';

import { ATTRIBUTE_CATEGORY_OPTIONS, ATTRIBUTE_TYPE_OPTIONS } from './enums';

const emit = defineEmits(['pageReload']);

const isUpdate = ref(false);

const title = computed(() =>
  isUpdate.value ? `${$t('common.edit')}` : `${$t('common.create')}`,
);

const formSchema = [
  {
    component: 'Input',
    fieldName: 'id',
    dependencies: { show: false, triggerFields: ['*'] },
  },
  defineFormGroup('attribute-basic', '基础信息', [
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'name',
      rules: 'required',
      label: `${$t('attribution.properties.name')}`,
    },
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'displayName',
      rules: 'required',
      label: `${$t('attribution.properties.displayName')}`,
    },
    {
      component: 'Select',
      componentProps: {
        placeholder: `${$t('common.choice')}`,
        options: ATTRIBUTE_TYPE_OPTIONS,
      },
      fieldName: 'type',
      rules: 'required',
      label: `${$t('attribution.properties.type')}`,
    },
    {
      component: 'Select',
      componentProps: {
        placeholder: `${$t('common.choice')}`,
        options: ATTRIBUTE_CATEGORY_OPTIONS,
      },
      fieldName: 'category',
      rules: 'required',
      label: `${$t('attribution.properties.category')}`,
    },
  ]),
  defineFormGroup('attribute-validate', '校验与默认值', [
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      fieldName: 'isRequired',
      label: `${$t('attribution.properties.isRequired')}`,
    },
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'defaultValue',
      label: `${$t('attribution.properties.defaultValue')}`,
    },
    {
      component: 'Input',
      componentProps: { placeholder: `${$t('common.input')}` },
      fieldName: 'validationRegex',
      label: `${$t('attribution.properties.validationRegex')}`,
    },
  ]),
  defineFormGroup('attribute-advanced', '高级设置', [
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      fieldName: 'isSystem',
      label: `${$t('attribution.properties.isSystem')}`,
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
    const params = trimStringEdges(values as Record<string, any>) as
      | CreateEventAttributeRequest
      | UpdateEventAttributeRequest;

    await (isUpdate.value
      ? eventAttributeApi.fetchUpdateEventAttributeRequest(
          params as UpdateEventAttributeRequest,
        )
      : eventAttributeApi.fetchCreateEventAttributeRequest(params));
  },
  schema: formSchema,
});

const [Drawer, drawerApi] = useVbenDrawer<UpdateEventAttributeRequest>({
  closeOnPressEscape: true,
  async onCancel() {
    await formApi.resetForm();
    isUpdate.value = false;
    await drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) return;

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
        formApi.setValues(data);
      } else {
        isUpdate.value = false;
        formApi.resetForm();
      }
    } else {
      isUpdate.value = false;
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
