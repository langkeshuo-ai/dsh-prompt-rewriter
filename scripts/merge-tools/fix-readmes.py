# 用途：解 README.md / README.en.md 冲突——fork 定制说明与上游新说明两边都保留
# 运行：python fix-readmes.py
# 前置：仓库处于 MERGE_HEAD 合并态；两份 README 各含冲突标记
import io

def resolve(path, first_keep_ours_and_theirs, drop_ours_lines):
    lines = io.open(path, encoding='utf-8').read().split('\n')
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
        if state == 'normal':
            out.append(line)
            continue
        if state == 'ours':
            if line in drop_ours_lines:
                continue
            out.append(line)
            continue
        if state == 'theirs':
            # 上游段若是分隔线 '---'，跳过以免重复
            if line.strip() == '---':
                continue
            out.append(line)
            continue
    io.open(path, 'w', encoding='utf-8', newline='').write('\n'.join(out))
    print(path, 'done')

# 第一处：fork「不再展示入口」的说法已被上游恢复的入口取代，去掉那两行
first_drop = {
    '设置页当前不再展示指向原仓库的入口；截图以免继续传播旧界面，已从发布包移除。',
    'The settings page no longer links back to the upstream repository, so the screenshot was dropped from the shipped package.',
}

# 第二处：fork 里「只显示版本号（纯文本）」与「没有更新日志面板」已过时，换成保留下游链接的说法
second_drop = {
    '- 设置页右上角只显示**当前版本号**（纯文本，不再是链接）。遇到问题时先看一眼版本，反馈时也更好定位。',
    '- 本构建是本项目的 fork，设置页不再提供指向原仓库的入口：没有 Star 链接、没有 issue 链接，也没有更新日志面板。',
    '- The settings page shows the current version **as plain text, not a link**. Check it first when reporting a problem.',
    '- This build is a fork, so the settings page offers no link back to the upstream repository: no Star link, no issue link, and no changelog panel.',
}

resolve(r'C:\Users\C\Documents\dsh-prompt-rewriter\README.md', True, first_drop | second_drop)
resolve(r'C:\Users\C\Documents\dsh-prompt-rewriter\README.en.md', True, first_drop | second_drop)
