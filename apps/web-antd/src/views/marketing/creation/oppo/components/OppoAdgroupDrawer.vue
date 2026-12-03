<script setup lang="ts" name="OppoAdgroupDrawer">
import type { OppoAdgroupData } from '#/views/marketing/creation/oppo/Oppo.types';

import {computed, nextTick} from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { useVbenForm } from '#/adapter/form';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import { extractGroupNav, prepareGroupedSchema } from '#/views/marketing/creation/components/form_layout/schema';

const { formFields } = defineProps({
  formFields: {
    type: Array,
    default: () => [],
  },
});

const [Form, formApi] = useVbenForm({
  showDefaultActions: false,
  commonConfig: {
    componentProps: {
      class: 'w-full',
    },
  },
});

const groupedSchema = computed(() =>
  prepareGroupedSchema(formFields as any[], '基础信息'),
);
const formGroups = computed(() => extractGroupNav(groupedSchema.value));

const [Drawer, drawerApi] = useVbenDrawer({
  closeOnClickModal: false,
  class: 'w-[70%]',
  closeOnPressEscape: true,
  onOpenChange: async (isOpen: boolean) => {
    if (isOpen) {
      const adgroup = drawerApi.getData() as OppoAdgroupData;
      formApi.setState({ schema: groupedSchema.value });
      await nextTick();

      // adsDpaProductDTO 平铺
      const dpa = adgroup.adsDpaProductDTO || {};

      // marketingObjectiveDTO 平铺
      const mkt = adgroup.marketingObjectiveDTO || {};

      const flattenedData = {
        ...adgroup,

        // adsDpaProductDTO 平铺
        adsDpaProductDTO_dpaProductType: dpa.dpaProductType ?? 0,
        adsDpaProductDTO_dpaProductLibraryId: dpa.dpaProductLibraryId ?? 0,
        adsDpaProductDTO_dpaProductIdList: dpa.dpaProductIdList || [],

        // marketingObjectiveDTO 平铺
        marketingObjectiveDTO_dpaProductType: mkt.dpaProductType ?? 3,
        marketingObjectiveDTO_dpaProductLibraryId: mkt.dpaProductLibraryId || '',
        marketingObjectiveDTO_dpaProductIdList: mkt.dpaProductIdList || [],
      };

      await formApi.setValues(flattenedData);
    }
  },
  onConfirm: async () => {
    const isValidate = await formApi.validate();
    if (!isValidate.valid) return;
    const currentValues = await formApi.getValues();

    const adgroup = {
      ...currentValues,

      // adsDpaProductDTO 还原
      adsDpaProductDTO: {
        dpaProductType: currentValues.adsDpaProductDTO_dpaProductType ?? 0,
        dpaProductLibraryId: currentValues.adsDpaProductDTO_dpaProductLibraryId ?? 0,
        dpaProductIdList: currentValues.adsDpaProductDTO_dpaProductIdList || [],
      },

      // marketingObjectiveDTO 还原
      marketingObjectiveDTO: {
        dpaProductType: currentValues.marketingObjectiveDTO_dpaProductType ?? 3,
        dpaProductLibraryId: currentValues.marketingObjectiveDTO_dpaProductLibraryId || '',
        dpaProductIdList: currentValues.marketingObjectiveDTO_dpaProductIdList || [],
      },
    };

    drawerApi.setData(adgroup);
    await drawerApi.close();
  },
  onClosed() {
    formApi.resetForm();
    drawerApi.close();
  },
  onCancel() {
    formApi.resetForm();
    drawerApi.close();
  },
});


defineExpose({formApi})
</script>

<template>
  <div>
    <Drawer title="广告组配置">
      <GroupedFormShell :groups="formGroups">
        <Form />
      </GroupedFormShell>
    </Drawer>
  </div>
</template>
