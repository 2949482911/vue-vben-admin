<script lang="ts" setup name="CharacterDrawer">
/**
 * 资产 — 角色 新增/编辑（useVbenDrawer + useVbenForm）
 */
import type { CharacterItem } from '#/api/models/ai_asset';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { Button, Image, message, Upload } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import { aiAssetApi } from '#/api';

import {
  formatCharacterAttributes,
  parseCharacterAttributes,
} from '../../../characterAttributes';
import CharacterAttributesField from '../../../components/CharacterAttributesField.vue';
import { useAssetUpload } from '../../../useAssetUpload';

const emit = defineEmits(['success']);
const { upload } = useAssetUpload();

const isUpdate = ref(false);
const previewUrl = ref('');
const generating = ref(false);

function formatAnchor(anchor?: null | Record<string, any>): string {
  return Object.entries(anchor ?? {})
    .map(([k, v]) => {
      if (Array.isArray(v)) {
        return `${k}:${v.join('、')}`;
      }
      if (v && typeof v === 'object') {
        return `${k}:${JSON.stringify(v)}`;
      }
      return `${k}:${v}`;
    })
    .join(', ');
}

function parseAnchor(text?: string): Record<string, any> {
  const out: Record<string, any> = {};
  for (const pair of (text ?? '').split(',')) {
    const splitAt = pair.indexOf(':');
    if (splitAt <= 0) continue;
    const key = pair.slice(0, splitAt).trim();
    const value = pair.slice(splitAt + 1).trim();
    if (!key || !value) continue;
    out[key] =
      key === 'features' || key === 'tags'
        ? value
            .split(/[、,，]/)
            .map((item) => item.trim())
            .filter(Boolean)
        : value;
  }
  return out;
}

async function persistCharacter(values: Record<string, any>) {
  const anchor = parseAnchor(values.consistencyAnchor);
  const promptText = values.visualPrompt ?? values.prompt ?? '';
  const attributes = parseCharacterAttributes(values.attributes);
  if (attributes.error) {
    throw new Error(attributes.error);
  }
  return aiAssetApi.saveCharacter({
    attributes: attributes.value,
    avatarUrl: values.avatarUrl || undefined,
    consistencyAnchor: Object.keys(anchor).length > 0 ? anchor : undefined,
    id: values.id || undefined,
    name: values.name,
    prompt: promptText || undefined,
    visualPrompt: promptText || undefined,
  });
}

const [Form, formApi] = useVbenForm({
  commonConfig: { componentProps: { class: 'w-full' } },
  handleSubmit: async (values: Record<string, any>) => {
    await persistCharacter(values);
    await drawerApi.close();
  },
  layout: 'vertical',
  schema: [
    {
      component: 'Input',
      dependencies: { show: false, triggerFields: ['*'] },
      fieldName: 'id',
    },
    {
      component: 'Input',
      componentProps: { placeholder: '如 小星（女主）' },
      fieldName: 'name',
      label: '角色名称',
      rules: 'required',
    },
    {
      component: 'Input',
      dependencies: { show: false, triggerFields: ['*'] },
      fieldName: 'avatarUrl',
    },
    {
      component: 'Textarea',
      componentProps: { placeholder: '25 岁亚洲女性，齐肩黑发…', rows: 3 },
      fieldName: 'visualPrompt',
      label: '提示词（出图使用）',
    },
    {
      component: CharacterAttributesField,
      fieldName: 'attributes',
      help: '以标签展示人物身份、年龄、五官、发型、当前服装与后续变化；点击「编辑 JSON」可精修原始属性。出图使用上方提示词，请保持两者描述一致。',
      label: '人物属性',
    },
    {
      component: 'Textarea',
      componentProps: { placeholder: '发型:齐肩黑发, 服装:浅蓝衬衫', rows: 2 },
      fieldName: 'consistencyAnchor',
      label: '一致性锚（键:值；数组用、分隔）',
    },
  ],
  showDefaultActions: false,
  wrapperClass: 'grid-cols-1',
});

const [Drawer, drawerApi] = useVbenDrawer({
  closeOnPressEscape: true,
  onCancel() {
    drawerApi.close();
  },
  async onConfirm() {
    const result = await formApi.validate();
    if (!result.valid) {
      return;
    }
    const values = await formApi.getValues();
    const attributes = parseCharacterAttributes(values.attributes);
    if (attributes.error) {
      message.error(attributes.error);
      return;
    }
    await formApi.submitForm();
    emit('success');
  },
  onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      return;
    }
    formApi.resetForm();
    const row = (drawerApi.getData() as CharacterItem) ?? {};
    previewUrl.value = '';
    generating.value = false;
    if (row.id) {
      isUpdate.value = true;
      previewUrl.value = row.avatarUrl ?? '';
      formApi.setValues({
        ...row,
        attributes: formatCharacterAttributes(row.attributes),
        visualPrompt: row.visualPrompt ?? row.prompt ?? '',
        consistencyAnchor: formatAnchor(row.consistencyAnchor),
      } as Record<string, any>);
    } else {
      isUpdate.value = false;
      formApi.setValues({
        attributes: formatCharacterAttributes(),
      });
    }
  },
});

async function saveAndGenerate() {
  if (generating.value) {
    return;
  }
  const result = await formApi.validate();
  if (!result.valid) {
    return;
  }
  const values = await formApi.getValues();
  generating.value = true;
  let saved = false;
  try {
    const persisted: any = await persistCharacter(values);
    saved = true;
    emit('success');
    const assetId = persisted?.id ?? values.id;
    if (!assetId) {
      throw new Error('保存角色后未获取到角色 ID');
    }
    const generated = await aiAssetApi.generateAssetImage(
      {
        assetId,
        assetType: 'character',
        skipExistingReference: true,
      },
      true,
    );
    if (generated?.url) {
      previewUrl.value = generated.url;
      await formApi.setFieldValue('avatarUrl', generated.url);
    }
    if (generated?.hasImage === false) {
      message.warning('保存成功，但后端未返回生成的人像');
    } else {
      message.success('角色已保存，人像已重新生成');
    }
  } catch (error: any) {
    message.error(
      `${saved ? '人像生成失败' : '角色保存失败'}：${error?.message || '未知错误'}`,
    );
  } finally {
    generating.value = false;
  }
}

async function beforeUpload(file: File) {
  try {
    const url = await upload(file);
    previewUrl.value = url;
    await formApi.setFieldValue('avatarUrl', url);
    message.success('头像已上传');
  } catch {
    message.error('上传失败');
  }
  return false;
}

const title = computed(() => (isUpdate.value ? '编辑角色' : '新增角色'));
</script>

<template>
  <Drawer :title="title">
    <div class="upload-row">
      <Image
        v-if="previewUrl"
        :height="48"
        :preview="false"
        :src="previewUrl"
        :width="48"
      />
      <Upload :before-upload="beforeUpload" :show-upload-list="false">
        <Button>上传头像（OSS 直传）</Button>
      </Upload>
    </div>
    <Form />
    <div v-if="isUpdate" class="generate-row">
      <Button :loading="generating" @click="saveAndGenerate">
        保存并重新生成人像
      </Button>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.upload-row {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
}

.generate-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
