# 用途：删掉上游重复的「自定义规则」残段（fork 已在前面完整写过）
# 运行：python fix-readmes3.py
# 前置：已跑过 fix-readmes.py 与 fix-readmes2.py
import io

TARGETS = [
    (r'C:\Users\C\Documents\dsh-prompt-rewriter\README.md',
     '**自定义规则**：规则版本下拉里直接选你自己起的规则名即生效。'),
    (r'C:\Users\C\Documents\dsh-prompt-rewriter\README.en.md',
     '**Custom rules**: pick a name you created in the rule-set dropdown and it applies.'),
]

for P, head in TARGETS:
    lines = io.open(P, encoding='utf-8').read().split('\n')
    out = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith(head):
            # 跳过该段、其后空行，以及紧随的续段直到空行
            i += 1
            while i < len(lines) and lines[i].strip() != '':
                i += 1
            while i < len(lines) and lines[i].strip() == '':
                i += 1
            continue
        out.append(line)
        i += 1
    io.open(P, 'w', encoding='utf-8', newline='').write('\n'.join(out))
    print(P, 'done')
