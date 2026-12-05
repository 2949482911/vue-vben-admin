/* 归因 MVP 静态原型：无后端依赖，所有数据为本地 mock。 */
const NAV = [
  { items: [{ key: 'ia', label: '归因 IA / 边界' }] },
  {
    group: '配置',
    items: [
      { key: 'sdk', label: 'SDK 接入策略' },
      { key: 'event_config', label: '事件配置' },
      { key: 'properties', label: '属性配置' },
      { key: 'config', label: '归因配置' },
    ],
  },
  {
    group: '归因数据',
    items: [
      { key: 'event_center', label: '事件中心' },
      { key: 'event_rejected', label: '上报诊断' },
      { key: 'results', label: '归因结果' },
      { key: 'unmatched', label: '未匹配诊断' },
      { key: 'callbacks', label: '回传监控' },
    ],
  },
];

const EVENT_STATUS = {
  0: { label: '非归因', tone: 'neutral' },
  1: { label: '待归因', tone: 'warning' },
  2: { label: '归因中', tone: 'info' },
  3: { label: '成功', tone: 'success' },
  4: { label: '未匹配', tone: 'danger' },
  5: { label: '失败', tone: 'danger' },
};

const CALLBACK_STATUS = {
  0: { label: '待回传', tone: 'neutral' },
  1: { label: '成功', tone: 'success' },
  2: { label: '失败', tone: 'danger' },
  3: { label: '超窗', tone: 'warning' },
};

const MODELS = ['LAST_CLICK', 'FIRST_CLICK', 'TIME_DECAY'];

const STRATEGIES = [
  {
    id: 'sdk_1',
    name: 'APP 生产入口',
    env: 'prod',
    accessType: 'app',
    sdkKey: 'sk_live_9f2a4d0c7b1e',
    config: '7 天点击归因',
    events: 12,
    links: ['巨量-付费监测', '腾讯-注册监测'],
    enabled: true,
    updated: '2026-12-03 10:24:16',
  },
  {
    id: 'sdk_2',
    name: '小程序测试入口',
    env: 'test',
    accessType: 'mini_program',
    sdkKey: 'sk_test_4c81b6e2a95f',
    config: '7 天点击 + IP 兜底',
    events: 8,
    links: ['测试环境监测链接'],
    enabled: true,
    updated: '2026-12-03 09:18:02',
  },
  {
    id: 'sdk_3',
    name: '落地页生产入口',
    env: 'prod',
    accessType: 'landing_page',
    sdkKey: 'sk_live_1a3d8c5e0b7f',
    config: '30 天点击归因',
    events: 5,
    links: ['落地页-JS SDK', '备用回传', '短剧落地页'],
    enabled: false,
    updated: '2026-12-02 18:46:31',
  },
];

const ATTRIBUTES = [
  {
    name: 'device_id',
    displayName: '设备 ID',
    type: 'STRING',
    category: 'DEVICE',
    required: true,
    system: true,
    defaultValue: '—',
    validationRegex: '^[A-Za-z0-9_-]{8,64}$',
    description: 'SDK/JS 上报的设备唯一标识',
  },
  {
    name: 'user_id',
    displayName: '用户 ID',
    type: 'STRING',
    category: 'USER',
    required: false,
    system: true,
    defaultValue: '—',
    validationRegex: '^.{1,64}$',
    description: '登录用户或业务侧用户标识',
  },
  {
    name: 'event_value',
    displayName: '事件值',
    type: 'MONEY',
    category: 'EVENT',
    required: true,
    system: true,
    defaultValue: '0',
    validationRegex: '^d+(.\d{1,2})?$',
    description: '付费金额、订单金额等事件价值',
  },
  {
    name: 'page_url',
    displayName: '页面地址',
    type: 'STRING',
    category: 'EVENT',
    required: false,
    system: true,
    defaultValue: '—',
    validationRegex: '^https?://',
    description: '落地页 / H5 当前页面地址',
  },
  {
    name: 'chapter_no',
    displayName: '剧集章节',
    type: 'NUMBER',
    category: 'CUSTOM',
    required: false,
    system: false,
    defaultValue: '—',
    validationRegex: '^d+$',
    description: '短剧业务扩展属性',
  },
  {
    name: 'pay_wall',
    displayName: '付费点',
    type: 'STRING',
    category: 'CUSTOM',
    required: false,
    system: false,
    defaultValue: '—',
    validationRegex: '^.{0,32}$',
    description: '付费墙 / 解锁点位标识',
  },
];

const ATTRIBUTION_CONFIGS = [
  {
    name: '7 天点击归因',
    model: 'LAST_CLICK',
    click: 7,
    exposure: 1,
    ip: 1,
    callback: 7,
    isDefault: true,
    version: 3,
    description: '默认短剧投放配置，优先点击 ID，再按 IP 兜底',
  },
  {
    name: '30 天长周期归因',
    model: 'FIRST_CLICK',
    click: 30,
    exposure: 7,
    ip: 3,
    callback: 30,
    isDefault: false,
    version: 2,
    description: '长决策周期项目使用，首次点击优先',
  },
  {
    name: '7 天点击 + IP 兜底',
    model: 'TIME_DECAY',
    click: 7,
    exposure: 1,
    ip: 1,
    callback: 7,
    isDefault: false,
    version: 1,
    description: '小程序测试入口使用，按时间衰减分配权重',
  },
];

const EVENTS = [
  {
    eventId: '1928374655647382910',
    clientEventId: 'ce_9f2a4d0c-01',
    dedupeKey: 'dedupe_9f2a4d0c',
    eventName: 'pay_success',
    eventValue: '¥68.00',
    time: '2026-12-03 10:42:18',
    sdkApp: 'APP 生产入口',
    status: 3,
    deviceMasked: 'a3f9***8c21',
    result: 'ID_MATCH / click_id / 成功 / ¥68.00',
    custom: '{"chapter":"01","payWall":"episode_08"}',
    extra: '{"os":"iOS","appVersion":"1.8.2"}',
    context: {
      link: 'tracking_link_id=tl_001 / channel=juliang',
      ad: 'campaign=1836283940281740001 / adgroup=...0912 / material=mt_53ab',
      content: 'content_id=41000369387 / episode=1',
      page: 'landing_id=2127961947243610114',
    },
  },
  {
    eventId: '1928374655647382911',
    clientEventId: 'ce_4c81b6e2-02',
    dedupeKey: 'dedupe_4c81b6e2',
    eventName: 'pay_success',
    eventValue: '¥128.00',
    time: '2026-12-03 10:38:04',
    sdkApp: 'APP 生产入口',
    status: 2,
    deviceMasked: '7b2c***91de',
    result: 'IP_MATCH / ip / 待回传 / ¥128.00',
    custom: '{"chapter":"02","payWall":"episode_11"}',
    extra: '{"os":"Android","appVersion":"1.8.2"}',
    context: {
      link: 'tracking_link_id=tl_002 / channel=tencent',
      ad: 'campaign=1836283940281740002 / adgroup=...0913 / material=mt_53ac',
      content: 'content_id=41000369388 / episode=2',
      page: 'landing_id=2127961947243610115',
    },
  },
  {
    eventId: '1928374655647382912',
    clientEventId: 'ce_1a3d8c5e-03',
    dedupeKey: 'dedupe_1a3d8c5e',
    eventName: 'register',
    eventValue: '¥6.00',
    time: '2026-12-03 10:31:27',
    sdkApp: '小程序测试入口',
    status: 3,
    deviceMasked: '9d1e***04aa',
    result: 'ID_MATCH / device_id / 成功 / ¥6.00',
    custom: '{}',
    extra: '{"os":"iOS"}',
    context: {
      link: 'tracking_link_id=tl_001 / channel=juliang',
      ad: 'campaign=1836283940281740003 / adgroup=...0914 / material=mt_53ad',
      content: 'content_id=41000369389 / episode=3',
      page: 'landing_id=2127961947243610114',
    },
  },
  {
    eventId: '1928374655647382914',
    clientEventId: 'ce_8b2c44d1-05',
    dedupeKey: 'dedupe_8b2c44d1',
    eventName: 'pay_success',
    eventValue: '¥198.00',
    time: '2026-12-03 10:11:09',
    sdkApp: 'APP 生产入口',
    status: 3,
    deviceMasked: 'e8f4***1b20',
    result: 'ID_MATCH / oaid / 成功 / ¥198.00',
    custom: '{}',
    extra: '{"os":"iOS"}',
    context: {
      link: 'tracking_link_id=tl_001 / channel=juliang',
      ad: 'campaign=1836283940281740005 / adgroup=...0916 / material=mt_53af',
      content: 'content_id=41000369390 / episode=4',
      page: 'landing_id=2127961947243610114',
    },
  },
  {
    eventId: '1928374655647382916',
    clientEventId: 'ce_38dd0a12-07',
    dedupeKey: 'dedupe_38dd0a12',
    eventName: 'retention_d1',
    eventValue: '—',
    time: '2026-12-03 09:55:12',
    sdkApp: '小程序测试入口',
    status: 4,
    deviceMasked: '11ac***7db0',
    result: 'NO_CLICK · OUT_OF_WINDOW',
    custom: '{}',
    extra: '{"os":"iOS"}',
    context: {
      link: 'tracking_link_id=tl_002 / channel=tencent',
      ad: 'campaign=1836283940281740006 / adgroup=...0917',
      content: '—',
      page: 'landing_id=2127961947243610114',
    },
  },
  {
    eventId: '1928374655647382917',
    clientEventId: 'ce_6fa12b03-08',
    dedupeKey: 'dedupe_6fa12b03',
    eventName: 'page_view',
    eventValue: '—',
    time: '2026-12-03 09:48:31',
    sdkApp: 'APP 生产入口',
    status: 0,
    deviceMasked: 'b6d4***09e1',
    result: '非归因事件，仅落库',
    custom: '{"internal":"debug"}',
    extra: '{"os":"iOS"}',
    context: {
      link: 'tracking_link_id=tl_001 / channel=juliang',
      ad: '—',
      content: '—',
      page: '—',
    },
  },
];

