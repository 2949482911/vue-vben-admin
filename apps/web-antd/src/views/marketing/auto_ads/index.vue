<script setup lang="ts" name="AutoAdsPage">
import { Page } from '@vben/common-ui';

import AutoTaskList from './components/AutoTaskList.vue';
</script>

<template>
  <Page auto-content-height content-class="p-5">
    <div class="h-full min-h-0">
      <AutoTaskList />
    </div>
  </Page>
</template>
