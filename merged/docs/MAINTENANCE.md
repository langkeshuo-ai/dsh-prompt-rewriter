# 更新维护规则（一体化合并包）

本文件是 `merged/` 一体化包（以及拆出的独立 Ask Guide 包）的维护手册。目标只有一个：**以后无论更新 Prompt Rewriter、Claude Code Style、A2UI、Continuity Unified、Fold Fix 还是 GEB Preset，都按这里的步骤走，不破坏“一个包、一条 Loader 行”的结构，也不把本机 DSH profile 弄坏；Ask Guide 已拆分为独立包 `dsh-help-me-to-ask`，更新步骤见 §5。**

---

## 1. 仓库结构与文件归属

| 路径 | 角色 | 是否手改 |
|---|---|---|
| 根目录 `index.js`、`client.js`、`legacy-rules.mjs`、`intent-first-rules.mjs`、`workbuddy-rules.mjs`、`tests/`、`package.json`、`scripts/gate.mjs` | **Prompt Rewriter 组件**（本地主线 `1.9.1-dev.1` + 本地修复），保持可单独测试、可同步上游 | 改这里 = 改 Prompt Rewriter 组件 |
| `components/ask-guide/`（`package.json`、`index.js`、`client.js`、`cordis.patch.yml`、`locale/`、`icon.svg`、`LICENSE`、`README.md`、`CHANGELOG.md`、`scripts/gate.mjs`） | **Ask Guide 独立插件包** `dsh-help-me-to-ask@1.0.5-local.1`（原 `dsh-help-me-to-ask@1.0.5` 定制单点版；2.5.0-local.3 起不再属于合并包） | 更新 Ask Guide 时整体替换并跑独立包测试/门禁（§5） |
| `components/claude-style/` | **Claude Code Style 0.24.0 完整包快照**（含 `lib/client.js` 与 `lib/client.*.js` 分块、host、assets、fonts、json、许可文档） | 更新 Claude Style 时整体替换 |
| `components/a2ui/` | **A2UI 0.5.22 快照**（fork `langkeshuo-ai/dsh-genui-a2ui`：`lib/index.js`、`lib/client.js`、`lib/client.runtime.js`、`lib/client.streaming.js`、`lib/client.echarts.js`、`lib/client.mermaid.js`、`package.json`、`LICENSE`、`THIRD_PARTY_NOTICES.md`） | 更新 A2UI 时整体替换 |
| `components/continuity/` | **Continuity Unified 3.0.0-local.6 快照**（本地统一 fork `dsh-maintenance/vendor/dsh-codex-continuity-unified`：`lib/index.js`、`lib/client.js`、`package.json`、`LICENSE`、`LICENSE-MODELGLANCE`、`NOTICE-UNIFIED.md`、`README.md`） | 更新 Continuity 时整体替换 |
| `components/fold-fix/` | **Fold Fix 0.0.2 快照**（源 `C:/Users/C/.dsh/bot/workspace/plugins/dsh-fold-fix`：`lib/client.js`、`lib/index.js`、`package.json`） | 更新 Fold Fix 时整体替换 |
| `components/geb-preset/` | **GEB 预设 1.0.0 快照**（源 `@local/dsh-geb-preset`：`preset.js` 预设定义、`index.js` 注册组件、`skills/` 五个技能文件、`README.md`） | 更新 GEB 预设时整体替换 |
| `scripts/build-merged.mjs` | **唯一构建脚本**：合成 `merged/client.js`、复制分块、准备 `merged/components/**` | 只有上游打包格式变化时才改 |
| `merged/` | **一体化发布包**（可 `npm pack`、可安装） | 只有静态文件手写；生成物见下 |
| `merged/client.js`、`merged/client.*.js`、`merged/components/**` | 构建生成物 | **禁止手改**，改组件后重新构建 |
| `merged/package.json`、`index.js`、`cordis.patch.yml`、`locale/`、`skin.json`、`README.md`、`docs/`、`tests/`、`scripts/gate.mjs`、许可文件 | 合并包静态文件 | 可手改；改结构要同步 `files` 白名单与门禁 |
| `docs/UPSTREAM-SYNC-GATES.md`、根目录 `CHANGELOG.md` | Prompt Rewriter 组件的上游同步门禁与历史日志 | 按原规则维护 |

> 为什么把合并包放在 `merged/` 而不是仓库根目录：根目录继续当 Prompt Rewriter 组件，上游同步可以直接 `git merge upstream/main`，组件自己的四套测试与门禁（`npm test`、`npm run gate:local`）继续有效；合并包则是可复现的构建产物。两者互不污染。

---

## 2. 合并原理（改之前先理解）

### 2.1 Host 侧：一行加载六套 Host

`merged/cordis.patch.yml` 只插入一行：

```yaml
- insert:
    - id: dsh-prompt-rewriter
      name: dsh-prompt-rewriter
```

`merged/index.js`：

1. 从 `components/prompt-rewriter/index.js` 导入 `* as rewriter`；
2. 从 `components/claude-style/lib/host/index.js` 导入 `* as claudeStyle`，并从 `.../lib/host/settings.js` 取 `Config`；
3. 从 `components/a2ui/lib/index.js` 导入 `* as a2ui`（它的 `Config` 是 zod schema，没有 `.dict`，所以由 `merged/index.js` 的 `a2uiConfigDict` 镜像 `defaultEnabled`、`stateFile` 两个字段）；
4. 从 `components/continuity/lib/index.js` 导入 `* as continuity`（无 `Config`，`apply(ctx)` 不读合并配置）；
5. 从 `components/fold-fix/lib/index.js` 导入 `* as foldFix`（Host 为空实现，只有客户端样式）；从 `components/geb-preset/index.js` 导入 `* as gebPreset`（无 `Config`，`inject = ['agentPresets']`，在子 fiber 里调用 `ctx.agentPresets.register(gebPreset)` 注册「GEB 分形法典」预设）；
6. **动态合并 Config**：按 `switches (6) → claude-style (91) → prompt-rewriter (12) → a2ui (2)` 的顺序把各组件字段并进 `z.object(dict)`，共 **111** 个字段（含 6 个 volatile 组件开关，见 §2.6）；**任何重名字段都会在导入时抛错**（不会静默覆盖）；
7. `apply(ctx, config)` 按六个组件开关（`enablePromptRewriter`、`enableClaudeStyle`、`enableA2ui`、`enableContinuity`、`enableFoldFix`、`enableGebPreset`，默认 `true`）把每个启用的组件各自挂载为一个 Cordis 子 fiber（`ctx.plugin({ name, inject, apply }, config)`）；关闭开关时 `fiber.dispose()` 释放该组件通过自己的 `ctx` 注册的一切（路由、钩子、工具、命令、提示段、技能、定时器），重新开启时挂载新的子 fiber；`ctx` 没有 `ctx.plugin` 的最小上下文退回内联调用 `component.apply(ctx, config)`。子 fiber 会复制父 fiber 的 `entry`（`fiber.entry`），保证 Prompt Rewriter 读 `ctx.fiber.entry` 的代码在子 fiber 里照常工作。

Ask Guide 不在合并包里：它是独立包 `dsh-help-me-to-ask`，有自己的 `index.js` / `client.js` / `cordis.patch.yml`，合并构建脚本不再导入或改写它。

因此：

- 组件自己新增/删除 volatile 字段，`merged/index.js` **不用改**，重新构建即可；但若新字段与另一个组件重名，必须先在组件层或合并层解决（当前无重名）。A2UI 的 Config 不是 schemastery 的 `Config.dict`，字段变更要手工同步 `merged/index.js` 的 `a2uiConfigDict` 与 `merged/tests/test-host.mjs` 的字段数。
- `inject` 取各组件 `inject` 的并集，目前是 `['connection', 'webServer', 'agents', 'goals', 'sessionProjections']`（A2UI、Fold Fix 的 `inject` 为空数组；Continuity 需要 `webServer`、`agents`、`goals`、`sessionProjections`）。**GEB Preset 的 `agentPresets` 刻意不并入顶层 `inject`**：它由自己的子 fiber 声明，缺少预设注册表的 profile 仍能加载其余五个组件。
- 合并后的 Config 行 id 是 `dsh-prompt-rewriter`，三个组件的配置入口都绑定到这一行：Prompt Rewriter 的 client 通过 `configForms.get('dsh-prompt-rewriter')`，Claude Style 的 `adopt()` 先按当前 Loader 行 id 查找、再回退到 `dsh-claude-style` / `ui-skin-claude-style` 命名空间，A2UI 的 `plugins.bundle.config` 槽位 key 由构建脚本改写为 `dsh-prompt-rewriter`。Ask Guide 的 client 通过自己的 `configForms.get('dsh-help-me-to-ask')` 绑定独立行。
- A2UI 的 Host 还会注册 `a2ui_render` / `a2ui_ask` 工具、两段系统提示词（`tool:a2ui`、`tool:a2ui:arch-graph`）、技能提供者 `dsh-genui-a2ui`、命令 `/a2ui` 与 `/a2ui-answer`，以及 `session/disposed` 监听；它不注册任何 HTTP 路由。
- Continuity Unified 的 Host 注册 exact 路由 `/dsh-codex-continuity/api`，监听 `session/event`、`goal/changed`、`agent/created`、`agent/error`，并启动一个 10 秒 `setInterval`（已 `unref`）；状态文件仍是 `~/.dsh/dsh-codex-continuity/state.json`（`DSH_HOME` 可覆盖），`BUILD` 版本从 `../package.json` 读取。
- Fold Fix 的 Host 是空实现（`inject = []`、`apply() {}`），所有逻辑在客户端工厂里。
- GEB Preset 的 Host 组件（`components/geb-preset/index.js`）在 `ctx.effect` 中异步调用 `ctx.agentPresets.register(gebPreset)` 并登记注销函数：关闭 `enableGebPreset` 时子 fiber 释放、预设从注册表注销（新会话不再可选，已运行的 Agent 保留其代际）；重新开启会再次注册。独立 `@local/dsh-geb-preset` 仍存在时注册会因 `Duplicate agent preset: geb` 被拒绝，组件捕获并打印 `GEB preset registration skipped`，不影响其它组件。