const EVENT_DEFINITIONS = [
  {
    eventName: 'pay_success',
    version: 3,
    eventDisplayName: '付费成功',
    eventType: 'behavior',
    category: 'STANDARD',
    isSystem: true,
    status: 1,
    isAttribution: true,
    isCallback: true,
    callbackEventType: 'PAY',
    callbackPriority: 100,
    windowOverride: 7,
    attributes: ['device_id', 'user_id', 'amount'],
    boundStrategies: ['APP 生产入口', '小程序测试入口'],
  },
  {
    eventName: 'register',
    version: 2,
    eventDisplayName: '注册',
    eventType: 'behavior',
    category: 'STANDARD',
    isSystem: true,
    status: 1,
    isAttribution: true,
    isCallback: true,
    callbackEventType: 'REGISTER',
    callbackPriority: 80,
    windowOverride: 7,
    attributes: ['device_id', 'user_id'],
    boundStrategies: ['APP 生产入口', '小程序测试入口'],
  },
  {
    eventName: 'retention_d1',
    version: 1,
    eventDisplayName: '次日留存',
    eventType: 'behavior',
    category: 'CUSTOM',
    isSystem: false,
    status: 1,
    isAttribution: true,
    isCallback: false,
    callbackEventType: 'RETENTION',
    callbackPriority: 40,
    windowOverride: 0,
    attributes: ['device_id'],
    boundStrategies: ['APP 生产入口'],
  },
  {
    eventName: 'episode_unlock',
    version: 1,
    eventDisplayName: '剧情解锁',
    eventType: 'behavior',
    category: 'CUSTOM',
    isSystem: false,
    status: 9,
    isAttribution: false,
    isCallback: false,
    callbackEventType: '',
    callbackPriority: 0,
    windowOverride: 0,
    attributes: ['device_id'],
    boundStrategies: ['小程序测试入口'],
  },
  {
    eventName: 'page_view',
    version: 1,
    eventDisplayName: '页面浏览',
    eventType: 'behavior',
    category: 'STANDARD',
    isSystem: true,
    status: 1,
    isAttribution: false,
    isCallback: false,
    callbackEventType: '',
    callbackPriority: 0,
    windowOverride: 0,
    attributes: ['device_id', 'page_url'],
    boundStrategies: ['落地页生产入口'],
  },
];

const REJECTED = [
  {
    time: '2026-12-03 10:44:02',
    reason: '未注册事件',
    code: 'EVENT_NOT_REGISTERED',
    eventName: 'pay_success_v2',
    sdkApp: 'APP 生产入口',
    device: 'a3f9***8c21',
    message: '事件 pay_success_v2 未注册',
    count: 318,
  },
  {
    time: '2026-12-03 10:41:30',
    reason: '已注册未绑定',
    code: 'EVENT_NOT_ENABLED',
    eventName: 'retention_d1',
    sdkApp: '落地页生产入口',
    device: '7b2c***91de',
    message: '事件未绑定到当前 SDK 策略',
    count: 164,
  },
  {
    time: '2026-12-03 10:38:12',
    reason: 'SDK 策略停用',
    code: 'SDK_APP_DISABLED',
    eventName: 'pay_success',
    sdkApp: '落地页生产入口',
    device: '9d1e***04aa',
    message: 'SDK 接入策略已停用',
    count: 57,
  },
  {
    time: '2026-12-03 10:34:55',
    reason: '重复上报',
    code: 'DUPLICATE',
    eventName: 'pay_success',
    sdkApp: 'APP 生产入口',
    device: '52bc***9f01',
    message: 'client_event_id 已存在，返回 duplicate=true',
    count: 218,
  },
  {
    time: '2026-12-03 10:22:51',
    reason: 'Schema 校验失败',
    code: 'SCHEMA_INVALID',
    eventId: '1928374655647382913',
    eventName: 'pay_success',
    sdkApp: '落地页生产入口',
    device: '52bc***9f01',
    message: 'event_value 必须为正数',
    count: 92,
  },
  {
    time: '2026-12-03 10:18:09',
    reason: '事件停用',
    code: 'EVENT_DISABLED',
    eventName: 'episode_unlock',
    sdkApp: '小程序测试入口',
    device: '6c1d***02f4',
    message: '事件定义已停用，拒绝上报',
    count: 41,
  },
];

const RESULTS = [
  {
    eventId: '1928374655647382910',
    eventName: '付费成功',
    eventType: 'PAY',
    time: '2026-12-03 10:42:18',
    value: '¥68.00',
    model: 'LAST_CLICK',
    configVersion: 'v3',
    configName: '7 天点击归因',
    matchType: 'ID_MATCH',
    matchDeviceId: 'click_id',
    confidence: '0.98',
    callback: 1,
    campaignId: '1836283940281740001',
    adgroupId: '1836283940281740912',
    materialId: 'mt_53ab',
    clickId: 'clk_9f2a4d0c',
  },
  {
    eventId: '1928374655647382911',
    eventName: '付费成功',
    eventType: 'PAY',
    time: '2026-12-03 10:38:04',
    value: '¥128.00',
    model: 'LAST_CLICK',
    configVersion: 'v3',
    configName: '7 天点击归因',
    matchType: 'IP_MATCH',
    matchDeviceId: 'ip',
    confidence: '0.91',
    callback: 0,
    campaignId: '1836283940281740002',
    adgroupId: '1836283940281740913',
    materialId: 'mt_53ac',
    clickId: 'clk_4c81b6e2',
  },
  {
    eventId: '1928374655647382912',
    eventName: '注册',
    eventType: 'REGISTER',
    time: '2026-12-03 10:31:27',
    value: '¥6.00',
    model: 'FIRST_CLICK',
    configVersion: 'v2',
    configName: '7 天点击 + IP 兜底',
    matchType: 'ID_MATCH',
    matchDeviceId: 'device_id',
    confidence: '0.87',
    callback: 1,
    campaignId: '1836283940281740003',
    adgroupId: '1836283940281740914',
    materialId: 'mt_53ad',
    clickId: 'clk_1a3d8c5e',
  },
  {
    eventId: '1928374655647382914',
    eventName: '付费成功',
    eventType: 'PAY',
    time: '2026-12-03 10:11:09',
    value: '¥198.00',
    model: 'TIME_DECAY',
    configVersion: 'v3',
    configName: '7 天点击归因',
    matchType: 'ID_MATCH',
    matchDeviceId: 'oaid',
    confidence: '0.96',
    callback: 1,
    campaignId: '1836283940281740005',
    adgroupId: '1836283940281740916',
    materialId: 'mt_53af',
    clickId: 'clk_8b2c44d1',
  },
];

const UNMATCHED = [
  {
    time: '2026-12-03 10:41:22',
    name: '付费成功',
    reason: 'NO_CLICK',
    device: 'a3f9***8c21',
    candidates: 0,
    desc: '该设备 7 天内无点击',
  },
  {
    time: '2026-12-03 10:37:19',
    name: '注册',
    reason: 'OUT_OF_WINDOW',
    device: '7b2c***91de',
    candidates: 1,
    desc: '最近点击已超过 7 天',
  },
  {
    time: '2026-12-03 10:29:06',
    name: '付费成功',
    reason: 'MULTI_CANDIDATE',
    device: '9d1e***04aa',
    candidates: 3,
    desc: '3 条点击置信度接近',
  },
  {
    time: '2026-12-03 10:16:44',
    name: '次日留存',
    reason: 'ID_MISSING',
    device: '—',
    candidates: 0,
    desc: '未上报设备标识',
  },
  {
    time: '2026-12-03 09:42:37',
    name: '注册',
    reason: 'LATE_DROPPED',
    device: 'e8f4***1b20',
    candidates: 1,
    desc: '上报时间超出迟到窗口',
  },
];

const CALLBACKS = [
  {
    platform: '巨量引擎',
    event: '付费成功',
    status: 1,
    retry: '0 / 0',
    http: 200,
    code: '0',
    message: 'success',
    requestId: 'req_9f2a',
    time: '2026-12-03 10:42:20',
  },
  {
    platform: '巨量引擎',
    event: '付费成功',
    status: 2,
    retry: '0 / 0',
    http: 500,
    code: '10021',
    message: 'timeout',
    requestId: 'req_4c81',
    time: '2026-12-03 10:39:11',
  },
  {
    platform: '腾讯广告',
    event: '注册',
    status: 1,
    retry: '0 / 0',
    http: 200,
    code: '0',
    message: 'ok',
    requestId: 'req_1a3d',
    time: '2026-12-03 10:32:04',
  },
  {
    platform: '腾讯广告',
    event: '付费成功',
    status: 2,
    retry: '0 / 0',
    http: 500,
    code: '10021',
    message: 'invalid signature',
    requestId: 'req_7e1f',
    time: '2026-12-03 10:24:18',
  },
  {
    platform: 'vivo',
    event: '注册',
    status: 1,
    retry: '0 / 0',
    http: 200,
    code: '0',
    message: 'success',
    requestId: 'req_8b2c',
    time: '2026-12-03 10:17:40',
  },
  {
    platform: 'OPPO',
    event: '付费成功',
    status: 0,
    retry: '0 / 0',
    http: '—',
    code: '—',
    message: 'waiting',
    requestId: '—',
    time: '2026-12-03 10:09:52',
  },
];

