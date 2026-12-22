# dev-workflow-skills

本仓库维护适用于新项目和已有项目的开发工作流 Skills。本文件约定 Skill 的编写与维护方式；各角色的执行细节由对应 Skill 定义。

## 角色、目录与工作流

以下目录均相对于仓库根目录，目录名与 Skill 的 `name` 一致。

| 角色 | Skill 目录 | 职责 | 状态 |
| --- | --- | --- | --- |
| R0 | `skills/R0-dev-coordinate/` | 按人工指令协调角色对话，维护路径、对话关系与进展，传递信息；可由 dot 或人工承担 | 已创建 |
| R1 | `skills/R1-dev-analyze/` | 调用 EGM Brainstorm 分析拆解需求，在需求简报中记录业务依赖和验收标准 | 已重构 |
| R2 | `skills/R2-dev-verify/` | 借用 [create-verification-skill 的 feature map](https://github.com/cursor/plugins/blob/main/pstack/skills/create-verification-skill/SKILL.md#3-seed-the-feature-map)，按选定需求和验收标准生成全面的业务验证路径树，按用户指示启动 `egm-review-loop` 循环评审；仅交付文档 | 已重构 |
| R3 | `skills/R3-dev-design/` | 调用 `egm-draft` 按模块编写设计文档并生成需求级评审索引，按用户指示启动 `egm-review-loop`，完成后独立维护整体设计；仅交付文档 | 已重构 |
| R4 | `skills/R4-dev-implement/` | 先按验证路径写测试，再按设计实现代码、集成并补充属性测试，随后统一验证与修复 | 已重构 |
| R5 | `skills/R5-dev-review/` | 独立验收审查、证据核实与复验；项目代码和测试只读，可编写临时核验脚本 | 已重构 |

辅助工具 Skill：`codex-run/` 提供通过本机 Codex CLI（`app-server --stdio`）创建或续接同 worktree、同分支、与当前对话框同名会话的通用驱动（设置 `disable-model-invocation: true`，仅显式调用）。

主流程：

```mermaid
flowchart TD
    A["R1 需求分析拆解<br/>EGM Brainstorm · 需求简报与验收标准"]
    B["R2 验证路径设计与评审<br/>feature map → egm-review-loop"]
    P["R3 模块设计与整体设计维护<br/>egm-draft → egm-review-loop → architecture"]
    C["R4 开发与测试<br/>路径测试 → 代码与集成 → 属性测试 → 验证与修复"]
    R["R5 验收审查"]
    E["已有拆解需求"]

    A -->|选定需求| B --> P --> C --> R
    E -->|选定需求，可从此开始| B

    P -.->|验证路径需要澄清或修订| B
    C -.->|设计需要澄清或修订| P
    C -.->|验证路径需要澄清或修订| B
    R -.->|验证路径需要澄清或修订| B
    R -.->|设计需要澄清或修订| P
    R -.->|发现缺陷 退回修复| C
```

R1～R5 使用独立对话；R4 固定为一个主对话加 subagents。R1 保留所有拆解后的需求，过大的需求继续拆分；后续按指定编号选择适合该组织方式的开发范围。已有拆解需求时，可直接从 R2 选取需求开始。

所有跨对话流程推进均须人工针对该次操作给出指令，不能因产物就绪或收到回复而自动推进，包括修订反馈、确认转交和返修复验。

验证路径问题由 R2 处理，架构与接口设计问题由 R3 处理。R4 直接依据需求、验证路径和设计文档开发，全流程不再单独生成 `plan.md`。验收中的实现与测试缺陷按 `R5 -> R4 -> R5` 修复与复验；设计和验证路径问题分别按 `R5 -> R3`、`R5 -> R2` 澄清或修订。

## Skill 编写原则

- **精简表达**：只写影响正确执行的信息，避免复述正文、泛化建议和无实际用途的示例。放宽限制时优先考虑删除，不用增加解释或例外来堆叠规则。
- **保留思考空间**：明确角色边界、阶段顺序、产物、路径、模板和确认条件；局部方法留给模型判断，不随意增加实现限制或审批环节。
- **各管自身职责**：每个 Skill 只展开自身工作、输入要求、输出要求和直接交接约定。其他角色的内部流程放在对应 Skill；接收方只需知道输入来源与处理方式。
- **入口自包含**：R1～R5 的 `SKILL.md` 开头保留一致、简短的角色与顺序说明；R0 独立说明角色分工、调度流程和启动路径。各 Skill 不假定模型已读过本文件或其他 Skill；不要另建重复的全局流程说明文件。
- **遵循约定的调用方式**：角色 Skill（R0～R5）在 `SKILL.md` 中设置 `disable-model-invocation: true`，并在 `agents/openai.yaml` 的 `policy` 下保留 `allow_implicit_invocation: false`，仅显式调用。

## 产物与交接约定

- `work_dir`：整组需求的工作根目录，默认 `<project_root>/docs/dev-workflow/<work_id>/`，其中 `project_root` 为目标项目根目录；R1 的需求简报保存在 `<work_dir>/concepts_brief.md`。
- `work_id`：当前需求工作的唯一标识，同一工作的各角色、阶段和修订沿用。
- `req_id` 为需求说明中的编号，如 `REQ-001`；`req_dir` 为 `<work_dir>/<req_id>/`，存放该需求的 `handoff-r2.md`～`handoff-r5.md` 及其他工作记录，各阶段和修订沿用。共用任务或问题确定归属，其他需求引用编号与实际位置。
- **设计文档路径**：整体设计默认 `<project_root>/docs/design/architecture.md`，模块设计默认 `<project_root>/docs/design/<module>.md`，均跨需求共享；各需求的评审索引由 `egm-draft` 在 draft 完成阶段生成于 `<req_dir>/sitemap.md`。
