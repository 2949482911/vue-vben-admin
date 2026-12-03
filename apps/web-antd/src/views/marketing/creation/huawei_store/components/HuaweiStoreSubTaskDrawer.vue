<script setup lang="ts">
import type {HuaWeiStoreAdgroupData} from "#/views/marketing/creation/huawei_store/huawei_store";

import { computed } from 'vue';

import {useVbenDrawer} from '@vben/common-ui';

import {useVbenForm} from '#/adapter/form';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import { extractGroupNav, prepareGroupedSchema } from '#/views/marketing/creation/components/form_layout/schema';

const {formFields} = defineProps({
  formFields: {
    type: Array,
    default: () => []
  }
});

const groupedSchema = computed(() =>
  prepareGroupedSchema(formFields as any[], '基础信息'),
);
const formGroups = computed(() => extractGroupNav(groupedSchema.value));

const [Drawer, drawerApi] = useVbenDrawer({
  class: "w-[70%]",
  closeOnClickModal: false,
  closeOnPressEscape: true,
  onOpenChange: async (isOpen: boolean) => {
    if (isOpen) {
      const adgroup = drawerApi.getData() as HuaWeiStoreAdgroupData;
      formApi.setState({
        schema: groupedSchema.value,
      })
      await formApi.setValues(adgroup);
    }
  },
  onConfirm: async () => {
    const isValidate = await formApi.validate();
    if (!isValidate.valid) return;
    const currentValues = await formApi.getValues();
    drawerApi.setData(currentValues);
    await drawerApi.close();
  },
  onClosed() {
    formApi.resetForm();
    drawerApi.close();
  },
  onCancel() {
    formApi.resetForm();
    drawerApi.close();
  }
});


const [Form, formApi] = useVbenForm({
  showDefaultActions: false,
  commonConfig: {
    // 所有表单项
    componentProps: {
      class: 'w-[300px]',
    },
  },
});

</script>

<template>
  <div>
    <Drawer title="子任务">
      <GroupedFormShell :groups="formGroups">
        <Form />
      </GroupedFormShell>
    </Drawer>
  </div>
</template>

<style scoped lang="scss">

</style>