const CONFIRMED = [
  'MVP-1 三模型：LAST_CLICK / FIRST_CLICK / TIME_DECAY；matchType（ID_MATCH/IP_MATCH/NO_MATCH）与 matchDeviceId 分开返回。',
  '广告维度缺失统一 null，19 位 ID 字符串，空值显示 —。',
  '事件中心状态：0 非归因 / 1 待归因 / 2 归因中 / 3 成功 / 4 未匹配 / 5 失败；准入失败、Schema 失败、重复都只进上报诊断。',
  '回传摘要固定 httpStatus/code/message/requestId；MVP-1 单次尝试，重试/导出为 P1。',
  '结果详情走 GET /attribution/result/{eventId}；事件详情走 GET /attribution/event/{eventId}。',
  '权限前后端都做；项目下拉只展示 attributionEnabled=true。',
];

const state = {
  page: (location.hash || '#ia').slice(1),
  drawer: '',
  resultId: '',
  eventDetailId: '',
  eventConfigName: '',
  debugStrategy: '',
  debugSent: false,
  pendingImpact: '',
  debugEvent: 'pay_success',
  accessType: 'app',
  env: 'prod',
  sdkEnabled: true,
  boundEventStrategies: ['APP 生产入口', '小程序测试入口'],
  eventStatus: 1,
  strategyBoundEvents: [
    'pay_success',
    'register',
    'retention_d1',
    'episode_unlock',
  ],
};

const esc = (value) =>
  String(value ?? '—')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const idText = (value) => value || '—';
const configText = (row) => row.configVersion || row.configName || '—';
const tag = (text, tone = 'neutral') =>
  `<span class="atp-tag atp-tag-${tone}">${esc(text)}</span>`;
const pageHead = (title, desc, action = '') => `
  <div class="atp-pagehead">
    <div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>
    <div class="atp-pagehead-actions"><span class="atp-tag atp-tag-info">项目：末班地铁</span>${action}</div>
  </div>`;

function kpi(label, value, sub = '') {
  return `<div class="atp-kpi"><div class="atp-kpi-label">${esc(label)}</div><div class="atp-kpi-value">${esc(value)}</div>${sub ? `<div class="atp-kpi-sub">${esc(sub)}</div>` : ''}</div>`;
}

function iaPage() {
  return `
    ${pageHead('归因 IA / 菜单结构', '归因是项目级能力；不新增空间/工作台，菜单与项目数据范围由后端权限控制。')}
    <div class="atp-ia-grid">
      <div class="atp-panel">
        <div class="atp-panel-title">项目上下文菜单</div>
        <div class="atp-tree-root">项目 · 末班地铁</div>
        <div class="atp-tree-branch">
          <div class="atp-tree-group">配置</div>
          <div class="atp-tree-item current">SDK 接入策略</div>
          <div class="atp-tree-item">事件配置</div>
          <div class="atp-tree-item">属性配置</div>
          <div class="atp-tree-item">归因配置</div>
          <div class="atp-tree-group">归因数据</div>
          <div class="atp-tree-item">事件中心</div>
          <div class="atp-tree-item">归因结果</div>
          <div class="atp-tree-item">未匹配诊断</div>
          <div class="atp-tree-item">回传监控</div>
        </div>
        <div class="atp-note">不出现“归因空间/归因工作台”入口；仅购买归因套餐时只开放归因菜单与 API。</div>
      </div>
      <div class="atp-stack">
        <div class="atp-panel">
          <div class="atp-panel-title">产品边界</div>
          <ul class="atp-checklist">
            <li>一个项目可有多条 SDK 接入策略，每条独立绑定归因配置、启用事件、监测链接。</li>
            <li>MVP-1：上报→去重→校验→归因→结果→回传→查询；不做曝光、多触点、再归因、创意 DNA。</li>
            <li>权限前后端都做：后端项目白名单+main/org 校验；前端菜单隐藏，并用 /attribution/project/options 过滤项目下拉。</li>
          </ul>
        </div>
        <div class="atp-panel">
          <div class="atp-panel-title">接入策略字段</div>
          <div class="atp-chip-row">
            ${tag('sdkKey')}${tag('attributionConfigId')}${tag('enabledEventIds')}${tag('trackingLinks')}
            ${tag('env', 'success')}${tag('access_type', 'success')}${tag('sdk_enabled')}
          </div>
          <div class="atp-help">env=prod|test（默认 prod）；access_type=app|mini_program|landing_page|server；测试/生产独立 sdkKey。</div>
        </div>
      </div>
    </div>
    <div class="atp-panel">
      <div class="atp-panel-title">评审确认口径</div>
      <ol class="atp-questions">${CONFIRMED.map((item) => `<li>${esc(item)}</li>`).join('')}</ol>
    </div>`;
}

function strategyPage() {
  return `
    ${pageHead(
      'SDK 接入策略',
      '一个项目可有多条接入策略；列表展示 env、access_type、sdkKey、归因配置、启用事件数、监测链接与 sdk_enabled.',
      '<button class="atp-btn atp-btn-primary" data-open-strategy>新建接入策略</button>',
    )}
    <div class="atp-filterbar">
      <span class="atp-filter-label">项目</span><span class="atp-readonly-control">末班地铁 · 2127100000000000001</span>
      <input class="atp-input" placeholder="搜索 sdkKey / 策略名称" />
      <select class="atp-select"><option>全部环境</option><option>生产</option><option>测试</option></select>
      <select class="atp-select"><option>全部状态</option><option>启用</option><option>停用</option></select>
      <button class="atp-btn" type="button">查询</button>
    </div>
    <div class="atp-strategy-list">
      ${STRATEGIES.map(
        (item) => `
        <div class="atp-strategy">
          <div class="atp-strategy-main">
            <div class="atp-strategy-title">
              <strong>${esc(item.name)}</strong>
              ${tag(item.env === 'prod' ? '生产' : '测试', item.env === 'prod' ? 'success' : 'warning')}
              ${tag({ app: 'APP', mini_program: '小程序', landing_page: '落地页', server: '服务端' }[item.accessType])}
              ${tag(item.enabled ? '启用' : '停用', item.enabled ? 'success' : 'neutral')}
              ${tag('密钥已配置', 'info')}
            </div>
            <div class="atp-sdkkey"><code>${esc(item.sdkKey)}</code><button class="atp-mini-btn" type="button">复制</button></div>
          </div>
          <div class="atp-strategy-metrics">
            <div><span>归因配置</span><strong>${esc(item.config)}</strong></div>
            <div><span>启用事件</span><strong>${item.events} 个</strong></div>
            <div><span>监测链接</span><strong>${item.links.length} 条</strong></div>
            <div><span>最近修改</span><strong>${esc(item.updated)}</strong></div>
          </div>
          <div class="atp-strategy-foot">
            <div class="atp-chip-row">${item.links.map((link) => tag(link, 'info')).join('')}</div>
            <div class="atp-row-actions"><button class="atp-link-btn" type="button">查看 SDK</button><button class="atp-link-btn" data-debug-strategy="${item.name}" ${item.env === 'test' ? '' : 'disabled title="事件调试台仅测试环境可用"'} type="button">事件调试台${item.env === 'test' ? '' : '（仅测试）'}</button><button class="atp-link-btn" data-open-strategy type="button">编辑</button></div>
          </div>
        </div>`,
      ).join('')}
    </div>`;
}

function eventCenterPage() {
  return `
    ${pageHead('事件中心', '仅展示已注册、已绑定当前接入策略且通过入口校验的事件；被拒绝请求进入上报诊断。')}
    <div class="atp-filterbar">
      <span class="atp-filter-label">项目</span><span class="atp-readonly-control">末班地铁</span>
      <select class="atp-select"><option>全部接入策略</option><option>APP 生产入口</option><option>小程序测试入口</option></select>
      <input class="atp-input" placeholder="事件名称" />
      <select class="atp-select"><option>全部事件类型</option>${[...new Set(EVENT_DEFINITIONS.map((event) => event.eventType))].map((type) => `<option>${type}</option>`).join('')}</select>
      <select class="atp-select"><option>全部状态</option>${Object.entries(
        EVENT_STATUS,
      )
        .map(([key, meta]) => `<option>${key} · ${meta.label}</option>`)
        .join('')}</select>
      <input class="atp-input atp-input-id" placeholder="clientEventId / eventId" />
      <button class="atp-btn atp-btn-primary" type="button">查询</button>
    </div>
    <div class="atp-kpi-grid">
      ${kpi('事件总数', '12,846', '全部落库')}${kpi('有效事件', '11,290', '通过入口校验')}
      ${kpi('非归因', '156', '仅落库')}${kpi('未匹配', '294', '进入诊断')}
    </div>
    <div class="atp-table-wrap">
      <table class="atp-table atp-event-table">
        <thead><tr><th>事件时间</th><th>事件名 / 类型</th><th>事件值</th><th>接入策略</th><th>状态</th><th>脱敏设备</th><th>dedupe / clientEventId</th></tr></thead>
        <tbody>${EVENTS.map((event) => {
          const meta = EVENT_STATUS[event.status];
          const def = EVENT_DEFINITIONS.find(
            (item) => item.eventName === event.eventName,
          );
          const displayName = def?.eventDisplayName || event.eventName;
          const eventType = def?.eventType || 'behavior';
          return `<tr data-event-id="${event.eventId}">
            <td class="atp-mono">${event.time}</td>
            <td><div class="atp-strong">${event.eventName} · ${displayName}</div><div class="atp-muted">${eventType}</div></td>
            <td>${event.eventValue}</td><td>${event.sdkApp}</td>
            <td>${tag(meta.label, meta.tone)}</td><td class="atp-mono">${event.deviceMasked}</td>
            <td class="atp-mono atp-muted">${event.dedupeKey}<br>${event.clientEventId}</td></tr>`;
        }).join('')}</tbody>
      </table>
    </div>`;
}

