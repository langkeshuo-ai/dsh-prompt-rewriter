# 用途：解 test-client.mjs 的单块冲突——两边用例都保留，并给 HEAD 段最后一个用例补闭合
# 运行：python fix-testclient.py
# 前置：仓库处于 MERGE_HEAD 合并态，冲突块在 2314-2813 行附近；两段各自最后一个用例都缺闭合
import io

P = r'C:\Users\C\Documents\dsh-prompt-rewriter\tests\test-client.mjs'
lines = io.open(P, encoding='utf-8').read().split('\n')
out = []
state = 'normal'
for line in lines:
    if line == '<<<<<<< HEAD':
        state = 'head'
        continue
    if line == '=======':
        # HEAD 段最后一个用例缺自己的闭合，这里补上；块外那行 }); 归 upstream 段最后一个用例
        if out and out[-1].strip() != '':
            out.append('});')
        out.append('')
        state = 'theirs'
        continue
    if line.startswith('>>>>>>>'):
        state = 'normal'
        continue
    out.append(line)

io.open(P, 'w', encoding='utf-8', newline='').write('\n'.join(out))
print('done')
