# 用途：修正 README 第二处——「三套规则的区别」前补空行；去掉与上游重复的 fork「其他行为」四条
# 运行：python fix-readmes2.py
# 前置：已跑过 fix-readmes.py，冲突标记已清除
import io

DUP = {
    '- 模型下拉列出你**实际拥有**的渠道与模型，填不进不存在的模型。',
    '- 关掉模型开关不会清空你的选择，重新打开还是同一个。',
    '- 上传中的图片或超出附件服务单图/单消息限额的图片会被跳过，状态区会告诉你少读了几张。不会因为一张图让整次改写失败。',
    '- 附件超出数量或大小上限时会跳过，并在结果状态中提示。',
    '- The model dropdown lists **only the providers and models you actually have**; a model you do not have cannot be entered.',
    '- Turning the model switch off does not clear your choice; it comes back when you turn it on again.',
    '- Images still uploading, or over the attachment service per-image/per-message limits, are skipped, and the status line says how many were dropped. One image never fails the whole rewrite.',
    '- Attachments over the count or size limit are skipped and the result status says so.',
}

for P, marker in (
    (r'C:\Users\C\Documents\dsh-prompt-rewriter\README.md', '**三套规则的区别**'),
    (r'C:\Users\C\Documents\dsh-prompt-rewriter\README.en.md', '**How the three rule sets differ**'),
):
    lines = io.open(P, encoding='utf-8').read().split('\n')
    out = []
    for line in lines:
        if line in DUP:
            continue
        if line.strip() == marker and out and out[-1].strip() != '':
            out.append('')
        out.append(line)
    io.open(P, 'w', encoding='utf-8', newline='').write('\n'.join(out))
    print(P, 'done')
