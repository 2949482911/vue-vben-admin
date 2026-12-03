<script lang="ts" setup name="TitlePackageDrawer">
import type { TitlePackageItem } from '#/api/models';
import type {
  AccountInfo,
  TitlePackageConfigData,
} from '#/views/marketing/creation/creation';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { message, Select } from 'ant-design-vue';

import { projectApi, titlePackApi } from '#/api';
import { ACTIVE_PLATFORM } from '#/constants/locales';
import SelectionPickerPanel from '#/views/marketing/creation/components/picker/SelectionPickerPanel.vue';
import { getAverageGroupSlice } from '#/views/marketing/creation/creation';
import { RuleMethod } from '#/views/marketing/creation/creation_enums';

const props = withDefaults(
  defineProps<{
    accountInfo?: AccountInfo[];
    platform?: string;
  }>(),
  {
    accountInfo: () => [],
    platform: '',
  },
);

const emit = defineEmits(['update:titlePackage']);

const MODE_OPTIONS = [
  {
    desc: '所有账户复用同一组标题包',
    label: '全账户复用',
    value: RuleMethod.ALL,
  },
  {
    desc: '每个账户独立选择标题包',
    label: '按账户分配',
    value: RuleMethod.ACCOUNT,
  },
  {
    desc: '全局标题包按账户/计划顺序平均分配',
    label: '平均分配',
    value: RuleMethod.AVG,
  },
];

const PAGE_SIZE = 50;

const mode = ref<string>(RuleMethod.ALL);
const currentAccountId = ref('');
const searchText = ref('');
const filterPlatform = ref(props.platform || '');
const projectId = ref('');
const projectOptions = ref<Array<{ label: string; value: string }>>([]);
const items = ref<TitlePackageItem[]>([]);
const selected = ref<TitlePackageItem[]>([]);
const page = ref(1);
const total = ref(0);
const loading = ref(false);
const selectedMap = ref<Map<string, TitlePackageItem[]>>(new Map());

const currentKey = computed(() =>
  mode.value === RuleMethod.ACCOUNT ? currentAccountId.value : '0',
);

const hasMore = computed(() => items.value.length < total.value);

const configuredCount = (accountId: string) =>
  selectedMap.value.get(accountId)?.length ?? 0;

const platformOptions = ACTIVE_PLATFORM as Array<{
  label: string;
  value: string;
}>;

function saveCurrentSelection() {
  if (!currentKey.value) {
    return;
  }
  selectedMap.value.set(currentKey.value, [...selected.value]);
}

/** 平均分配编辑时取所有账户已选的并集 */
function mergeSelected() {
  const map = new Map<string, TitlePackageItem>();
  selectedMap.value.forEach((list) => {
    list.forEach((item) => {
      map.set(String(item.id), item);
    });
  });
  return [...map.values()];
}

function itemKey(item: TitlePackageItem) {
  return String(item.id);
}

function itemSubtitle(item: TitlePackageItem) {
  return item.projectName || item.platform || '';
}

async function loadProjects() {
  try {
    const res: any = await projectApi.fetchProjectList({
      page: 1,
      pageSize: 1000,
    });
    projectOptions.value = (res?.items ?? []).map((item: any) => ({
      label: item.name,
      value: String(item.id),
    }));
  } catch {
    projectOptions.value = [];
  }
}

async function fetchPage(reset = false) {
  if (reset) {
    page.value = 1;
    items.value = [];
  }
  loading.value = true;
  try {
    const res: any = await titlePackApi.fetchGetTitlePack({
      page: page.value,
      pageSize: PAGE_SIZE,
      platform: props.platform || filterPlatform.value || undefined,
      title: searchText.value.trim() || undefined,
      projectId: projectId.value || undefined,
      ...(mode.value === RuleMethod.ACCOUNT && currentAccountId.value
        ? { localAdvertiserId: currentAccountId.value }
        : {}),
    } as any);
    const list: TitlePackageItem[] = res?.items ?? [];
    items.value = reset ? list : [...items.value, ...list];
    total.value = Number(res?.total ?? items.value.length);
  } catch {
    if (reset) {
      items.value = [];
      total.value = 0;
    }
  } finally {
    loading.value = false;
  }
}

async function reload() {
  saveCurrentSelection();
  await fetchPage(true);
}

async function search(value: string) {
  searchText.value = value;
  await reload();
}

async function loadMore() {
  page.value += 1;
  await fetchPage(false);
}

async function changeMode(value: string) {
  saveCurrentSelection();
  mode.value = value;
  if (value === RuleMethod.ACCOUNT) {
    currentAccountId.value =
      props.accountInfo[0]?.localAdvertiserId ?? currentAccountId.value;
    selected.value = [...(selectedMap.value.get(currentAccountId.value) ?? [])];
  } else if (value === RuleMethod.AVG) {
    selected.value = mergeSelected();
  } else {
    selected.value = [...(selectedMap.value.get('0') ?? [])];
  }
  searchText.value = '';
  await fetchPage(true);
}

