# NOTICE — merged package

`dsh-prompt-rewriter` (merged build, package version `2.5.0-local.3`) combines six
separately maintained works behind one Loader row. Nothing here
relicenses the others: each component keeps its own licence and notices.

Ask Guide (`dsh-help-me-to-ask`) is no longer part of this merged bundle since
`2.5.0-local.3`; it ships as its own package under `components/ask-guide/` with
its own MIT `LICENSE` and notices.

| Component | Where | Upstream / version | Licence | Notices |
|---|---|---|---|---|
| Prompt Rewriter | `components/prompt-rewriter/`, composed into `client.js` | `huaguoxingkong/dsh-prompt-rewriter` fork `1.9.1-dev.1` + local fixes | MIT (`LICENSE.prompt-rewriter`, `LICENSE`) | `NOTICE.prompt-rewriter.md` |
| Claude Code Style | `components/claude-style/`, composed into `client.js` + `client.*.js` | `Nwflower/dsh-claude-style@0.24.0` | MIT, **except the Sodium rendering engine** | `LICENSE.claude-style`, `components/claude-style/docs/NOTICE.md`, `components/claude-style/docs/THIRD_PARTY_NOTICES.md` |
| A2UI | `components/a2ui/`, composed into `client.js` + `client.runtime.js` / `client.streaming.js` / `client.echarts.js` / `client.mermaid.js` | `Geekhyt/dsh-genui-a2ui@0.5.22`, fork `langkeshuo-ai/dsh-genui-a2ui` (`arch-graph`) | MIT (`LICENSE.a2ui`, `components/a2ui/LICENSE`) | `components/a2ui/THIRD_PARTY_NOTICES.md` |
| Continuity Unified | `components/continuity/`, composed into `client.js` | `guishen101/dsh-codex-continuity@3.0.0-local.6` (local unified fork), embedding `DavidLiu12-code/dsh-model-glance` UI | MIT (`components/continuity/LICENSE`, `components/continuity/LICENSE-MODELGLANCE`) | `components/continuity/NOTICE-UNIFIED.md` |
| Fold Fix | `components/fold-fix/`, composed into `client.js` | `dsh-fold-fix@0.0.2` (local plugin snapshot) | MIT (`components/fold-fix/package.json`) | — |
| GEB Preset | `components/geb-preset/` (Host-only preset definition + skills) | `@local/dsh-geb-preset@1.0.0` (local bundle) | MIT, local work | `components/geb-preset/README.md` |

## Claude Code Style licence note

`dsh-claude-style` is MIT-licensed as a whole (Copyright (c) 2026 Nwflower), but
the Sodium rendering engine compiled into its browser bundle — every file under
`packages/client/src/features/sodium/` and `packages/engine/src/sheet-rewrite.ts`
— is licensed under the **PolyForm Shield License 1.0.0**, not MIT. Its terms
travel in `components/claude-style/packages/client/src/features/sodium/LICENSE`.
Do not remove that file or the notices when repackaging. Releases of
dsh-claude-style up to and including 0.17.0 were MIT; 0.18.0 and later use the
split licence above.

## Third-party material inside the components

- Prompt Rewriter: whale-tail contours from `dsh-status-rotator@0.38.0` (MIT,
  Copyright (c) 2026 01Virex); DeepSeek 「大肥鱼」 brand mark (no licence found,
  excluded from MIT); Claude starburst mark (trademark, excluded from MIT). See
  `NOTICE.prompt-rewriter.md`.
- Claude Code Style: Marked (MIT), DOMPurify (Apache-2.0), KaTeX (MIT),
  marked-katex-extension (MIT), fflate (MIT), corner-dots (MIT). See
  `components/claude-style/docs/THIRD_PARTY_NOTICES.md` and the
  `components/claude-style/packages/client/src/features/*/LICENSE*` files.
- A2UI: see `components/a2ui/THIRD_PARTY_NOTICES.md` and
  `components/a2ui/LICENSE` (MIT). Its `arch-graph` diagram support is part of
  the `langkeshuo-ai/dsh-genui-a2ui` fork and keeps the same MIT licence.
- Ask Guide (separate package `dsh-help-me-to-ask`): MIT, Copyright (c) 2026
  Dorei Hime, see `components/ask-guide/LICENSE`.
- Continuity Unified: based on `Microqian2th/dsh-codex-effort-slider` (MIT) via
  `guishen101/dsh-codex-continuity`, with the `dsh-model-glance` UI by
  DavidLiu12-code (MIT). See `components/continuity/NOTICE-UNIFIED.md`,
  `components/continuity/LICENSE` and `components/continuity/LICENSE-MODELGLANCE`.
- Fold Fix: local client-only style plugin (`dsh-fold-fix`), no third-party material.
- GEB Preset: local preset definition and two local skills (`geb-engineering`,
  `windows-admin-broker`), no third-party material.

## Unofficial project

This is an unofficial community build. It is not affiliated with, authorised by,
sponsored by or endorsed by DeepSeek or Anthropic. Brand names and marks remain
the property of their owners.
