# 用途：解 client.js 三处冲突——常量与徽标CSS两边全留，鱼标用fork版，气泡与notice并存
# 运行：python fix-client-conflicts.py
# 前置：仓库处于 MERGE_HEAD 合并态，client.js 含 3 处冲突标记
import io

P = r'C:\Users\C\Documents\dsh-prompt-rewriter\client.js'
lines = io.open(P, encoding='utf-8').read().split('\n')

out = []
state = 'normal'
block = 0
for line in lines:
    if line.startswith('<<<<<<<'):
        block += 1
        state = 'ours'
        continue
    if line == '=======':
        state = 'theirs'
        continue
    if line.startswith('>>>>>>>'):
        state = 'normal'
        if block == 1:
            out.append('')
        continue

    if state == 'normal':
        out.append(line)
        continue

    if block == 1:
        out.append(line)
        continue

    if block == 2:
        # ours 段整段保留；theirs 段只追加 fork 没有的徽标/菜单 CSS，鱼标用 fork 版
        if state == 'ours':
            out.append(line)
            continue
        if '.dsh-pe_fish{display:block;height:14px;width:auto}' in line:
            continue
        if line.strip().startswith('// The fish mark keeps the official 23.16:17.04'):
            continue
        if line.strip().startswith('// model label: a width-driven box left the glyph'):
            continue
        if line.strip().startswith('// looked shrunken next to the text.'):
            continue
        if line.strip().startswith('// HEIGHT (not width) is what makes it read'):
            continue
        out.append(line)
        continue

    if block == 3:
        # 两边内容互补：先留 fork 的气泡与说明，再留上游的徽标、菜单、notice
        out.append(line)
        continue

io.open(P, 'w', encoding='utf-8', newline='').write('\n'.join(out))
print('done')