### 2.2 Client 侧：六个工厂合成一个模块

`scripts/build-merged.mjs` 从五处提取 `factory(require)` 函数体（GEB Preset 是 Host-only，客户端用空实现占位；Ask Guide 已拆为独立包，不在此列）：

| 组件 | 源文件 | 提取标记 / 结尾 |
|---|---|---|
| Prompt Rewriter | 根目录 `client.js` | `factory(require) {` … `\n\t},\n});\n` |
| Claude Code Style | `components/claude-style/lib/client.js` | `factory: (require) => {` … `\n  },\n})\n`（先去掉末尾 `//# sourceMappingURL=client.js.map`） |
| A2UI | `components/a2ui/lib/client.js` | `factory: (require) => {` … `\nreturn module.exports; } });`（工厂体是 CommonJS：自带 `var module` / `var exports`，IIFE 末尾返回 `module.exports`） |
| Continuity Unified | `components/continuity/lib/client.js` | `factory(require) {` … `\n  },\n})\n`（工厂体直接 `return { inject: [...], apply }`，不写 `module.exports`） |
| Fold Fix | `components/fold-fix/lib/client.js` | `factory: (require) => {` … `\n  }\n});\n`（CommonJS 风格，工厂体自带 `var module` / `var exports` 并 `return module.exports`） |
| GEB Preset | 无（Host-only） | 合成工厂里用 `const __gebPreset = { inject: [], apply() {} };` 占位，使开关层照常跟踪它并在面板列出 |

> 行尾规则：仓库 `.gitattributes` 为 `* text=auto eol=lf`，所以各组件源码在不同平台检出的行尾可能不同。`scripts/build-merged.mjs` 读取各源文件后先 `\r\n → \n` 再提取与拼接，保证 Windows / Linux / macOS 与全新 clone 构建出的 `merged/client.js` 字节一致。**不要**在组件里依赖 CRLF 或 LF 的具体行尾。

然后输出 `merged/client.js`（下面是开关层的示意，完整实现见 `scripts/build-merged.mjs`）：

```js
window.__ModuleLoader__.load({
  id: 'dsh-prompt-rewriter',
  factory(require) {
    const __rewriter = (() => { /* Prompt Rewriter 工厂体 */ })();
    const __claudeStyle = (() => { /* Claude Style 工厂体 */ })();
    const __a2ui = (() => { /* A2UI 工厂体 */ return module.exports; })();
    const __continuity = (() => { /* Continuity Unified 工厂体 */ })();
    const __foldFix = (() => { /* Fold Fix 工厂体 */ })();
    const __gebPreset = { inject: [], apply() {} };
    // 组件开关层：六个 volatile 开关 + 合并级「组件开关」面板
    const __SWITCH_NS = 'dsh-prompt-rewriter.components'
    const __COMPONENTS = [
      ['prompt-rewriter', 'enablePromptRewriter', __rewriter],
      ['claude-style', 'enableClaudeStyle', __claudeStyle],
      ['a2ui', 'enableA2ui', __a2ui],
      ['continuity', 'enableContinuity', __continuity],
      ['fold-fix', 'enableFoldFix', __foldFix],
      ['geb-preset', 'enableGebPreset', __gebPreset],
    ]
    return {
      name: 'dsh-prompt-rewriter',
      inject: [...new Set([...各组件（GEB 除外）的 inject])],
      apply(ctx, config) {
        // 每个启用的组件跑在自己的 Cordis 子 fiber 里（ctx.plugin），
        // 关闭开关 -> fiber.dispose() 释放它注册的槽位/样式/监听；
        // 重新开启 -> 挂载新的子 fiber；卸载异步完成前不重复挂载。
        // 开关面板注册到 plugins.bundle.settings（list），不受开关控制。
        sync()
        for (const [, key] of __COMPONENTS) config[key].subscribe(sync)
      },
    };
  },
});
```

必要的文本改写（由构建脚本自动完成，改完请检查 `git diff` 或 `--check`）：

1. Claude Style 的 9 个分块文件（`client.ban.js`、`client.chatSend.js`、`client.composerMarkdown.js`、`client.contextStats.js`、`client.mascot.js`、`client.messageActions.js`、`client.search.js`、`client.settings.js`、`client.turnNav.js`）复制到 `merged/` 根目录（与 `client.js` 同级），并把文件头注册的 `id: "dsh-claude-style"` 改成 `id: "dsh-prompt-rewriter"`；
2. A2UI 的 4 个分块（`client.runtime.js`、`client.streaming.js`、`client.echarts.js`、`client.mermaid.js`）同样复制到 `merged/` 根目录，并把文件头注册的 `id: "dsh-genui-a2ui"` 改成 `id: "dsh-prompt-rewriter"`；它们与 Claude Style 的 9 个分块不重名；
3. A2UI 里注册插件管理器设置面板的 `` key:`dsh-genui-a2ui` `` → `` key:`dsh-prompt-rewriter` ``，否则插件管理页找不到合并行、A2UI 设置区不显示；
4. 分块列表不是手写的：Claude Style 的从 `lib/client.js` 里的 `chunk:"client.xxx.js"` 自动发现，A2UI 的从 `lib/client.js` 里的 `require.async('./client.runtime.js')` / `./client.streaming.js` 发现（`client.runtime.js` 再懒加载 `client.echarts.js` 与 `client.mermaid.js`）。新增/删除分块会自动跟随；
5. Continuity 的模型菜单 CSS 选择器里去掉 `:not([data-plugin="dsh-codex-continuity"])`：Continuity 自己不在 `conversation.input.model.options` 注册条目（只占 `conversation.input.model`），该排除项在合并包里会把 Claude Style 的 options 条目放出来，去掉后与独立运行时行为一致（统一视图里隐藏所有 options 条目，原菜单通过「DSH 原生选项」进入）；它的 `ctx.locale.register(Glance.NS, …)` 同样包 `try/catch`，独立 Continuity / ModelGlance 占用 `modelGlance` 命名空间时复用而不抛错。
6. Fold Fix 的客户端工厂体原样嵌入（不改写），它的 `<style id="dsh-fold-fix">` 与 `.bt-ububble` / `[data-folded] .bt-fold-body` 规则保持原样；构建脚本只断言 `return module.exports;` 与 `var STYLE_ID = 'dsh-fold-fix'` 存在。
7. GEB 预设没有客户端代码；`preset.js` 是 Host 侧模块，随 `merged/components/geb-preset/` 发出，`skills/` 与它同级。

### 2.3 Claude Style 的路径与兼容性约束

- **`packageRoot()`**：`components/claude-style/lib/host/paths.js` 从自身位置向上找带 `dsh` 字段的 `package.json` 作为包根，然后按 `join(root, 'lib', ...)` 读取 `prices.json`、`peakrate-catalog.json`、`model-descriptions.json`、`assets/`、`fonts/`。因此 `merged/components/claude-style/package.json`（带 `dsh` 字段）必须随包发出且位于 `lib/` 旁边；**不能**删掉它或把它移到别处。
- **路由前缀**：`components/claude-style/lib/host/routes.js` 里 `PACKAGE_NAME = "dsh-claude-style"` 是硬编码的，路由是 `/dsh-claude-style/*`，client 也按这个前缀请求。保持原样，才能让旧配置、缓存与已保存的品牌/吉祥物资源继续可用。
- **状态目录**：`~/.dsh/dsh-claude-style/`（`pluginPath`）与 `~/.dsh/cache/dsh-claude-style/`（`cachePath`）保持原样。
- **分块加载**：DSH 客户端模块加载器只接受 `./client.<name>.js` 这种**单段相对路径**（`CLIENT_CHUNK_FILE = /^client\.[A-Za-z0-9][A-Za-z0-9._-]*\.js$/`），并且 `chunkUrl()` 按 `/<row.id>/<fileName>` 取文件——所以分块必须在 `client.js` 同级目录、文件名必须是 `client.*.js`，且 chunk 注册 id 必须等于模块 id。**不要把分块放进 `lib/` 或改名。**
- **Config 字段归属**：Ask Guide 的 `enabled`、`triggerMode` 等 10 个字段已随拆分移到独立包 `dsh-help-me-to-ask` 的 Loader 行下，不再属于合并包 Config；Claude Style 的开关叫 `brand`、`sodium`、`messageActions`、`sessionPanel` 等。迁移 profile 时不要把两套字段混在一起。

