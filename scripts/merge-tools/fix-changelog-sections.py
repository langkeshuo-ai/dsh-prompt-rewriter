# 用途：把误嵌入 1.10.0 节的定制记录抽出来，重建为顶部 [Unreleased] 段
# 运行：python fix-changelog-sections.py
# 前置：CHANGELOG.md 已去掉冲突标记；定制段当前嵌在 1.10.0 节内（中英各一段）
import io

P = r'C:\Users\C\Documents\dsh-prompt-rewriter\CHANGELOG.md'
lines = io.open(P, encoding='utf-8').read().split('\n')

# 中文定制段：从 '### 新增' + 2026-11-24 起，到 '### 变更' 段末（2026-11-26 那条）
zh_start = next(i for i, l in enumerate(lines) if l.startswith('- 2026-11-24：输入框空闲标记')) - 2
zh_end = next(i for i, l in enumerate(lines) if l.startswith('- 2026-11-26：将完整定制线')) + 1

# 英文定制段：从 2026-11-24 starburst 起，到 2026-11-26 那条
en_start = next(i for i, l in enumerate(lines) if l.startswith('- 2026-11-24: an orange Claude starburst')) - 2
en_end = next(i for i, l in enumerate(lines) if l.startswith('- 2026-11-26: consolidate')) + 1

zh_block = lines[zh_start:zh_end]
en_block = lines[en_start:en_end]

# 先删英文段（位置靠后，不影响中文索引）
rest = lines[:en_start] + lines[en_end:]
# 再删中文段
rest = rest[:zh_start] + rest[zh_end:]

# 在 1.10.0 节前插入 [Unreleased]
insert_at = next(i for i, l in enumerate(rest) if l.startswith('## [1.10.0]'))

zh_block = [l for l in zh_block if '移除设置页指向上游' not in l]
zh_block.append('')
zh_block.append('- 2026-12-05：合并上游 v1.10.2 后，设置页的更新日志面板与项目链接（Star、issue、可点的版本号）已恢复，删除逻辑保留在下方 1.10.0 段作历史；星爆图标、悬停气泡与失败日志维持不变。')

en_block = [l for l in en_block if 'remove upstream Star, issue' not in l]
en_block.append('')
en_block.append('- 2026-12-05: after merging upstream v1.10.2 the settings changelog panel and project links (Star, issue, clickable version) are back; the removal notes stay under 1.10.0 as history. The starburst, hover bubble and error log are unchanged.')

# 去掉可能残留的重复 '### 变更' 标题（中文块里已有结构，这里补英文标题）
zh_block = [('### 新增' if l.strip() == '### 新增' else l) for l in zh_block]

heading = ['## [Unreleased]', '', '**中文**', '']
mid = ['', '**English**', '']

out = rest[:insert_at] + heading + zh_block + mid + en_block + ['', ''] + rest[insert_at:]

text = '\n'.join(out)
while '\n\n\n' in text:
    text = text.replace('\n\n\n', '\n\n')
io.open(P, 'w', encoding='utf-8', newline='').write(text)
print('restructured')