function resultPage() {
  return `
    ${pageHead(
      '归因结果',
      '按项目、事件、campaignId、adgroupId、materialId、时间、模型和回传状态筛选；点击行查看完整归因链路.',
      `<button class="atp-btn atp-btn-ghost" disabled type="button">导出结果 ${tag('P1', 'warning')}</button>`,
    )}
    <div class="atp-filterbar">
      <span class="atp-filter-label">项目</span><span class="atp-readonly-control">末班地铁</span>
      <input class="atp-input" placeholder="事件名称" />
      <input class="atp-input atp-input-id" placeholder="campaignId" />
      <input class="atp-input atp-input-id" placeholder="adgroupId" />
      <input class="atp-input atp-input-id" placeholder="materialId" />
      <input class="atp-input atp-input-time" value="2026-12-01 00:00:00" />
      <span class="atp-filter-label">至</span><input class="atp-input atp-input-time" value="2026-12-03 23:59:59" />
      <select class="atp-select"><option>全部模型</option>${MODELS.map((model) => `<option>${model}</option>`).join('')}</select>
      <select class="atp-select"><option>全部回传状态</option><option>成功</option><option>待回传</option><option>失败</option><option>超窗</option></select>
      <button class="atp-btn atp-btn-primary" type="button">查询</button>
    </div>
    <div class="atp-kpi-grid">
      ${kpi('事件数', '12,846', '近 3 天')}${kpi('归因数', '9,732', '含广告维度')}${kpi('匹配率', '75.8%', 'ID / IP 匹配')}
      ${kpi('归因金额', '¥486,200', '事件 value 汇总')}${kpi('回传成功率', '97.2%', 'MVP 单次尝试')}
    </div>
    <div class="atp-table-wrap">
      <table class="atp-table">
        <thead><tr><th>事件 / 时间</th><th>事件值</th><th>广告维度（campaign / adgroup / material）</th><th>匹配</th><th>模型 / 配置</th><th>回传</th></tr></thead>
        <tbody>${RESULTS.map(
          (row) => `
          <tr data-result-id="${row.eventId}">
            <td><div class="atp-strong">${row.eventName} ${tag(row.eventType, 'info')}</div><div class="atp-mono atp-muted">${row.time}</div></td>
            <td class="atp-strong">${row.value}</td>
            <td><div class="atp-mono">campaign ${idText(row.campaignId)}</div><div class="atp-mono atp-muted">adgroup ${idText(row.adgroupId)} · material ${idText(row.materialId)}</div></td>
            <td><div>${row.matchType}</div><div class="atp-muted">matchDeviceId: ${row.matchDeviceId} · 置信度 ${row.confidence}</div></td>
            <td><div>${row.model}</div><div class="atp-muted">${configText(row)}</div></td>
            <td>${tag(CALLBACK_STATUS[row.callback].label, CALLBACK_STATUS[row.callback].tone)}</td>
          </tr>`,
        ).join('')}</tbody>
      </table>
    </div>`;
}

function unmatchedPage() {
  const counts = {
    NO_CLICK: 128,
    OUT_OF_WINDOW: 76,
    MULTI_CANDIDATE: 41,
    ID_MISSING: 28,
    LATE_DROPPED: 9,
  };
  const labels = {
    NO_CLICK: '无点击记录',
    OUT_OF_WINDOW: '超出归因窗口',
    MULTI_CANDIDATE: '多候选无法判定',
    ID_MISSING: '设备/ID 缺失',
    LATE_DROPPED: '迟到丢弃',
  };
  return `
    ${pageHead(
      '未匹配诊断',
      '后端直接返回 reason/candidateCount/deviceMasked；原始设备 ID 与 matchTrace 只在详情返回.',
      `<button class="atp-btn atp-btn-ghost" disabled type="button">导出未匹配 ${tag('P1', 'warning')}</button>`,
    )}
    <div class="atp-filterbar">
      <span class="atp-filter-label">项目</span><span class="atp-readonly-control">末班地铁</span>
      <input class="atp-input" placeholder="事件名称" />
      <select class="atp-select"><option>全部原因</option>${Object.entries(
        labels,
      )
        .map(([key, label]) => `<option>${label}</option>`)
        .join('')}</select>
      <input class="atp-input atp-input-time" value="2026-12-01 00:00:00" />
      <button class="atp-btn atp-btn-primary" type="button">查询</button>
    </div>
    <div class="atp-kpi-grid">
      ${kpi('未匹配事件', '282', '近 3 天')}${kpi('无点击', '128', '45%')}${kpi('超窗 / 迟到', '85', '30%')}${kpi('多候选', '41', '15%')}
    </div>
    <div class="atp-two-col">
      <div class="atp-panel">
        <div class="atp-panel-title">原因分布</div>
        <div class="atp-bars">${Object.entries(counts)
          .map(
            ([key, count]) => `
          <div class="atp-bar-row"><span class="atp-bar-label">${labels[key]}</span><span class="atp-bar-track"><span style="width:${Math.max(Math.round((count / 282) * 100), 4)}%"></span></span><span class="atp-bar-value">${count}</span></div>`,
          )
          .join('')}</div>
      </div>
      <div class="atp-panel">
        <div class="atp-panel-title">诊断提示</div>
        <ul class="atp-checklist"><li>无点击占比最高：优先检查监测链接跳转与 click_token 回传。</li><li>超窗事件集中在旧素材：核对 7 天窗口与迟到窗口。</li><li>多候选需要结合详情中的 matchTrace 候选置信度判断。</li></ul>
      </div>
    </div>
    <div class="atp-table-wrap">
      <table class="atp-table"><thead><tr><th>时间</th><th>事件</th><th>原因</th><th>脱敏设备</th><th>候选数</th><th>说明</th></tr></thead>
      <tbody>${UNMATCHED.map((row) => `<tr><td class="atp-mono">${row.time}</td><td class="atp-strong">${row.name}</td><td>${tag(row.reason, 'danger')}</td><td class="atp-mono">${row.device}</td><td>${row.candidates}</td><td class="atp-muted">${row.desc}</td></tr>`).join('')}</tbody></table>
    </div>`;
}

function callbacksPage() {
  return `
    ${pageHead(
      '回传监控',
      'MVP-1 只尝试一次；status 只展示成功/失败/待回传/超窗，retryCount=0、maxRetry=0、nextRetryTime=null.',
      `<button class="atp-btn atp-btn-ghost" disabled type="button">重试筛选结果 ${tag('P1', 'warning')}</button>`,
    )}
    <div class="atp-filterbar">
      <span class="atp-filter-label">项目</span><span class="atp-readonly-control">末班地铁</span>
      <select class="atp-select"><option>全部平台</option><option>巨量引擎</option><option>腾讯广告</option><option>vivo</option><option>OPPO</option></select>
      <input class="atp-input" placeholder="事件名称" />
      <select class="atp-select"><option>全部状态</option><option>成功</option><option>失败</option><option>待回传</option><option>超窗</option></select>
      <input class="atp-input atp-input-time" value="2026-12-01 00:00:00" />
      <button class="atp-btn atp-btn-primary" type="button">查询</button>
    </div>
    <div class="atp-kpi-grid">
      ${kpi('回传请求', '9,732', '成功 9,459')}${kpi('成功率', '97.2%', 'MVP 单次尝试')}${kpi('失败', '273', '无自动重试')}${kpi('待回传', '84', 'nextRetryTime=null')}
    </div>
    <div class="atp-table-wrap">
      <table class="atp-table"><thead><tr><th>平台 / 事件</th><th>状态</th><th>重试 (P1)</th><th>HTTP</th><th>code</th><th>message</th><th>requestId</th><th>时间</th></tr></thead>
      <tbody>${CALLBACKS.map((row) => `<tr><td><div class="atp-strong">${row.platform}</div><div class="atp-muted">${row.event}</div></td><td>${tag(CALLBACK_STATUS[row.status].label, CALLBACK_STATUS[row.status].tone)}</td><td>${row.retry}<div class="atp-muted">nextRetryTime: null</div></td><td>${row.http}</td><td>${row.code}</td><td class="atp-mono">${row.message}</td><td class="atp-mono">${row.requestId}</td><td class="atp-mono">${row.time}</td></tr>`).join('')}</tbody></table>
    </div>`;
}

