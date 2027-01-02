# 版本与组件登记

本文件只管 `merged/` 一体化包。组件自身的版本由各自文件决定，构建脚本会在每次构建时打印并在下表登记。

## 当前登记（`2.5.0-local.3`）

| 组件 | 版本 | 版本来源 | 位置 |
|---|---|---|---|
| Prompt Rewriter | `1.9.1-dev.1` | 仓库根目录 `package.json` | 根目录 `index.js`、`client.js`、`*-rules.mjs` |
| Claude Code Style | `0.24.0` | `components/claude-style/package.json` | `components/claude-style/` |
| A2UI | `0.5.22` | `components/a2ui/package.json` | `components/a2ui/`（fork `langkeshuo-ai/dsh-genui-a2ui`，含 `arch-graph`） |
| Continuity Unified | `3.0.0-local.6` | `components/continuity/package.json` | `components/continuity/`（本地统一 fork `dsh-maintenance/vendor/dsh-codex-continuity-unified`，内嵌 ModelGlance UI） |
| Fold Fix | `0.0.2` | `components/fold-fix/package.json` | `components/fold-fix/`（来自 `C:/Users/C/.dsh/bot/workspace/plugins/dsh-fold-fix` 快照，纯客户端样式） |
| GEB Preset | `1.0.0` | `components/geb-preset/preset.js`（源 `@local/dsh-geb-preset@1.0.0`） | `components/geb-preset/`（预设定义 + `skills/`，Host 程序化注册） |
| 合并包 | `2.5.0-local.3` | `merged/package.json` | `merged/` |

> Ask Guide 已于 `2.5.0-local.3` 拆分为独立插件包 `dsh-help-me-to-ask@1.0.5-local.1`（源码在 `components/ask-guide/`，不随合并包发布）；合并包不再包含该组件。

## 合并包版本规则

合并包使用合法 SemVer 的本地预发布格式 `X.Y.Z-local.N`（`2.2.0-local.1` 是 `2.2.0` 的第 1 个本地构建）：

| 改动性质 | 版本变化 | 示例 |
|---|---|---|
| 只修 bug / 只重打补丁 | 只递增 `local.N` | `2.1.0-local.1` → `2.1.0-local.2` |
| 组件升级带来新能力、或新增字段/入口 | minor 进位并重置 `local.1` | `2.1.0-local.1` → `2.2.0-local.1` |
| 改包名 / 改 Loader 行 id / 需要迁移 profile 配置 | major，先评估迁移步骤 | `2.1.0-local.1` → `3.0.0-local.1` |

每次改版本必须同时更新：

1. `merged/package.json` 的 `version`
2. `merged/CHANGELOG.md` 新增 `## [<version>] - YYYY-MM-DD`（中英双语，各不超过 6 条）
3. 本文件的「当前登记」表
4. 重新 `node scripts/build-merged.mjs`、打包并跑 `npm run gate:merged`

## 不变量（不得改动）

- `merged/package.json` 的 `name`：`dsh-prompt-rewriter`
- `merged/cordis.patch.yml` 的行 `id` / `name`：`dsh-prompt-rewriter`
- `merged/client.js` 的模块 id：`dsh-prompt-rewriter`
- `components/claude-style/package.json` 的 `dsh` 字段与 `components/claude-style/lib/` 目录布局（`packageRoot()` 依赖）
- Claude Style 路由前缀 `/dsh-claude-style` 与状态目录 `~/.dsh/dsh-claude-style`
- 合并包不包含 Ask Guide：不得注册 `/dsh-help-me-to-ask/*` 路由、`agent/created` / `agent/disposed` 钩子、Ask Guide 槽位（`dsh-help-me-to-ask*`）、`dsh-help-me-to-ask` locale 命名空间或 `enableAskGuide` 开关；Ask Guide 由独立包 `dsh-help-me-to-ask` 提供
- A2UI 的 `plugins.bundle.config` 槽位 key 由构建脚本改写为 `dsh-prompt-rewriter`
- A2UI 状态文件 `~/.dsh/dsh-genui-a2ui-state.json` 与 Claude Style 路由 `/dsh-claude-style`、状态目录 `~/.dsh/dsh-claude-style`
- Continuity Unified 路由 `/dsh-codex-continuity/api`、状态目录 `~/.dsh/dsh-codex-continuity` 与 locale 命名空间 `modelGlance`；其 `conversation.input.model` 槽位 priority `-1`
- `components/continuity/package.json` 必须与 `components/continuity/lib/index.js` 同级（Host 读取 `../package.json` 取构建版本）
- 组件开关字段名：`enablePromptRewriter`、`enableClaudeStyle`、`enableA2ui`、`enableContinuity`、`enableFoldFix`、`enableGebPreset`（均为 volatile、默认 `true`；改名前要写 profile 迁移）
- Fold Fix 样式元素 id `dsh-fold-fix` 与用户气泡选择器 `.bt-ububble` / `[data-folded] .bt-fold-body`（由 `components/fold-fix/lib/client.js` 原样嵌入，不改写）
- GEB 预设 id `geb`、显示名 `GEB 分形法典`、`order: 6` 与 24 个子行；`components/geb-preset/preset.js` 与 `skills/` 必须同级（`SKILLS_DIR` 由 `import.meta.url` 推导），`components/geb-preset/index.js` 单独声明 `inject = ['agentPresets']`，**不要**把 `agentPresets` 加进 `merged/index.js` 的顶层 `inject`（缺少预设注册表的 profile 仍应能加载其余五个组件）
- 「组件开关」面板注册在 `plugins.bundle.settings` 列表槽位（id `dsh-prompt-rewriter.switches`，locale `dsh-prompt-rewriter.components`）；**不要**再向按 key 分派的 `plugins.bundle.config` 注册 `dsh-prompt-rewriter` 键——该 keyed 单元只渲染最低优先级的一个条目，且已由 A2UI 的输入框开关设置占用
- 所有许可文件与 `docs/MAINTENANCE.md`

## 与上游的关系

- 合并包不发布到 npm（`dsh-prompt-rewriter` 在 npm 上是上游包名），只在本仓库与本地 tgz 分发。
- 根目录 Prompt Rewriter 组件继续遵循 [../docs/UPSTREAM-SYNC-GATES.md](../docs/UPSTREAM-SYNC-GATES.md) 的本地定制门禁（禁止更新日志/Star/反馈入口等）。
- 详细更新流程见 [MAINTENANCE.md](MAINTENANCE.md)。