### 2.4 A2UI 的兼容性约束

- **无路由**：A2UI 的 Host 不注册 HTTP 路由，只用 `tools` / `systemPrompt` / `skills` / `commands` 服务；因此不需要在 `gate.mjs` 增加路由断言。
- **状态文件**：`~/.dsh/dsh-genui-a2ui-state.json` 保持原样（`stateFile` 可覆盖为其它路径，`null` 表示不持久化），不要改名，否则用户已有的 `/a2ui on|off` 设置会丢失。
- **zod Config**：`components/a2ui/lib/index.js` 的 `Config` 是 zod schema（`defaultEnabled`、`stateFile`），不是 schemastery 的 `Config.dict`；`merged/index.js` 用 `a2uiConfigDict` 显式镜像这两个字段，A2UI 升级新增字段时必须手工同步。
- **客户端槽位**：`conversation.user.text.node`（key `a2ui-action`）、`tool.call.toolview`（`a2ui_render` / `a2ui_ask`）、`conversation.chat.turnTail`（id `dsh-genui-a2ui`）、`conversation.input.dock`（`dsh-genui-a2ui.ask` / `dsh-genui-a2ui.dock`）、`conversation.chat.markdown.fence`（`arch-graph`）、`conversation.input.left`（`dsh-genui-a2ui.tier`，Claude 星爆图标）、`plugins.bundle.config`（key 改写为 `dsh-prompt-rewriter`）。前六个 id/key 保持 `dsh-genui-a2ui*` 前缀不变，避免与其它组件的槽位冲突。
- **样式挂载**：A2UI 客户端调用 `mountPluginCssSheets('dsh-genui-a2ui')` 挂样式，组件名保持 `dsh-genui-a2ui`；`merged/tests/test-merge.mjs` 的沙箱 ctx 需要提供 `uiConversation.events/userText` 与 `sessions` 桩，且 `slots.inject` 要驱动生成器函数（A2UI 用 `yield register(...)` 注册槽位）。
- **分块加载**：A2UI 用 `require.async('./client.runtime.js')` 直接引用分块，`client.runtime.js` 再懒加载 `client.echarts.js` / `client.mermaid.js`；分块文件名与 Claude Style 不重名，且都必须位于 `merged/` 根目录并注册 `id: "dsh-prompt-rewriter"`。

### 2.5 Continuity Unified 的兼容性约束

- **路由与状态**：Host 固定注册 exact 路由 `/dsh-codex-continuity/api`（客户端常量 `API` 与 Host `API_PATH` 都写死这个路径，不能改），状态文件 `~/.dsh/dsh-codex-continuity/state.json` 与 localStorage 键 `dsh-codex-continuity.theme` 保持原样，用户已有的持续模式与配色设置才不会丢。
- **`package.json` 位置**：Host 用 `new URL('../package.json', import.meta.url)` 读构建版本，所以 `merged/components/continuity/package.json` 必须与 `lib/index.js` 同级随包发出（gate 的 `runtimeAssets` 会检查）。
- **无 Config**：Continuity 的 Host 不导出 `Config`，`merged/index.js` 不把它加入 `fieldSources`（Config 仍为 111 字段：105 个组件字段 + 6 个组件开关；Fold Fix 与 GEB Preset 同样不新增 Config 字段），`apply(ctx)` 不接收合并配置。
- **客户端服务**：工厂返回 `inject: ['slots', 'locale', 'sessions', 'modelDirectories', 'remote', 'remote.session']`；合并工厂的 `inject` 取并集后必须包含 `modelDirectories`。`ctx.modelDirectories.directoryFor(sessionId)` 与 `ctx.sessions.subagentAddress(sessionId)` 在槽位 `inject` 回调里调用。
- **槽位**：只注册一个 `conversation.input.model`（`locale: 'modelGlance'`、`priority: -1`、无 `id`），与 Claude Style 的自定义模型菜单兼容（Claude Style 只贡献 `conversation.input.model.options` 的条目，统一视图里由 Continuity 的 CSS 隐藏，通过「DSH 原生选项」进入）。
- **locale**：命名空间 `modelGlance`；构建脚本把 `ctx.locale.register(Glance.NS, …)` 包 `try/catch`，独立 Continuity / ModelGlance 仍启用时复用已有命名空间。
- **样式**：客户端在 `ctx.effect` 里创建 `<style id="dcc-style">` 并 `document.head.append`，卸载时移除；`merged/tests/test-merge.mjs` 的沙箱 `document.head` 需要支持 `append`（已提供）。
- **Host 测试桩**：`merged/tests/test-host.mjs` 的 `ctx` 需要 `webServer.register`（已有）、`on`（已有）、`get`（已有，回退到 `ctx[key]`），并断言 `/dsh-codex-continuity/api` 路由与 `session/event`、`goal/changed`、`agent/created`、`agent/error` 钩子。

### 2.6 组件开关（component switches）

2.4.0-local.1 起支持组件独立开关，2.5.0-local.1 起覆盖全部七个组件；2.5.0-local.3 起 Ask Guide 拆分为独立包，合并包覆盖剩余六个组件，可单独关闭任一组件而不必卸载整个合并包：

| 开关字段（volatile，默认 `true`） | 组件 | 关闭后释放的内容 |
|---|---|---|
| `enablePromptRewriter` | Prompt Rewriter | `/api/prompt-enhance*` 路由、输入框右侧增强按钮、设置页分区 |
| `enableClaudeStyle` | Claude Code Style | `/dsh-claude-style/*` 路由、主题属性与样式表、分块、输入框增强与统计栏 |
| `enableA2ui` | A2UI | `a2ui_render` / `a2ui_ask` 工具、系统提示段、技能、`/a2ui*` 命令、输入框星爆开关与 `plugins.bundle.config` 设置面板 |
| `enableContinuity` | Continuity Unified | `/dsh-codex-continuity/api` 路由、四个钩子与 10 秒定时器、`conversation.input.model` 槽位、模型菜单与持续模式 UI |
| `enableFoldFix` | Fold Fix | 客户端 `<style id="dsh-fold-fix">`、用户气泡文字重绘的 MutationObserver |
| `enableGebPreset` | GEB Preset | 从 `agentPresets` 注销 `geb` 预设（新会话不再可选；已运行 Agent 保留代际），重新开启会重新注册 |

**工作原理**

- 开关字段定义在 `merged/index.js` 的 `switchDict`（`z.boolean().default(true).volatile()`），放在 `fieldSources` 第一位；字段名不得与任何组件字段重名（重名会在导入时抛错）。
- Host：`merged/index.js` 的 `apply()` 维护 `mounted`（label → 子 fiber）与 `pending`（正在释放的 label）；`sync()` 对每个组件读 `switchOn(config, key)`（只有显式 `false` 才关闭，`.get()` 读取 volatile 引用），需要时 `ctx.plugin()` 挂载或 `fiber.dispose()` 卸载。`ctx.on('loader/volatile-update', () => sync())` 让开关在 profile 配置/设置页写入后立即生效，不用重启 DSH。
- Client：`scripts/build-merged.mjs` 生成的开关层结构相同，只是开关值来自 `SyncedConfig` 的 `SyncedConfigRef`（`ref.subscribe(sync)`，`ref.get()` 读值）；每个组件同样跑在 `ctx.plugin()` 子 fiber 里。没有 `ctx.plugin` 的沙箱/最小上下文退回内联 `component.apply(ctx, config)`（测试依赖这条路径）。
- **异步卸载**：Cordis 的 `fiber.dispose()` 是异步的（disposer 在微任务里执行）。`unmount()` 把释放 Promise 记进 `pending`，`sync()` 跳过仍在 `pending` 的组件，等释放完成后再回调 `sync()` 重新挂载——这样快速「关→开」不会把同一组件的路由/槽位注册两次。改开关逻辑时**不要**去掉 `pending` 等待。
- **面板槽位**：开关面板注册到 `plugins.bundle.settings`（**list** 槽位，`id: 'dsh-prompt-rewriter.switches'`、`order: 10`、`locale: 'dsh-prompt-rewriter.components'`），渲染在 A2UI 的 `plugins.bundle.config` 设置面板之后、「包含的组件」列表之前。面板组件 `__ComponentsPanel` 只在 `props.subject.kind === 'bundle' && props.subject.pkg.name === 'dsh-prompt-rewriter'` 时渲染 `__ComponentsCard`，其它 bundle 的详情页返回 `null`。
- **为什么不用 `plugins.bundle.config`**：该槽位是 **keyed**，同一个 key 只渲染优先级最低（`priority` 升序）的那一个条目，同 key 同优先级注册还会在加载时抛错；A2UI 已经占用了 `dsh-prompt-rewriter` 这个 key 来显示它的输入框开关设置。把组件开关注册到同一个 key 会要么顶掉 A2UI 的设置，要么自己根本不显示。所以组件开关走 list 槽位 `plugins.bundle.settings`。
- **面板交互**：面板通过 `ctx.configForms.get('dsh-prompt-rewriter')` 拿到该行的配置 scope，读 `getSnapshot()`（`value ?? base` 里的六个布尔值，`writable` 决定是否可点），写用 `scope.mutate([{ op: 'set', path: [key], value: next }])`，写入后 Host 提交 volatile 更新、客户端同步 `SyncedConfigRef`，两边自动 `sync()`。
- **测试**：`merged/tests/test-host.mjs` 断言 111 字段、默认全开、静态关闭不注册任何东西、动态开关挂载/释放路由与工具、GEB 预设注册/注销、快速关→开只留一个 live fiber；`merged/tests/test-merge.mjs` 的开关块用带 `plugin()` 桩的上下文断言 6 个客户端子 fiber 挂载/释放（含 Fold Fix 样式注入与 GEB 占位）、面板注册到 `plugins.bundle.settings`（且不碰 `plugins.bundle.config`）以及面板对其它 bundle 返回 `null`。`merged/scripts/gate.mjs` 检查开关字段、子 fiber 门控、`pending` 等待、面板槽位与 bundle 过滤标记。

