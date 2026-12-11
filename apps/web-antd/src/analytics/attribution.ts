import type { BrowserTracker } from '@aegis-attribution/browser';

import type { Router } from 'vue-router';

import { $t } from '@vben/locales';

import { createTracker } from '@aegis-attribution/browser';

/**
 * AutoProxy Web 归因入口。
 *
 * 只在配置了 endpoint + sdkKey 时初始化；生产 sdkKey 未配置时整体静默关闭。
 * 路由浏览、页面停留与登录/登出在这里统一埋点，业务页面无需改动；
 * 交互点击通过全局捕获监听上报，个别元素可用 data-track-* 补充语义。
 */
interface TrackingUserContext {
  mainId?: string;
  mainName?: string;
  realName?: string;
  roleLabel?: string;
  userId?: string;
  username?: string;
}

interface RouteTrackingMeta {
  feature: string;
  moduleKey: string;
  pagePath: string;
  title: string;
}

interface DwellState extends RouteTrackingMeta {
  pageUrl: string;
  startedAt: number;
}

const TRACKABLE_SELECTOR = [
  '.ant-btn',
  '.ant-menu-item',
  '.ant-dropdown-menu-item',
  '.ant-select-item-option',
  '.ant-tabs-tab',
  '.tabs-chrome__item',
  '.ant-pagination-item',
  '.ant-pagination-prev',
  '.ant-pagination-next',
  '.ant-switch',
  'a[href]',
  'button',
  '[role="button"]',
  '[role="menuitem"]',
  '[role="switch"]',
  '[role="tab"]',
].join(',');

let tracker: BrowserTracker | null = null;
let initialized = false;
let userContext: null | TrackingUserContext = null;
let uiTrackingBound = false;
let pageTrackingBound = false;
let clickHandler: ((event: MouseEvent) => void) | null = null;
let offPageView: (() => void) | null = null;
let pageHideHandler: (() => void) | null = null;
let visibilityHandler: (() => void) | null = null;
let activeRoute: null | RouteTrackingMeta = null;
let dwell: DwellState | null = null;
let pendingFlushTimer: null | ReturnType<typeof setTimeout> = null;
const recentClicks = new Map<string, number>();

/**
 * 仅诊断用：URL 带 ?attribution_debug=1 或本地开关时，在页面右下角展示
 * tracker 的 endpoint/pending/lastError，便于无 DevTools 的浏览器取证。
 */
function setupDebugPanel(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  let enabled = false;
  try {
    enabled =
      new URLSearchParams(window.location.search).has('attribution_debug') ||
      window.localStorage.getItem('attributionDebugPanel') === '1';
  } catch {
    enabled = new URLSearchParams(window.location.search).has(
      'attribution_debug',
    );
  }
  if (!enabled || document.getElementById('attribution-debug-panel')) {
    return;
  }
  const panel = document.createElement('pre');
  panel.id = 'attribution-debug-panel';
  Object.assign(panel.style, {
    position: 'fixed',
    right: '12px',
    bottom: '12px',
    zIndex: '999999',
    maxWidth: '560px',
    margin: '0',
    padding: '10px 12px',
    color: '#7CFF7C',
    fontSize: '12px',
    lineHeight: '1.5',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
    pointerEvents: 'none',
    background: 'rgba(0,0,0,0.82)',
    borderRadius: '6px',
  });
  document.body.appendChild(panel);
  const render = () => {
    const debug = (window as any).__attributionDebug;
    if (!debug?.snapshot) {
      panel.textContent = `attribution debug\nurl=${window.location.href}\nNO_HOOK (SDK 未初始化或当前包不含 0.1.3)`;
      return;
    }
    const snap = debug.snapshot()?.[0] || {};
    panel.textContent = [
      'attribution debug',
      `url=${window.location.href}`,
      `endpoint=${snap.endpoint ?? '-'}`,
      `pending=${snap.pending ?? '-'} sent=${snap.sent ?? '-'} retried=${snap.retried ?? '-'} dropped=${snap.dropped ?? '-'} rejected=${snap.rejected ?? '-'}`,
      `lastError=${snap.lastError ?? '-'}`,
      `lastOutcomeAt=${snap.lastOutcomeAt ?? '-'}`,
      `storagePersistent=${snap.storagePersistent ?? '-'}`,
      `deviceId=${snap.deviceId ?? '-'}`,
    ].join('\n');
  };
  render();
  window.setInterval(render, 2000);
}

