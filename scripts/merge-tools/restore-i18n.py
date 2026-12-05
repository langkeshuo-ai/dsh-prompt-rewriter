# 用途：补齐 changelog 与 star 的中英文翻译词条（上游独有，合并时丢失）
# 运行：python restore-i18n.py
# 前置：client.js 已补回 changelog 渲染；词典锚点 'settings.saveFailed' 各一处中英文
import io

P = r'C:\Users\C\Documents\dsh-prompt-rewriter\client.js'
s = io.open(P, encoding='utf-8').read()

ZH = """								'settings.changelog.title': '更新日志',
								'settings.changelog.count': '共 {count} 个版本',
								'settings.changelog.latest': '最新',
								'settings.changelog.items': '{count} 项更新',
								'settings.changelog.full': '在 GitHub 查看完整日志 ↗',
								'settings.star': '点个 Star ⭐',
"""

EN = """								'settings.changelog.title': 'Changelog',
								'settings.changelog.count': '{count} versions',
								'settings.changelog.latest': 'Latest',
								'settings.changelog.items': '{count} changes',
								'settings.changelog.full': 'View full history on GitHub ↗',
								'settings.star': 'Star the repo ⭐',
"""

anchor_zh = "\t\t\t\t\t\t\t\t'settings.loadFailed': '读取设置失败（HTTP {status}）。',\n"
anchor_en = "\t\t\t\t\t\t\t\t'settings.loadFailed': 'Could not load settings (HTTP {status}).',\n"

assert s.count(anchor_zh) == 1 and s.count(anchor_en) == 1
s = s.replace(anchor_zh, ZH + anchor_zh, 1)
s = s.replace(anchor_en, EN + anchor_en, 1)

io.open(P, 'w', encoding='utf-8', newline='').write(s)
print('i18n restored')
