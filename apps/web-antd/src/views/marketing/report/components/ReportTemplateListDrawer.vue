<script lang="ts" setup>
import { useVbenDrawer, useVbenModal } from '@vben/common-ui';
import { useVbenVxeGrid, type VxeGridProps } from '@vben/plugins/vxe-table';
import { Button, message, InputSearch, Tag } from 'ant-design-vue';
import { reportTemplateApi } from '#/api';
import { nextTick, ref } from 'vue';
import type { TemplateDto } from "#/api/models";
import SubscribeModal from '../adreportdata/subscribeModal.vue'

const props = withDefaults(defineProps<{
  /** 模板类型：base=基础(广告)报表，material=素材报表，event=事件分析，user=用户分析 */
  type?: string;
  showSubscribe?: boolean;
}>(), {
  type: 'base',
  showSubscribe: true,
});

const TYPE_LABELS: Record<string, string> = {
  base: '广告报表',
  event: '事件分析',
  material: '素材报表',
  user: '用户分析',
};

const TYPE_COLORS: Record<string, string> = {
  base: 'default',
  event: 'green',
  material: 'blue',
  user: 'purple',
};

function typeLabel(type?: string) {
  return TYPE_LABELS[type || 'base'] || type || '—';
}

function typeColor(type?: string) {
  return TYPE_COLORS[type || 'base'] || 'default';
}

const [Drawer, drawerApi] = useVbenDrawer({
  closeOnPressEscape: true,
  onCancel() {
    reportStr.value = ''
    drawerApi.close();
  },
  onConfirm() {
    reportStr.value = ''
    console.info('onConfirm');
  },
  onOpenChange(isOpen) {
    if(isOpen){
      nextTick(() => {
        pageReload('');
      });
    }
  },
  title: '报表模板',
});

function pageReload(val:string) {
  nextTick(() => {
    gridApi.reload({name:val});
  });
}

const gridOptions: VxeGridProps = {
  height: "auto",
  border: true,
  columns: [
    { title: '', type: 'checkbox', width: 50 },
    { field: 'name', title: '报表名称' },
    { field: 'type', title: '报表类型', width: 110, slots: {default: 'type'}},
    { field: 'remark', title: '备注' },
    { field: 'options', title: '操作', fixed: 'right', slots: {default: 'action'}},
  ],
  checkboxConfig: {
    highlight: true,
  },
  pagerConfig: {
    enabled: true,
    pageSizes: [10, 20, 30],
    pagerCount: 3
  },
  proxyConfig: {
    ajax: {
      query: async ({page}, args) => {
        return await reportTemplateApi.fetchGetTemplateList({
          page: page.currentPage,
          pageSize: page.pageSize,
          type: props.type,
          ...args
        });
      },
    },
  },
};

const gridEvents = {

};
function openCreateModal(row:TemplateDto){
  // 向父组件发送 template
  emit('useTemplate', row);
  drawerApi.close();

}
const emit = defineEmits<{(e:'useTemplate', template: Record<string, any>): void}>();
const [Modal, modalApi] = useVbenModal({
  title: '报表订阅',
  connectedComponent: SubscribeModal,
  centered: true
})
function openSubscribeModal(row: TemplateDto) {
  if(row) {
    modalApi.setData(row)
  } else {
    modalApi.setData({})
  }
  modalApi.open()
}
//模板删除事件
async function del(){
  const checkedRecords = gridApi.grid.getCheckboxRecords();
  const ids = checkedRecords.map((item)=>item.id)
  if(!checkedRecords.length) return message.error('请选择需要删除的数据');
  try{
    await reportTemplateApi.fetchDelTemplate({targetIds: ids, type:'delete',values:{}})
    await pageReload('')
    reportStr.value = ''
    message.success('删除成功');
  } catch (err) {
    console.error(err,'删除失败');
  }
}

const reportStr = ref<string>('')
function onSearch(){
  pageReload(reportStr.value);
}

const [Grid, gridApi] = useVbenVxeGrid({ gridEvents, gridOptions});

</script>
<template>
  <Drawer class="w-[40%]">
    <div class="drawer flex-col-center">
      <Grid class="w-[100%]">
        <template #toolbar-actions>
          <span>报表名称：</span>
          <InputSearch
            v-model:value="reportStr"
            placeholder="请输入报表名称"
            style="width: 200px"
            @search="onSearch"
          />
        </template>
        <template #toolbar-tools>
          <Button class="mr-2" type="primary" @click="del()" danger>
            删除
          </Button>
        </template>
        <template #type="{ row }">
          <Tag :color="typeColor(row.type)">
            {{ typeLabel(row.type) }}
          </Tag>
        </template>
        <template #action="{ row }">
          <Button type="link" @click="openCreateModal(row)">
            使用模板
          </Button>
          <Button
            v-if="showSubscribe"
            type="link"
            @click="openSubscribeModal(row)"
          >
            报表订阅
          </Button>
        </template>
      </Grid>
    </div>
  </Drawer>
  <Modal/>
</template>

<style scoped lang="scss">
.drawer{
  height:100%
}
</style>