async function changeAccount(accountId: string) {
  saveCurrentSelection();
  currentAccountId.value = accountId;
  selected.value = [...(selectedMap.value.get(accountId) ?? [])];
  searchText.value = '';
  await fetchPage(true);
}

function toggle(item: TitlePackageItem) {
  const key = itemKey(item);
  if (selected.value.some((entry) => itemKey(entry) === key)) {
    selected.value = selected.value.filter((entry) => itemKey(entry) !== key);
    return;
  }
  selected.value = [...selected.value, item];
}

function remove(item: TitlePackageItem) {
  selected.value = selected.value.filter(
    (entry) => itemKey(entry) !== itemKey(item),
  );
}

const [Drawer, drawerApi] = useVbenDrawer<TitlePackageConfigData>({
  closeOnClickModal: false,
  class: 'w-[75%]',
  onOpenChange: async (isOpen: boolean) => {
    if (!isOpen) {
      return;
    }
    const data = drawerApi.getData();
    mode.value = data?.config?.method ?? RuleMethod.ALL;
    selectedMap.value = new Map();
    if (data?.data instanceof Map) {
      data.data.forEach((value, key) => {
        selectedMap.value.set(key, [...value]);
      });
    }
    currentAccountId.value =
      mode.value === RuleMethod.ACCOUNT
        ? (props.accountInfo[0]?.localAdvertiserId ?? '')
        : '';
    if (mode.value === RuleMethod.AVG) {
      selected.value = mergeSelected();
      selectedMap.value.set('0', [...selected.value]);
    } else {
      selected.value = [...(selectedMap.value.get(currentKey.value) ?? [])];
    }
    searchText.value = '';
    filterPlatform.value = props.platform || '';
    projectId.value = '';
    await loadProjects();
    await fetchPage(true);
  },
  async onConfirm() {
    saveCurrentSelection();
    if (mode.value === RuleMethod.AVG && selected.value.length === 0) {
      message.warning('请至少选择 1 个标题包');
      return;
    }
    if (mode.value === RuleMethod.ACCOUNT) {
      const missing = props.accountInfo.filter(
        (account) => configuredCount(account.localAdvertiserId) === 0,
      );
      if (missing.length > 0) {
        message.warning(
          `请为账户 [${missing
            .map((account) => account.advertiserName)
            .join('、')}] 选择标题包`,
        );
        return;
      }
      selectedMap.value.delete('0');
    }
    const data = new Map<string, TitlePackageItem[]>();
    if (mode.value === RuleMethod.ACCOUNT) {
      props.accountInfo.forEach((account) => {
        data.set(account.localAdvertiserId, [
          ...(selectedMap.value.get(account.localAdvertiserId) ?? []),
        ]);
      });
    } else if (mode.value === RuleMethod.AVG) {
      props.accountInfo.forEach((account, index) => {
        data.set(
          account.localAdvertiserId,
          getAverageGroupSlice(
            selected.value,
            index,
            Math.max(1, props.accountInfo.length),
          ),
        );
      });
    } else {
      data.set('0', [...selected.value]);
    }
    emit('update:titlePackage', {
      config: { method: mode.value as RuleMethod },
      data,
    });
    await drawerApi.close();
  },
  async onCancel() {
    await drawerApi.close();
  },
});
</script>

<template>
  <Drawer title="选择标题包">
    <SelectionPickerPanel
      :accounts="accountInfo"
      :configured-count="configuredCount"
      :current-account-id="currentAccountId"
      empty-text="暂无可选标题包"
      :has-more="hasMore"
      :item-key="itemKey"
      :item-subtitle="itemSubtitle"
      :items="items"
      :item-title="(item) => item.title"
      :loading="loading"
      :mode="mode"
      :mode-options="MODE_OPTIONS"
      search-placeholder="搜索标题包名称"
      :search-text="searchText"
      :selected="selected"
      selected-title="已选标题包"
      title="可用标题包"
      :total="total"
      @load-more="loadMore"
      @remove="remove"
      @toggle="toggle"
      @update:current-account-id="changeAccount"
      @update:mode="changeMode"
      @update:search-text="search"
    >
      <template #filters>
        <Select
          v-if="!platform"
          v-model:value="filterPlatform"
          allow-clear
          class="!w-[140px]"
          :options="platformOptions"
          placeholder="平台"
          @change="reload"
        />
        <Select
          v-model:value="projectId"
          allow-clear
          class="!w-[180px]"
          :options="projectOptions"
          placeholder="产品"
          show-search
          @change="reload"
        />
      </template>
    </SelectionPickerPanel>
  </Drawer>
</template>