function propertiesPage() {
  const systemCount = ATTRIBUTES.filter((item) => item.system).length;
  const requiredCount = ATTRIBUTES.filter((item) => item.required).length;
  const categoryCount = new Set(ATTRIBUTES.map((item) => item.category)).size;
  const typeLabel = {
    STRING: '字符串',
    NUMBER: '数字',
    BOOLEAN: '布尔',
    DATE: '时间',
    JSON: 'JSON',
    MONEY: '金额',
  };
  const categoryLabel = {
    DEVICE: '设备',
    USER: '用户',
    EVENT: '事件',
    CUSTOM: '自定义',
  };
  return `
    ${pageHead(
      '属性配置',
      '维护事件属性 Schema：上报契约、必填校验、正则与默认值；事件配置只关联属性，不在事件内重复定义。',
      '<button class="atp-btn atp-btn-primary" type="button">新建属性</button>',
    )}
    <div class="atp-kpi-grid">
      ${kpi('属性总数', String(ATTRIBUTES.length), '全部 Schema')}
      ${kpi('系统属性', String(systemCount), '内置不可删除')}
      ${kpi('必填属性', String(requiredCount), '上报强校验')}
      ${kpi('分类覆盖', String(categoryCount), '设备/用户/事件/自定义')}
    </div>
    <div class="atp-filterbar">
      <input class="atp-input" placeholder="属性名称 / 显示名" />
      <select class="atp-select"><option>全部类型</option>${Object.entries(
        typeLabel,
      )
        .map(([value, label]) => `<option>${value} · ${label}</option>`)
        .join('')}</select>
      <select class="atp-select"><option>全部分类</option>${Object.entries(
        categoryLabel,
      )
        .map(([value, label]) => `<option>${label}</option>`)
        .join('')}</select>
      <select class="atp-select"><option>全部状态</option><option>启用</option><option>停用</option></select>
      <button class="atp-btn atp-btn-primary" type="button">查询</button>
      <button class="atp-btn" type="button">重置</button>
    </div>
    <div class="atp-table-wrap">
      <table class="atp-table">
        <thead><tr><th>属性名 / 显示名</th><th>类型</th><th>分类</th><th>必填</th><th>系统属性</th><th>默认值</th><th>校验正则</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${ATTRIBUTES.map(
          (item) => `<tr>
          <td><div class="atp-strong">${esc(item.displayName)}</div><div class="atp-mono atp-muted">${esc(item.name)}</div></td>
          <td>${tag(typeLabel[item.type] || item.type, 'info')}</td>
          <td>${tag(categoryLabel[item.category] || item.category)}</td>
          <td>${tag(item.required ? '是' : '否', item.required ? 'danger' : 'neutral')}</td>
          <td>${tag(item.system ? '系统内置' : '自定义', item.system ? 'warning' : 'neutral')}</td>
          <td class="atp-mono">${esc(item.defaultValue)}</td>
          <td class="atp-mono atp-muted">${esc(item.validationRegex)}</td>
          <td>${tag('启用', 'success')}</td>
          <td><button class="atp-link-btn" type="button">编辑</button> <button class="atp-link-btn" type="button" ${item.system ? 'disabled' : ''}>停用</button></td>
        </tr>`,
        ).join('')}</tbody>
      </table>
    </div>`;
}

function attributionConfigPage() {
  const defaultCount = ATTRIBUTION_CONFIGS.filter(
    (item) => item.isDefault,
  ).length;
  const modelLabel = {
    LAST_CLICK: '最后点击',
    FIRST_CLICK: '首次点击',
    TIME_DECAY: '时间衰减',
  };
  return `
    ${pageHead(
      '归因配置',
      '维护归因模型、点击/曝光/IP 回溯窗口与回传窗口；SDK 接入策略绑定一条配置，结果按配置版本留快照。',
      '<button class="atp-btn atp-btn-primary" type="button">新建归因配置</button>',
    )}
    <div class="atp-kpi-grid">
      ${kpi('配置总数', String(ATTRIBUTION_CONFIGS.length), '租户级模板')}
      ${kpi('默认配置', String(defaultCount), '未指定时兜底')}
      ${kpi('归因模型', '3', 'LAST / FIRST / TIME_DECAY')}
      ${kpi('版本机制', '自动', '语义变更 +1')}
    </div>
    <div class="atp-filterbar">
      <input class="atp-input" placeholder="配置名称" />
      <select class="atp-select"><option>全部模型</option><option>LAST_CLICK · 最后点击</option><option>FIRST_CLICK · 首次点击</option><option>TIME_DECAY · 时间衰减</option></select>
      <select class="atp-select"><option>全部默认状态</option><option>默认配置</option><option>非默认</option></select>
      <button class="atp-btn atp-btn-primary" type="button">查询</button>
      <button class="atp-btn" type="button">重置</button>
    </div>
    <div class="atp-table-wrap">
      <table class="atp-table">
        <thead><tr><th>配置名称</th><th>版本</th><th>归因模型</th><th>点击窗口</th><th>曝光窗口</th><th>IP 窗口</th><th>回传窗口</th><th>默认</th><th>说明</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${ATTRIBUTION_CONFIGS.map(
          (item) => `<tr>
          <td><div class="atp-strong">${esc(item.name)}</div></td>
          <td>v${item.version}</td>
          <td>${tag(modelLabel[item.model] || item.model, 'info')}<div class="atp-mono atp-muted">${item.model}</div></td>
          <td>${item.click} 天</td>
          <td>${item.exposure} 天</td>
          <td>${item.ip} 天</td>
          <td>${item.callback} 天</td>
          <td>${item.isDefault ? tag('默认配置', 'success') : tag('非默认')}</td>
          <td class="atp-muted">${esc(item.description)}</td>
          <td>${tag('启用', 'success')}</td>
          <td><button class="atp-link-btn" type="button">编辑</button> <button class="atp-link-btn" type="button">停用</button></td>
        </tr>`,
        ).join('')}</tbody>
      </table>
    </div>`;
}

function rejectedPage() {
  return `
    ${pageHead('上报诊断', '未注册、未绑定、事件停用、SDK 策略停用、重复上报与 Schema 校验失败只进入审计，不落事件流水。')}
    <div class="atp-filterbar">
      <span class="atp-filter-label">项目</span><span class="atp-readonly-control">末班地铁</span>
      <select class="atp-select"><option>全部原因</option><option>未注册事件</option><option>已注册未绑定</option><option>事件停用</option><option>SDK 策略停用</option><option>重复上报</option><option>Schema 校验失败</option></select>
      <select class="atp-select"><option>全部接入策略</option><option>APP 生产入口</option><option>落地页生产入口</option></select>
      <input class="atp-input atp-input-time" value="2026-12-01 00:00:00" />
      <button class="atp-btn atp-btn-primary" type="button">查询</button>
    </div>
    <div class="atp-kpi-grid">
      ${kpi('拒绝总数', '890', '近 3 天')}${kpi('未注册', '318', 'EVENT_NOT_REGISTERED')}
      ${kpi('未绑定', '164', 'EVENT_NOT_ENABLED')}${kpi('事件停用', '41', 'EVENT_DISABLED')}
      ${kpi('重复', '218', 'duplicate=true')}${kpi('Schema 失败', '92', 'SCHEMA_INVALID')}
    </div>
    <div class="atp-panel"><div class="atp-panel-title">错误语义</div>
      <div class="atp-chip-row">${tag('400 EVENT_NOT_REGISTERED', 'danger')}${tag('400 EVENT_NOT_ENABLED', 'danger')}${tag('400 EVENT_DISABLED', 'danger')}${tag('400 SDK_APP_DISABLED', 'danger')}${tag('400 SCHEMA_INVALID', 'danger')}${tag('200 duplicate=true + 审计', 'warning')}</div>
      <div class="atp-help">重复上报只保留首条事件流水，后续请求只计数；事件中心不展示被拒绝记录。</div>
    </div>
    <div class="atp-table-wrap"><table class="atp-table"><thead><tr><th>时间</th><th>原因</th><th>错误码</th><th>事件名 / eventId</th><th>接入策略</th><th>脱敏样本</th><th>错误说明</th><th>次数</th></tr></thead>
      <tbody>${REJECTED.map((row) => `<tr><td class="atp-mono">${row.time}</td><td>${row.reason}</td><td>${tag(row.code, row.code === 'DUPLICATE' ? 'warning' : 'danger')}</td><td><div>${row.eventName}</div>${row.eventId ? `<div class="atp-mono atp-muted">${row.eventId}</div>` : ''}</td><td>${row.sdkApp}</td><td class="atp-mono">${row.device}</td><td class="atp-muted">${row.message}</td><td>${row.count}</td></tr>`).join('')}</tbody></table></div>`;
}

function eventConfigPage() {
  return `
    ${pageHead('事件配置', '事件定义是可上报契约，不是事件流水；必须在 SDK 接入策略中显式绑定后才允许上报.', '<button class="atp-btn atp-btn-primary" data-edit-event type="button">新建事件定义</button>')}
    <div class="atp-panel"><div class="atp-panel-title">定义规则</div><ul class="atp-checklist"><li>事件名租户内唯一；系统事件只读，自定义事件由后台录入。</li><li>事件属性通过 attributeIds 关联 EventAttribute，必填/正则/默认值参与上报校验。</li><li>停用事件前必须检查已绑定 SDK 接入策略数量，不能静默影响线上上报。</li></ul></div>
    <div class="atp-table-wrap"><table class="atp-table"><thead><tr><th>事件名 / 展示名</th><th>配置版本</th><th>类型 / 分类</th><th>归因 / 回传</th><th>属性 Schema</th><th>绑定策略</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${EVENT_DEFINITIONS.map(
        (event) => `<tr>
        <td><div class="atp-strong">${event.eventName}</div><div class="atp-muted">${event.eventDisplayName}</div></td>
        <td>${tag(`v${event.version}`, 'info')}</td>
        <td><div>${event.eventType}</div><div class="atp-muted">${event.category}${event.isSystem ? ' · 系统事件' : ' · 自定义'}</div></td>
        <td><div class="atp-chip-row">${tag(event.isAttribution ? '归因' : '不归因', event.isAttribution ? 'success' : 'neutral')}${tag(event.isCallback ? '回传' : '不回传', event.isCallback ? 'info' : 'neutral')}</div></td>
        <td>${event.attributes.length} 个属性</td>
        <td>${event.boundStrategies.length > 0 ? event.boundStrategies.join('、') : '<span class="atp-muted">未绑定</span>'}</td>
        <td>${tag(event.status === 1 ? '启用' : '停用', event.status === 1 ? 'success' : 'neutral')}</td>
        <td><button class="atp-link-btn" data-edit-event="${event.eventName}" type="button">编辑</button></td>
      </tr>`,
      ).join('')}</tbody></table></div>`;
}

