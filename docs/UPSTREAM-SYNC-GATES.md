# 同步上游流程门禁

本文件说明把 `upstream/main`（huaguoxingkong/dsh-prompt-rewriter）同步进本 fork（langkeshuo-ai/dsh-prompt-rewriter）时必须通过的门禁。任何一道门禁失败，都停在原地并记录原因，不得跳到下一步。

## 本地目标状态（冻结）

**当前 fork 里的提示词增强插件就是目标状态，不需要再更新成上游的样子。**

- 现有图标、按钮位置、B+C 设置（改写风格 / 输出结构 / 参考项目文件）和入口清理结果都要保留。
- 同步上游只用于获取必要的缺陷修复和安全更新，不是为了追上游版本号。
- 上游新增的入口、设置项、日志、Star、issue、更新日志、推广链接等，**默认不采纳**；本地没有的入口不要补。
- 除本文件明确列出并完成 G1–G5 验收的内容外，不得新增任何 UI 入口或改变现有外观。
- 判断标准只有一句：**更新后必须仍然像现在这个本地插件，不能多出上游那些没用的东西。**

### 两条最高优先级硬性规则

同步完成后，设置页里只要出现下面任意一项，**一律判定验收失败**，不讨论、不保留、不复用：

| 编号 | 禁止项 | 中文原文 | 对应标记 |
|---|---|---|---|
| H1 | 「更新日志」整块入口 | 更新日志、共 N 个版本、在 GitHub 查看完整日志 ↗ | `settings.changelog`、`settings.changelog.title`、`settings.changelog.full` |
| H2 | GitHub 点 Star 入口 | 点个 Star ⭐ | `settings.star` |

判定失败后的动作：移除该入口及其专用样式、文案、Host 字段，重跑 G3，再重新走 G4 之后的所有门禁。

> 补充：`settings.feedback`（遇到问题？提 issue ↗）属同一类上游多余入口，同样按失败处理。

## 固定基线与分支职责

| 名称 | 用途 | 约束 |
|---|---|---|
| `local/anthropic-icon-1.9.0` | 本地图标与提示定制基线 | 只作为历史基线，不直接发布 |
| `fix/prompt-rewriter-bc-update-policy` | B+C 设置 + 入口清理 + 更新门禁的干净发布分支 | 打包和安装只允许从这里出 |
| `remove-upstream-links` | 历史入口清理分支 | 存在未完成 merge 时禁止打包、禁止安装 |
| `upstream/main` | 上游主线 | 只读同步来源，不直接覆盖本地定制 |

发布版本固定为 `1.9.0`。升级版本必须先改 `package.json`、`CHANGELOG.md` 和本文件，再改外部策略锁。

## G0 工作树门禁（同步前）

- 当前分支不是 `remove-upstream-links` 的冲突现场。
- `git status --short` 为空；`MERGE_HEAD` 不存在；没有 `UU` / `DU` 未解决文件。
- `git diff --check` 不报告冲突标记或空白错误。
- 记录本次要合并的 `upstream/main` SHA 和提交范围。

## G1 本地定制保护门禁

以下内容必须在合并后仍然存在：

- 设置项：`promptStyle`、`promptStructure`、`referenceProject`。
- 设置页标题与双语标签：`settings.style.title`、`settings.project.title`。
- 入口清理：以下标记必须全部不存在：
  - `settings.changelog`
  - `settings.feedback`
  - `settings.star`
  - `settings.changelog.full`

**G1 硬性判定（失败即停，不得进入 G2）**

- **H1 更新日志入口**：出现「更新日志」整块（版本折叠列表）或 `settings.changelog*` 任一标记 → G1 失败。
- **H2 GitHub 点 Star 入口**：出现「点个 Star ⭐」或 `settings.star` → G1 失败。
- 上述任意一项命中即判**验收失败**；两项都未出现才算 G1 通过。
- 同一类问题同样按失败处理：`settings.feedback`（遇到问题？提 issue ↗）。

检查方式（打包后、安装前必须各跑一次，两次都必须**无输出**）：

```sh
grep -nE "settings\.(changelog|star|feedback)" client.js
grep -nE "changelog|点个 Star|提 issue" locale/zh.json locale/en.json
```

本地现状已实测：两条命令均无输出，`locale/zh.json` 只剩 `meta.title` 和 `meta.description`。同步后若任何一条重新输出，即为 G1 失败。

