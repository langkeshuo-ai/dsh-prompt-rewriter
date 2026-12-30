# dsh-prompt-rewriter（一体化合并包）

一个包、一条 Loader 行，同时提供五套能力，且**五个组件各自有独立开关**（不用卸载整个包就能单独关闭其中一个）：

| 组件 | 来源 | 作用 |
|---|---|---|
| **Prompt Rewriter** | 本仓库根目录（上游 fork `1.9.1-dev.1` + 本地修复） | 输入框旁一键原地增强提示词；规则集快捷切换（徽标 / 右键 / `Ctrl+J`）；上下文、图片、附件、项目文件参考 |
| **Ask Guide** | `components/ask-guide/`（`dsh-help-me-to-ask@1.0.5` 定制版） | 新会话首条消息过于宽泛时先发澄清卡，回答后生成任务简报；首条消息前拦截，不额外消耗对话 token |
| **Claude Code Style** | `components/claude-style/`（`dsh-claude-style@0.24.0`） | Claude Code Desktop 风格主题：暖色/深色配色、模型选择器、思考强度、权限切换、统计栏、账户抽屉、Sodium 渲染引擎、吉祥物等 |
| **A2UI** | `components/a2ui/`（`dsh-genui-a2ui@0.5.22`，fork `langkeshuo-ai/dsh-genui-a2ui`） | 生成式交互界面：结构化卡片/表单/图表/Mermaid 与 `arch-graph` 架构图；输入框左侧 Claude 星爆开关；`/a2ui`、`/a2ui-answer` 命令 |
| **Continuity Unified** | `components/continuity/`（`dsh-continuity-unified@3.0.0-local.6`，基于 `guishen101/dsh-codex-continuity` + `DavidLiu12-code/dsh-model-glance`） | 统一的模型选择器与持续模式：模型搜索/收藏/服务商筛选 + 推理档位滑轨（DSH 蓝 / 星云紫）+ ∞ 持续档（不定时/定时、Token 预算、目标）；`/dsh-codex-continuity/api` |

> 本目录 `merged/` 才是**可安装的一体化包**；仓库根目录是 Prompt Rewriter 组件源码（便于继续同步上游与跑它自己的测试）。构建与维护规则见 [docs/MAINTENANCE.md](docs/MAINTENANCE.md)。

## 打包与安装

在仓库根目录执行：

```sh
node scripts/build-merged.mjs      # 从五个组件生成 merged/client.js、chunks 与 merged/components/**
npm run test:merged                # 合并包测试（客户端沙箱 + Host 路由/Config/工具/命令）
npm run pack:merged                # 生成 dist/dsh-prompt-rewriter-2.4.0-local.1.tgz
npm run gate:merged                # 产物门禁（tarball、清单、导入图、许可、标记、可复现）
```

也可以进入 `merged/` 单独执行：

```sh
cd merged
npm run check && npm test && npm run pack && npm run gate
```

安装到 DSH desktop profile：

```sh
dsh plugin --profile desktop add <仓库>/dist/dsh-prompt-rewriter-2.4.0-local.1.tgz
```

安装后**完整重启 DSH**（Host 入口与路由变化不会热更新）。从「独立 `dsh-claude-style` + 旧合并包」迁移的步骤、profile 配置合并方式与回滚办法，见 [docs/MAINTENANCE.md](docs/MAINTENANCE.md) 的「安装与迁移」一节。

## 组件开关

五个组件各自有一个 volatile 布尔开关（默认 `true`），可在**插件管理 → `dsh-prompt-rewriter` 详情页**的「组件开关」面板里逐个切换（位于 A2UI 设置面板和「包含的组件」列表之间），也可以直接写在 profile 的 `cordis.patch.yml` 里：

| 开关字段 | 组件 |
|---|---|
| `enablePromptRewriter` | Prompt Rewriter（提示词增强） |
| `enableAskGuide` | Ask Guide（提问引导） |
| `enableClaudeStyle` | Claude Code Style（主题与输入框增强） |
| `enableA2ui` | A2UI（生成式交互界面） |
| `enableContinuity` | Continuity Unified（统一模型选择器与持续模式） |

