<script lang="ts" setup name="AttributionProjectSelect">
import type { AttributionProjectOption } from '#/api/models/attribution';

import { computed, onMounted } from 'vue';

import { Select } from 'ant-design-vue';

import { useAttributionProject } from '../composables/useAttributionProject';

const { loadProjectOptions, loading, projectId, projectOptions } =
  useAttributionProject();

const options = computed(() =>
  projectOptions.value.map((item: AttributionProjectOption) => ({
    label: item.name,
    value: item.id,
  })),
);

onMounted(() => {
  void loadProjectOptions();
});
</script>

<template>
  <Select
    v-model:value="projectId"
    :loading="loading"
    :options="options"
    class="!w-[240px]"
    placeholder="选择项目"
    show-search
    option-filter-prop="label"
  />
</template>
