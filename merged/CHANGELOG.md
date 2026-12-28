# Changelog（一体化合并包）

本文件只记录 `merged/` 一体化包的版本。Prompt Rewriter 的上游历史与本地定制日志见仓库根目录 [CHANGELOG.md](../CHANGELOG.md)。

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
