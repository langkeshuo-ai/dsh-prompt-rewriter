# 用途：用上游 settings 段（changelog/star/intro/headSep/version 全套）替换 fork 精简版 settings 头段
# 运行：python restore-settings-css.py
# 前置：client.js 已解完冲突；上游在 MERGE_HEAD
import io
import subprocess

ROOT = r'C:\Users\C\Documents\dsh-prompt-rewriter'
P = ROOT + r'\client.js'

up = subprocess.run(['git', 'show', 'MERGE_HEAD:client.js'], cwd=ROOT,
                    capture_output=True, text=True, encoding='utf-8').stdout.split('\n')

# 上游 212-313 行（1-based）：changelog 全段 + settings 头 + star/feedbackLink/headSep
block = up[211:313]

lines = io.open(P, encoding='utf-8').read().split('\n')

# 旧段起点：'.dsh-pe-settings{' 首次出现；终点：'.dsh-pe-settingsRow{' 前一行
start = next(i for i, l in enumerate(lines) if l.strip().startswith("'.dsh-pe-settings{"))
end = next(i for i, l in enumerate(lines) if l.strip().startswith("'.dsh-pe-settingsRow{"))

out = lines[:start] + block + [''] + lines[end:]
io.open(P, 'w', encoding='utf-8', newline='').write('\n'.join(out))
print('replaced', end - start, 'lines with', len(block))
