<script lang="ts" setup name="CreatePropertyTemplate">
import type { CreateEventAttributeTemplateRequest } from '#/api/models/attribution';

import { computed } from 'vue';

import { useAccess } from '@vben/access';
import { useVbenDrawer } from '@vben/common-ui';
import { $t } from '@vben/locales';

import { useVbenForm } from '#/adapter/form';
import { eventAttributeApi } from '#/api/core/attribution';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  extractGroupNav,
} from '#/views/marketing/creation/components/form_layout/schema';

import {
  ATTRIBUTE_CATEGORY_OPTIONS,
  ATTRIBUTE_TYPE_OPTIONS,
} from '../properties/enums';

const emit = defineEmits(['pageReload']);

const { hasAccessByRoles } = useAccess();
const isSuperAdmin = computed(() => hasAccessByRoles(['1']));

const formSchema = [
  defineFormGroup('template-property-basic', '基础信息', [
    {
      component: 'Input',
      componentProps: { placeholder: $t('common.input') },
      fieldName: 'name',
      rules: 'required',
      label: $t('attribution.properties.name'),
    },
    {
      component: 'Input',
      componentProps: { placeholder: $t('common.input') },
      fieldName: 'displayName',
      rules: 'required',
      label: $t('attribution.properties.displayName'),
    },
    {
      component: 'Select',
      componentProps: {
        options: ATTRIBUTE_TYPE_OPTIONS,
        placeholder: $t('common.choice'),
      },
      fieldName: 'type',
      rules: 'required',
      label: $t('attribution.properties.type'),
    },
    {
      component: 'Select',
      componentProps: {
        options: ATTRIBUTE_CATEGORY_OPTIONS,
        placeholder: $t('common.choice'),
      },
      fieldName: 'category',
      rules: 'required',
      label: $t('attribution.properties.category'),
    },
  ]),
  defineFormGroup('template-property-validate', '校验与默认值', [
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: false,
      fieldName: 'isRequired',
      label: $t('attribution.properties.isRequired'),
    },
    {
      component: 'Input',
      componentProps: { placeholder: $t('common.input') },
      fieldName: 'defaultValue',
      label: $t('attribution.properties.defaultValue'),
    },
    {
      component: 'Input',
      componentProps: { placeholder: $t('common.input') },
      fieldName: 'validationRegex',
      label: $t('attribution.properties.validationRegex'),
    },
  ]),
  defineFormGroup('template-property-advanced', '高级设置', [
    {
      component: 'Switch',
      componentProps: { class: 'w-auto' },
      defaultValue: false,
      fieldName: 'isSystem',
      label: $t('attribution.properties.isSystem'),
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
    const payload: CreateEventAttributeTemplateRequest = {
      name: String(formVal.name || '').trim(),
      displayName: String(formVal.displayName || '').trim(),
      type: formVal.type,
      category: formVal.category,
      isRequired: Boolean(formVal.isRequired),
      defaultValue: formVal.defaultValue || '',
      validationRegex: formVal.validationRegex || '',
    };
    if (isSuperAdmin.value) {
      payload.isSystem = Boolean(formVal.isSystem);
    }
    await eventAttributeApi.fetchCreateTemplateProperty(payload);
  },
  schema: formSchema,
});

const [Drawer, drawerApi] = useVbenDrawer({
  closeOnPressEscape: true,
  async onCancel() {
    await formApi.resetForm();
    await drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) return;
    await formApi.submitForm();
    emit('pageReload');
    await formApi.resetForm();
    await drawerApi.close();
  },
  async onOpenChange(isOpen: boolean) {
    if (isOpen) {
      await formApi.resetForm();
    }
  },
});
</script>

<template>
  <Drawer :title="$t('common.create')" class="w-[760px]">
    <GroupedFormShell :groups="formGroups">
      <Form />
    </GroupedFormShell>
  </Drawer>
</template>