- 输入框定制：`.dsh-pe_fish` 的图标形状/颜色，`conversation.input.right` 的 `prompt-enhance` 槽位与 `order: 50`。
- 上游的上下文、附件、规则集、快捷键等既有功能不主动删除。
- 新增入口默认禁止：合并后如果出现本文件未列出的 UI 入口、设置项、日志或外链，视为 G1 失败，先移除再继续。

## G2 上游差异审查门禁

- `git fetch upstream --tags`
- 查看 `git log --oneline --decorate main..upstream/main` 与 `git diff --stat main...upstream/main`。
- 重点审查：`index.js`、`client.js`、`locale/*.json`、`tests/*`。
- 上游新增能力与本地定制冲突时，先在提交说明或 PR 中写清取舍，不允许直接覆盖本地定制。
- 禁止在未解决冲突、未审阅差异的情况下合并。

## G3 合并后测试门禁

```sh
npm run check
npm test
npm run pack
npm run gate:local
```

全部 exit 0，且 `gate:local` 输出 `ALL ARTEFACT CHECKS PASSED`。缺一项都不算通过。

## G4 包内容门禁

- 版本精确等于 `1.9.0`（或升级后的已登记版本）。
- tgz 必须包含 G1 的必需标记，且不包含 G1 的禁止标记。
- 记录 tgz 的 SHA256，并确认 tarball 没有多余文件或缺失文件。
- 任何包内容变化都要同步更新外部更新策略锁里的 artifact 哈希。

## G5 安装门禁

- 外部维护工作区的 `update-policy.json` 必须指向同一个 tgz 和同一个 SHA256。
- 运行 `check-rewrite-update.py --phase preflight`，要求 `ok=true`。
- 备份当前 profile 的 `package.json`、`pnpm-lock.yaml`、`cordis.patch.yml`、`pnpm-workspace.yaml` 和旧插件完整目录。
- 串行执行 `remove_bundle` → `install_bundle target=file:<精确 tgz>`；禁止 `latest`，禁止 `registry=file:///`。
- 运行 `check-rewrite-update.py --phase postinstall`，要求 `ok=true`、`errors=0`、`warnings=0`。
- `plugin_manager` 确认 `enabled=true`、`fiberPhase=active`。
- 最后在 DSH 桌面设置页做一次肉眼验收；界面未刷新时先重载 Client，不要重复安装。

## G6 回退门禁

- 保留安装前备份、旧插件目录和旧 tgz 的 SHA256。
- 回退顺序：恢复 profile 四个文件 → 恢复旧插件目录 → 重新跑 G3/G4/G5 的相关门禁。
- 只在实际恢复完成后才宣告回退成功；未验证前按“状态未知”记录。

## 一页检查表

| 门禁 | 检查项 | 通过标准 |
|---|---|---|
| G0 | 工作树 | clean，无 `MERGE_HEAD` / `UU` / 冲突标记 |
| G1 | 本地定制 | 三个设置字段存在；**H1 更新日志入口与 H2 点 Star 入口均未出现**；`settings.feedback` 未出现 |
| G1-H1 | 更新日志入口 | 设置页无「更新日志」块；`grep -nE "settings\.changelog" client.js` 无输出 |
| G1-H2 | 点 Star 入口 | 设置页无「点个 Star ⭐」；`grep -nE "settings\.star" client.js` 无输出 |
| G2 | 上游差异 | 已审阅 diff，冲突有书面取舍 |
| G3 | 测试 | `check` / `test` / `pack` / `gate:local` 全 exit 0 |
| G4 | 包内容 | 版本、必需标记、禁止标记、SHA256 全匹配 |
| G5 | 安装 | preflight、备份、串行安装、postinstall、插件 active |
| G6 | 回退 | 备份可用，恢复后重新验证 |

## 失败处理

- 任一 `preflight` 检查失败：停止安装，修源码或重新打包，不执行 `remove_bundle`。
- **G1 命中 H1 或 H2：判验收失败，移除对应入口后从 G1 重跑**；不得因为“测试仍然全绿”而放行。
- 安装阶段失败：读取 `packageResult.output` 原文，不盲重试；确认是否已部分生效，再按备份回退。
- `postinstall` 失败：标记为“未完成/状态未知”，不重启、不继续改写；先保存差异。
- 测试或包门禁失败：不允许打包，更不允许安装。