- 切换后**立即生效**，不用重启 DSH，也不用卸载整个包；各组件自己的设置保持不变。
- Host 与客户端都让每个启用的组件运行在各自的 Cordis 子 fiber 中：关闭开关会释放该组件注册的路由、钩子、工具、命令、槽位与样式；重新开启会挂载新的子 fiber。
- 开关面板本身不受开关控制，所以任何时候都能把组件重新打开。
- 在 profile 里把某个字段设为 `false` 等价于在面板里关闭它，例如 `- id: dsh-prompt-rewriter` 下写 `enableA2ui: false`。

## 配置

所有设置都在 profile 的 `cordis.patch.yml` 里同一条 `dsh-prompt-rewriter` 行下，由 `merged/index.js` 动态合并五个组件的 `Config`（共 120 个字段：115 个组件字段 + 5 个组件开关；Continuity Unified 没有新增 Config 字段）：

- 组件开关：`enablePromptRewriter`、`enableAskGuide`、`enableClaudeStyle`、`enableA2ui`、`enableContinuity`（见上节）
- Prompt Rewriter：`useCustomModel`、`enhanceProvider`、`enhanceModel`、`referenceImages`、`referenceFiles`、`referenceContext`、`shortcutEnabled`、`ruleSet`、`promptStyle`、`promptStructure`、`referenceProject`、`customRules`
- Ask Guide：`enabled`（Ask Guide 总开关，**不是** Claude Style 的开关）、`triggerMode`、`maxClarifyRounds`、`watchTurns`、`briefConfirm`、`soundAlert`、`brainProvider`、`brainModel`、`brainEffort`、`cardClaimWaitMs`
- Claude Code Style：`brand`、`palette`、`typeface`、`sodium`、`homeLayout`、`messageActions`、`sessionPanel`、`billingCurrency`、`rewindCheckpoints` 等 91 个字段（完整列表由 `components/claude-style/lib/host/settings.js` 的 `PREFS` 决定）
- A2UI：`defaultEnabled`、`stateFile`（状态文件默认 `~/.dsh/dsh-genui-a2ui-state.json`，`null` 表示不持久化）
- Continuity Unified：无 Config 字段；配色、持续模式、定时与预算沿用原状态文件 `~/.dsh/dsh-codex-continuity/state.json` 与 `/dsh-codex-continuity/api`

**不要**再为 `dsh-claude-style` / `ui-skin-claude-style` / `dsh-help-me-to-ask` / `dsh-genui-a2ui` / `dsh-continuity-unified`（`continuity-unified` 行）保留独立行：路由、槽位、locale 命名空间与工具会重复注册。

## 内部结构

```
merged/
├─ index.js              Host 入口：合并 Config，按五个组件开关把启用的组件挂载到各自子 fiber
├─ client.js             生成物：五个浏览器工厂合成一个模块（id dsh-prompt-rewriter），含组件开关层与「组件开关」面板
├─ client.*.js           生成物：Claude Style 的 9 个 + A2UI 的 4 个特性 chunk（注册 id 已改写）
├─ components/           生成物：五个组件的运行期文件（prompt-rewriter 只带 host/rules）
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
- Ask Guide：MIT，见 `LICENSE.ask-guide`。
- Claude Code Style：MIT（Copyright (c) 2026 Nwflower），**但 Sodium 渲染引擎按 PolyForm Shield License 1.0.0 授权**，见 `LICENSE.claude-style`、`components/claude-style/docs/NOTICE.md`、`components/claude-style/packages/client/src/features/sodium/LICENSE`；第三方组件见 `components/claude-style/docs/THIRD_PARTY_NOTICES.md`。
- A2UI：MIT，见 `LICENSE.a2ui`、`components/a2ui/LICENSE`、`components/a2ui/THIRD_PARTY_NOTICES.md`。
- Continuity Unified：MIT（`guishen101/dsh-codex-continuity`），内嵌的 ModelGlance 界面同为 MIT（`DavidLiu12-code/dsh-model-glance`），见 `components/continuity/LICENSE`、`components/continuity/LICENSE-MODELGLANCE`、`components/continuity/NOTICE-UNIFIED.md`。
