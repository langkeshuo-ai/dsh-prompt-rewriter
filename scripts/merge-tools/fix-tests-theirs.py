# 用途：解 test-host.mjs / test-settings.mjs 冲突——changelog 已恢复，取上游（theirs）段
# 运行：python fix-tests-theirs.py
# 前置：仓库处于 MERGE_HEAD 合并态；两文件各含 1 处冲突块
import io

for P in (r'C:\Users\C\Documents\dsh-prompt-rewriter\tests\test-host.mjs',
          r'C:\Users\C\Documents\dsh-prompt-rewriter\tests\test-settings.mjs'):
    lines = io.open(P, encoding='utf-8').read().split('\n')
    out = []
    state = 'normal'
    for line in lines:
        if line.startswith('<<<<<<<'):
            state = 'ours'
            continue
        if line == '=======':
            state = 'theirs'
            continue
        if line.startswith('>>>>>>>'):
            state = 'normal'
            continue
        if state == 'ours':
            continue
        out.append(line)
    io.open(P, 'w', encoding='utf-8', newline='').write('\n'.join(out))
    print(P, 'done')