function eventConfigDrawer() {
  const event = EVENT_DEFINITIONS.find(
    (item) => item.eventName === state.eventConfigName,
  ) || {
    eventName: '',
    eventDisplayName: '',
    eventType: 'behavior',
    category: 'CUSTOM',
    isSystem: false,
    status: 1,
    isAttribution: true,
    isCallback: true,
    callbackEventType: '',
    callbackPriority: 0,
    windowOverride: 0,
    attributes: ['device_id', 'amount'],
    boundStrategies: [],
  };
  return `<div class="atp-overlay" data-close-drawer><div class="atp-drawer atp-drawer-wide">
    <div class="atp-drawer-head"><div><h2>${event.eventName ? '编辑事件定义' : '新建事件定义'}</h2><p>事件定义 = 可上报契约；版本 v${event.version || 1}，修改 Schema/归因/回传后自动递增。</p></div><button class="atp-close" data-close-drawer type="button">×</button></div>
    <div class="atp-drawer-body">
      <div class="atp-form-section"><div class="atp-form-title">基础信息</div>
        <label class="atp-form-row"><span>eventName</span><input class="atp-input" value="${event.eventName || 'custom_pay'}" ${event.eventName && state.eventStatus === 1 ? 'readonly' : ''} /></label>
        ${event.eventName && state.eventStatus === 1 ? '<div class="atp-help">事件启用后 eventName 不可修改，只能修改展示名。</div>' : ''}
        <label class="atp-form-row"><span>展示名</span><input class="atp-input" value="${event.eventDisplayName || '自定义付费'}" /></label>
        <div class="atp-form-row"><span>配置版本</span><div class="atp-chip-row">${tag(`v${event.version || 1}`, 'info')}${tag('保存后版本 +1')}${tag('历史事件按当时版本解释')}</div></div>
        <div class="atp-form-row"><span>分类</span><div class="atp-chip-row">${tag(event.category)}${event.isSystem ? tag('系统事件 · 只读', 'info') : tag('自定义事件')}</div></div>
        <div class="atp-form-row"><span>状态</span><div class="atp-chip-row"><button class="atp-seg ${state.eventStatus === 1 ? 'is-active' : ''}" data-event-status="1" type="button">启用</button><button class="atp-seg ${state.eventStatus === 9 ? 'is-active' : ''}" data-event-status="9" type="button">停用</button>${state.eventStatus === 9 && state.boundEventStrategies.length > 0 ? tag(`已绑定 ${state.boundEventStrategies.length} 个策略，停用后新上报会被拒绝`, 'warning') : ''}</div></div>
      </div>
      <div class="atp-form-section"><div class="atp-form-title">属性 Schema</div><div class="atp-chip-row">${event.attributes.map((item) => tag(item)).join('')}${tag('关联 EventAttribute', 'info')}</div><div class="atp-help">必填、正则、默认值仍由属性配置页维护，本页只展示关联。</div></div>
      <div class="atp-form-section"><div class="atp-form-title">归因 / 回传</div><div class="atp-chip-row">${tag(event.isAttribution ? '参与归因' : '非归因事件', event.isAttribution ? 'success' : 'neutral')}${tag(event.isCallback ? '参与回传' : '不回传', event.isCallback ? 'info' : 'neutral')}${tag(`回传类型 ${event.callbackEventType || '—'}`)}${tag(`优先级 ${event.callbackPriority || '—'}`)}${tag(`窗口覆盖 ${event.windowOverride ? event.windowOverride + ' 天' : '默认'}`)}</div></div>
      <div class="atp-form-section"><div class="atp-form-title">绑定接入策略</div><div class="atp-help">同一事件可绑定多个接入策略，必须显式勾选；SDK/JS/小程序只允许上报已绑定事件。</div>
        <div class="atp-matrix">${STRATEGIES.map((strategy) => `<button class="atp-matrix-row ${state.boundEventStrategies.includes(strategy.name) ? 'is-checked' : ''}" data-bind-strategy="${strategy.name}" type="button"><span class="atp-matrix-check">${state.boundEventStrategies.includes(strategy.name) ? '✓' : ''}</span><span class="atp-matrix-main"><strong>${strategy.name}</strong><span class="atp-muted">${strategy.env === 'prod' ? '生产' : '测试'} · ${{ app: 'APP', mini_program: '小程序', landing_page: '落地页', server: '服务端' }[strategy.accessType]}</span></span>${tag(strategy.enabled ? '启用' : '停用', strategy.enabled ? 'success' : 'neutral')}</button>`).join('')}</div>
      </div>
    </div>
    <div class="atp-drawer-foot"><button class="atp-btn atp-btn-ghost" data-close-drawer type="button">取消</button><button class="atp-btn atp-btn-primary" data-close-drawer type="button">保存定义</button></div>
  </div></div>`;
}

function debugDrawer() {
  const events = EVENT_DEFINITIONS.filter((event) =>
    event.boundStrategies.includes(state.debugStrategy),
  );
  return `<div class="atp-overlay" data-close-drawer><div class="atp-drawer">
    <div class="atp-drawer-head"><div><h2>事件调试台</h2><p>${state.debugStrategy} · 测试数据不进入正式统计</p></div><button class="atp-close" data-close-drawer type="button">×</button></div>
    <div class="atp-drawer-body"><div class="atp-form-section"><div class="atp-form-title">测试上报</div>
      ${
        events.length > 0
          ? `<div class="atp-form-row"><span>事件</span><select class="atp-select atp-select-wide">${events.map((event) => `<option>${event.eventDisplayName} · ${event.eventName}</option>`).join('')}</select></div>
      <label class="atp-form-row"><span>clientEventId</span><input class="atp-input" value="debug_ce_20261203_01" /></label>
      <label class="atp-form-row"><span>deviceId</span><input class="atp-input" value="debug_device_9f2a" /></label>
      <div class="atp-help">只能选择当前策略已绑定事件；未绑定事件不会出现在这里。</div>`
          : `<div class="atp-placeholder"><div><strong>当前策略未绑定事件</strong><p>请先在事件绑定矩阵中绑定至少 1 个事件，再进入调试台。</p></div>${tag('无可用事件', 'warning')}</div>`
      }
      <button class="atp-btn atp-btn-primary" data-send-debug type="button" ${events.length > 0 ? '' : 'disabled'}>发送测试上报</button></div>
      ${state.debugSent ? `<div class="atp-form-section"><div class="atp-form-title">返回结果</div><div class="atp-validation is-ok">入口校验通过 · event=已注册且已绑定 · schema=通过</div><div class="atp-detail-summary" style="margin-top:10px"><div><span>归因</span><strong>已触发 · 等待点击匹配</strong></div><div><span>回传</span><strong>测试环境 · 不回传正式媒体</strong></div><div><span>统计</span><strong>不计入事件中心 / KPI</strong></div><div><span>审计</span><strong>调试记录保留</strong></div></div></div>` : ''}
    </div><div class="atp-drawer-foot"><button class="atp-btn atp-btn-ghost" data-close-drawer type="button">关闭</button></div>
  </div></div>`;
}

function renderNav() {
  const nav = document.querySelector('#atp-nav');
  nav.innerHTML = NAV.map(
    (group, index) => `
    <div class="atp-navgroup">
      ${group.group ? `<div class="atp-navgroup-label">${group.group}</div>` : ''}
      ${group.items.map((item) => `<button class="atp-navitem ${state.page === item.key ? 'is-active' : ''}" data-page="${item.key}" type="button"><span class="atp-navdot"></span>${item.label}</button>`).join('')}
    </div>`,
  ).join('');
}

function renderPage() {
  const main = document.querySelector('#atp-main');
  if (state.page === 'ia') main.innerHTML = iaPage();
  else if (state.page === 'sdk') main.innerHTML = strategyPage();
  else if (state.page === 'event_center') main.innerHTML = eventCenterPage();
  else if (state.page === 'event_rejected') main.innerHTML = rejectedPage();
  else if (state.page === 'event_config') main.innerHTML = eventConfigPage();
  else if (state.page === 'results') main.innerHTML = resultPage();
  else if (state.page === 'unmatched') main.innerHTML = unmatchedPage();
  else if (state.page === 'callbacks') main.innerHTML = callbacksPage();
  else if (state.page === 'properties') main.innerHTML = propertiesPage();
  else if (state.page === 'config') main.innerHTML = attributionConfigPage();
}

