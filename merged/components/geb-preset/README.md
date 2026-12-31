# GEB 预设组件（合并包内快照，源 `@local/dsh-geb-preset@1.0.0`）

本地声明式 DSH Agent 预设：向 `agent-preset-registry` 注册 `geb`（显示名“GEB 分形法典”，`order: 6`），包含 GEB persona、工具组合、`geb-engineering` 与 `windows-admin-broker` 两个 Skill，共 24 个顶层子行（含嵌套组共 33 行）。无后台进程、无系统权限。

在合并包里它不再是独立的 bundle，而是 `dsh-prompt-rewriter` 的第七个组件：Host 组件 `index.js` 在子 fiber 中调用 `ctx.agentPresets.register(gebPreset)`，由 `enableGebPreset` 开关控制；关闭会注销预设（新会话不再可选，已运行的 Agent 保留其代际）。

## 文件

- `preset.js`：预设定义（从原 `cordis.patch.yml` 的 `config` 等价转换；`disabled: !!js` 写成 `{ __jsExpr }`；`customSkillDirs` 用 `SKILLS_DIR`，由 `import.meta.url` 推导到本目录下的 `skills/`，不写死路径）
- `index.js`：Host 组件包装（`inject = ['agentPresets']`，`ctx.effect` 内注册并登记注销函数；重复预设 id 会记录并跳过，不影响其它组件）
- `skills/geb-engineering/SKILL.md`：按需加载的短操作入口（≤8192 字符）
- `skills/geb-engineering/references/geb-manual-{protocol,mindset,manifesto}.md`：原版全文，按主题拆分，各自 ≤8192 字符
- `skills/windows-admin-broker/SKILL.md`：本机无弹窗管理员代理说明

## 当前加载成本（2026-12-18 优化后）

| 项 | 优化前 | 优化后 | 说明 |
|---|---:|---:|---|
| 主 `SKILL.md` | 15,270 字符 / 405 行 | 2,931 字符 / 67 行 | -80.8%；低于 tool-result-pruner 8192 阈值 |
| Skill description | 578 字符（catalog 只显示前 ~497） | 408 字符 | ≤500，不再截断触发词 |
| Persona prefix | 371 字符 / 8 行 | 197 字符 / 4 行 | 常驻每轮，保留“哥”与两条 Skill 指针 |
| reference 文件 | 无 | 3 个：2695 / 5628 / 6418 字符 | 加 read 行号后分别 2993 / 6224 / 7189 <8192 |
| `tool-document` | 缺失（standard 有） | 已有 | 与 standard 的漂移修复 |
| pruner 参数重复 | 显式写默认值 8192/4096/1024 | 删除，使用默认值 | 行为不变 |
| skill 目录路径 | 写死 desktop profile 路径 | 从模块自身位置推导 `skills/` | 随包分发，不依赖 profile 路径 |

注意：Skill 正文是工具结果，超过 8192 字符时一旦触发压缩会被 pruner 裁成前 4096 + 尾 1024，中段丢失。优化前的心法/镣铐宪法/GEB 宣言正好在中段。拆分后主协议完整可用，原版全文按需读参考，不再被一次裁掉。

## 验证与维护

- 合并包内：`merged/tests/test-host.mjs` 断言预设注册/注销、24 个子行、`SKILLS_DIR` 指向 `components/geb-preset/skills` 且两个 `SKILL.md` 存在；`merged/scripts/gate.mjs` 检查 33 行定义与 5 个技能文件随 tarball 发出。
- 原仓库契约测试仍可对 `skills/` 运行：`C:/Users/C/Documents/deepseek-harness/default-workspace/geb-preset/tests/test_bundle_contract.py`。
- 更新步骤见合并包 `docs/MAINTENANCE.md` §7.4；不要改回在 `merged/cordis.patch.yml` 里插 `preset-geb` 行。

## 来源

- 源包：`C:/Users/C/Documents/deepseek-harness/default-workspace/geb-preset`（`@local/dsh-geb-preset@1.0.0`）
- 原回退备份：`C:/Users/C/.dsh/backups/geb-longtask-opt-20261218-233734/`
