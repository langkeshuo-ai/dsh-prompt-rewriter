# Changelog（一体化合并包）

本文件只记录 `merged/` 一体化包的版本。Prompt Rewriter 的上游历史与本地定制日志见仓库根目录 [CHANGELOG.md](../CHANGELOG.md)。

## [2.5.0-local.3] - 2027-01-02

**中文**

### 变更

- **拆分 Ask Guide**：Ask Guide 从合并包移出，改为独立插件包 `dsh-help-me-to-ask@1.0.5-local.1`（源码在 `components/ask-guide/`），在插件列表单独显示为「提问引导 Ask Guide」，可单独开关。
- 合并包不再注册 `/dsh-help-me-to-ask/*` 路由、`agent/created` / `agent/disposed` 钩子、Ask Guide 的澄清卡/输入框快捷控制/设置页槽位与 `dsh-help-me-to-ask` locale 命名空间。
- 合并包 Config 移除 10 个 Ask Guide 字段（`enabled`、`triggerMode`、`maxClarifyRounds`、`watchTurns`、`briefConfirm`、`soundAlert`、`brainProvider`、`brainModel`、`brainEffort`、`cardClaimWaitMs`）与 `enableAskGuide` 开关：字段数 122 → 111，组件开关 7 → 6。
- 组件开关面板、Host/客户端子 fiber 开关层与合并包测试/门禁同步移除 Ask Guide，并增加「合并包不得包含 Ask Guide」负向断言。
- 迁移：profile 需新增独立包 `dsh-help-me-to-ask` 依赖与 `dsh.profile.bundles` 条目，把 Ask Guide 配置移到 `dsh-help-me-to-ask` 行，移除 `dsh-prompt-rewriter` 行里的 `enableAskGuide` 与 Ask Guide 字段，并删除 `- id: dsh-help-me-to-ask` 的 `disabled: true`。

**English**

### Changed

- **Split Ask Guide out**: Ask Guide is no longer part of the merged package; it now ships as the standalone plugin `dsh-help-me-to-ask@1.0.5-local.1` (source under `components/ask-guide/`), listed separately as "提问引导 Ask Guide" with its own on/off row.
- The merged package no longer registers `/dsh-help-me-to-ask/*` routes, `agent/created` / `agent/disposed` hooks, Ask Guide slots (clarification card, composer quick control, settings section) or the `dsh-help-me-to-ask` locale namespace.
- The merged Config drops the 10 Ask Guide fields (`enabled`, `triggerMode`, `maxClarifyRounds`, `watchTurns`, `briefConfirm`, `soundAlert`, `brainProvider`, `brainModel`, `brainEffort`, `cardClaimWaitMs`) and the `enableAskGuide` switch: 122 → 111 fields and 7 → 6 component switches.
- The Components panel, Host/client child-fiber switch layer, merged tests and gates drop Ask Guide and add negative assertions that the merged package never bundles it.
- Migration: add the standalone `dsh-help-me-to-ask` dependency and `dsh.profile.bundles` entry, move Ask Guide config to the `dsh-help-me-to-ask` row, drop `enableAskGuide` and Ask Guide fields from the `dsh-prompt-rewriter` row, and remove `disabled: true` from the `- id: dsh-help-me-to-ask` patch entry.

## [2.5.0-local.2] - 2027-01-02

**中文**

### 修复

- 更新 GEB 预设以兼容已移除 workflow 工具的 Host：删除 `workflow-ptc`、`tool-workflow` 和只供它们使用的 `workflowEngine` 隔离；保留 spawn/fork 子代理入口。
- 增加 Host 注册链回归断言和包门禁，防止工作流工具重新进入 GEB 预设。
- 修复 Ask Guide 目标漂移简报更新（不再因 WeakSet 抛错而静默跳过），HTTP 路由补同源与 JSON 校验，会话日志探测校验 sessionId 并修正 zstd 末行/帧边界。
- 修复客户端跳过图片数量不上报、合并包读取 volatile 配置引用与子 fiber Loader entry、Claude Style 分块测试桩，并让 Prompt Rewriter 设置/增强路由在合并包中实际使用非默认配置。

**English**

### Fixed

