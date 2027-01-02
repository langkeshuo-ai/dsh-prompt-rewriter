# dsh-prompt-rewriter（一体化合并包）

一个包、一条 Loader 行，同时提供六套能力，且**六个组件各自有独立开关**（不用卸载整个包就能单独关闭其中一个）：

| 组件 | 来源 | 作用 |
|---|---|---|
| **Prompt Rewriter** | 本仓库根目录（上游 fork `1.9.1-dev.1` + 本地修复） | 输入框旁一键原地增强提示词；规则集快捷切换（徽标 / 右键 / `Ctrl+J`）；上下文、图片、附件、项目文件参考 |
| **Claude Code Style** | `components/claude-style/`（`dsh-claude-style@0.24.0`） | Claude Code Desktop 风格主题：暖色/深色配色、模型选择器、思考强度、权限切换、统计栏、账户抽屉、Sodium 渲染引擎、吉祥物等 |
| **A2UI** | `components/a2ui/`（`dsh-genui-a2ui@0.5.22`，fork `langkeshuo-ai/dsh-genui-a2ui`） | 生成式交互界面：结构化卡片/表单/图表/Mermaid 与 `arch-graph` 架构图；输入框左侧 Claude 星爆开关；`/a2ui`、`/a2ui-answer` 命令 |
| **Continuity Unified** | `components/continuity/`（`dsh-continuity-unified@3.0.0-local.6`，基于 `guishen101/dsh-codex-continuity` + `DavidLiu12-code/dsh-model-glance`） | 统一的模型选择器与持续模式：模型搜索/收藏/服务商筛选 + 推理档位滑轨（DSH 蓝 / 星云紫）+ ∞ 持续档（不定时/定时、Token 预算、目标）；`/dsh-codex-continuity/api` |
| **Fold Fix** | `components/fold-fix/`（`dsh-fold-fix@0.0.2`） | 让折叠的长消息保持可读：去掉渐变遮罩，把用户气泡里看不清的深色文字重绘为气泡文字色（纯客户端样式 + MutationObserver） |
| **GEB Preset** | `components/geb-preset/`（源 `@local/dsh-geb-preset@1.0.0`） | 向 `agentPresets` 注册「GEB 分形法典」Agent 预设（`geb`，24 个子行），附带 `geb-engineering` 与 `windows-admin-broker` 两个技能；Host 程序化注册，不占额外 Loader 行 |

> 本目录 `merged/` 才是**可安装的一体化包**；仓库根目录是 Prompt Rewriter 组件源码（便于继续同步上游与跑它自己的测试）。**Ask Guide（提问引导）自 `2.5.0-local.3` 起已拆分为独立插件包** `dsh-help-me-to-ask`（源码在 `../components/ask-guide/`，有自己的 `package.json`、`cordis.patch.yml` 与构建/门禁脚本），不再随合并包发布。构建与维护规则见 [docs/MAINTENANCE.md](docs/MAINTENANCE.md)。

## 打包与安装

在仓库根目录执行：

```sh
node scripts/build-merged.mjs      # 从六个组件生成 merged/client.js、chunks 与 merged/components/**
npm run test:merged                # 合并包测试（客户端沙箱 + Host 路由/Config/工具/命令）
npm run pack:merged                # 生成 dist/dsh-prompt-rewriter-2.5.0-local.3.tgz
npm run gate:merged                # 产物门禁（tarball、清单、导入图、许可、标记、可复现）
```

也可以进入 `merged/` 单独执行：

```sh
cd merged
npm run check && npm test && npm run pack && npm run gate
```

安装到 DSH desktop profile：

```sh
dsh plugin --profile desktop add <仓库>/dist/dsh-prompt-rewriter-2.5.0-local.3.tgz
```

安装后**完整重启 DSH**（Host 入口与路由变化不会热更新）。从「独立 `dsh-claude-style` + 旧合并包」迁移的步骤、profile 配置合并方式与回滚办法，见 [docs/MAINTENANCE.md](docs/MAINTENANCE.md) 的「安装与迁移」一节。

## 组件开关

六个组件各自有一个 volatile 布尔开关（默认 `true`），可在**插件管理 → `dsh-prompt-rewriter` 详情页**的「组件开关」面板里逐个切换（位于 A2UI 设置面板和「包含的组件」列表之间），也可以直接写在 profile 的 `cordis.patch.yml` 里：

| 开关字段 | 组件 |
|---|---|
| `enablePromptRewriter` | Prompt Rewriter（提示词增强） |
| `enableClaudeStyle` | Claude Code Style（主题与输入框增强） |
| `enableA2ui` | A2UI（生成式交互界面） |
| `enableContinuity` | Continuity Unified（统一模型选择器与持续模式） |
| `enableFoldFix` | Fold Fix（折叠消息可读性修复） |
| `enableGebPreset` | GEB Preset（GEB 分形法典预设与两个技能） |

- 切换后**立即生效**，不用重启 DSH，也不用卸载整个包；各组件自己的设置保持不变。
- Host 与客户端都让每个启用的组件运行在各自的 Cordis 子 fiber 中：关闭开关会释放该组件注册的路由、钩子、工具、命令、槽位与样式；重新开启会挂载新的子 fiber。
- 开关面板本身不受开关控制，所以任何时候都能把组件重新打开。
- 在 profile 里把某个字段设为 `false` 等价于在面板里关闭它，例如 `- id: dsh-prompt-rewriter` 下写 `enableA2ui: false`。

## 配置