function strategyDrawer() {
  const accessTypes = [
    ['app', 'APP'],
    ['mini_program', '小程序'],
    ['landing_page', '落地页'],
    ['server', '服务端'],
  ];
  return `<div class="atp-overlay" data-close-drawer>
    <div class="atp-drawer">
      <div class="atp-drawer-head"><div><h2>新建接入策略</h2><p>项目：末班地铁 · 一条策略对应一个 SDK 接入入口</p></div><button class="atp-close" data-close-drawer type="button">×</button></div>
      <div class="atp-drawer-body">
        <div class="atp-form-section"><div class="atp-form-title">基础信息</div>
          <label class="atp-form-row"><span>策略名称</span><input class="atp-input" value="APP 生产入口" /></label>
          <label class="atp-form-row"><span>所属项目</span><span class="atp-readonly-control">末班地铁</span></label>
          <div class="atp-form-row"><span>access_type</span><div class="atp-chip-row">${accessTypes.map(([value, label]) => `<button class="atp-seg ${state.accessType === value ? 'is-active' : ''}" data-seg-type="${value}" type="button">${label}</button>`).join('')}</div></div>
          <div class="atp-form-row"><span>env</span><div class="atp-chip-row">${[
            ['test', '测试'],
            ['prod', '生产'],
          ]
            .map(
              ([value, label]) =>
                `<button class="atp-seg ${state.env === value ? 'is-active' : ''}" data-seg-env="${value}" type="button">${label}</button>`,
            )
            .join('')}${tag('默认 prod', 'success')}</div></div>
          <div class="atp-form-row"><span>sdkKey</span><div><code class="atp-sdk-preview">保存后由后端生成 · 全局唯一 · 创建后只读</code><div class="atp-help">测试/生产是两条独立策略，各自生成独立 sdkKey。</div></div></div>
          <div class="atp-form-row"><span>服务端密钥（appSecret）</span><div><div class="atp-chip-row">${tag('已启用', 'success')}<span class="atp-muted">最近轮换 2026-11-28 14:20</span><button class="atp-link-btn" type="button">轮换密钥</button></div><div class="atp-help">只展示状态与轮换入口，不回显明文；轮换后旧密钥按后端策略失效。</div></div></div>
          <div class="atp-form-row"><span>启用状态</span><div class="atp-chip-row"><button class="atp-seg ${state.sdkEnabled ? 'is-active' : ''}" data-toggle-sdk type="button">启用</button><button class="atp-seg ${state.sdkEnabled ? '' : 'is-active'}" data-toggle-sdk type="button">停用</button>${tag('sdk_enabled')}</div></div>
        </div>
        <div class="atp-form-section"><div class="atp-form-title">归因策略</div>
          <label class="atp-form-row"><span>归因配置</span><select class="atp-select atp-select-wide"><option>7 天点击归因 · LAST_CLICK</option><option>30 天点击归因 · FIRST_CLICK</option><option>7 天点击 + IP 兜底</option></select></label>
          <div class="atp-help">接入策略只绑定一条归因配置；配置版本随结果快照保存。</div>
        </div>
        <div class="atp-form-section"><div class="atp-form-title">事件绑定矩阵</div><div class="atp-help">保存前至少绑定 1 个事件；只有绑定到当前策略的事件才允许 SDK/JS/小程序上报。</div><div class="atp-matrix">${EVENT_DEFINITIONS.map((event) => `<button class="atp-matrix-row ${state.strategyBoundEvents.includes(event.eventName) ? 'is-checked' : ''}" data-toggle-strategy-event="${event.eventName}" type="button"><span class="atp-matrix-check">${state.strategyBoundEvents.includes(event.eventName) ? '✓' : ''}</span><span class="atp-matrix-main"><strong>${event.eventDisplayName} · ${event.eventName}</strong><span class="atp-muted">${event.eventType} · ${event.category}</span></span><span class="atp-chip-row">${tag(event.isAttribution ? '归因' : '非归因', event.isAttribution ? 'success' : 'neutral')}${tag(event.isCallback ? '回传' : '不回传', event.isCallback ? 'info' : 'neutral')}</span></button>`).join('')}</div><div class="atp-help">已绑定 ${state.strategyBoundEvents.length} 个事件${state.strategyBoundEvents.length === 0 ? '；至少选择 1 个事件后才能保存' : ''}</div></div>
        <div class="atp-form-section"><div class="atp-form-title">监测链接</div>
          <div class="atp-link-row"><input class="atp-input" value="巨量-付费监测" /><select class="atp-select"><option>巨量引擎</option><option>腾讯广告</option><option>vivo</option></select><input class="atp-input" value="https://track.example.com/cb" /><button class="atp-link-btn" type="button">删除</button></div>
          <button class="atp-btn atp-btn-ghost atp-add-link" type="button">+ 添加监测链接</button>
        </div>
        <div class="atp-drawer-note">原型说明：不新增归因空间；测试与生产独立 sdkKey，创建后只读，启停使用 sdk_enabled。</div>
      </div>
      <div class="atp-drawer-foot"><button class="atp-btn atp-btn-ghost" data-close-drawer type="button">取消</button><button class="atp-btn atp-btn-primary" ${state.strategyBoundEvents.length === 0 ? 'disabled' : ''} data-close-drawer type="button">保存策略</button></div>
    </div>
  </div>`;
}

function resultDrawer(id) {
  const row = RESULTS.find((item) => item.eventId === id) || RESULTS[0];
  return `<div class="atp-overlay" data-close-drawer><div class="atp-drawer atp-drawer-wide">
    <div class="atp-drawer-head"><div><h2>归因详情</h2><p class="atp-mono">GET /attribution/result/${row.eventId}</p><div class="atp-chip-row" style="margin-top:6px">${tag('单事件聚合接口', 'info')}${tag('event / click / matchTrace / config / callbackLogs')}</div></div><button class="atp-close" data-close-drawer type="button">×</button></div>
    <div class="atp-drawer-body">
      <div class="atp-detail-summary">
        <div><span>事件</span><strong>${row.eventName} · ${row.value}</strong></div>
        <div><span>匹配</span><strong>${row.matchType} · ${row.matchDeviceId} · ${row.confidence}</strong></div>
        <div><span>模型</span><strong>${row.model} · ${configText(row)}</strong></div>
        <div><span>回传</span>${tag(CALLBACK_STATUS[row.callback].label, CALLBACK_STATUS[row.callback].tone)}</div>
      </div>
      <div class="atp-timeline">
        <div class="atp-time-node"><div class="atp-time-dot"></div><div><div class="atp-time-title">事件上报</div><div class="atp-field"><span class="atp-field-label">eventId</span><span class="atp-field-value atp-mono">${row.eventId}</span></div><div class="atp-field"><span class="atp-field-label">eventTime</span><span class="atp-field-value">${row.time}</span></div><div class="atp-field"><span class="atp-field-label">eventValue</span><span class="atp-field-value">${row.value}</span></div></div></div>
        <div class="atp-time-node"><div class="atp-time-dot"></div><div><div class="atp-time-title">点击匹配</div><div class="atp-field"><span class="atp-field-label">clickId</span><span class="atp-field-value atp-mono">${row.clickId}</span></div><div class="atp-field"><span class="atp-field-label">matchType</span><span class="atp-field-value">${row.matchType}</span></div><div class="atp-field"><span class="atp-field-label">matchDeviceId</span><span class="atp-field-value">${row.matchDeviceId}</span></div><div class="atp-field"><span class="atp-field-label">候选数</span><span class="atp-field-value">2</span></div></div></div>
        <div class="atp-time-node"><div class="atp-time-dot"></div><div><div class="atp-time-title">广告维度</div><div class="atp-field"><span class="atp-field-label">campaignId</span><span class="atp-field-value atp-mono">${idText(row.campaignId)}</span></div><div class="atp-field"><span class="atp-field-label">adgroupId</span><span class="atp-field-value atp-mono">${idText(row.adgroupId)}</span></div><div class="atp-field"><span class="atp-field-label">materialId</span><span class="atp-field-value atp-mono">${idText(row.materialId)}</span></div></div></div>
        <div class="atp-time-node"><div class="atp-time-dot"></div><div><div class="atp-time-title">配置快照</div><div class="atp-field"><span class="atp-field-label">配置</span><span class="atp-field-value">${configText(row)}</span></div><div class="atp-field"><span class="atp-field-label">窗口</span><span class="atp-field-value">点击 7 天 / IP 1 天 / 回传 30 天</span></div></div></div>
        <div class="atp-time-node"><div class="atp-time-dot"></div><div><div class="atp-time-title">回传</div><div class="atp-field"><span class="atp-field-label">状态</span><span class="atp-field-value">${CALLBACK_STATUS[row.callback].label}</span></div><div class="atp-field"><span class="atp-field-label">响应</span><span class="atp-field-value atp-mono">code=0 · message=success · requestId=req_9f2a</span></div></div></div>
      </div>
    </div></div></div>`;
}

