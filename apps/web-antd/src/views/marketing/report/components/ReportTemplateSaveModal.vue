<script setup lang="ts" name="ReportTemplateSaveModal">
import { useVbenModal } from '@vben/common-ui';
import { reportTemplateApi } from '#/api';
import { useVbenForm } from '#/adapter/form';
import { message } from 'ant-design-vue';
import { ref } from 'vue';

// 子组件接收父组件传过来搜索的数据模板
const props = withDefaults(defineProps<{
  /** 模板数据：广告/素材报表或分析配置 */
  searchData: Record<string, any>;
  /** 模板类型：base/material/event/user */
  type?: string;
  /** 广告报表需要至少选择一个指标 */
  requireMetric?: boolean;
}>(), {
  type: 'base',
  requireMetric: true,
});
const isUpdate = ref(false);
const [Form, formApi] = useVbenForm({
  // 所有表单项共用，可单独在表单内覆盖
  commonConfig: {
    // 所有表单项
    componentProps: {
      class: 'w-full',
    },
  },
  handleSubmit: async (formVal: Record<string, any>) => {
    try {
      delete props.searchData.dateTimeRange;
      if (
        props.requireMetric &&
        ['base', 'material'].includes(props.type) &&
        !(props.searchData.queryMetric || []).length
      ) {
        return message.error('请勾选指标！');
      }
      if (isUpdate.value) {
        await reportTemplateApi.fetchUpdateTemplate({
          id: formVal.id,
          name: formVal.name,
          remark: formVal.remark,
          template: props.searchData,
          type: props.type,
        });
      } else {
        await reportTemplateApi.fetchReportTemplate({
          name: formVal.name,
          type: props.type,
          remark: formVal.remark,
          template: props.searchData,
        });
      }
      // 提示保存成功
      message.success('保存成功！');
      emit('success');
      // 可选：关闭弹窗
      await modalApi.close();
    } catch (err) {
      console.error(err);
    }
  },
  layout: 'horizontal',
  schema: [
    {
      component: 'Input',
      fieldName: 'id',
      dependencies: {
        show: false,
        triggerFields: ['*'],
      }
    },
    {
      component: 'Input',
      fieldName: 'name',
      label: '模板名字',
      rules: 'required',
    },
    {
      component: 'Textarea',
      fieldName: 'remark',
      label: '模板备注',
    },
  ],
  showDefaultActions:false
});

// Modal
const [Modal, modalApi] = useVbenModal<{ id?: string; name?: string; remark?: string; type?: string }>({
  fullscreen: false,
  fullscreenButton: false,
  closeOnPressEscape: false,
  async onOpenChange(isOpen) {
    if (isOpen) {
      const data = modalApi.getData()
      if(data?.id) {
        isUpdate.value = true;
        await formApi.setFieldValue('name',data.name);
        await formApi.setFieldValue('remark',data.remark);
        await formApi.setFieldValue('id',data.id);
      } else {
        isUpdate.value = false;
        formApi.resetForm();
      }
    } else {
      isUpdate.value = false;
    }
  },
  async onCancel() {
    isUpdate.value = false;
    await modalApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) {
      return
    }
    await formApi.submitForm();
  },
});

const emit = defineEmits<{
  (e: 'success'): void;
}>();
</script>

<template>
  <div>
    <Modal title="保存模板">
      <Form/>
    </Modal>
  </div>
</template>
