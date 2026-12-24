<script setup lang="ts" name="AiHostingList">
/**
 * AI 智能托管 — 统一工作台
 *
 * 一个页面同屏承载「托管任务列表 + 待审核队列」：
 * - 左侧 HostingTaskList：vxe-grid 任务表（筛选 / 创建 / 编辑 / 日志 / 暂停恢复 / 删除）
 * - 右侧 HostingReviewConsole：待审核队列，详情、审核记录都走 vben 抽屉
 *
 * 不再使用分段切换、页头大标题/描述与 KPI 驾驶舱；页面只保留两栏内部的紧凑计数。
 */
import { Page } from "@vben/common-ui";

import HostingReviewConsole from "./components/HostingReviewConsole.vue";
import HostingTaskList from "./components/HostingTaskList.vue";
</script>

<template>
  <Page auto-content-height>
    <div class="hosting-workbench">
      <div class="hosting-task-pane">
        <HostingTaskList />
      </div>
      <div class="hosting-review-pane">
        <HostingReviewConsole />
      </div>
    </div>
  </Page>
</template>

<style scoped lang="scss">
/*
 * 仅保留 antd 组件无法表达的两栏锁高布局：左右各自内部滚动。
 * 视觉（卡片、边框、间距）由 ant-design-vue 组件与主题 token 承担。
 */
.hosting-workbench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  grid-template-rows: minmax(0, 1fr);
  gap: 16px;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.hosting-task-pane,
.hosting-review-pane {
  min-width: 0;
  min-height: 0;
}
</style>
