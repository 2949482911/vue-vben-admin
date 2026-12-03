<script setup lang="ts" name="VivoCampaignDrawer">
import type { VivoCampaignData } from "#/views/marketing/creation/vivo/vivo";

import { computed } from 'vue';

import { useVbenDrawer } from "@vben/common-ui";

import { useVbenForm } from "#/adapter/form";
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import { extractGroupNav, prepareGroupedSchema } from '#/views/marketing/creation/components/form_layout/schema';

const { formFields } = defineProps({
  formFields: {
    type: Array,
    default: () => []
  }
});

const [Form, formApi] = useVbenForm({
  showDefaultActions: false,
  commonConfig: {
    // 所有表单项
    labelClass: 'w-[200px]',
    // formItemClass: 'w-[600px]',
    componentProps: {
      class: "w-[300px]"
    }
  },
});

const groupedSchema = computed(() =>
  prepareGroupedSchema(formFields as any[], '基础信息'),
);
const formGroups = computed(() => extractGroupNav(groupedSchema.value));

const [Drawer, drawerApi] = useVbenDrawer<
  VivoCampaignData & { _isConfirmed?: boolean; _adTypeChanged?: boolean }
>({
  closeOnClickModal: false,
  closeOnPressEscape: true,
  class: "w-[70%]",
  onOpenChange: async (isOpen: boolean) => {
    if (isOpen) {
      const campaign = drawerApi.getData();
      formApi.setState({
        schema: groupedSchema.value
      });

      // 回显表单数据
      await formApi.setValues(campaign || {});
    }
  },
  onConfirm: async () => {
    const isValidate = await formApi.validate();
    if (!isValidate.valid) return;
    const currentValues = await formApi.getValues();

    // 检查推广目标是否改变
    const oldData = drawerApi.getData();
    const adTypeChanged = oldData && oldData.adType !== currentValues.adType;

    const campaignData = {
      ...(currentValues as VivoCampaignData),
      _isConfirmed: true,
      _adTypeChanged: adTypeChanged
    };

    drawerApi.setData(campaignData);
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

</script>

<template>
  <div>
    <Drawer title="编辑计划信息">
      <GroupedFormShell :groups="formGroups">
        <Form />
      </GroupedFormShell>
    </Drawer>
  </div>
</template>

<style scoped lang="scss">
.switch-item {
  width: auto !important;
  flex: none !important;
  :deep(.ant-form-item-control-input) {
    width: auto !important;
    max-width: 60px !important;
  }
}
</style>