- Keep the GEB preset compatible with Hosts that removed workflow tools: remove `workflow-ptc`, `tool-workflow`, and their dedicated `workflowEngine` isolation while preserving spawn/fork subagent entries.
- Add Host registration-path regression coverage and a package gate against reintroducing the retired workflow tools.
- Fix Ask Guide drift brief updates (no longer swallowed after a WeakSet TypeError), enforce same-origin/JSON admission on its HTTP route, validate session ids on the persisted-log probe, and fix zstd final-row/frame boundary decoding.
- Fix client-reported skipped image counts, volatile config reference unwrapping and child-fiber Loader entries in the merged bundle, the Claude Style chunk test stub, and make the merged Prompt Rewriter settings/enhance routes actually run with non-default configuration.

## [2.5.0-local.1] - 2026-12-31

**中文**

### 新增

- 合并第六个组件 **Fold Fix**（`dsh-fold-fix@0.0.2`，`components/fold-fix/`）：去掉折叠消息的渐变遮罩，并把用户气泡里看不清的深色文字重绘为气泡文字色；纯客户端组件，宿主为空实现。
- 合并第七个组件 **GEB Preset**（来自 `@local/dsh-geb-preset@1.0.0`，`components/geb-preset/`）：向 `agentPresets` 注册「GEB 分形法典」预设（`geb`，含 `geb-engineering` 与 `windows-admin-broker` 两个技能、24 个子行）；由合并包 Host 直接注册，不再需要独立的 `preset-geb` Loader 行，技能目录随包分发并从模块位置解析。
- 组件开关增至 7 个（新增 `enableFoldFix`、`enableGebPreset`，默认开启）；合并包 Config 从 120 增至 122 个字段。

### 变更

- 「组件开关」面板与 Host/客户端子 fiber 开关层同步覆盖 Fold Fix 与 GEB Preset；关闭 GEB 预设会从注册表注销 `geb`（新会话不再可选，已运行的 Agent 保留其代际），重新开启会重新注册。
- 迁移：从 profile 移除独立的 `dsh-fold-fix` 与 `@local/dsh-geb-preset`（依赖与 `dsh.profile.bundles`），否则会重复注册样式或触发 `Duplicate agent preset: geb`（重复预设会被记录并跳过，不影响其余组件）。
- 测试、门禁与文档同步：`test-host` 覆盖 122 字段、GEB 预设注册/注销与 24 个子行；`test-merge` 覆盖 Fold Fix 样式注入与 7 个客户端子 fiber；`gate` 新增两组件文件、技能与预设断言。

**English**

### Added

- Merged a sixth component **Fold Fix** (`dsh-fold-fix@0.0.2`, `components/fold-fix/`): removes the fade mask from folded messages and repaints unreadable dark text inside user bubbles; client-only, with a no-op Host half.
- Merged a seventh component **GEB Preset** (from `@local/dsh-geb-preset@1.0.0`, `components/geb-preset/`): registers the "GEB 分形法典" preset (`geb`, 24 child rows including the `geb-engineering` and `windows-admin-broker` skills) with `agentPresets`; the merged Host registers it directly, so no standalone `preset-geb` Loader row is needed, and its skills ship inside the package and resolve from the module URL.
- Component switches grow to seven (adding `enableFoldFix` and `enableGebPreset`, default on); the merged Config grows from 120 to 122 fields.

### Changed

- The "Components" panel and the Host/client child-fiber switch layer cover Fold Fix and GEB Preset too; switching the GEB preset off unregisters `geb` (new sessions no longer offer it, running Agents keep their generation) and switching it back on registers it again.
- Migration: remove the standalone `dsh-fold-fix` and `@local/dsh-geb-preset` from the profile (dependencies and `dsh.profile.bundles`), otherwise styles register twice or `Duplicate agent preset: geb` is logged (a duplicate preset is skipped without affecting the other components).
- Tests, gate and docs updated: `test-host` covers 122 fields, GEB registration/unregistration and its 24 child rows; `test-merge` covers Fold Fix style injection and all seven client child fibers; `gate` adds both components' files, skills and preset assertions.

## [2.4.0-local.1] - 2026-12-30

**中文**

### 新增