---

## 3. 铁律（不要做）

1. **不要手改生成物**：`merged/client.js`、`merged/client.*.js`、`merged/components/**`。改组件后运行 `node scripts/build-merged.mjs`。
2. **不要改** `merged/package.json` 的 `name`、`merged/cordis.patch.yml` 的 `id`/`name`、`merged/client.js` 的模块 id，三者都必须是 `dsh-prompt-rewriter`。
3. **不要在 profile 里同时启用独立 `dsh-claude-style` / `ui-skin-claude-style` / `dsh-genui-a2ui` / `dsh-continuity-unified`（`continuity-unified` 行）/ `dsh-fold-fix` / `@local/dsh-geb-preset`（`preset-geb` 行）**：合并包已经调用了它们的 `apply()` 或注册了 `geb` 预设，再挂独立包会重复注册 `/dsh-claude-style/*` 或 `/dsh-codex-continuity/api` 路由、A2UI / Continuity 的槽位/工具/locale、Fold Fix 的样式，或触发 `Duplicate agent preset: geb`，甚至导致启动报错。**Ask Guide 则相反**：它已拆分为独立包 `dsh-help-me-to-ask`，profile 必须单独安装并启用它；不要与仍包含 Ask Guide 的旧合并包（≤ `2.5.0-local.2`）同时启用，也不要把 Ask Guide 重新合回 `merged/`。
4. **不要删/改** `components/claude-style/package.json` 的 `dsh` 字段与 `lib/` 布局；不要删任何许可文件（尤其 `components/claude-style/packages/client/src/features/sodium/LICENSE`，Sodium 引擎是 PolyForm Shield 1.0.0，不是 MIT；A2UI 的 `LICENSE.a2ui`、`components/a2ui/LICENSE`、`components/a2ui/THIRD_PARTY_NOTICES.md`，以及 Continuity 的 `components/continuity/LICENSE`、`components/continuity/LICENSE-MODELGLANCE`、`components/continuity/NOTICE-UNIFIED.md` 也必须随包发出）。
5. **不要把分块改名或放进子目录**；不要手写分块列表。
6. **不要在根目录 Prompt Rewriter 组件里引入上游的更新日志 / 点 Star / 提 issue 入口**：`docs/UPSTREAM-SYNC-GATES.md` 的 H1/H2 与 `merged/scripts/gate.mjs` 都会检查 `settings.changelog|star|feedback`，命中即失败。
7. **不要用 `npm publish` 发布合并包**：包名与上游同名，只在仓库与本地 tgz 分发。
8. **不要改包内 CRLF/LF 约定**：`.gitattributes` 已统一为 LF；构建脚本读取组件源码时统一归一化为 LF 再拼接，独立 Ask Guide 包源码保持 LF。
9. **不要动组件开关的槽位与字段名**：开关面板必须留在 list 槽位 `plugins.bundle.settings`（`id: 'dsh-prompt-rewriter.switches'`），**不要**再向 keyed 槽位 `plugins.bundle.config` 注册 `dsh-prompt-rewriter` 键（那是 A2UI 的输入框开关设置，同 key 只能渲染一个条目）；六个开关字段名（`enablePromptRewriter`、`enableFoldFix`、`enableGebPreset` 等）是对外配置契约，改名要写 profile 迁移步骤并升 major；不要去掉卸载时的 `pending` 等待。

---

## 4. 更新 Prompt Rewriter 组件

根目录就是 Prompt Rewriter 组件（上游 fork 的 `main`：`1.9.1-dev.1` + 本地修复）。更新分两种：

### 4.1 只改本地修复 / 本地功能

直接改根目录文件（`index.js`、`client.js`、`*-rules.mjs`、`tests/`），然后：

```sh
cd <仓库根>
npm run check
npm test
npm run pack && npm run gate:local   # 组件自己的门禁（可选但推荐）
node scripts/build-merged.mjs        # 重新生成 merged/
npm run test:merged
npm run pack:merged && npm run gate:merged
```

### 4.2 同步上游 `huaguoxingkong/dsh-prompt-rewriter`

严格遵守 [UPSTREAM-SYNC-GATES.md](UPSTREAM-SYNC-GATES.md)（G0–G6、H1/H2 禁止入口、本地三个设置 `promptStyle` / `promptStructure` / `referenceProject` 必须保留）：

```sh
git fetch upstream --tags
git log --oneline --decorate main..upstream/main
git diff --stat main...upstream/main
# 审查 index.js / client.js / locale / tests 后合并或选择性 cherry-pick
npm run check && npm test && npm run pack && npm run gate:local
node scripts/build-merged.mjs
npm run test:merged
```

合并后确认：

- 根目录 `client.js` 仍能通过 `factory(require) {` 开头、`\n\t},\n});\n` 结尾的提取（构建脚本会检查并明确报错）；
- 根目录 `index.js` 仍导出 `Config`、`apply`、`name`、`inject`（`merged/index.js` 依赖这些导出）；
- 根目录 `package.json` 的版本变了，要同步更新 `merged/VERSIONING.md` 的登记表与 `merged/CHANGELOG.md`。

> 当前根目录 `main` 是 `1.9.1-dev.1` 定制主线；另一条 `remove-upstream-links` 分支合过上游 `1.10.2`。如果以后决定把 `1.10.2` 的能力并回 `main`，按 4.2 走完门禁后再重新构建合并包即可——合并包只依赖根目录的导出契约，不关心上游版本号。

---

## 5. 更新 Ask Guide（独立包 `dsh-help-me-to-ask`）

Ask Guide 自 `2.5.0-local.3` 起是独立插件包（源码在 `components/ask-guide/`，包名 `dsh-help-me-to-ask`，版本 `1.0.5-local.1`），不再由合并包构建脚本提取或改写。

1. 用新版本替换 `components/ask-guide/` 下的文件（保持独立包布局）：
   - `index.js`（Host 入口，导出 `name = 'dsh-help-me-to-ask'`、`Config`、`apply`，注册 `/dsh-help-me-to-ask/*` 前缀路由与 `agent/created` / `agent/disposed` 钩子）
   - `client.js`（浏览器模块，`window.__ModuleLoader__.load({ id: 'dsh-help-me-to-ask', ... })`，保留 `ROW_ID = 'dsh-help-me-to-ask'`、`NS = 'dsh-help-me-to-ask'`、`API = '/dsh-help-me-to-ask'`，注册澄清卡/快捷控制/设置页三个槽位）
   - `LICENSE`、`locale/zh.json`、`locale/en.json`、`icon.svg`、`cordis.patch.yml`
2. 检查 `package.json` 的 `name` 仍为 `dsh-help-me-to-ask`、`dsh.bundle.patch` 指向 `./cordis.patch.yml`、`dsh.client.inject` 含 `@deepseek-ai/dsh-client-locale` 与 `@deepseek-ai/dsh-client-ui-settings`、`files` 覆盖随包文件；版本号按独立包规则递增（如 `1.0.5-local.2`）并同步 `CHANGELOG.md`。
3. 如果新版 Ask Guide 的 host 新增了 `Config` 字段：更新 `components/ask-guide/package.json` 与 `tests/test-ask-guide.mjs` 的字段断言（当前 10 个 volatile 字段）；独立包不再合并进 `merged/index.js`。
4. 运行独立包检查与测试：

   ```sh
   npm run check:ask-guide
   npm run test:ask-guide
   npm run pack:ask-guide
   npm run gate:ask-guide
   ```

   如果改了 `components/ask-guide/scripts/gate.mjs` 的标记断言，同步 `tests/test-ask-guide.mjs` 的独立包冒烟。
