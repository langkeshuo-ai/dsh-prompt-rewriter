---
name: windows-admin-broker
description: Run a Windows administrator task through the installed hidden DSHAdminBroker scheduled task without a UAC popup. Use when a local operation needs elevated Windows privileges (for example HKLM, Program Files, Windows services, firewall, system settings) and the user has authorized that operation. Do not use for ordinary user-level commands or for work on other machines.
whenToUse: Use when a Windows command must run as Administrator and cannot be done in the current medium-integrity PowerShell session.
user-invocable: true
---

# Windows 管理员后台代理

本机已一次性安装隐藏任务 `DSHAdminBroker`，以当前用户 `DESKTOP-V2V8980\C` 的 **Highest** 权限按需运行一个 PowerShell 作业。它不常驻，不触发 UAC 弹窗，也不改变 UAC 设置。

## 使用步骤

1. 把要执行的管理员操作写成自包含的 `.ps1` 作业文件，放在 `C:\Users\C\.dsh\admin-broker\tests\` 或其它可读位置。
2. 通过普通权限的 Windows PowerShell 调用 runner，并等待结果：

```powershell
& 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' -NoProfile -ExecutionPolicy Bypass -File 'C:\Users\C\.dsh\admin-broker\run-elevated.ps1' -JobFile 'C:\Users\C\.dsh\admin-broker\tests\probe-admin.ps1' -TimeoutSeconds 180
```

3. 看 runner 输出和退出码。成功时包含 `BROKER_EXIT=0`；非 0 为失败。作业输出在 `C:\Users\C\.dsh\admin-broker\outbox\` 中留档。

## 作业脚本规则

- 作业在后台运行，不能弹窗、不能 `Read-Host`、不能等待 UAC 或 GUI 输入；需要人交互的事不要交给该代理。
- 用绝对路径；需要特定工作目录时在作业开头自行 `Set-Location`。
- 不要在作业或输出里写入密码、令牌等凭据；需要凭据时按共享指令的凭据边界处理。
- 作业里调用外部程序时，用 `$LASTEXITCODE` 判断成功与否；最后用 `exit $code` 回传。
- PowerShell 5.1 能识别 UTF-8 BOM；runner 会自动以带 BOM 的 UTF-8 把作业写入队列。作业中出现中文时请保持 UTF-8。
- 如果 runner 返回 `BROKER_TIMEOUT` 或触发错误，不要盲目重复提交导致重复副作用；先查 `C:\Users\C\.dsh\admin-broker\outbox\` 与 `broker.log` 的真实状态。
- 任何管理员操作仍遵守“先备份、可回滚、再验收”；不可逆动作仍需用户明确同意。

## 目录与状态

- 根目录：`C:\Users\C\.dsh\admin-broker\`
- 提交：`run-elevated.ps1` → `inbox`
- 执行与输出：`broker.ps1` → `archive`、`outbox`、`broker.log`
- 安装回执：`install-receipt.json`（显示安装时已是 `High Mandatory Level`）

## 能力与边界

- 代理仅在请求时执行队列中的作业，不监听网络、不驻留、不创建开机启动项。
- 已验证管理员作业可以读取 `BUILTIN\Administrators` 启用状态和 `S-1-16-12288`（High Mandatory Level）。
- 它只提升本机 Windows 作业权限；不改变 DSH 或 CUA 自身的权限边界，也不把 WSL/远端机器变成管理员。
- 要撤销：由管理员运行 `Unregister-ScheduledTask -TaskName DSHAdminBroker`，并可删除本目录；撤销需一次管理员确认。
