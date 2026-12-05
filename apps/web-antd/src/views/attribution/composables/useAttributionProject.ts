import type { AttributionProjectOption } from '#/api/models/attribution';

import { computed, ref } from 'vue';

import { attributionDataApi } from '../api';

const projectOptions = ref<AttributionProjectOption[]>([]);
const projectId = ref('');
const loading = ref(false);
let loadingPromise: null | Promise<void> = null;

async function loadProjectOptions(force = false) {
  if (loadingPromise && !force) {
    return loadingPromise;
  }
  loadingPromise = (async () => {
    loading.value = true;
    try {
      const items = await attributionDataApi.fetchProjectOptions();
      projectOptions.value = (items || []).filter(
        (item) => item.attributionEnabled,
      );
      if (
        !projectId.value ||
        !projectOptions.value.some((item) => item.id === projectId.value)
      ) {
        projectId.value = projectOptions.value[0]?.id ?? '';
      }
    } finally {
      loading.value = false;
      loadingPromise = null;
    }
  })();
  return loadingPromise;
}

/**
 * 归因项目上下文。
 *
 * 项目下拉只展示 attributionEnabled=true 的项目；后端仍会做白名单校验。
 * 页面内切换项目不写 URL，避免整页刷新。
 */
export function useAttributionProject() {
  const activeProject = computed(() =>
    projectOptions.value.find((item) => item.id === projectId.value),
  );
  const projectSelectOptions = computed(() =>
    projectOptions.value.map((item) => ({
      label: item.name,
      value: item.id,
    })),
  );
  return {
    activeProject,
    loadProjectOptions,
    loading,
    projectId,
    projectOptions,
    projectSelectOptions,
  };
}