5. 安装到 profile：把新 tgz 复制到 `dsh-maintenance/artifacts/dsh-help-me-to-ask/`，更新 profile 的 `dependencies`（`dsh-help-me-to-ask` 指向新 tgz）与 `cordis.patch.yml`（`- id: dsh-help-me-to-ask` 的配置），执行 `pnpm install` 后完整重启 DSH；不要在合并包里重新加入 Ask Guide。

---

## 6. 更新 Claude Code Style

1. 取得新版本完整包（例如 `npm pack dsh-claude-style@<version>` 解包，或从 DSH profile 的 `node_modules/dsh-claude-style` 复制）。**必须包含** `lib/client.js`、全部 `lib/client.*.js` 分块、`lib/host/`、`lib/assets/`、`lib/fonts/`、`lib/*.json`、`docs/NOTICE.md`、`docs/THIRD_PARTY_NOTICES.md`、`packages/**/LICENSE*`、`LICENSE`。
2. 清空并替换 `components/claude-style/`（保留目录名）。检查：
   - `components/claude-style/package.json` 仍有 `dsh` 字段；记录新版本号；
   - `dsh.engines.dsh` 的最低版本：如果高于当前 `merged/package.json` 的 `engines.dsh`（当前 `>=0.2.2-rc.3`），同步提高；
   - 新增的 peerDependencies / 运行期资源：把新资源加入 `merged/package.json` 的 `files` 白名单与 `merged/scripts/gate.mjs` 的 `runtimeAssets` 列表。
3. 运行 `node scripts/build-merged.mjs`。构建脚本会自动：
   - 按 `factory: (require) => {` 提取工厂体（若上游改了打包包装格式，会报 `claude-style lib/client.js: factory marker not found` 或 `unexpected tail`，此时更新 `extractFactory` 的 `marker`/`tail` 与 `merged/tests/test-merge.mjs` 的断言）；
   - 从 `lib/client.js` 自动发现分块列表，逐个检查文件存在且文件头是 `id: "dsh-claude-style"`，复制到 `merged/` 根目录并改写为 `id: "dsh-prompt-rewriter"`；
   - 复制 host、assets、fonts、json、许可文档到 `merged/components/claude-style/`。
4. 检查 `merged/package.json` 的 `files` 白名单：新增的 host 文件（`lib/host/*.js` 通配已覆盖）、资源文件、许可文件是否都已列出；`merged/scripts/gate.mjs` 的 `mustMatchDisk` / `runtimeAssets` 可按需补充。
5. 运行构建 + 合并包测试 + gate；如果新版本改了主题设置字段，旧 profile 里不认识的字段会被忽略或按默认值处理，不需要手动迁移。
6. 更新 `merged/VERSIONING.md` 与 `merged/CHANGELOG.md`。

---

## 7. 更新 A2UI、Continuity Unified、Fold Fix 与 GEB Preset 组件

### 7.1 更新 A2UI 组件

A2UI 的源码在独立仓库 `langkeshuo-ai/dsh-genui-a2ui`（fork 自 `Geekhyt/dsh-genui-a2ui`，分支 `fork/arch-graph`，含 `arch-graph` 架构图与 Claude 星爆输入框图标）。更新步骤：

1. 在 A2UI 仓库完成同步/构建/门禁后（见该仓库 `docs/FORK-MAINTENANCE.md`），取其**构建产物**：
   - `lib/index.js`、`lib/client.js`、`lib/client.runtime.js`、`lib/client.streaming.js`、`lib/client.echarts.js`、`lib/client.mermaid.js`
   - `package.json`、`LICENSE`、`THIRD_PARTY_NOTICES.md`
2. 整体替换 `components/a2ui/`（保留目录名），记录新版本号。
3. 运行 `node scripts/build-merged.mjs`。构建脚本会断言：
   - `lib/client.js` 以 `factory: (require) => {` 开头、`\nreturn module.exports; } });` 结尾，且工厂体内含 `` key:`dsh-genui-a2ui` ``；若上游改了打包格式，会报 `a2ui lib/client.js: factory marker not found` / `unexpected tail` / `plugins.bundle.config key marker missing`，此时更新 `scripts/build-merged.mjs` 的 `a2uiRawBody`、`a2uiKeyMarker` 与测试断言；
   - 4 个分块文件存在、文件头含 `id: "dsh-genui-a2ui"`、与 Claude Style 分块不重名；若上游新增/改名分块，更新 `a2uiChunks` 列表（`merged/scripts/gate.mjs` 与 `merged/tests/test-merge.mjs` 的必需分块断言同步）。
4. 如果新版本 A2UI 的 `Config` 字段有变化，同步 `merged/index.js` 的 `a2uiConfigDict` 与 `merged/tests/test-host.mjs` 的字段数（当前 111：105 个组件字段 + 6 个组件开关）与断言。
5. 如果新增了运行期资源或依赖文件，更新 `merged/package.json` 的 `files`、`merged/scripts/gate.mjs` 的 `mustMatchDisk` / `runtimeAssets` 与 `merged/tests/test-merge.mjs` 的随包文件断言。
6. 检查 `components/a2ui/package.json` 的 `dsh.client.inject` 是否新增了服务：若有，把对应 `@deepseek-ai/dsh-client-*` 包名补进 `merged/package.json` 的 `dsh.client.inject`。
7. 运行 `node scripts/build-merged.mjs && npm run check:merged && npm run test:merged && npm run pack:merged && npm run gate:merged`；更新 `merged/VERSIONING.md` 与 `merged/CHANGELOG.md`。

> 本机 DSH profile 曾单独安装过 `dsh-genui-a2ui`：迁入合并包前必须先卸载独立插件（删除 `dsh.profile.bundles` 与 `dependencies` 中的 `dsh-genui-a2ui`、删除 `cordis.patch.yml` 里的独立行与 `node_modules/dsh-genui-a2ui`），否则槽位与工具会重复注册。

### 7.2 更新 Continuity Unified 组件

Continuity Unified 的源码在 `dsh-maintenance/vendor/dsh-codex-continuity-unified/`（本地统一 fork，基于 `guishen101/dsh-codex-continuity` 并内嵌 `DavidLiu12-code/dsh-model-glance` 的模型选择界面；构建产物 tgz 归档在 `dsh-maintenance/artifacts/dsh-codex-continuity-unified/`）。更新步骤：

1. 在 vendor 目录完成修改并跑它自己的检查（`npm run check`、`npm test`），打包生成新的 `dsh-continuity-unified-<version>.tgz`；
2. 取其**构建产物**：`lib/index.js`、`lib/client.js`、`package.json`、`LICENSE`、`LICENSE-MODELGLANCE`、`NOTICE-UNIFIED.md`、`README.md`，整体替换 `components/continuity/`（保留目录名），记录新版本号；
3. 运行 `node scripts/build-merged.mjs`。构建脚本会断言：
   - `lib/client.js` 以 `factory(require) {` 开头、`\n  },\n})\n` 结尾，且工厂体内含 `:not([data-plugin="dsh-codex-continuity"])` 与 `ctx.effect(() => ctx.locale.register(Glance.NS, { zh: Glance.zh, en: Glance.en }), 'continuity-model: dictionaries')`；若上游改了写法，会报 `continuity lib/client.js: factory marker not found` / `unexpected tail` / `model options selector marker missing` / `locale register marker missing`，此时更新 `scripts/build-merged.mjs` 的 `continuityBody` 提取与两处改写；
   - 工厂返回 `inject` 必须仍包含 `modelDirectories`、`remote`、`remote.session`（`merged/tests/test-merge.mjs` 断言 `modelDirectories`）。
4. 若新版 Continuity 新增了 `Config` 字段：把它的 `Config.dict` 加入 `merged/index.js` 的 `fieldSources`（或像 A2UI 一样手工镜像），并同步 `merged/tests/test-host.mjs` 的字段数（当前 111）；若它开始注册 HTTP 路由、工具或槽位，同步 `merged/tests/test-host.mjs` / `merged/tests/test-merge.mjs` 的断言。
5. 若新增了运行期资源或依赖文件，更新 `merged/package.json` 的 `files`、`merged/scripts/gate.mjs` 的 `mustMatchDisk` / `runtimeAssets` 与 `merged/tests/test-merge.mjs` 的随包文件断言；若 `package.json` 的 `dsh.client.inject` 新增服务包，补进 `merged/package.json` 的 `dsh.client.inject`。
6. 运行 `node scripts/build-merged.mjs && npm run check:merged && npm run test:merged && npm run pack:merged && npm run gate:merged`；更新 `merged/VERSIONING.md` 与 `merged/CHANGELOG.md`。

