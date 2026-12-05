<script lang="ts" setup>
import type {
  AdBytedanceConfig,
  AdOppoConfig,
  AdVivoConfig,
} from './audiencePackageType';

import { computed, ref } from 'vue';

import { useVbenDrawer, useVbenForm } from '@vben/common-ui';

import { message } from 'ant-design-vue';

import { advertiserApi, targetedPackageApi } from '#/api';
import { Platform } from '#/constants/enums';
import { trimObject } from '#/utils/trim';
import { useAccountLabelOptions } from '#/views/marketing/account/label/useAccountLabelOptions';
import GroupedFormShell from '#/views/marketing/creation/components/form_layout/GroupedFormShell.vue';
import {
  defineFormGroup,
  withSpan,
} from '#/views/marketing/creation/components/form_layout/schema';

import { AUDIENCE_PLATFORM_OPTIONS } from './audiencePackageType';
import BytedanceAudienceForm from './bytedance/bytedance_audienceForm.vue';
import HuaWeiStoreAudienceForm from './huaweistoreAudience/huawei_store_audienceForm.vue';
import Oppo_audienceForm from './oppoAudience/oppo_audienceForm.vue';
import TencentAudienceForm from './tencent/tencent_audienceForm.vue';
import Vivo_audienceForm from './vivoAudience/vivo_audienceForm.vue';
import VivoV2AudienceForm from './vivoV2Audience/vivo_v2_audienceForm.vue';

const props = defineProps<{
  displayValue?: AdBytedanceConfig | AdOppoConfig | AdVivoConfig;
}>();

const emit = defineEmits(['pageReload']);
const vivoAudienceRef = ref();
const vivoV2AudienceRef = ref();
const oppoAudienceRef = ref();
const huaWeiStoreAudienceRef = ref();
const tencentAudienceRef = ref();
const bytedanceAudienceRef = ref();
const localAdId = ref<string>();
const platformConfig = ref<string | undefined>();
const { labelOptions, loadLabelOptions } = useAccountLabelOptions();
// 传给oppo的广告主，因为oppo的地域需要广告主才能查询
const platformAdId = ref<string | undefined>();

const [titlePackageDrawer, drawerApi] = useVbenDrawer({
  // class: 'w-[30vw]',
  async onCancel() {
    await popUpCancel();
    platformConfig.value = '';
    await drawerApi.close();
  },
  async onConfirm() {
    let configData: any = {};
    if (platformConfig.value === Platform.VIVO) {
      configData = await vivoAudienceRef.value.submitVivoConfig();
    } else if (platformConfig.value === Platform.VIVO_NEW) {
      configData = await vivoV2AudienceRef.value.submitVivoV2Config();
    } else if (platformConfig.value === Platform.OPPO) {
      configData = await oppoAudienceRef.value.submitOppoConfig();
    } else if (platformConfig.value === Platform.HUAWEI_STORE) {
      configData = await huaWeiStoreAudienceRef.value.submitHuaweiStoreConfig();
    } else if (platformConfig.value === Platform.TENCENT) {
      configData = await tencentAudienceRef.value.submitTencentConfig();
    } else if (platformConfig.value === Platform.BYTEDANCE) {
      configData = await bytedanceAudienceRef.value.submitBytedanceConfig();
    }
    const result = await formApi.validate();
    if (!result.valid) {
      return;
    }
    const formValue = await formApi.getValues();
    const { type = 'package', ...config } = configData;
    const formValueAll = {
      id: '',
      localAdvertiserId: localAdId.value,
      name: formValue.name,
      platform: formValue.platform,
      platformAdvertiserId: formValue.platformAdvertiserId,
      remark: formValue.remark,
      labelIds: formValue.labelIds ?? [],
      type,
      config: { ...config },
    };
    try {
      if (props.displayValue && props.displayValue.id) {
        formValueAll.id = props.displayValue.id;
        const params = trimObject(formValueAll);
        await targetedPackageApi.fetchModifyTargetedPackage(params);
        message.success('修改成功！');
      } else {
        const params = trimObject(formValueAll);
        await targetedPackageApi.fetchNewTargetedPackage(params);
        message.success('添加成功！');
      }
      await popUpCancel();
      await drawerApi.close();
      emit('pageReload');
    } catch (error) {
      console.error('保存失败:', error);
    }
  },
  async onOpened() {
    await loadLabelOptions();
    if (props.displayValue && props.displayValue.id) {
      const data = props.displayValue;
      formApi.setValues({
        platform: data.platform,
        name: data.name,
        platformAdvertiserId: data.platformAdvertiserId,
        remark: data.remark,
        labelIds: data.labelIds ?? [],
      });
      localAdId.value = data.localAdvertiserId;
      await loadAdvertiserOptions(data.platform);
      if (platformConfig.value === Platform.VIVO) {
        await vivoAudienceRef.value.echoVivoConfig(data);
      } else if (platformConfig.value === Platform.VIVO_NEW) {
        await vivoV2AudienceRef.value.echoVivoV2Config(data);
      } else if (platformConfig.value === Platform.OPPO) {
        await oppoAudienceRef.value.echoOppoConfig(data);
      } else if (platformConfig.value === Platform.HUAWEI_STORE) {
        await huaWeiStoreAudienceRef.value.echoHuaweiStoreConfig(data);
      } else if (platformConfig.value == Platform.TENCENT) {
        await tencentAudienceRef.value.echoTencentConfig(data);
      } else if (platformConfig.value == Platform.BYTEDANCE) {
        await bytedanceAudienceRef.value.echoBytedanceConfig(data);
      }
    } else {
      await popUpCancel();
      platformConfig.value = '';
    }
  },
});

