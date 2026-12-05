# 归因 MVP · HTML UI 原型

无需后端、无需安装依赖，直接用浏览器打开 `index.html`。

## 打开方式

- 直接双击 `index.html`，或
- 在仓库根目录执行：

```bash
python3 -m http.server 4173 --directory attribution-prototype
# 浏览器打开 http://127.0.0.1:4173/
```

## 页面

通过左侧「归因」菜单切换，也支持 hash 直达：

- `#ia`：项目上下文 IA / 菜单结构 / 冻结口径
- `#sdk`：SDK 接入策略列表，支持打开「新建接入策略」抽屉和「事件调试台」
- `#event_center`：事件中心，点击行查看事件详情
- `#event_rejected`：上报诊断（未注册/未绑定/事件停用/SDK 停用/重复/Schema 失败）
- `#results`：归因结果，点击行查看事件 → 点击 → 匹配 → 配置 → 回传
- `#unmatched`：未匹配诊断
- `#callbacks`：回传监控
- `#event_config`：事件配置（定义、属性 Schema、归因/回传设置、绑定接入策略）
- `#properties`：属性配置（概览、筛选、属性列表）
- `#config`：归因配置（概览、筛选、窗口与版本列表）

## 前端实现路由口径

| 页面 | 路由 | 视图目录 | 原型 hash |
| --- | --- | --- | --- |
| 事件配置 | `/attribution/event` | `views/attribution/config/event` | `#event_config` |
| 事件中心 | `/attribution/events` | `views/attribution/data/events` | `#event_center` |
| 上报诊断 | `/attribution/events/rejected` | `views/attribution/data/events/rejected` | `#event_rejected` |

生产事件配置固定为 `views/attribution/config/event`（`/attribution/event`）；`views/attribution/data/events`（`/attribution/events`）只用于事件中心。事件配置 API 前缀固定为 `/attribution/event_config/*`，不随前端页面路由改名。

## 已冻结口径

- 三模型：`LAST_CLICK / FIRST_CLICK / TIME_DECAY`
- `matchType`：`ID_MATCH / IP_MATCH / NO_MATCH`，`matchDeviceId` 独立
- 结果筛选：`campaignId / adgroupId / materialId` 独立
- 接入策略：`env=prod|test`、`access_type=app|mini_program|landing_page|server`、sdkKey 只读、`sdk_enabled`
- 回传 MVP：成功/失败/待回传/超窗；重试、导出为 P1
- null 显示 `—`；`configVersion` 为空显示 `configName`
- 事件必须先定义并绑定到 SDK 接入策略，才允许 SDK/JS/小程序上报
- 事件版本随 Schema/归因/回传修改递增；eventName 启用后只读，只能改展示名
- 停用事件/解绑策略前有影响面确认：近 7 天上报量、策略数、项目数
- SDK 策略含 env 与服务端密钥状态/轮换入口，不展示密钥明文；事件调试台仅测试环境可用
- 未注册/未绑定/事件停用/SDK 停用/重复/Schema 失败只进上报诊断审计，不落事件流水
- 事件状态：0 非归因 / 1 待归因 / 2 归因中 / 3 成功 / 4 未匹配 / 5 失败；事件中心只存合法事实，status 仅 0–5
- 事件调试台只允许发送当前策略已绑定事件，测试数据不进入正式统计

所有数据为本地 mock，不请求后端。