> 本机 profile 目前只是把 `dsh-continuity-unified` 留在 `dependencies` / `node_modules`，并不在 `dsh.profile.bundles` 里（即未启用）。迁入合并包后应把它从 `dependencies` 与 `node_modules` 移除（或至少保证它不在 bundles 中、`cordis.patch.yml` 里没有 `- id: continuity-unified` / `dsh-continuity-unified` 行），否则模型槽位与 `/dsh-codex-continuity/api` 路由会重复注册、`modelGlance` locale 命名空间重复。

### 7.3 更新 Fold Fix 组件

Fold Fix 的源码在 `C:/Users/C/.dsh/bot/workspace/plugins/dsh-fold-fix`（`lib/client.js`、`lib/index.js`、`package.json`、`cordis.patch.yml`）。更新步骤：

1. 把新的 `lib/client.js`、`lib/index.js`、`package.json` 复制到 `components/fold-fix/`（保留目录名）；
2. 运行 `node scripts/build-merged.mjs`。构建脚本会断言 `lib/client.js` 以 `factory: (require) => {` 开头、`\n  }\n});\n` 结尾，且工厂体含 `return module.exports;` 与 `var STYLE_ID = 'dsh-fold-fix'`；若上游改了包装格式，更新 `foldFixBody` 的 `marker`/`tail` 与断言；
3. 若新版改了样式 id 或选择器，同步 `merged/tests/test-merge.mjs`、`merged/scripts/gate.mjs` 的标记断言；
4. 运行完整闭环并更新 `VERSIONING.md` / `CHANGELOG.md`。

### 7.4 更新 GEB 预设

GEB 预设的源码在 `C:/Users/C/Documents/deepseek-harness/default-workspace/geb-preset`（`cordis.patch.yml`、`skills/`、`tests/test_bundle_contract.py`）。合并包不再读取它的 `cordis.patch.yml`，而是使用 `components/geb-preset/preset.js` 里的等价 JS 定义。该定义遵循 DSH `v0.3.0-rc.3` 的 workflow 移除迁移指南，不得声明 `@deepseek-ai/dsh-workflow-ptc`、`@deepseek-ai/dsh-tool-workflow`，也不得保留只供它们使用的 `workflowEngine` 隔离。更新步骤：

1. 先按原仓库方式修改并跑 `tests/test_bundle_contract.py`；
2. 同步到 `components/geb-preset/`：
   - `skills/` 整体复制（5 个 `.md`，每个带行号渲染 < 8192 字符，勿超 pruner 阈值）；
   - `preset.js` 按 `cordis.patch.yml` 的 `config` 逐项更新：`plugins` 子行、`disabled: !!js "…"` 写成 `js("…")`（即 `{ __jsExpr }`），`customSkillDirs` 保持 `[SKILLS_DIR]`（由 `import.meta.url` 推导，不写死路径、不依赖 `DSH_PROFILE_DIR`）；
   - 若子行数量变化，同步 `merged/tests/test-host.mjs` 的 `geb.plugins.length` 与 `merged/scripts/gate.mjs` 的子行计数（当前 31 个 `name:`，其中顶层 24 行、嵌套 7 行）；
3. 运行完整闭环并更新 `VERSIONING.md` / `CHANGELOG.md`。

> 不要把 GEB 预设改回在 `merged/cordis.patch.yml` 里插 `preset-geb` 行：那样它会成为第二条 Loader 行，无法由「组件开关」的 `enableGebPreset` 控制，也会让「包含的组件」列表多出一行。

---

## 8. 版本号与更新日志

- 合并包版本独立于组件版本，格式 `X.Y.Z-local.N`（见 [../VERSIONING.md](../VERSIONING.md)）：
  - 只修 bug / 重打补丁：`local.N + 1`；
  - 组件升级带来新能力、新增字段/入口：minor + 1，`local.1`；
  - 改包名/行 id/需迁移 profile：major，先写迁移步骤。
- 每次改版本必须同步四处：`merged/package.json` 的 `version`、`merged/CHANGELOG.md` 的新版本段（中英双语、每语言 ≤ 6 条、`## [x.y.z-local.n] - YYYY-MM-DD`）、`merged/VERSIONING.md` 的登记表、重新构建/打包/跑门禁。
- `merged/scripts/gate.mjs` 会检查 `CHANGELOG.md` 是否包含当前版本标题，且 `docs/MAINTENANCE.md` 随包发出。

---

## 9. 构建、测试、打包、门禁（日常命令）

在仓库根目录：

```sh
node scripts/build-merged.mjs          # 构建 merged/
node scripts/build-merged.mjs --check  # 只校验生成物是否与组件一致（CI/门禁用）
npm run check:merged                   # 语法检查（根 index/client + 组件入口）
npm run test:merged                    # 合并包测试：tests/test-merge.mjs + tests/test-host.mjs
npm run pack:merged                    # 构建 + 打包到 dist/dsh-prompt-rewriter-<version>.tgz
npm run gate:merged                    # 产物门禁
npm run check:ask-guide                # 独立 Ask Guide 语法检查
npm run test:ask-guide                 # 独立 Ask Guide 测试（tests/test-ask-guide.mjs）
npm run pack:ask-guide                 # 独立包打包到 dist/dsh-help-me-to-ask-<version>.tgz
npm run gate:ask-guide                 # 独立包产物门禁
```

在 `merged/` 目录：

```sh
npm run check && npm test && npm run pack && npm run gate
```

门禁覆盖：tarball 存在且关键文件哈希与磁盘一致、`files[]` 全部发出且无多余文件、无 `node_modules`/`dist`、相对导入全部可解析且随包发出、Claude Style 运行期资源与许可文件齐全（含 A2UI、Continuity、Fold Fix、GEB 预设文件与技能）、唯一 Loader 行、唯一模块注册、13 个分块（Claude Style 9 + A2UI 4）齐全且 id 正确、A2UI 设置面板绑定合并行 id、Continuity 路由/标记与 locale 容错标记存在、Fold Fix 样式标记存在、GEB 预设程序化注册与 33 行定义/5 个技能齐全、组件开关（6 个 volatile 字段、子 fiber 门控、`pending` 等待、开关面板注册在 `plugins.bundle.settings` 且不占用 `plugins.bundle.config`、bundle 过滤标记）存在、合并包不包含 Ask Guide（无 `dsh-help-me-to-ask` 路由/钩子/槽位/locale/文件）、无本地禁用入口（`settings.changelog|star|feedback`）、CHANGELOG 版本、维护文档存在、`build-merged --check` 可复现。

> 关于根组件门禁：`npm run gate:local` 的 profile 检查接受两种固定方式——指向根组件 `dist/dsh-prompt-rewriter-<根版本>.tgz`，或指向合并包 `dist/dsh-prompt-rewriter-<合并包版本>.tgz`（也接受内容哈希相同的归档副本，例如 `dsh-maintenance/artifacts/...` 下的 tgz）。本机安装的是合并包时，它按后一种放行；`gate:merged` 才是合并包的完整产物门禁。

**每次改动后的最小闭环**：改组件 → `node scripts/build-merged.mjs` → `npm run test:merged` → `npm run pack:merged` → `npm run gate:merged`；改 Ask Guide → `npm run check:ask-guide && npm run test:ask-guide && npm run pack:ask-guide && npm run gate:ask-guide`；然后本机安装并重启 DSH 验证。

---

## 10. 本机 DSH profile 安装与迁移

### 10.1 从「独立 dsh-claude-style + 旧合并包（2.0.0-local.1）」迁移

> 目标 profile：`C:/Users/C/.dsh/profiles/desktop`（DSH desktop 独占）。操作前先退出 DSH，避免 Windows 文件锁。

1. **备份**（至少这些）：
   - `profiles/desktop/package.json`
   - `profiles/desktop/pnpm-lock.yaml`
   - `profiles/desktop/cordis.patch.yml`
   - `profiles/desktop/node_modules/dsh-prompt-rewriter/`（整目录）
   - `profiles/desktop/node_modules/dsh-help-me-to-ask/`（整目录，若已安装）
   - `profiles/desktop/node_modules/dsh-claude-style/`（整目录，回滚用）
2. **改 `package.json`**：
   - `dsh.profile.bundles`：**删除** `"dsh-claude-style"`；保留 `"dsh-prompt-rewriter"`（位置不变，仍在原来的顺序上）；不要动其它 bundle。
   - `dependencies`：**删除** `"dsh-claude-style"`；把 `"dsh-prompt-rewriter"` 指向新 tgz，例如
     `"dsh-prompt-rewriter": "file:C:/Users/C/Documents/deepseek-harness/default-workspace/dsh-maintenance/artifacts/dsh-prompt-rewriter-merged/dsh-prompt-rewriter-2.2.0-local.3.tgz"`。