/** 弹框取消 */
async function popUpCancel() {
  await formApi.resetForm();
  localAdId.value = '';
  if (platformConfig.value === Platform.VIVO) {
    await vivoAudienceRef.value.popUpVivoCancel();
  } else if (platformConfig.value === Platform.VIVO_NEW) {
    await vivoV2AudienceRef.value.popUpVivoV2Cancel();
  } else if (platformConfig.value === Platform.OPPO) {
    await oppoAudienceRef.value.popUpOppoCancel();
  } else if (platformConfig.value === Platform.HUAWEI_STORE) {
    await huaWeiStoreAudienceRef.value.popUpCancel();
  } else if (platformConfig.value == Platform.TENCENT) {
    await tencentAudienceRef.value.popUpCancel();
  } else if (platformConfig.value == Platform.BYTEDANCE) {
    await bytedanceAudienceRef.value.popUpCancel();
  }
}

interface DeveloperOption {
  id: string;
  label: string;
  value: string;
}
const advertiserOption = ref<DeveloperOption[]>([]);
async function loadAdvertiserOptions(platform?: string) {
  platformConfig.value = platform;
  advertiserOption.value = [];
  const res = await advertiserApi.fetchAdvertiserList({
    advertiserRole: '' as any,
    platform,
    putStatue: 1,
    page: 1,
    pageSize: 100_000,
  });

  advertiserOption.value = res.items.map((item) => ({
    id: item.id!,
    label: item.advertiserName,
    value: item.advertiserId,
  }));
}

const [Form, formApi] = useVbenForm({
  showDefaultActions: false,
  commonConfig: {
    componentProps: {
      class: 'w-full',
    },
    labelClass: 'whitespace-nowrap pr-3',
    labelWidth: 112,
  },
  layout: 'horizontal',
  wrapperClass: 'grid-cols-12',
  schema: [
    defineFormGroup('audience-basic', '基础信息', [
      withSpan(
        {
          component: 'RadioGroup',
          componentProps: {
            buttonStyle: 'solid',
            optionType: 'button',
            options: AUDIENCE_PLATFORM_OPTIONS,
            onChange: async (event: any) => {
              await loadAdvertiserOptions(event.target.value);
            },
          },
          fieldName: 'platform',
          label: '平台',
          rules: 'required',
        },
        12,
      ),
      withSpan(
        {
          component: 'Select',
          componentProps: {
            allowClear: true,
            showSearch: true,
            placeholder: '请选择',
            options: advertiserOption,
            onChange: (_val: string, item: DeveloperOption) => {
              platformAdId.value = item.id;
              localAdId.value = item.id;
            },
            filterOption: (inputValue: string, option: { label: string }) => {
              return option.label
                .toLowerCase()
                .includes(inputValue.toLowerCase());
            },
          },
          fieldName: 'platformAdvertiserId',
          label: '广告主名称',
        },
        12,
      ),
      withSpan(
        {
          component: 'Input',
          componentProps: {
            allowClear: true,
            placeholder: '请输入',
          },
          fieldName: 'name',
          label: '定向包名称',
          rules: 'required',
        },
        12,
      ),
    ]),
    defineFormGroup('audience-extra', '标签与备注', [
      withSpan(
        {
          component: 'Select',
          componentProps: () => ({
            allowClear: true,
            mode: 'multiple',
            optionFilterProp: 'label',
            options: labelOptions.value,
            placeholder: '请选择标签（可多选）',
            showSearch: true,
          }),
          fieldName: 'labelIds',
          label: '标签',
        },
        12,
      ),
      withSpan(
        {
          component: 'Textarea',
          fieldName: 'remark',
          label: '定向包描述',
          rules: computed(() => {
            return platformConfig.value === 'oppo' ? 'required' : '';
          }) as any,
        },
        12,
      ),
    ]),
  ],
});
</script>

<template>
  <div>
    <titlePackageDrawer
      :title="props.displayValue?.id ? '修改定向包' : '添加定向包'"
    >
      <GroupedFormShell>
        <Form />
      </GroupedFormShell>
      <Vivo_audienceForm
        v-if="platformConfig === Platform.VIVO"
        ref="vivoAudienceRef"
      />
      <VivoV2AudienceForm
        v-if="platformConfig === Platform.VIVO_NEW"
        ref="vivoV2AudienceRef"
      />
      <Oppo_audienceForm
        v-if="platformConfig === Platform.OPPO"
        ref="oppoAudienceRef"
        :advertiser-id="platformAdId"
      />
      <HuaWeiStoreAudienceForm
        v-if="platformConfig === Platform.HUAWEI_STORE"
        ref="huaWeiStoreAudienceRef"
        :advertiser-id="platformAdId"
      />
      <TencentAudienceForm
        v-if="platformConfig === Platform.TENCENT"
        ref="tencentAudienceRef"
        :advertiser-id="platformAdId"
      />
      <BytedanceAudienceForm
        v-if="platformConfig === Platform.BYTEDANCE"
        ref="bytedanceAudienceRef"
      />
    </titlePackageDrawer>
  </div>
</template>

<style lang="scss" scoped></style>
