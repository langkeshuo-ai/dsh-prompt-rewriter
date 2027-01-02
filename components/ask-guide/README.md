# 提问引导 Ask Guide（dsh-help-me-to-ask）

独立 DSH 插件包：在模型动手前先问清楚目标、交付物、限制与验收标准，把回答整理成结构化「任务简报」，确认后注入会话上下文。原为 `dsh-prompt-rewriter` 一体化合并包的 Ask Guide 组件，`2.5.0-local.3` 起拆分为本独立包，在插件列表里单独显示为「提问引导 Ask Guide」，可单独开关，不再依赖合并包。

- 包名：`dsh-help-me-to-ask`
- 版本：`1.0.5-local.1`（基于 `dsh-help-me-to-ask@1.0.5` 定制单点版）
- Loader 行 id：`dsh-help-me-to-ask`
- 路由前缀：`/dsh-help-me-to-ask`
- 设置命名空间：`dsh-help-me-to-ask`

## 功能

- 新会话首条工作消息过于宽泛时，先用澄清卡追问缺失信息（目标 / 交付物 / 限制 / 验收 / 是否 / 自由填写），支持「一键明确目标」。
- 回答后生成任务简报卡，可确认、改一改或跳过；确认后注入会话上下文。
- 后续消息出现目标漂移信号时提示更新简报（同一轮去重）。
- 纯寒暄不触发；输入框左侧提供「提问引导」快捷开关与齿轮快捷设置；设置页有完整「提问引导」分区。
- 全部本地卡片，不额外生成对话 token；分析调用使用最强推理模型，可单独配置 `brainProvider` / `brainModel` / `brainEffort`。

## 安装

作为 bundle 安装到 DSH profile：

```sh
dsh plugin --profile desktop add <path>/dsh-help-me-to-ask-1.0.5-local.1.tgz
```

或在 profile 的 `package.json` 中加入 `file:` 依赖并写入 `dsh.profile.bundles`，然后重启 DSH。`cordis.patch.yml` 会插入一条 `id: dsh-help-me-to-ask` 的 Loader 行；profile 的 `cordis.patch.yml` 可覆盖其 `config`。

> 不要与包含 Ask Guide 的旧合并包（`dsh-prompt-rewriter` ≤ `2.5.0-local.2`）同时启用：两边会重复注册 `/dsh-help-me-to-ask/*` 路由、`agent/created` 钩子、槽位与 `dsh-help-me-to-ask` locale 命名空间。

## 配置字段

全部为 volatile 字段（修改后无需重启即同步）：

| 字段 | 默认值 | 说明 |
|---|---|---|
| `enabled` | `true` | 总开关 |
| `triggerMode` | `vague` | 触发时机：`off` / `vague`（需求模糊时）/ `complex`（复杂任务也问）/ `always` |
| `maxClarifyRounds` | `3` | 最多追问轮数 |
| `watchTurns` | `true` | 监听后续消息的目标漂移 |
| `briefConfirm` | `true` | 生成简报后要求确认 |
| `soundAlert` | `true` | 卡片出现时播放提示音 |
| `brainProvider` | `''` | 分析用服务商（空 = 自动） |
| `brainModel` | `''` | 分析用模型（空 = 自动选强模型） |
| `brainEffort` | `''` | 分析用推理档位（空 = 自动） |
| `cardClaimWaitMs` | `2500` | 卡片认领等待时间（毫秒） |

## 宿主路由

- `GET /dsh-help-me-to-ask/pending?sessionId=…`：认领待处理的澄清/简报/漂移卡片
- `POST /dsh-help-me-to-ask/decide`：提交卡片决定
- `POST /dsh-help-me-to-ask/extend`：卡片续时
- `GET` / `POST /dsh-help-me-to-ask/once`：读取或武装「帮我一下」一次性接管
- `GET` / `POST /dsh-help-me-to-ask/session-prefs`：会话级跳过/接管偏好
- `GET /dsh-help-me-to-ask/state`（或 `/`）：当前状态
- `GET /dsh-help-me-to-ask/models`：模型目录（供大脑选型）
- `POST /dsh-help-me-to-ask/analyze`：分析请求
- `GET /dsh-help-me-to-ask/log`：诊断日志尾部

所有 POST 要求同源（`Origin` / `sec-fetch-site`）与 `application/json`，仅接受本机 loopback 请求（优先使用 `connection.requestRejection`）。

## 文件

| 文件 | 说明 |
|---|---|
| `index.js` | Host 入口（`name` / `Config` / `apply`），注册钩子与 HTTP 路由 |
| `client.js` | 浏览器模块（`window.__ModuleLoader__.load`，id `dsh-help-me-to-ask`）：澄清卡、快捷控制与设置页 |
| `cordis.patch.yml` | bundle patch：插入 `dsh-help-me-to-ask` 行 |
| `locale/zh.json`、`locale/en.json` | 插件列表标题与描述 |
| `icon.svg` | 插件图标 |
| `LICENSE` | MIT（Copyright (c) 2026 Dorei Hime） |

## 开发与验证

在仓库根目录：

```sh
npm run check:ask-guide      # node --check index.js && node --check client.js
npm test                     # 含 tests/test-ask-guide.mjs
npm run pack:ask-guide       # 生成 dist/dsh-help-me-to-ask-<version>.tgz
npm run gate:ask-guide       # 独立包产物门禁
```

更新步骤见仓库 `merged/docs/MAINTENANCE.md` 的「更新 Ask Guide」一节。
