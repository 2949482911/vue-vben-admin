import type { Router } from 'vue-router';

import { type BrowserTracker, createTracker } from '@aegis-attribution/browser';

/**
 * AutoProxy Web 归因入口。
 *
 * 只在配置了 endpoint + sdkKey 时初始化；生产 sdkKey 未配置时整体静默关闭。
 * 路由浏览与登录/登出在这里统一埋点，业务页面可通过 getAttributionTracker()
 * 复用同一个队列实例上报 pay/order 等事件。
 */
let tracker: BrowserTracker | null = null;
let initialized = false;

export function initAttribution(): BrowserTracker | null {
  if (initialized) {
    return tracker;
  }
  initialized = true;

  const endpoint = import.meta.env.VITE_ATTRIBUTION_ENDPOINT?.trim();
  const sdkKey = import.meta.env.VITE_ATTRIBUTION_SDK_KEY?.trim();
  if (!endpoint || !sdkKey) {
    return null;
  }

  tracker = createTracker({
    endpoint,
    sdkKey,
    channel: 'autoproxy-web',
    batchSize: 20,
    flushIntervalMs: 5000,
    debug: import.meta.env.DEV,
    onRejected(request, result) {
      if (import.meta.env.DEV) {
        console.warn(
          `[attribution] rejected ${request.eventName}: ${result.reasonCode}`,
          result.errorMessage,
        );
      }
    },
    onDropped(request, reason) {
      if (import.meta.env.DEV) {
        console.warn(`[attribution] dropped ${request.eventName}: ${reason}`);
      }
    },
  });
  return tracker;
}

export function getAttributionTracker(): BrowserTracker | null {
  return tracker;
}

/** 注册在 app.use(router) 之前，确保首次进入也能记录 pageView。 */
export function setupAttributionPageTracking(router: Router): void {
  const instance = initAttribution();
  if (!instance) {
    return;
  }
  router.afterEach((to) => {
    const routeTitle = typeof to.meta.title === 'string' ? to.meta.title : '';
    instance.pageView({
      pageId: String(to.name ?? to.path),
      pageUrl: window.location.href,
      pageTitle: routeTitle || document.title,
      referrer: document.referrer,
    });
  });
}

export function trackLogin(
  userId: string,
  profile?: { realName?: string; username?: string },
): void {
  const instance = tracker ?? initAttribution();
  if (!instance || !userId) {
    return;
  }
  instance.login({
    userId,
    customParams: {
      real_name: profile?.realName,
      username: profile?.username,
    },
  });
}

export function trackLogout(): void {
  tracker?.logout();
}