- 五个组件各自拥有独立的运行时开关（volatile 布尔字段，默认开启）：`enablePromptRewriter`、`enableAskGuide`、`enableClaudeStyle`、`enableA2ui`、`enableContinuity`；合并包 Config 从 115 增至 120 个字段。
- 插件详情页新增「组件开关」面板（注册到 `plugins.bundle.settings` 列表槽位，位于 A2UI 设置面板与「包含的组件」列表之间）：可逐个关闭/开启组件，立即生效，无需重启或卸载；各组件自己的设置保持不变。
- Host 与客户端都让每个启用的组件运行在各自的 Cordis 子 fiber 中：关闭开关会释放该组件注册的路由、钩子、工具、命令、槽位与样式；重新开启会挂载新的子 fiber。开关面板本身不受开关控制，始终可用。

### 变更

- Host 监听 `loader/volatile-update`、客户端订阅同步后的 `SyncedConfigRef` 实时同步开关；卸载异步完成前不会重复挂载同一组件，避免路由/槽位重复注册。
- 测试、门禁与文档同步：`test-host` 覆盖 120 字段与静态/动态/快速切换；`test-merge` 覆盖客户端子 fiber 挂载/释放、面板槽位与 bundle 过滤；`gate` 新增开关字段、子 fiber 与槽位断言；MAINTENANCE 新增 §2.6。

**English**

### Added

