# 用途：解开 index.js 的两处冲突（保留上游 mtime 缓存 + fork 不返回 url）
# 运行：python resolve-index-conflict.py
# 前置：仓库处于 MERGE_HEAD 合并态，index.js 内含冲突标记
import io
import re

P = r'C:\Users\C\Documents\dsh-prompt-rewriter\index.js'
src = io.open(P, encoding='utf-8').read()

# 第一处：HEAD 段的残片「* Package facts ... version.」+ 分隔线
src = src.replace(
    ' * Package facts the settings page shows: version and project URL.\n>>>>>>> upstream/main\n',
    '', 1)

# 第二处：整块冲突（HEAD 的 aboutCache 版 vs upstream 的 readParsed 版 + changelog）
start = src.index('function readAbout() {\n<<<<<<< HEAD\n')
end = src.index('>>>>>>> upstream/main\n', start) + len('>>>>>>> upstream/main\n')

merged = '''function readAbout() {
\treturn readParsed(path.join(packageRoot(), 'package.json'), (text) => {
\t\tconst manifest = JSON.parse(text);
\t\tconst version = typeof manifest.version === 'string' ? manifest.version : undefined;
\t\treturn { version };
\t}, { version: undefined });
}

/** Memoized release notes, keyed by the changelog's stat; see {@link readParsed}. */

/**
 * Strip inline Markdown emphasis from one changelog bullet.
 *
 * The settings panel has no Markdown renderer, so `**bold**` and `` `code` ``
 * used to reach the screen with their markers intact. Unwrapping happens here,
 * at read time, because the shipped file must stay byte-identical: the release
 * body and the A3/B7 checks compare it verbatim.
 * @param {string} text Bullet text exactly as written in CHANGELOG.md.
 * @returns {string} The same text without the emphasis markers.
 */
export function plainTextItem(text) {
\treturn text.replace(/\\*\\*(.+?)\\*\\*/gu, '$1').replace(/`([^`]+)`/gu, '$1');
}

/**
 * Parse the shipped CHANGELOG.md into versioned Chinese entries.
 *
 * The file follows Keep a Changelog 1.1.0: a RELEASED section is
 * `## [X.Y.Z] - YYYY-MM-DD`, and `## [Unreleased]` holds work that has no date yet.
 * Only the dated sections are shown, so an unreleased line can never read as a
 * published version. Every `## ` heading ends the previous section, so the bullets
 * of `[Unreleased]` can never leak into the release above it either. `### Added` /
 * `### Changed` / `### Fixed` are sub-headings inside a section and do not close it.
 * The English blocks are skipped on purpose: this panel displays Chinese only. A
 * missing or unreadable file leaves the panel empty rather than breaking the page.
 * @returns Array of { version, date, items } objects, newest first.
 */
function readChangelog() {
\treturn readParsed(path.join(packageRoot(), 'CHANGELOG.md'), (text) => {
\t\tconst entries = [];
\t\tlet current = null;
\t\tlet chinese = false;
\t\tfor (const rawLine of text.split('\\n')) {
\t\t\tconst line = rawLine.trim();
\t\t\tconst heading = /^## \\[(\\d+\\.\\d+\\.\\d+)\\] - (\\d{4}-\\d{2}-\\d{2})$/u.exec(line);
\t\t\tif (heading !== null) {
\t\t\t\tcurrent = { version: heading[1], date: heading[2], items: [] };
\t\t\t\tentries.push(current);
\t\t\t\tchinese = false;
\t\t\t\tcontinue;
\t\t\t}
\t\t\t// Any other level-2 heading (notably `## [Unreleased]`) closes the section.
\t\t\tif (/^## /u.test(line)) {
\t\t\t\tcurrent = null;
\t\t\t\tchinese = false;
\t\t\t\tcontinue;
\t\t\t}
\t\t\tif (current === null) continue;
\t\t\t// Language markers appear as `**中文**` in older files and as plain `中文`
\t\t\t// (or `## 中文`) after the changelog was synchronised with the release body.
\t\t\tif (line === '**中文**' || line === '中文' || line === '## 中文') { chinese = true; continue; }
\t\t\tif (line === '**English**' || line === 'English' || line === '## English') { chinese = false; continue; }
\t\t\tif (chinese && /^-\\s+/u.test(line)) current.items.push(plainTextItem(line.replace(/^-\\s+/u, '')));
\t\t}
\t\treturn entries.filter((entry) => entry.items.length > 0);
\t}, []);
}
'''

src = src[:start] + merged + src[end:]
io.open(P, 'w', encoding='utf-8', newline='').write(src)

left = len(re.findall(r'^(<{7}|={7}|>{7})', src, re.M))
print('剩余冲突标记行数:', left)
