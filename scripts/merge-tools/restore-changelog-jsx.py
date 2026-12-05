# 用途：把上游丢失的 changelog 渲染块补回 client.js（settings 尾部）
# 运行：python restore-changelog-jsx.py
# 前置：已补好 state 声明与 setChangelog 接收；上游在 MERGE_HEAD
import io
import subprocess

ROOT = r'C:\Users\C\Documents\dsh-prompt-rewriter'
P = ROOT + r'\client.js'

up = subprocess.run(['git', 'show', 'MERGE_HEAD:client.js'], cwd=ROOT,
                    capture_output=True, text=True, encoding='utf-8').stdout.split('\n')

# 块定位：从 changelog.length > 0 那行，到它后两层的 ")," 结束（不含其后的空行与 customModal）
start = next(i for i, l in enumerate(up) if "className: 'dsh-pe-changelog' }" in l) - 1
end = next(i for i, l in enumerate(up) if "t('settings.changelog.full')" in l) + 4
block = up[start:end]
assert block[-1].strip() == '' or block[-1].strip() == '),', block[-1]
block.append('')

lines = io.open(P, encoding='utf-8').read().split('\n')
idx = next(i for i, l in enumerate(lines) if 'The editor is mounted only while it is open' in l)

out = lines[:idx] + block + lines[idx:]
io.open(P, 'w', encoding='utf-8', newline='').write('\n'.join(out))
print('inserted', len(block), 'lines at', idx + 1)