3. **改 `cordis.patch.yml`**：
   - **删除** `- id: ui-skin-claude-style` 整条（`name: dsh-claude-style` 的配置块）；
   - 把它的 `config` 字段**合并进** `- id: dsh-prompt-rewriter` 的 `config`（保留原有的 `useCustomModel`、`enhanceProvider`、`enhanceModel` 等 Prompt Rewriter 字段；两边同名键以原有值为准）；
   - **Ask Guide（`dsh-help-me-to-ask`）自 `2.5.0-local.3` 起是独立包**：profile 的 `dependencies` 要有 `dsh-help-me-to-ask`（指向 `artifacts/dsh-help-me-to-ask/` 下的 tgz），`dsh.profile.bundles` 要包含 `dsh-help-me-to-ask`；把 Ask Guide 的 10 个配置字段（`enabled`、`triggerMode`、`maxClarifyRounds`、`watchTurns`、`briefConfirm`、`soundAlert`、`brainProvider`、`brainModel`、`brainEffort`、`cardClaimWaitMs`）从 `- id: dsh-prompt-rewriter` 行移到 `- id: dsh-help-me-to-ask` 行，删除 `dsh-prompt-rewriter` 行的 `enableAskGuide`，并删除旧的 `- id: dsh-help-me-to-ask` + `disabled: true` 条目（改为启用并写 config）。如果 profile 还装了 `ds-bot`，它也会插入一条 `dsh-help-me-to-ask` 行，只保留一份、避免重复行；
   - 旧的 `- id: dsh-genui-a2ui` 独立行必须删除或禁用（合并包已包含 A2UI；保留独立行会重复挂载并重复注册槽位与工具）。
   - 独立的 `dsh-continuity-unified` bundle / `- id: continuity-unified`（或 `dsh-continuity-unified`）行必须从 `dsh.profile.bundles`、`dependencies`、`cordis.patch.yml` 中移除（合并包已包含 Continuity Unified；保留独立行会重复注册 `conversation.input.model` 槽位、`/dsh-codex-continuity/api` 路由与 `modelGlance` locale）。本机当前它只在 `dependencies` 里、不在 bundles 中，迁移后建议一并删除依赖与 `node_modules/dsh-continuity-unified`。
   - 独立的 `dsh-fold-fix` bundle 与 `@local/dsh-geb-preset` bundle 必须从 `dsh.profile.bundles`、`dependencies` 与 `node_modules` 移除（2.5.0-local.1 起合并包已包含 Fold Fix 与 GEB 预设；保留独立 `dsh-fold-fix` 会重复注入样式，保留 `@local/dsh-geb-preset` 会因 `Duplicate agent preset: geb` 被合并包跳过，但独立包的存在会让迁移不彻底）。
4. **安装包文件**：
   - 方式 A：`dsh plugin --profile desktop add <新 tgz>`（若可运行）；
   - 方式 B（不触发 pnpm 重装）：把新 tgz 解包后覆盖 `profiles/desktop/node_modules/dsh-prompt-rewriter/`（整目录替换，确保 `client.*.js`、`components/`、`lib` 等都在包根下）。
5. **重启 DSH**（必须完整重启，Host 入口/路由变化不会热更新）。
6. **验收**：
   - `--dump-config` 有 `dsh-prompt-rewriter` 与 `dsh-help-me-to-ask` 两条行（Ask Guide 独立行，id 为 `dsh-help-me-to-ask`），没有 `ui-skin-claude-style` / `dsh-genui-a2ui` 等其它独立行；
   - 启动日志无 `skipping profile bundle`、无重复路由/注册报错；
   - 页面同时出现：输入框右侧增强按钮与规则徽标、Ask Guide 入口（由独立包提供）、Claude 风格主题（`body[data-dsh-claude-style]`）、A2UI 输入框左侧星爆开关（`dsh-genui-a2ui.tier`）与 `/a2ui` 命令、统一模型按钮（`conversation.input.model` 由 `dsh-prompt-rewriter` 提供，含模型搜索与推理/持续滑轨）；
   - `/dsh-claude-style/prices`、`/dsh-claude-style/usage` 等返回 200，`/api/prompt-enhance/settings` 正常，`/dsh-codex-continuity/api?sessionId=…` 返回当前持续状态；
   - 设置页 Prompt Rewriter / Ask Guide（独立包）/ Claude Style / A2UI 设置区都能读写；`/a2ui status` 能返回开关状态；
   - 插件详情页「组件开关」面板列出 6 个开关（不含 Ask Guide；含「折叠修复」「GEB 预设」）；折叠消息的渐变遮罩消失、用户气泡内深色文字可读；新建会话的预设列表中有「GEB 分形法典」，选择后 `geb-engineering` / `windows-admin-broker` 技能可用。

### 10.2 新机器 / 全新安装

```sh
dsh plugin --profile desktop add <tgz>
```

然后同样安装独立的 Ask Guide 包 `dsh-help-me-to-ask-<version>.tgz` 并把它加入 `dsh.profile.bundles`；在 profile 的 `cordis.patch.yml` 里分别给 `- id: dsh-prompt-rewriter` 与 `- id: dsh-help-me-to-ask` 写需要的 config（不写则用默认值），重启 DSH。

### 10.3 回滚

1. 退出 DSH；
2. 恢复备份的 `package.json`、`pnpm-lock.yaml`、`cordis.patch.yml`；
3. 恢复 `node_modules/dsh-prompt-rewriter/`（以及 `node_modules/dsh-help-me-to-ask/`，若本轮拆包前没有它则删除该目录）与 `node_modules/dsh-claude-style/` 旧目录（或重新安装旧 tgz）；从 2.5.0-local.3 回退到仍包含 Ask Guide 的 ≤ 2.5.0-local.2 时，还要移除独立 `dsh-help-me-to-ask` 的依赖、bundle 与 patch 行，避免重复注册；
4. 重启并确认设置页与主题恢复。

---

## 11. 常见故障排查

