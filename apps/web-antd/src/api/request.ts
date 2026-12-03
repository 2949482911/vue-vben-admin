/**
 * 该文件可自行根据业务逻辑进行调整22
 */
import type { RequestClientOptions } from '@vben/request';

import { useAppConfig } from '@vben/hooks';
import { i18n } from '@vben/locales';
import { preferences } from '@vben/preferences';
import {
  authenticateResponseInterceptor,
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
  RequestClient,
} from '@vben/request';
import { useAccessStore } from '@vben/stores';

import { message } from 'ant-design-vue';

import { useAuthStore, useWorkspaceStore } from '#/store';

import { authApi } from './core';

declare module 'axios' {
  export interface AxiosRequestConfig {
    /**
     * 业务方自行格式化错误时置 true：全局拦截器不再弹 toast。
     * 统一在这里声明，避免每个接口调用处做类型断言。
     */
    skipErrorMessage?: boolean;
  }
}

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);

function createRequestClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({
    ...options,
    baseURL,
  });

  /**
   * 重新认证逻辑
   */
  async function doReAuthenticate() {
    console.warn('Access token or refresh token is invalid or expired. ');
    const accessStore = useAccessStore();
    const authStore = useAuthStore();
    accessStore.setAccessToken(null);
    if (
      preferences.app.loginExpiredMode === 'modal' &&
      accessStore.isAccessChecked
    ) {
      accessStore.setLoginExpired(true);
    } else {
      await authStore.logout();
    }
  }

  /**
   * 刷新token逻辑
   */
  async function doRefreshToken() {
    const accessStore = useAccessStore();
    const resp = await authApi.refreshTokenApi();
    const newToken = resp.data;
    accessStore.setAccessToken(newToken);
    return newToken;
  }

  function formatToken(token: null | string) {
    return token ? `Bearer ${token}` : null;
  }

  // 请求头处理
  client.addRequestInterceptor({
    fulfilled: async (config) => {
      const accessStore = useAccessStore();
      const workspaceStore = useWorkspaceStore();

      config.headers.Authorization = formatToken(accessStore.accessToken);
      config.headers['Accept-Language'] = preferences.app.locale;

      // 工作区隔离域：平台 AI 资产接口统一带工作区 ID
      // 注意：BaseApi.getServiceUrl() 在非微服务模式下会去掉 /platform 前缀，
      // 实际请求路径是 `/ai_asset/**`（不是 /platform/ai_asset），这里按实际路径匹配。
      // workspace/create、workspace/list 是域外接口，后端不识别该头，跳过。
      const url = config.url ?? '';
      const isWorkspaceMeta =
        url.endsWith('/workspace/create') || url.endsWith('/workspace/list');
      if (
        workspaceStore.workspaceId !== undefined &&
        url.includes('/ai_asset/') &&
        !isWorkspaceMeta
      ) {
        config.headers['X-Workspace-Id'] = String(workspaceStore.workspaceId);
      }
      config.headers['Accept-Language'] =
        i18n.global.locale.value || preferences.app.locale;
      return config;
    },
  });

  // 处理返回的响应数据格式
  client.addResponseInterceptor(
    defaultResponseInterceptor({
      codeField: 'code',
      dataField: 'data',
      successCode: 0,
    }),
  );

  // token过期的处理
  client.addResponseInterceptor(
    authenticateResponseInterceptor({
      client,
      doReAuthenticate,
      doRefreshToken,
      enableRefreshToken: preferences.app.enableRefreshToken,
      formatToken,
    }),
  );

  // 通用的错误处理,如果没有进入上面的错误处理逻辑，就会进入这里
  client.addResponseInterceptor(
    errorMessageResponseInterceptor((msg: string, error) => {
      // 业务方自行格式化错误（skipErrorMessage=true）时不再弹全局 toast，避免一次操作两条错误
      if (error?.config?.skipErrorMessage) {
        return;
      }
      // 这里可以根据业务进行定制,你可以拿到 error 内的信息进行定制化处理，根据不同的 code 做不同的提示，而不是直接使用 message.error 提示 msg
      // 当前mock接口返回的错误字段是 error 或者 message
      const responseData = error?.response?.data ?? {};
      const errorMessage = responseData?.error ?? responseData?.message ?? '';
      // 如果没有错误信息，则会根据状态码进行提示
      message.error(errorMessage || msg);
    }),
  );

  return client;
}

export const requestClient = createRequestClient(apiURL, {
  responseReturn: 'data',
});

export const baseRequestClient = new RequestClient({ baseURL: apiURL });