export function initAttribution(): BrowserTracker | null {
  if (initialized) {
    return tracker;
  }
  initialized = true;
  setupDebugPanel();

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

/**
 * 立即发送或合并发送：路由切换立即 flush，点击等高频事件 800ms 合并一次。
 * 让上报请求与用户操作同步可见，不必等 SDK 默认 5s 批量窗口。
 */
function scheduleFlush(immediate = false): void {
  const instance = tracker;
  if (!instance) {
    return;
  }
  if (immediate) {
    void instance.flush();
    return;
  }
  if (pendingFlushTimer) {
    return;
  }
  pendingFlushTimer = setTimeout(() => {
    pendingFlushTimer = null;
    void tracker?.flush();
  }, 800);
}

/** 登录信息刷新后写入，后续浏览/停留/点击事件自动带上登录人上下文。 */
export function setTrackingUserContext(
  context: null | TrackingUserContext,
): void {
  userContext = context;
  tracker?.setUserId(context?.userId?.trim() || null);
}

function collectUserParams(): Record<string, unknown> {
  if (!userContext) {
    return {};
  }
  return pickDefined({
    $tenant_id: userContext.mainId,
    $tenant_name: userContext.mainName,
    $user_id: userContext.userId,
    $user_name: userContext.username,
    $user_real_name: userContext.realName,
    $user_role: userContext.roleLabel,
  });
}

function pickDefined(values: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== '') {
      result[key] = value;
    }
  }
  return result;
}

function shouldTrackPath(path: string): boolean {
  return !path.startsWith('/auth');
}

function resolveRouteMeta(route: {
  meta?: Record<string, any>;
  name?: unknown;
  path: string;
}): RouteTrackingMeta {
  const pagePath = route.path || '/';
  const rawTitle = route.meta?.title;
  const feature = route.name ? String(route.name) : pagePath;
  return {
    feature,
    moduleKey: pagePath.split('/').filter(Boolean)[0] || 'root',
    pagePath,
    title: typeof rawTitle === 'string' ? $t(rawTitle) : '',
  };
}

function formatLocalTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function startDwell(route: {
  meta?: Record<string, any>;
  name?: unknown;
  path: string;
}): void {
  if (!shouldTrackPath(route.path)) {
    dwell = null;
    activeRoute = null;
    return;
  }
  const meta = resolveRouteMeta(route);
  activeRoute = meta;
  dwell = { ...meta, pageUrl: window.location.href, startedAt: Date.now() };
}

/** 上报上一段页面停留；不足 1s 的闪跳忽略，避免噪音。 */
function flushDwell(): void {
  const instance = tracker;
  const current = dwell;
  dwell = null;
  if (!instance || !current) {
    return;
  }
  const durationMs = Date.now() - current.startedAt;
  if (durationMs < 1000) {
    return;
  }
  const end = new Date();
  const start = new Date(end.getTime() - durationMs);
  try {
    instance.track('$PageStay', {
      pageId: current.feature,
      pageUrl: current.pageUrl,
      customParams: {
        $module_key: current.moduleKey,
        $page_id: current.feature,
        $page_stay_duration: Number((durationMs / 1000).toFixed(1)),
        $page_stay_end_time: formatLocalTime(end),
        $page_stay_start_time: formatLocalTime(start),
        $page_type: 'web',
        $route_name: current.feature,
        $route_path: current.pagePath,
        $title: current.title,
        $url: current.pageUrl,
        ...collectUserParams(),
      },
    });
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('[attribution] pageStay failed', error);
    }
  }
}

/** 注册在 app.use(router) 之前，确保首次进入也能记录 pageView 与停留计时。 */
export function setupAttributionPageTracking(router: Router): void {
  const instance = initAttribution();
  if (!instance || pageTrackingBound) {
    return;
  }
  pageTrackingBound = true;
  offPageView = router.afterEach((to) => {
    flushDwell();
    startDwell(to);
    if (!shouldTrackPath(to.path)) {
      return;
    }
    const meta = resolveRouteMeta(to);
    instance.pageView({
      pageId: meta.feature,
      pageUrl: window.location.href,
      pageTitle: meta.title || document.title,
      referrer: document.referrer,
      customParams: {
        $module_key: meta.moduleKey,
        $route_name: meta.feature,
        $route_path: meta.pagePath,
        ...collectUserParams(),
      },
    });
    scheduleFlush(true);
  });

  visibilityHandler = () => {
    if (document.visibilityState === 'hidden') {
      flushDwell();
      instance.flushOnExit();
      return;
    }
    if (!dwell) {
      startDwell(router.currentRoute.value);
    }
  };
  document.addEventListener('visibilitychange', visibilityHandler);

  pageHideHandler = () => {
    flushDwell();
    instance.flushOnExit();
  };
  window.addEventListener('pagehide', pageHideHandler);

  if (import.meta.hot) {
    import.meta.hot.dispose(() => teardownAttributionTracking());
  }
}