- Each of the five components now has its own runtime switch (volatile boolean, default on): `enablePromptRewriter`, `enableAskGuide`, `enableClaudeStyle`, `enableA2ui`, `enableContinuity`; the merged Config grows from 115 to 120 fields.
- The plugin detail page gains a "Components" panel (registered into the `plugins.bundle.settings` list slot, between A2UI's settings panel and the "Included components" list): turn any component off or on individually, effective immediately, without restarting or uninstalling; each component keeps its own settings.
- Host and client now run every enabled component in its own Cordis child fiber: switching off releases the routes, hooks, tools, commands, slots and styles that component registered; switching back on mounts a fresh child fiber. The switches panel itself is never gated.

### Changed

- The Host listens to `loader/volatile-update` and the client subscribes to the synced `SyncedConfigRef`s; a component is never remounted before its asynchronous disposal settles, so routes and slots are never registered twice.
- Tests, gate and docs updated: `test-host` covers 120 fields plus static, live and rapid toggling; `test-merge` covers client child-fiber mount/dispose, the panel slot and bundle filtering; `gate` adds switch-field, child-fiber and slot assertions; MAINTENANCE gains §2.6.

## [2.3.0-local.1] - 2026-12-30

**中文**

### 新增

- 合并第五个组件 **Continuity Unified**（`dsh-continuity-unified@3.0.0-local.6`，`components/continuity/`）：统一的模型选择器（搜索/收藏/服务商筛选）+ 推理档位滑轨（DSH 蓝 / 星云紫）+ ∞ 持续模式（不定时/定时、Token 预算、目标），Host 注册 `/dsh-codex-continuity/api` 并监听 `session/event`、`goal/changed`、`agent/created`、`agent/error`。
- 合并包仍只有一条 Loader 行、一个模块注册；Config 仍为 115 个字段（Continuity 不新增字段），状态文件沿用 `~/.dsh/dsh-codex-continuity/state.json`。

### 变更

- 构建脚本新增 Continuity 工厂提取与两处改写：去掉模型菜单 CSS 里的 `:not([data-plugin="dsh-codex-continuity"])`（否则合并后 Claude Style 的 options 条目会露出来），并给 `modelGlance` locale 注册加 `try/catch` 复用已有命名空间；五个组件的 `apply()` 继续互相隔离。
- 测试、门禁与维护文档同步：`test-merge` 断言 Continuity 模型槽位（`conversation.input.model`，priority -1，locale `modelGlance`）与重复 locale 容错；`test-host` 断言 `/dsh-codex-continuity/api` 路由与四个钩子；`gate` 覆盖 Continuity 文件、许可与标记；MAINTENANCE 新增 §2.5 与 §7.2。

**English**

### Added

- Merged a fifth component, **Continuity Unified** (`dsh-continuity-unified@3.0.0-local.6`, `components/continuity/`): unified model selector (search / favourites / provider filter), reasoning-effort rail (DSH Blue / Nebula Purple) and ∞ persistent mode (untimed or timed, token budget, objective). Its Host registers `/dsh-codex-continuity/api` and listens to `session/event`, `goal/changed`, `agent/created`, `agent/error`.
- The merged package still has one Loader row and one module registration; Config stays at 115 fields (Continuity adds none) and state remains at `~/.dsh/dsh-codex-continuity/state.json`.

### Changed

- The build script extracts the Continuity factory and applies two rewrites: drop `:not([data-plugin="dsh-codex-continuity"])` from the model-menu CSS (otherwise Claude Style's options items would show up after merging), and wrap the `modelGlance` locale registration in `try/catch` to reuse an existing namespace. All five components' `apply()` calls stay isolated from each other.
- Tests, gate and maintenance docs updated: `test-merge` asserts the Continuity model slot (`conversation.input.model`, priority -1, locale `modelGlance`) and duplicate-locale tolerance; `test-host` asserts the `/dsh-codex-continuity/api` route and four hooks; `gate` covers Continuity files, licences and markers; MAINTENANCE gains §2.5 and §7.2.

## [2.2.0-local.3] - 2026-12-29

**中文**

### 变更

- A2UI 输入框开关改为纯图标：去掉星爆图标四周的边框与底色，只保留 14px Claude 星爆本身（开启橙色 `#D97757`，关闭灰色），hover 仅变色不加底色，键盘聚焦时仍显示焦点环。
- 同步 A2UI 组件快照（fork 提交 `cdcd07f`），`TierControl.module.css` 用 `border-radius: 999px !important` 覆盖 Claude 风格对 `_trigger` 类名的通用 7px 圆角规则。

**English**

### Changed

- A2UI composer toggle is now icon-only: removed the border and background around the starburst icon, leaving only the 14px Claude starburst (orange `#D97757` when on, gray when off); hover only changes color, keyboard focus still shows the focus ring.
- Synced the A2UI component snapshot (fork commit `cdcd07f`); `TierControl.module.css` uses `border-radius: 999px !important` to override Claude Style's generic 7px radius rule for `_trigger` class names.

## [2.2.0-local.2] - 2026-12-29

**中文**

### 修复

- 修复合并包客户端整体不生效（Claude 风格主题、提示词增强、A2UI 入口全部消失）：当 profile 里仍挂载独立 Ask Guide（例如 `ds-bot` bundle 自带的 `dsh-help-me-to-ask` 行）时，重复的 locale 命名空间会让 `apply()` 抛错并中断后续组件；现在 Ask Guide 复用已存在的命名空间，且四个组件的 `apply()` 互相隔离，单个组件失败不再拖垮整体。
- 维护文档补充 `ds-bot` 会插入独立 Ask Guide 行的注意事项与排查项：启用合并包时需在 profile 的 `cordis.patch.yml` 里禁用该独立行。

**English**

### Fixed

- Fixed the merged client module failing to apply entirely (Claude Code Style theme, prompt enhancement and A2UI entry all missing): when a standalone Ask Guide is still mounted in the profile (for example the `dsh-help-me-to-ask` row bundled by `ds-bot`), the duplicate locale namespace made `apply()` throw and abort the remaining components. Ask Guide now reuses the existing namespace, and each component's `apply()` is isolated so one failure cannot take down the rest.
- Documented that `ds-bot` inserts a standalone Ask Guide row and how to disable it in the profile's `cordis.patch.yml` when the merged package is enabled.

## [2.2.0-local.1] - 2026-12-29

**中文**

### 新增

- 将 A2UI 生成式交互界面（`dsh-genui-a2ui` 0.5.22，含 fork 的 `arch-graph` 架构图与输入框 Claude 星爆图标）并入 `dsh-prompt-rewriter`，成为第四个组件；仍只安装一个包、只启用一条 Loader 行。
- 合并包新增 4 个 A2UI 懒加载分块（`client.runtime.js`、`client.streaming.js`、`client.echarts.js`、`client.mermaid.js`），统一注册到 `dsh-prompt-rewriter` 模块 id 下。
- A2UI 的 Host 工具（`a2ui_render`、`a2ui_ask`）、系统提示词段、技能提供者、`/a2ui` 与 `/a2ui-answer` 命令随合并包一起加载；设置面板绑定到合并行 id。

### 变更

- 合并包版本升到 `2.2.0-local.1`：组件为 Prompt Rewriter `1.9.1-dev.1`、Ask Guide `1.0.5`、Claude Code Style `0.24.0`、A2UI `0.5.22`。
- Config 字段由 113 增至 115（新增 A2UI 的 `defaultEnabled`、`stateFile`），构建脚本改为先把旧产物移出再写入，避免清理失败导致 `merged/` 半删除。
- A2UI 状态文件仍为 `~/.dsh/dsh-genui-a2ui-state.json`，不新增路由；测试与门禁覆盖 13 个分块、4 个组件与许可文件。

**English**

### Added

- Merged A2UI generative UI (`dsh-genui-a2ui` 0.5.22, including the fork's `arch-graph` diagram and the Claude starburst composer icon) into `dsh-prompt-rewriter` as the fourth component — still one package and one Loader row.
- Added A2UI's 4 lazy chunks (`client.runtime.js`, `client.streaming.js`, `client.echarts.js`, `client.mermaid.js`), all re-registered under the `dsh-prompt-rewriter` module id.
- A2UI host tools (`a2ui_render`, `a2ui_ask`), system-prompt sections, skill provider, and `/a2ui` + `/a2ui-answer` commands ship with the merged package; its settings panel binds to the merged row id.

### Changed

- Merged package version is now `2.2.0-local.1`: Prompt Rewriter `1.9.1-dev.1`, Ask Guide `1.0.5`, Claude Code Style `0.24.0`, A2UI `0.5.22`.
- Config fields grew from 113 to 115 (A2UI `defaultEnabled`, `stateFile`); the build now moves stale outputs aside before writing so a failed cleanup can never leave `merged/` half-deleted.
- A2UI keeps its `~/.dsh/dsh-genui-a2ui-state.json` state file and adds no routes; tests and the artefact gate cover 13 chunks, four components and their licences.

## [2.1.0-local.1] - 2026-12-28

**中文**

### 新增

- 将 Claude Code Style 0.24.0 并入 `dsh-prompt-rewriter`：现在只安装一个包、只启用一条 `dsh-prompt-rewriter` Loader 行，就同时拥有提示词增强、Ask Guide 与 Claude Code 风格主题。
- 合并包新增独立构建脚本 `scripts/build-merged.mjs`、合并包测试与产物门禁，并在 `merged/docs/MAINTENANCE.md` 写明组件更新、版本号、打包安装与回滚规则。

### 变更

- 合并包版本独立为 `2.1.0-local.1`；Prompt Rewriter 仍基于 `1.9.1-dev.1` 本地主线，Ask Guide 为 `1.0.5`，Claude Code Style 为 `0.24.0`。
- 三个组件的配置统一合并到同一条 `dsh-prompt-rewriter` 行（113 个字段，重名会在构建后导入时直接报错），Claude Style 的路由 `/dsh-claude-style/*` 与状态目录 `~/.dsh/dsh-claude-style` 保持不变以兼容已有设置与数据。
- 插件图标、名称与本地提示词增强入口保持不变，未引入上游的更新日志/Star/反馈入口。

**English**

### Added

- Merged Claude Code Style 0.24.0 into `dsh-prompt-rewriter`: installing one package and enabling one `dsh-prompt-rewriter` Loader row now provides Prompt Rewriter, Ask Guide and the Claude Code Style theme together.
- Added a dedicated merge build script (`scripts/build-merged.mjs`), merged-package tests and artefact gate, plus `merged/docs/MAINTENANCE.md` covering component updates, versioning, packaging, installation and rollback.

### Changed

- The merged package is versioned independently as `2.1.0-local.1`; Prompt Rewriter stays on the local `1.9.1-dev.1` mainline, Ask Guide on `1.0.5`, Claude Code Style on `0.24.0`.
- All three components share one `dsh-prompt-rewriter` row (113 Config fields; duplicate keys fail loudly at import), while Claude Style keeps its `/dsh-claude-style/*` routes and `~/.dsh/dsh-claude-style` state directory for compatibility.
- Plugin icon, name and the local prompt-enhance entry points are unchanged; upstream changelog/Star/feedback entries were not introduced.

## [2.0.0-local.1] - 2026-12-25

**中文**

### 新增

- 将 Prompt Rewriter 与 Ask Guide 合并为单包单行插件，合并两套 volatile Config 与浏览器工厂，保留各自的路由、设置节、槽位与状态文件。

**English**

### Added

- Merged Prompt Rewriter and Ask Guide into one package and one Loader row, combining both volatile Config schemas and browser factories while keeping their own routes, settings sections, slots and state files.
