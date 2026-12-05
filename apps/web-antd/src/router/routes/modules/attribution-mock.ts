import type { RouteRecordRaw } from 'vue-router';

import { BasicLayout } from '#/layouts';

/**
 * 归因新页面开发预览路由。
 *
 * 后端菜单与权限尚未下发，先只在 DEV 环境提供无权限预览入口；
 * 后端菜单就绪后删除本模块，由动态菜单接管真实路径。
 */
const routes: RouteRecordRaw[] = import.meta.env.DEV
  ? [
      {
        name: 'AttributionDevPreview',
        path: '/attribution-dev',
        component: BasicLayout,
        redirect: '/attribution-dev/results',
        meta: {
          hideInMenu: true,
          ignoreAccess: true,
          title: '归因预览',
        },
        children: [
          {
            name: 'AttributionDevResults',
            path: 'results',
            component: () =>
              import('#/views/attribution/data/results/index.vue'),
            meta: {
              hideInMenu: true,
              ignoreAccess: true,
              title: '归因结果',
            },
          },
          {
            name: 'AttributionDevUnmatched',
            path: 'unmatched',
            component: () =>
              import('#/views/attribution/data/unmatched/index.vue'),
            meta: {
              hideInMenu: true,
              ignoreAccess: true,
              title: '未匹配诊断',
            },
          },
          {
            name: 'AttributionDevCallbacks',
            path: 'callbacks',
            component: () =>
              import('#/views/attribution/data/callbacks/index.vue'),
            meta: {
              hideInMenu: true,
              ignoreAccess: true,
              title: '回传监控',
            },
          },
        ],
      },
    ]
  : [];

export default routes;
