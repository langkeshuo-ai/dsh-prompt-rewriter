# 用途：解「两边都新增测试」的冲突——保留两边，并在两段之间补空行
# 运行：python resolve-keepboth.py <文件...>
# 前置：仓库处于 MERGE_HEAD 合并态；只适用于单块、两边均为独立新增用例的文件
import io
import sys

for P in sys.argv[1:]:
    lines = io.open(P, encoding='utf-8').read().split('\n')
    out = []
    state = 'normal'
    for line in lines:
        if line == '<<<<<<< HEAD':
            state = 'head'
            continue
        if line == '=======':
            if out and out[-1].strip() != '':
                out.append('')
            state = 'theirs'
            continue
        if line.startswith('>>>>>>>'):
            state = 'normal'
            continue
        out.append(line)
    text = '\n'.join(out)
    io.open(P, 'w', encoding='utf-8', newline='').write(text)
    print(P, 'done')
