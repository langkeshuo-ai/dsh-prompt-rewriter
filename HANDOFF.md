# dsh-prompt-rewriter 缺陷收尾交接

更新时间：2026-11-25

## 当前结论

- 分支：`local/anthropic-icon-1.9.0`，基线提交 `aa83c80`（未新增提交，改动仍在工作树）。
- 本轮修复两处：
  1. **入口位置**：撤掉 `.dsh-pe_root` 上的 `order:1`。宿主 `InputBar` 在 `.standardControls` 里先渲染 `conversation.input.right`、再渲染 `conversation.input.model`，所以不写 `order` 时增强座位天然就在模型选择左边。原来的 `order:1` 把它排到模型之后，正好落在「思考强度 Max」和「麦克风」中间——这就是用户报的错位。
  2. **悬停提示**：删掉按钮的 `title`（浏览器/系统自带气泡，约 1 秒后弹出、无法改样式），改为座位内的 `.dsh-pe_tip` 节点（`role="tooltip"`），上方浮出、延迟 500ms（与宿主 `Tooltip delayMs={500}` 一致）、使用宿主主题 token。失败时气泡里就是失败原因。
- 座位宽度仍是恒定的 22px 图标本身，行内不渲染文字，因此输入内容变化不会撑宽座位、不会推动图标。
- 运行目录已同步：`C:\Users\C\.dsh\profiles\desktop\node_modules\dsh-prompt-rewriter`。
- 本轮同步前备份：`C:\Users\C\.dsh\backups\prompt-rewriter-sync-20261125-100601`（含旧 `client.js`）；更早一份是 `prompt-rewriter-sync-20261125-014936`。
- 仓库与运行目录的 `client.js` SHA-256：`EC7DBFF5B323F7AED8F6D0D440502F98DA35EC209F8B4D31F43F228A69401DAC`。
- `index.js` 未改，Host 配置无需重启；`client.js` 按插件说明走 Client HMR，未在运行态确认，必要时刷新 DSH 窗口。

## 四项状态

1. 附件清除：代码层已根治（宿主 `InputActions.insertText` 只替换纯文本区间，附件 ID 独立保存；有附件时禁止 `setDraft` 兜底）。
2. 忙态卡死：部分根治。已有 `RUN_WATCHDOG_MS = 120000`、AbortController 和 `finally` 清理；尚未做真实请求不返回的超时复现，也未加入开始/结束时间戳埋点。
3. 红字遮挡：代码层已根治。行内 `dsh-pe_notice` 已删除；失败原因走悬停气泡与 `aria-label`；`.dsh-pe_status` 绝对定位且有宽度上限。真实页面无遮挡未验证。
4. 输入后漂移：位置问题已修（见上），运行态坐标仍未量测。已知固有行为：模型控件在窄行会在「文字 / 图标」之间切换，宽度一变，它左边的元素（含本座位）会跟着左右移动——这是「紧贴模型左侧」这个位置的固有代价，不是插件撑宽造成的。

## 验证命令与最近结果

- `npm test`：四套（host / client / units / settings）全部通过，exit 0。
- `npm run check`：`node --check index.js && node --check client.js`，exit 0。
- `npm run pack`：生成 `dist/dsh-prompt-rewriter-1.9.0.tgz`，exit 0。
- `npm run gate:local`：`ALL ARTEFACT CHECKS PASSED`，exit 0（改动 `client.js` 后必须重打包，否则该门禁会报 `tarball client.js matches source` 失败）。
- 本轮新增守护用例：`tests/test-client.mjs` 的 `composer seat stays decoupled from host geometry`（断言根规则内不得出现 `order:`）与 `the seat draws its own hover bubble instead of the OS tooltip`（断言无 `title`、有 `.dsh-pe_tip[role=tooltip]`、气泡绝对定位且默认隐藏、hover/focus-within 才显示）。

## 待办

- 重新打开已认证的 DSH `dsh web` 地址，刷新窗口后量测增强图标、麦克风/发送按钮横坐标；覆盖短句、长句、换行、附件、输入法组合态。视觉样式（气泡圆角、颜色、延迟）本轮只做了结构验证，未做真人眼验证。
- 忙态：已完成两件收尾——`RUN_WATCHDOG_MS` 改为由 `HOST_DEFAULT_TIMEOUT_MS (90000) + 30000` 推导并在注释里写明它与主机 `AbortSignal.timeout` 的分工；失败日志与看门狗日志都带 `elapsedMs`，用于区分「请求没回来」和「状态没清干净」。
- 已删除 `client.js` 中未使用的 `FISH_PATH`、`FISH_VIEWBOX`、`FISH_RATIO`（画图标处从未引用，删后测试全绿）。
- 未做（需你点头）：给「有附件不许整段覆盖」和「120 秒看门狗」各加一条守护测试。已按你的意思撤掉，不擅自安装。
- 评估日志持久化、设置页日志自动化测试、版本/CHANGELOG 更新、推送 GitHub、旧同步备份处理策略。

## 回退

```powershell
copy "C:\Users\C\.dsh\backups\prompt-rewriter-sync-20261125-014936\client.js" `
     "C:\Users\C\.dsh\profiles\desktop\node_modules\dsh-prompt-rewriter\client.js" -Force
```

回退到的是「带 `order:1`、用系统自带悬停气泡」的上一版；仓库侧 `git checkout -- client.js tests/test-client.mjs` 可回到 `aa83c80`。