/** HMR 卸载旧模块时注销路由与生命周期监听，避免开发态重复上报。 */
function teardownAttributionTracking(): void {
  offPageView?.();
  offPageView = null;
  if (visibilityHandler) {
    document.removeEventListener('visibilitychange', visibilityHandler);
  }
  visibilityHandler = null;
  if (pageHideHandler) {
    window.removeEventListener('pagehide', pageHideHandler);
  }
  pageHideHandler = null;
  if (clickHandler) {
    document.removeEventListener('click', clickHandler, true);
  }
  clickHandler = null;
  if (pendingFlushTimer) {
    clearTimeout(pendingFlushTimer);
    pendingFlushTimer = null;
  }
  dwell = null;
  activeRoute = null;
  pageTrackingBound = false;
  uiTrackingBound = false;
  tracker?.destroy();
  tracker = null;
  initialized = false;
}

function clickActionType(element: HTMLElement, tag: string): string {
  const role = (element.getAttribute('role') || '').toLowerCase();
  if (role === 'menuitem') {
    return 'menu_click';
  }
  if (role === 'tab') {
    return 'tab_switch';
  }
  if (role === 'switch' || element.classList.contains('ant-switch')) {
    return 'toggle';
  }
  if (element.closest('.tabs-chrome__item')) {
    return 'tab_switch';
  }
  if (element.closest('.ant-pagination')) {
    return 'pagination';
  }
  if (tag === 'a') {
    return 'navigate';
  }
  if (element.classList.contains('ant-menu-item')) {
    return 'menu_click';
  }
  if (element.classList.contains('ant-tabs-tab')) {
    return 'tab_switch';
  }
  return 'click';
}

function handleClick(event: MouseEvent, instance: BrowserTracker): void {
  try {
    if (import.meta.env.VITE_ATTRIBUTION_TRACK_UI === 'false') {
      return;
    }
    const sample = Number(import.meta.env.VITE_ATTRIBUTION_CLICK_SAMPLE ?? 1);
    const sampleRate = Number.isFinite(sample)
      ? Math.min(Math.max(sample, 0), 1)
      : 1;
    if (sampleRate < 1 && Math.random() > sampleRate) {
      return;
    }
    const target = event.target as Element | null;
    if (!target || typeof target.closest !== 'function') {
      return;
    }
    if (!shouldTrackPath(window.location.pathname)) {
      return;
    }
    if (target.closest('[data-track-ignore]')) {
      return;
    }
    const element = target.closest(TRACKABLE_SELECTOR) as HTMLElement | null;
    if (!element) {
      return;
    }
    const tag = element.tagName.toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      return;
    }
    const text = String(element.dataset.trackText ?? element.textContent ?? '')
      .replaceAll(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
    const targetKey =
      element.dataset.trackId ||
      element.id ||
      element.getAttribute('name') ||
      element.getAttribute('aria-label') ||
      '';
    const dedupeKey = `${targetKey}|${text}|${activeRoute?.pagePath ?? ''}`;
    const now = Date.now();
    const last = recentClicks.get(dedupeKey);
    if (last !== undefined && now - last < 300) {
      return;
    }
    recentClicks.set(dedupeKey, now);
    if (recentClicks.size > 300) {
      recentClicks.clear();
    }
    instance.track('$UiClick', {
      pageId: activeRoute?.feature,
      pageUrl: window.location.href,
      customParams: {
        $action_type: clickActionType(element, tag),
        $feature_key:
          element.dataset.trackFeature || activeRoute?.feature || '',
        $module_key: activeRoute?.moduleKey ?? '',
        $route_name: activeRoute?.feature ?? '',
        $route_path: activeRoute?.pagePath ?? window.location.pathname,
        $target_key: targetKey,
        $target_tag: tag,
        $target_text: text,
        $title: activeRoute?.title ?? document.title,
        $url: window.location.href,
        ...collectUserParams(),
      },
    });
    scheduleFlush();
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('[attribution] uiClick failed', error);
    }
  }
}

/** 全局捕获交互点击（不改变默认行为），开关与采样可通过环境变量控制。 */
export function setupAttributionUiTracking(): void {
  if (
    uiTrackingBound ||
    import.meta.env.VITE_ATTRIBUTION_TRACK_UI === 'false'
  ) {
    return;
  }
  const instance = initAttribution();
  if (!instance) {
    return;
  }
  uiTrackingBound = true;
  clickHandler = (event) => handleClick(event, instance);
  document.addEventListener('click', clickHandler, true);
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
      ...collectUserParams(),
      $user_name: profile?.username || userContext?.username,
      $user_real_name: profile?.realName || userContext?.realName,
    },
  });
  scheduleFlush(true);
}

export function trackLogout(): void {
  tracker?.logout({ customParams: collectUserParams() });
  scheduleFlush(true);
}