function eventDrawer(id) {
  const event = EVENTS.find((item) => item.eventId === id) || EVENTS[0];
  const meta = EVENT_STATUS[event.status];
  const def = EVENT_DEFINITIONS.find(
    (item) => item.eventName === event.eventName,
  );
  return `<div class="atp-overlay" data-close-drawer><div class="atp-drawer atp-drawer-wide">
    <div class="atp-drawer-head"><div><h2>事件详情</h2><p class="atp-mono">GET /attribution/event/${event.eventId}</p></div><button class="atp-close" data-close-drawer type="button">×</button></div>
    <div class="atp-drawer-body">
      <div class="atp-detail-summary"><div><span>事件</span><strong>${event.eventName} · ${def?.eventDisplayName || event.eventName}</strong></div><div><span>事件类型</span><strong>${def?.eventType || 'behavior'}</strong></div><div><span>状态</span>${tag(meta.label, meta.tone)}</div><div><span>接入策略</span><strong>${event.sdkApp}</strong></div><div><span>事件时间</span><strong>${event.time}</strong></div></div>
      <section class="atp-drawer-section"><div class="atp-form-title">原始事件</div><div class="atp-field"><span class="atp-field-label">eventId</span><span class="atp-field-value atp-mono">${event.eventId}</span></div><div class="atp-field"><span class="atp-field-label">clientEventId</span><span class="atp-field-value atp-mono">${event.clientEventId}</span></div><div class="atp-field"><span class="atp-field-label">dedupeKey</span><span class="atp-field-value atp-mono">${event.dedupeKey}</span></div><div class="atp-field"><span class="atp-field-label">脱敏设备</span><span class="atp-field-value atp-mono">${event.deviceMasked}</span></div><div class="atp-field"><span class="atp-field-label">事件值</span><span class="atp-field-value">${event.eventValue}</span></div></section>
      <section class="atp-drawer-section"><div class="atp-form-title">creative_context</div><div class="atp-field"><span class="atp-field-label">link</span><span class="atp-field-value">${event.context.link}</span></div><div class="atp-field"><span class="atp-field-label">ad</span><span class="atp-field-value">${event.context.ad}</span></div><div class="atp-field"><span class="atp-field-label">content</span><span class="atp-field-value">${event.context.content}</span></div><div class="atp-field"><span class="atp-field-label">page</span><span class="atp-field-value">${event.context.page}</span></div></section>
      <section class="atp-drawer-section"><div class="atp-form-title">custom / extra</div><pre class="atp-json">custom: ${esc(event.custom)}\nextra: ${esc(event.extra)}</pre></section>
      <section class="atp-drawer-section"><div class="atp-form-title">绑定接入策略 / 配置版本</div><div class="atp-field"><span class="atp-field-label">绑定策略</span><span class="atp-field-value">${event.sdkApp}</span></div><div class="atp-field"><span class="atp-field-label">配置版本</span><span class="atp-field-value">evt_cfg_v3 · 2026-12-01 18:00:00</span></div><div class="atp-field"><span class="atp-field-label">回传类型</span><span class="atp-field-value">${def?.callbackEventType || '—'}</span></div><div class="atp-field"><span class="atp-field-label">属性 Schema</span><span class="atp-field-value">device_id · user_id · amount</span></div></section>
      <section class="atp-drawer-section"><div class="atp-form-title">归因结果摘要</div><div class="atp-validation is-ok">${esc(event.result)}</div><div class="atp-help">结果链接：/attribution/results?eventId=${event.eventId}</div></section>
      <details class="atp-details"><summary>raw_json（按权限展示，默认折叠/脱敏）</summary><pre class="atp-json">${esc(JSON.stringify({ eventId: event.eventId, eventName: event.eventName, status: event.status, deviceId: event.deviceMasked, custom: event.custom, extra: event.extra }, null, 2))}</pre></details>
    </div></div></div>`;
}

function impactConfirm() {
  if (!state.pendingImpact) return '';
  const isDisable = state.pendingImpact === 'disable';
  const isStrategy = state.pendingImpact.startsWith('strategy:');
  const target = state.pendingImpact.replace(/^unbind:|^strategy:/, '');
  return `<div class="atp-confirm-overlay"><div class="atp-confirm-panel">
    <h3>影响面确认</h3>
    <p>${isDisable ? '停用事件' : '解绑事件'}后，新上报会进入上报诊断的 EVENT_NOT_ENABLED；历史事件、结果和回传不受影响。</p>
    <div class="atp-detail-summary">
      <div><span>事件</span><strong>${esc(target || 'pay_success')}</strong></div>
      <div><span>近 7 天上报量</span><strong>${isStrategy ? '8,214' : '12,846'}</strong></div>
      <div><span>涉及策略数</span><strong>${isStrategy ? 1 : state.boundEventStrategies.length || 2}</strong></div>
      <div><span>涉及项目数</span><strong>1</strong></div>
    </div>
    <div class="atp-confirm-actions"><button class="atp-btn atp-btn-ghost" data-cancel-impact type="button">取消</button><button class="atp-btn atp-btn-primary" data-confirm-impact type="button">确认${isDisable ? '停用' : '解绑'}</button></div>
  </div></div>`;
}

function renderDrawer() {
  const root = document.querySelector('#atp-drawer-root');
  let html = '';
  if (state.drawer === 'strategy') html = strategyDrawer();
  else if (state.eventConfigName !== '') html = eventConfigDrawer();
  else if (state.debugStrategy) html = debugDrawer();
  else if (state.resultId) html = resultDrawer(state.resultId);
  else if (state.eventDetailId) html = eventDrawer(state.eventDetailId);
  root.innerHTML = html + (state.pendingImpact ? impactConfirm() : '');
}

function render() {
  renderNav();
  renderPage();
  renderDrawer();
}

document.addEventListener('click', (event) => {
  const page = event.target.closest('[data-page]');
  if (page) {
    state.drawer = '';
    state.resultId = '';
    state.eventDetailId = '';
    location.hash = page.dataset.page;
    return;
  }
  if (event.target.closest('[data-open-strategy]')) {
    state.drawer = 'strategy';
    renderDrawer();
    return;
  }
  const eventRow = event.target.closest('[data-event-id]');
  if (eventRow) {
    state.eventDetailId = eventRow.dataset.eventId;
    renderDrawer();
    return;
  }
  const resultRow = event.target.closest('[data-result-id]');
  if (resultRow) {
    state.resultId = resultRow.dataset.resultId;
    renderDrawer();
    return;
  }
  const editEvent = event.target.closest('[data-edit-event]');
  if (editEvent) {
    state.eventConfigName = editEvent.dataset.editEvent || 'new';
    const def = EVENT_DEFINITIONS.find(
      (item) => item.eventName === state.eventConfigName,
    );
    state.boundEventStrategies = [...(def?.boundStrategies || [])];
    state.eventStatus = def?.status || 1;
    renderDrawer();
    return;
  }
  const bind = event.target.closest('[data-bind-strategy]');
  if (bind) {
    const name = bind.dataset.bindStrategy;
    if (state.boundEventStrategies.includes(name)) {
      state.pendingImpact = `unbind:${name}`;
    } else {
      state.boundEventStrategies = [...state.boundEventStrategies, name];
    }
    renderDrawer();
    return;
  }
  const eventStatus = event.target.closest('[data-event-status]');
  if (eventStatus) {
    const next = Number(eventStatus.dataset.eventStatus);
    if (next === 9 && state.boundEventStrategies.length > 0) {
      state.pendingImpact = 'disable';
    } else {
      state.eventStatus = next;
    }
    renderDrawer();
    return;
  }
  const debug = event.target.closest('[data-debug-strategy]');
  if (debug) {
    state.debugStrategy = debug.dataset.debugStrategy;
    state.debugSent = false;
    renderDrawer();
    return;
  }
  const toggleStrategyEvent = event.target.closest(
    '[data-toggle-strategy-event]',
  );
  if (toggleStrategyEvent) {
    const name = toggleStrategyEvent.dataset.toggleStrategyEvent;
    if (state.strategyBoundEvents.includes(name)) {
      state.pendingImpact = `strategy:${name}`;
    } else {
      state.strategyBoundEvents = [...state.strategyBoundEvents, name];
    }
    renderDrawer();
    return;
  }
  if (event.target.closest('[data-confirm-impact]')) {
    const action = state.pendingImpact;
    if (action === 'disable') {
      state.eventStatus = 9;
    } else if (action.startsWith('unbind:')) {
      const name = action.slice('unbind:'.length);
      state.boundEventStrategies = state.boundEventStrategies.filter(
        (item) => item !== name,
      );
    } else if (action.startsWith('strategy:')) {
      const name = action.slice('strategy:'.length);
      state.strategyBoundEvents = state.strategyBoundEvents.filter(
        (item) => item !== name,
      );
    }
    state.pendingImpact = '';
    renderDrawer();
    return;
  }
  if (event.target.closest('[data-cancel-impact]')) {
    state.pendingImpact = '';
    renderDrawer();
    return;
  }
  if (event.target.closest('[data-send-debug]')) {
    state.debugSent = true;
    renderDrawer();
    return;
  }
  const closeTarget = event.target.closest('[data-close-drawer]');
  if (
    closeTarget &&
    (event.target.classList.contains('atp-overlay') ||
      event.target.closest('button[data-close-drawer]'))
  ) {
    state.drawer = '';
    state.resultId = '';
    state.eventDetailId = '';
    state.eventConfigName = '';
    state.debugStrategy = '';
    state.pendingImpact = '';
    renderDrawer();
    return;
  }
  const type = event.target.closest('[data-seg-type]');
  if (type) {
    state.accessType = type.dataset.segType;
    renderDrawer();
    return;
  }
  const env = event.target.closest('[data-seg-env]');
  if (env) {
    state.env = env.dataset.segEnv;
    renderDrawer();
    return;
  }
  if (event.target.closest('[data-toggle-sdk]')) {
    state.sdkEnabled = !state.sdkEnabled;
    renderDrawer();
  }
});

window.addEventListener('hashchange', () => {
  state.page = (location.hash || '#ia').slice(1);
  state.drawer = '';
  state.resultId = '';
  state.eventDetailId = '';
  state.eventConfigName = '';
  state.debugStrategy = '';
  render();
});

if (!location.hash) location.hash = 'ia';
render();