所有设置都在 profile 的 `cordis.patch.yml` 里同一条 `dsh-prompt-rewriter` 行下，由 `merged/index.js` 动态合并六个组件的 `Config`（共 111 个字段：105 个组件字段 + 6 个组件开关；Continuity Unified、Fold Fix 与 GEB Preset 没有新增 Config 字段）：

- 组件开关：`enablePromptRewriter`、`enableClaudeStyle`、`enableA2ui`、`enableContinuity`、`enableFoldFix`、`enableGebPreset`（见上节）
- Prompt Rewriter：`useCustomModel`、`enhanceProvider`、`enhanceModel`、`referenceImages`、`referenceFiles`、`referenceContext`、`shortcutEnabled`、`ruleSet`、`promptStyle`、`promptStructure`、`referenceProject`、`customRules`
- Claude Code Style：`brand`、`palette`、`typeface`、`sodium`、`homeLayout`、`messageActions`、`sessionPanel`、`billingCurrency`、`rewindCheckpoints` 等 91 个字段（完整列表由 `components/claude-style/lib/host/settings.js` 的 `PREFS` 决定）
- A2UI：`defaultEnabled`、`stateFile`（状态文件默认 `~/.dsh/dsh-genui-a2ui-state.json`，`null` 表示不持久化）
- Continuity Unified：无 Config 字段；配色、持续模式、定时与预算沿用原状态文件 `~/.dsh/dsh-codex-continuity/state.json` 与 `/dsh-codex-continuity/api`

**不要**再为 `dsh-claude-style` / `ui-skin-claude-style` / `dsh-genui-a2ui` / `dsh-continuity-unified`（`continuity-unified` 行）/ `dsh-fold-fix` 保留独立行，也不要保留独立的 `@local/dsh-geb-preset`（`preset-geb` 行）：路由、槽位、locale 命名空间、样式与预设 id 会重复注册。

**Ask Guide 是独立包**：请单独安装并启用 `dsh-help-me-to-ask`（见 `../components/ask-guide/README.md`），把它的配置写在 `- id: dsh-help-me-to-ask` 行下；不要与仍包含 Ask Guide 的旧合并包（≤ `2.5.0-local.2`）同时启用，否则 `/dsh-help-me-to-ask/*` 路由、钩子、槽位与 locale 会重复注册。

GEB 预设由 `components/geb-preset/index.js` 在子 fiber 中调用 `ctx.agentPresets.register(gebPreset)` 注册；其 `skills/` 随包分发，`customSkillDirs` 由 `preset.js` 按自身模块位置计算（不再依赖 `DSH_PROFILE_DIR` 拼接路径）。

## 内部结构

```
merged/
├─ index.js              Host 入口：合并 Config，按六个组件开关把启用的组件挂载到各自子 fiber
├─ client.js             生成物：六个浏览器工厂（GEB 预设为空实现）合成一个模块（id dsh-prompt-rewriter），含组件开关层与「组件开关」面板
├─ client.*.js           生成物：Claude Style 的 9 个 + A2UI 的 4 个特性 chunk（注册 id 已改写）
├─ components/           生成物：六个组件的运行期文件（prompt-rewriter 只带 host/rules；geb-preset 含 skills）
├─ cordis.patch.yml      唯一一行：id/name 均为 dsh-prompt-rewriter
├─ package.json          合并包清单（files 白名单、dsh.client、engines）
├─ locale/               合并后的插件标题与描述
├─ skin.json             皮肤元数据（wiring.id 指向 dsh-prompt-rewriter）
├─ docs/MAINTENANCE.md   更新维护规则（必读）
├─ tests/                合并包测试
└─ scripts/gate.mjs      合并包产物门禁
```

`merged/client.js`、`merged/client.*.js`、`merged/components/**` 都是 `node scripts/build-merged.mjs` 的生成物，**不要手改**；改组件后重新构建。

## 许可

- 合并包整体按 MIT 分发（`LICENSE`）。
- Prompt Rewriter：MIT，含 `dsh-status-rotator` 尾迹轮廓（MIT）与不属于 MIT 的品牌图形，见 `NOTICE.prompt-rewriter.md`。
- Ask Guide（独立包 `dsh-help-me-to-ask`，不随合并包分发）：MIT，见 `../components/ask-guide/LICENSE`。
- Claude Code Style：MIT（Copyright (c) 2026 Nwflower），**但 Sodium 渲染引擎按 PolyForm Shield License 1.0.0 授权**，见 `LICENSE.claude-style`、`components/claude-style/docs/NOTICE.md`、`components/claude-style/packages/client/src/features/sodium/LICENSE`；第三方组件见 `components/claude-style/docs/THIRD_PARTY_NOTICES.md`。
- A2UI：MIT，见 `LICENSE.a2ui`、`components/a2ui/LICENSE`、`components/a2ui/THIRD_PARTY_NOTICES.md`。
- Continuity Unified：MIT（`guishen101/dsh-codex-continuity`），内嵌的 ModelGlance 界面同为 MIT（`DavidLiu12-code/dsh-model-glance`），见 `components/continuity/LICENSE`、`components/continuity/LICENSE-MODELGLANCE`、`components/continuity/NOTICE-UNIFIED.md`。
- Fold Fix：MIT（`components/fold-fix/package.json`）。
- GEB Preset：本地自建预设与技能（`@local/dsh-geb-preset`，随合并包按 MIT 分发），见 `components/geb-preset/README.md` 与 `components/geb-preset/skills/`。