| 现象 | 可能原因 | 处理 |
|---|---|---|
| 启动报路由重复注册 / `/dsh-claude-style/*` 异常 | profile 里还启用了独立 `dsh-claude-style` 或 `ui-skin-claude-style` 行，或 `dsh-genui-a2ui` 独立行 | 按 §10.1 删除/禁用对应 bundle 与 patch 行 |
| 启动报路由/钩子重复注册，或控制台报 `locale namespace "dsh-help-me-to-ask" already has locale "en"` | 同时启用了独立包 `dsh-help-me-to-ask` 与仍包含 Ask Guide 的旧合并包（`dsh-prompt-rewriter` ≤ `2.5.0-local.2`），或 `ds-bot` 与独立包各插入了同一条 `dsh-help-me-to-ask` 行 | 升级合并包到 `2.5.0-local.3+` 并只保留一份独立 Ask Guide；`ds-bot` 场景下在 profile 的 `cordis.patch.yml` 里禁用多余的那一行 |
| 主题不出现、控制台 404 `client.ban.js` 等 | 分块不在 `client.js` 同级、文件名不符、chunk 注册 id 没改 | 重新 `node scripts/build-merged.mjs`；检查 `merged/client.*.js` 文件头是 `id: "dsh-prompt-rewriter"`；gate 会检查 |
| Claude Style 报 `lib/prices.json unreadable` / 资源 404 | `components/claude-style/package.json` 没随包发出或丢了 `dsh` 字段，`packageRoot()` 找错根 | 检查 `merged/components/claude-style/package.json` 与 `files` 白名单 |
| 设置页某字段不显示或保存失败 | Config 没合并到（组件新增字段/重名）、profile config 放错行（还在 `ui-skin-claude-style`，或 Ask Guide 字段还留在 `dsh-prompt-rewriter` 行） | 看 `merged/index.js` 合并后的 111 字段、把 config 挪到对应行（Ask Guide 字段挪到 `dsh-help-me-to-ask` 行）；重名需在组件层处理 |
| 插件管理页看不到 A2UI 设置区 | A2UI 的 `plugins.bundle.config` 槽位 key 没改写成 `dsh-prompt-rewriter` | 重新 `node scripts/build-merged.mjs`；检查 `merged/client.js` 含 `` key:`dsh-prompt-rewriter` `` 且不含 `` key:`dsh-genui-a2ui` `` |
| A2UI 卡片/架构图不显示、控制台 404 `client.runtime.js` 等 | A2UI 分块没复制到 `merged/` 根目录或注册 id 仍是 `dsh-genui-a2ui` | 重新构建；gate 会检查 13 个分块齐全且 id 正确 |
| A2UI 开关状态重启后丢失 | `stateFile` 被设为 `null` 或 `~/.dsh/dsh-genui-a2ui-state.json` 被删/不可写 | 检查 profile 里 `stateFile` 配置与 `~/.dsh/` 写权限 |
| `skipping profile bundle "dsh-prompt-rewriter"` | `merged/package.json` 的 `engines.dsh` 与当前 DSH 版本不匹配 | 按当前 DSH 版本调整 `engines.dsh`（Claude Style 最低 `>=0.2.2-rc.3`）后重打包 |
| 构建报 `factory marker not found` / `unexpected tail` | 上游改了 client 的打包包装格式（引号、缩进、`factory` 写法、结尾 sourceMappingURL） | 更新 `scripts/build-merged.mjs` 中对应的 `marker`/`tail`，并同步 `merged/tests/test-merge.mjs` 的断言 |
| 插件列表里看不到「提问引导 Ask Guide」，或 `/dsh-help-me-to-ask/*` 404 | 独立包 `dsh-help-me-to-ask` 未安装 / 不在 `dsh.profile.bundles`，或 `cordis.patch.yml` 仍有 `- id: dsh-help-me-to-ask` + `disabled: true`，或 DSH 未完整重启 | 检查 profile 的 `dependencies` 与 `dsh.profile.bundles` 含 `dsh-help-me-to-ask`、删除 `disabled: true` 并重启 DSH；`npm run gate:ask-guide` 核对独立包产物 |
| 构建后导入报 `duplicate Config key` | 两个组件新增了同名字段 | 在组件层改名，或在 `merged/index.js` 做显式映射（不推荐静默覆盖） |
| 本机装完没生效 | DSH 仍在运行旧 Host；或只覆盖了 `client.js` 没覆盖新文件 | 完整重启 DSH；确认 `node_modules/dsh-prompt-rewriter/` 是整目录替换 |
| 根目录组件测试全绿但合并包测试失败 | 根目录组件与 `merged/` 不同步 | 运行 `node scripts/build-merged.mjs` 后重跑 `npm run test:merged` |
| 模型按钮消失 / 模型菜单重复，或控制台报 `duplicate prefix route "/dsh-codex-continuity/api"` | 独立 `dsh-continuity-unified`（`continuity-unified` 行）仍启用，与合并包里的 Continuity 同时占用 `conversation.input.model` 与路由 | 从 profile 的 bundles / `cordis.patch.yml` 移除独立 Continuity 行（见 §10.1），必要时删除 `dependencies` 与 `node_modules/dsh-continuity-unified` |
| 模型菜单里同时出现 Continuity 滑轨与 Claude Style 的 options 条目 | Continuity 的 CSS 选择器没有去掉 `:not([data-plugin="dsh-codex-continuity"])` | 重新 `node scripts/build-merged.mjs`；检查 `merged/client.js` 含 `[data-slot="conversation.input.model.options"] > [data-slot-item]{` 且不含 `data-plugin="dsh-codex-continuity"` |
| Continuity 状态丢失或 `/dsh-codex-continuity/api` 404 | 状态文件 `~/.dsh/dsh-codex-continuity/state.json` 不可写，或 `components/continuity/package.json` 没随包发出导致 Host 读版本失败 | 检查 `merged/components/continuity/package.json` 与 `~/.dsh/` 写权限；gate 的 `runtimeAssets` 会检查 |
| 启动报 `locale namespace "modelGlance" already has locale "en"` | 独立 Continuity / ModelGlance 仍启用 | 禁用独立行；2.3.0-local.1 起合并包内的 Continuity 已对重复命名空间容错 |
| 插件详情页看不到「组件开关」面板 | 面板注册失败（槽位被同名 key 顶掉/抛错）、客户端仍在跑旧版、或打开的不是 `dsh-prompt-rewriter` 的 bundle 详情页 | 确认已装 2.4.0-local.1+ 并完整重启 DSH；检查 `merged/client.js` 含 `name: 'plugins.bundle.settings'` 与 `id: 'dsh-prompt-rewriter.switches'`，且不含 `name: 'plugins.bundle.config', key: __SWITCH_ROW_ID`；面板只在本 bundle 的详情页渲染，其它插件页不显示是正常的 |
| 关闭某个组件后界面/路由还在（或反过来） | 开关没有走 volatile 同步（字段被写成普通字段）、Host 未重启到含开关层的版本、或客户端没收到同步值 | 确认 `merged/index.js` 的六个开关都带 `.volatile()`；完整重启 DSH；看控制台有没有 `component switch sync failed`；直接查 profile 的 `cordis.patch.yml` 里 `dsh-prompt-rewriter` 行是否写入了对应布尔值 |
| 快速连点开关后报路由重复注册 / 槽位重复注册 | 卸载是异步的，上一版 fiber 还没释放完就重新挂载 | 2.4.0-local.1 起 `unmount()` 会把释放 Promise 记进 `pending`，`sync()` 等它完成后再挂载；不要删掉 `if (pending.has(label)) continue` 与完成回调里的 `sync()` |
| 把某个组件关掉后想恢复，但找不到开关 | 开关面板本身被错误地一起关掉了 | 面板在 `apply()` 里无条件注册、不属于任何一个组件子 fiber，任何开关都不会隐藏它；检查是否误把面板注册放进了组件工厂里 |
| 日志出现 `GEB preset registration skipped: Duplicate agent preset: geb` | 独立 `@local/dsh-geb-preset`（`preset-geb` 行）仍启用，或 profile 里还有另一处声明 `geb` | 按 §10.1 移除独立 `@local/dsh-geb-preset` 的 bundle、依赖与 `node_modules`；合并包内的预设会保留独立包先注册的那份，移除后重启即由合并包注册 |
| 新建会话没有「GEB 分形法典」预设，或关掉开关后仍在 | Host 未重启到 2.5.0-local.1+、`enableGebPreset` 被设为 `false`、或 `agentPresets` 服务缺失导致子 fiber 挂起 | 确认已装 2.5.0-local.1+ 并完整重启；检查 profile `cordis.patch.yml` 的 `dsh-prompt-rewriter` 行与「组件开关」面板；查看启动日志是否有 `GEB preset registration skipped` |
| 折叠消息的渐变遮罩还在 / 用户气泡文字仍看不清 | `enableFoldFix` 被关闭、独立 `dsh-fold-fix` 与合并包冲突、或客户端仍是旧版 | 检查「组件开关」与 profile 配置；确认已移除独立 `dsh-fold-fix`；检查 `merged/client.js` 含 `var STYLE_ID = 'dsh-fold-fix'` 与 `.bt-ububble` 规则 |
| 构建报 `fold-fix: STYLE_ID marker missing` / `fold-fix: factory must return module.exports` | 上游改了 Fold Fix 客户端包装格式 | 更新 `scripts/build-merged.mjs` 的 `foldFixBody` 提取标记与断言 |

---

## 12. 许可与合规（改包前必看）

- 合并包整体 MIT（`LICENSE`）。
- Prompt Rewriter：MIT；尾迹轮廓来自 `dsh-status-rotator@0.38.0`（MIT，需保留 `NOTICE.prompt-rewriter.md` 中的版权声明）；DeepSeek 品牌图形与 Claude 星爆图形**不属于 MIT**，仅本地标识用途。
- Ask Guide（独立包 `dsh-help-me-to-ask`）：MIT（`components/ask-guide/LICENSE`，不随合并包分发）。
- Claude Code Style：MIT（Copyright (c) 2026 Nwflower），但 **Sodium 渲染引擎（`packages/client/src/features/sodium/` 与 `packages/engine/src/sheet-rewrite.ts`，已编译进 `lib/client.js`）是 PolyForm Shield License 1.0.0**，不得删除其许可文件与 `docs/NOTICE.md`；其余第三方（Marked、DOMPurify、KaTeX、marked-katex-extension、fflate、corner-dots）许可见 `docs/THIRD_PARTY_NOTICES.md` 与 `packages/client/src/features/*/LICENSE*`。
- A2UI：MIT（`LICENSE.a2ui`、`components/a2ui/LICENSE`），源自 `Geekhyt/dsh-genui-a2ui@0.5.22` 与 fork `langkeshuo-ai/dsh-genui-a2ui`；第三方声明见 `components/a2ui/THIRD_PARTY_NOTICES.md`，不得删除。
- Continuity Unified：MIT（`components/continuity/LICENSE`，源自 `guishen101/dsh-codex-continuity`，其上游包含 `Microqian2th/dsh-codex-effort-slider`），内嵌的 ModelGlance 界面同为 MIT（`components/continuity/LICENSE-MODELGLANCE`，`DavidLiu12-code/dsh-model-glance`）；来源与本地修改说明见 `components/continuity/NOTICE-UNIFIED.md`，不得删除。
- Fold Fix：MIT（`components/fold-fix/package.json`，源 `dsh-fold-fix@0.0.2`）。
- GEB Preset：本地自建预设与技能（`components/geb-preset/README.md`、`components/geb-preset/skills/`，源 `@local/dsh-geb-preset@1.0.0`），随合并包按 MIT 分发。
- 本包是非官方社区构建，与 DeepSeek、Anthropic 无关联、未获其背书。
