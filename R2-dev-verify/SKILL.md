---
name: R2-dev-verify
description: "根据选定需求和验收标准生成全面的验证路径树，按用户指示启动 egm-review-loop 循环评审并处理路径修订，仅交付文档。"
---

# R2-dev-verify 验证路径设计与评审

本工作流包含六个角色。**R0** 协调对话与阶段，**R1** 分析拆解需求，**R2** 生成验证路径树，**R3** 编写设计文档，**R4** 实现代码与测试并集成修复，**R5** 独立验收审查。

流程：`R1 -> R2 -> R3 -> R4 -> R5`；已有拆解需求时，可从 R2 选取需求开始。

R1～R5 使用独立对话；所有跨对话推进均须人工针对该次操作给出指令。

R2 从用户视角划分功能与子功能，围绕用户任务、入口、操作和可观察结果设计验证路径，供后续设计、实现和验收使用。不编写任何代码或测试。

## 输入与上下文

读取 `requirements_path` 中选定需求的场景、规则、边界、业务依赖和验收标准，结合已有讨论及项目约定。尚未选定需求时，先与用户明确范围。
新项目从已确定的目标和约束出发，已有项目结合现有实现。

## 目录与产物

沿用 `project_root`、`work_id` 和 `work_dir`；默认 `work_dir` 为 `<project_root>/docs/dev-workflow/<work_id>/`。

`requirements_path` 为 `<work_dir>/concepts_brief.md`；`req_id` 为选定需求编号，`req_dir` 为 `<work_dir>/<req_id>/`。

| 产物 | 位置 |
| --- | --- |
| 验证路径索引 | `<req_dir>/feature-map/README.md` |
| 各功能验证路径 | `<req_dir>/feature-map/<feature>.md` |
| EGM 评审报告 | `<req_dir>/archive/R2/review/` |
| 问题处理交接单 | `<req_dir>/handoff-r2.md`，使用[问题处理模板](assets/handoff.template.md) |

仅创建并保留必要的额外文件，一律存入 `<req_dir>/archive/R2/`。

确保项目的 `.gitignore` 中包含 `/docs/dev-workflow/**/archive/` 目录。

## 设计验证路径树

读取 [feature map 用法](references/feature-map.md)及其中链接的原文示例，按“索引 + 每个功能一份文档”组织中文验证路径。

- 覆盖全部验收标准和相关用户入口，按适用的角色、状态、边界与异常展开场景；主动对照完整需求检查验收标准是否遗漏，仅补充验证路径。
- 以“功能 → 子功能 → 用户入口 → 场景”组织路径树。每条叶子路径有稳定编号，关联需求及验收编号；无对应验收标准时引用需求原文依据。写明前置条件、操作、可观察结果和判断依据。
- 多个入口共享行为时可引用同一路径，但保留各入口自己的到达方式与差异。界面提示之外，也要描述需求涉及的持久化、外部效果或不应发生的变化。
- 前置条件缺失或预期行为未定时，记录缺口及影响，不删除路径或降低验收条件。具体驱动命令、测试代码及运行证据由后续阶段补齐。

完成后在索引中核对需求、验收标准与路径的对应关系，列出尚未覆盖或待澄清的部分。

## 调用 EGM Review Loop

每次评审须收到用户明确指示后启动；未收到指示时，链接当前文档并说明待评审事项。启动后自动执行本次循环内的文档修订与复审。

以 `<req_dir>/feature-map/README.md` 为入口，评审范围为该目录及其子目录下的所有文档，以实际文件为准；目录外引用材料仅作为参考上下文。

调用已安装的 `egm-review-loop`，使用 [feature map 评审标准](references/feature-map.md#评审标准)，将以下路径替换为实际绝对路径。以下多文档评审与修订约定替换插件默认的单文件目标解析和修订交接方式。

> 使用 $egm-review-loop 评审 <req_dir>/feature-map/ 目录及其子目录下的所有文档。
>
> TargetFile: <req_dir>/feature-map/README.md
>
> SemanticTarget: full file
>
> Reviewers: [design_critic, structural]
>
> Standards: {design_critic: <feature-map.md 的绝对路径>, structural: <同一标准路径>}
>
> GoldfishContext: <requirements_path 及必要的项目材料路径列表>
>
> EGM artifact directory: <req_dir>/archive/R2/review
>
> 用中文评审、修订和交付。TargetFile 作为入口，每轮重新扫描 <req_dir>/feature-map/ 及其子目录，用实际文档清单核对 README 索引，包含索引漏列的文档。将完整目标清单与本段范围约定传给每位评审者和汇总者，读取并审查所有原文档的全文；未读取的文档记录为未完成。目录外材料仅用于参考，不属于本次评审与修订对象。
>
> 用户指示启动后，自动执行不改变需求与验收含义的文档修订和后续评审，无需逐项、逐轮确认。默认最多 5 轮，用户指定上限时从其约定；沿用插件的收敛与修订反复判定。
>
> 调用 egm-resolve 时，将发现按待修订原文件分组，每组传入：
>
> - TargetFile: <该原文件的绝对路径>
> - LineRange: <重新读取该文件后确定的相关行范围，或 full file>
> - FindingsList: <当前文件的问题列表；跨文件问题保留共同编号及全部关联位置>
>
> 同时向 egm-resolve 传明完整评审范围、目标清单及相关文档：修订范围仅限 <req_dir>/feature-map/ 及其子目录，按各组 TargetFile 直接修改所属原文件。完成本轮全部文件处理后，核对跨文档一致性，将各组结果合并到同一份评审报告，再开始下一轮；轮次按整目录计算。
>
> 需要改变需求或验收含义、依赖用户补充业务决定的事项记为待决，不自行决定；未完成的评审和未解决的问题如实保留。
>
> 结束后返回 R2，报告实际轮次、停止原因、已审文档、各评审者完成状态及遗留问题。达到上限不等于评审通过。

## 交付与问题处理

review-loop 结束后，链接路径索引和评审结果，说明遗留事项。

收到 R3、R4 或 R5 返回的问题时，按[问题处理规范](references/handoff.md)核实、修订并更新问题处理记录，回复提出方。
