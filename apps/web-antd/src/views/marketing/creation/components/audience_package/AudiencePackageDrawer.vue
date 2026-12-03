<script lang="ts" setup name="AudiencePackageDrawer">
import type { TargetedPackageTypeItem } from '#/api/models';
import type {
  AccountInfo,
  AudienceConfigData,
} from '#/views/marketing/creation/creation';

import { computed, ref } from 'vue';

import { useVbenDrawer } from '@vben/common-ui';

import { message } from 'ant-design-vue';

import { targetedPackageApi } from '#/api';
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
    platform: 'vivo',
  },
);

const emit = defineEmits(['update:orientation']);

const MODE_OPTIONS = [
  {
    desc: '所有账户复用同一组定向包',
    label: '全部相同',
    value: RuleMethod.ALL,
  },
  {
    desc: '每个账户独立选择定向包',
    label: '按账户分配',
    value: RuleMethod.ACCOUNT,
  },
  {
    desc: '全局定向包按账户/计划顺序平均分配',
    label: '平均分配',
    value: RuleMethod.AVG,
  },
];

const PAGE_SIZE = 50;

const mode = ref<string>(RuleMethod.ALL);
const currentAccountId = ref('');
const searchText = ref('');
const items = ref<TargetedPackageTypeItem[]>([]);
const selected = ref<TargetedPackageTypeItem[]>([]);
const page = ref(1);
const total = ref(0);
const loading = ref(false);

/** ALL -> '0'，ACCOUNT -> accountId */
const selectedMap = ref<Map<string, TargetedPackageTypeItem[]>>(new Map());

const currentKey = computed(() =>
  mode.value === RuleMethod.ACCOUNT ? currentAccountId.value : '0',
);

const hasMore = computed(() => items.value.length < total.value);

const configuredCount = (accountId: string) =>
  selectedMap.value.get(accountId)?.length ?? 0;

function saveCurrentSelection() {
  if (!currentKey.value) {
    return;
  }
  selectedMap.value.set(currentKey.value, [...selected.value]);
}

/** 平均分配编辑时取所有账户已选的并集 */
function mergeSelected() {
  const map = new Map<string, TargetedPackageTypeItem>();
  selectedMap.value.forEach((list) => {
    list.forEach((item) => {
      map.set(String(item.id), item);
    });
  });
  return [...map.values()];
}

function itemKey(item: TargetedPackageTypeItem) {
  return String(item.id);
}

function itemSubtitle(item: TargetedPackageTypeItem) {
  return item.type === 'normal' ? '常规定向' : '媒体定向';
}

async function fetchPage(reset = false) {
  if (reset) {
    page.value = 1;
    items.value = [];
  }
  loading.value = true;
  try {
    const res: any = await targetedPackageApi.fetchGetTitleTargetedPackage({
      page: page.value,
      pageSize: PAGE_SIZE,
      platform: props.platform,
      name: searchText.value.trim() || undefined,
      ...(mode.value === RuleMethod.ACCOUNT && currentAccountId.value
        ? { platformAdvertiserId: currentAccountId.value }
        : {}),
    });
    const list: TargetedPackageTypeItem[] = res?.items ?? [];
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

function toggle(item: TargetedPackageTypeItem) {
  const key = itemKey(item);
  if (selected.value.some((entry) => itemKey(entry) === key)) {
    selected.value = selected.value.filter((entry) => itemKey(entry) !== key);
    return;
  }
  selected.value = [...selected.value, item];
}

function remove(item: TargetedPackageTypeItem) {
  selected.value = selected.value.filter(
    (entry) => itemKey(entry) !== itemKey(item),
  );
}

async function search(value: string) {
  searchText.value = value;
  await reload();
}

const [Drawer, drawerApi] = useVbenDrawer<AudienceConfigData>({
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
    await fetchPage(true);
  },
  async onConfirm() {
    saveCurrentSelection();
    if (mode.value === RuleMethod.AVG && selected.value.length === 0) {
      message.warning('请至少选择 1 个定向包');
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
            .join('、')}] 选择定向包`,
        );
        return;
      }
      selectedMap.value.delete('0');
    }
    const data = new Map<string, TargetedPackageTypeItem[]>();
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
    emit('update:orientation', {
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
  <Drawer title="选择定向包">
    <SelectionPickerPanel
      :accounts="accountInfo"
      :configured-count="configuredCount"
      :current-account-id="currentAccountId"
      empty-text="暂无可选定向包"
      :has-more="hasMore"
      :item-key="itemKey"
      :item-subtitle="itemSubtitle"
      :items="items"
      :item-title="(item) => item.name"
      :loading="loading"
      :mode="mode"
      :mode-options="MODE_OPTIONS"
      search-placeholder="搜索定向包名称"
      :search-text="searchText"
      :selected="selected"
      selected-title="已选定向包"
      title="可用定向包"
      :total="total"
      @load-more="loadMore"
      @remove="remove"
      @toggle="toggle"
      @update:current-account-id="changeAccount"
      @update:mode="changeMode"
      @update:search-text="search"
    />
  </Drawer>
</template>
