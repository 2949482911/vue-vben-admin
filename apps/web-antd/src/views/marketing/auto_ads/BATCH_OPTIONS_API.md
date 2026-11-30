# 自动投放 · 批量操作接口对接（前端任务单）

> 来源：后端 `aegis_m3x_data_analysis` · 2026-11-28
> 状态：**后端接口已就绪，请开始前端对接**
> 完整契约：`/Users/imac/java/java_object/aegis_m3x_data_analysis/研发计划/AI中台_自动投放_批量操作接口对接.md`

---

## 1. 要做什么

给「自动广告 / 自动任务」列表页接入批量操作：**批量启用 / 批量停用 / 批量删除**。

对接完成后请回复：改动文件、`pnpm -F @vben/web-antd typecheck` 结果、手工验证结论。

---

## 2. 后端接口

```
POST /auto_proxy_ads/batch_options
Content-Type: application/json
```

请求体复用 `#/api/models/core` 的 `BatchOptions`：

```json
{
  "targetIds": ["1", "2", "3"],
  "type": "enable",
  "values": {}
}
```

| type | 行为 |
|---|---|
| `enable` | `task_status=enabled`，按任务 `runSetting` 重算 `next_execute_time` |
| `disable` | `task_status=paused` |
| `delete` | 逻辑删除 `del=9`，`task_status=archived`，列表不再返回 |

响应：`void` + 全局包装

```json
{ "code": 0, "message": "success", "data": null }
```

错误：
- 空 `targetIds`：参数校验失败
- 非法 `type`：400 `不支持的批量操作类型: xxx`
- 任务不存在/越权：404 `自动任务不存在` 或 `部分自动任务不存在或无权限`（整批校验，不会部分成功）

**不含审批逻辑**：启用即代表允许执行。

---

## 3. 前端改动清单

### 3.1 `apps/web-antd/src/api/core/auto_proxy_ads.ts`

```ts
import type { BatchOptions } from '#/api/models/core';

class AutoProxyAdsApi {
  // ...existing

  batchOptions(data: BatchOptions) {
    return requestClient.post('/auto_proxy_ads/batch_options', data);
  }
}
```

### 3.2 `AutoTaskList.vue`

现有表格已有 `checkboxConfig`，补充：

- 顶部工具栏：`批量启用` / `批量停用` / `批量删除`
- 未选中时禁用
- 操作前 `Modal.confirm`：
  - 启用：`将重新计算下次执行时间`
  - 停用：`任务将停止自动执行`
  - 删除：`逻辑删除后列表不再显示，历史执行记录保留`
- 成功后：
  ```ts
  await autoProxyAdsApi.batchOptions({
    targetIds: selectedIds,
    type: action,
    values: {},
  });
  gridApi.reload();
  emit('changed');
  ```
- 失败：`message.error(error?.message ?? '批量操作失败')`

### 3.3 状态与按钮

| 当前状态 | 可执行 |
|---|---|
| `draft` | 启用、删除 |
| `enabled` | 停用、删除 |
| `paused` | 启用、删除 |
| `archived` | 列表不返回 |

### 3.4 刷新

批量操作后同时刷新：
- 任务列表
- 顶部统计
- 若打开的计划卡/详情属于被停用/删除任务，关闭或刷新

---

## 4. 验收

1. 不选任务时按钮禁用
2. 草稿任务批量启用 → 状态「启用中」，下次执行时间有值
3. 启用任务批量停用 → 状态「已暂停」
4. 批量删除 → 列表不再显示，刷新后仍不显示
5. 混合状态多选不报错
6. 非法 type / 空 targetIds 有明确提示
7. 操作后顶部统计同步

---

## 5. 注意

- 后端当前环境无 JDK/Maven，**未编译、未跑单测**；联调优先验证上述 7 条。
- 后端实现文件：
  - `AutoProxyAdsTaskApi.java`
  - `AutoProxyAdsTaskApplication.java`
  - `AutoProxyAdsTaskDomain.java`
  - `AutoProxyAdsTaskDomainTest.java`
- 如页面正在改版（卡片式），批量操作可先接到现有 `AutoTaskList` 的 checkbox 选择上，改版时复用同一方法。
