---
name: codex-run
description: "通过本机 Codex CLI（app-server）创建或续接同 worktree、同分支的持久化会话，支持注入 Skill 与异步回收结果。"
disable-model-invocation: true
---

# codex-run 调用驱动

直接使用本 Skill 自带的 [scripts/codex-driver.mjs](scripts/codex-driver.mjs) 启动或续接 Codex 会话；禁止现场运行 `codex --help`、`generate-ts`、`generate-json-schema` 或另写临时驱动脚本，非排查报错不预读驱动源码。

## 两步启动流程

1. **写入精简 UTF-8 提示词文件**：仅确认 `--cwd`、`--branch` 及任务锚点（无需预读目标 Skill 或项目设计/验证文档），在当前会话 `scratch/` 目录写入提示词文件（如 `<scratch>/codex-prompt.md`）：
   - 只写**任务目标**（调用角色 Skill 时保留 `$SkillName` 并配合 `--skill` 注入）、**定位锚点**（如 `work_id`、`req_id`；仅非默认目录或额外文件展开绝对路径）与**本轮用户补充/限定**。
   - **禁止复述** `--skill` 对应 Skill 的流程、模板与产物约定、仓库 `AGENTS.md` 规则，或逐个枚举可由 Skill 自行索引的子文档。
2. **后台启动驱动脚本**：用 `run_command` 执行 `node "<本 Skill 目录>/scripts/codex-driver.mjs" ...`：
   - `WaitMsBeforeAsync` 设为 `5000`；`NotificationTimeoutSeconds` 按任务体量设为 `1200`（审查/分析）或 `2400`（开发/测试）。
   - 看到 `CODEX_SESSION_STARTED` 及 `THREAD_ID` 输出后，立即向用户汇报会话信息并结束当前回合，等待后台任务完成自动唤醒，不主动轮询。

```powershell
node "<codex-run_dir>\scripts\codex-driver.mjs" `
  --cwd "<worktree_root>" `
  --branch "<current_git_branch>" `
  --model gpt-6.3-astra `
  --effort max `
  --access full `
  --skill R4-dev-implement `
  --prompt-file "<scratch>\codex-prompt.md" `
  --out-dir "<scratch>\codex-run-r4-1"
```

## 参数与默认约定

| 参数 | 说明 |
| --- | --- |
| `--cwd <dir>` / `--branch <name>` | 启动前强制校验目标目录为当前 Git worktree 根且分支一致（不传 Codex 的 `--worktree`，避免误建隔离工作树）。 |
| `--name <title>` | 新建会话默认省略：脚本启动前自动读取当前 Antigravity 对话框标题，并在 `turn/completed` 后再次拉取最新标题执行 `thread/name/set`（兼容新对话启动时暂无标题、或中途改名，同时防止被 Codex 自动标题覆盖）。用户显式指定名称时传 `--name` 锁定，不再覆盖。 |
| `--resume <id_or_name>` | 续接当前 `--cwd` 下的已有 Codex 会话（默认保留原会话标题）。按名称续接会分页检索并严格匹配同目录与当前分支（优先使用 Git 实际分支），跨目录、跨分支或同名歧义直接报错；按 UUID 续接严格校验同目录，允许同一 worktree 后续切换分支并将差异记入 `status.json` 的 `resumeBranchNote`。 |
| `--model` / `--effort` | 默认 `gpt-6.3-astra` / `max`，在 `thread/start` 与 `turn/start` 双层锁定并强校验实际生效配置。 |
| `--access <mode>` | `full`（默认，`danger-full-access` + `approvalPolicy: never`，仅该组合在配置验通后对当前 turn 及其子线程放行审批回调）、`workspace-write` 或 `read-only`（校验禁网，收到越权审批回调时自动 `decline`）。 |
| `--skill <name_or_path>` | 可重复传入；自动从 `~/.codex/skills/`（含子目录）解析 `SKILL.md` 并以结构化 `skill` 输入项注入首轮上下文。 |
| `--out-dir <dir>` | 建议不同任务/轮次使用独立目录；脚本启动即加锁防并发、分配 `runId` 并清理旧 `final_message.md`，原子写入 `status.json`（含 `runId`、`lastHeartbeatAt`、`lastActivityAt`、生效配置与 `hasFinalMessage`），`final_message.md` 仅写入主线程当前 turn 的最终回复。 |

## 巡检与结果回收

- 若收到后台任务仍在运行的超时提醒，直接用 `read_file` 读取 `<out-dir>/status.json`（核对 `runId`、`lastHeartbeatAt` 与 `lastActivityAt`），不启动额外 PowerShell 子进程轮询。
- 任务结束唤醒后，用 `read_file` 读取 `<out-dir>/status.json`（核对 `runId`、`state`、`hasFinalMessage` 及 `resumeBranchNote`），在 `hasFinalMessage` 为 `true` 时读取 `<out-dir>/final_message.md`，核对工作树状态后向用户汇报结论与 `THREAD_ID`。
