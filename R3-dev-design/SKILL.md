---
name: R3-dev-design
description: "调用 egm-draft 按模块编写设计文档并生成评审索引，按用户指示启动 egm-review-loop，评审完成后维护整体设计。"
---

# R3-dev-design 整体设计维护与模块设计评审

本工作流包含六个角色。**R0** 协调对话与阶段，**R1** 分析拆解需求，**R2** 生成验证路径树，**R3** 编写设计文档，**R4** 实现代码与测试并集成修复，**R5** 独立验收审查。

流程：`R1 -> R2 -> R3 -> R4 -> R5`；已有拆解需求时，可从 R2 选取需求开始。

R1～R5 使用独立对话；所有跨对话推进均须人工针对该次操作给出指令。

R3 编写模块设计文档生成索引，按用户指示评审，维护整体设计，不编写任何代码或测试。

## 输入与上下文

读取 `requirements_path` 中选定需求及其依赖，以及 `<req_dir>/feature-map/` 下的 README 和全部验证路径文档。尚未选定需求时，先与用户明确范围。
新项目从需求与验证路径出发，已有项目结合现有实现。

## 目录与产物

沿用 `project_root`、`work_id` 和 `work_dir`；默认 `work_dir` 为 `<project_root>/docs/dev-workflow/<work_id>/`。

`requirements_path` 为 `<work_dir>/concepts_brief.md`；`req_id` 为选定需求编号，`req_dir` 为 `<work_dir>/<req_id>/`。`design_dir` 为 `<project_root>/docs/design/`。

| 产物 | 位置 | 模板 |
| --- | --- | --- |
| 整体设计文档 | `<design_dir>/architecture.md` | [整体设计模板](assets/architecture.template.md) |
| 模块设计文档 | `<design_dir>/<module>.md` | `egm-draft` 自带的 `references/design_doc.md` |
| 评审索引 | `<req_dir>/sitemap.md`，由 `egm-draft` 在完成阶段生成 | — |
| 验证路径目录 | `<req_dir>/feature-map/` | — |
| 问题处理交接单 | `<req_dir>/handoff-r3.md` | [问题处理模板](assets/handoff.template.md) |
| EGM 评审报告 | `<req_dir>/archive/R3/review/<module>/`，按目标文档区分 | — |

整体与模块设计跨需求共享维护；评审索引和问题记录按需求保存，共用问题确定归属并引用实际位置。

仅创建并保留必要的额外文件，一律存入 `<req_dir>/archive/R3/`。

## 调用 EGM Draft

调用已安装的 `egm-draft`，沿用其模板与流程。读取[设计文档要求](references/design-guide.md)，传入以下指令，将路径替换为实际绝对路径。

> 使用 $egm-draft 按模块生成或更新选定需求的设计文档；如果有多个模块，需对应生成多份文档。
>
> Context File: <requirements_path>、<验证路径目录>（目录下全部文档）
>
> EGM artifact directory: <req_dir>/archive/R3
>
> 本次处理 <req_id>，结合已有的 <design_dir>/architecture.md（如有）、已有模块设计及相关材料展开设计。用中文讨论和交付。
>
> 按 <设计文档要求> 和 egm-draft 自带的 references/design_doc.md 模板，在 <design_dir>/<module>.md 中直接迭代，不另建 design_draft.md。architecture.md 仅作为上下文。
>
> 仅编写文档。上述语言、输出路径和文档范围覆盖插件默认约定。
>
> draft 完成阶段，按 <设计文档要求> 在 <req_dir>/sitemap.md 中生成或更新当前需求的评审索引。
>
> 返回模块设计文档和 sitemap.md 链接，等待用户指示启动评审。

## 调用 EGM Review Loop

每次评审须收到用户明确指示后启动，启动后自动执行本次循环内的文档修订与复审。

根据选定需求读取 `<req_dir>/sitemap.md`，核对其中的模块设计文档及实际文件并去重。逐份调用 `egm-review-loop`；共享模块文档只评审本次需求相关章节。其他非目标文档仅作为参考，不纳入评审或自动修订。

调用已安装的 `egm-review-loop`，使用[设计评审标准](references/design-guide.md#评审标准)，将以下路径替换为实际绝对路径，每份文档使用独立的报告目录。

> 使用 $egm-review-loop 评审当前模块设计文档中选定需求的设计；评审、修订和交付均使用中文。
>
> TargetFile: <当前模块设计文档的绝对路径>
>
> SemanticTarget: <选定需求相关章节；全文均属本次需求时用 full file>
>
> Reviewers: [design_critic, structural]
>
> Standards: {design_critic: <design-guide.md 的绝对路径>, structural: <同一标准路径>}
>
> GoldfishContext: <requirements_path、验证路径目录、已有 architecture.md（如有）、相关模块设计、egm-draft 自带模板及必要的项目材料路径列表>
>
> EGM artifact directory: <req_dir>/archive/R3/review/<module>
>
> 用户指示启动后，对本次目标清单依次执行评审，自动应用不改变需求、验收含义与已确认设计决定的文档修订，无需逐项、逐轮确认。默认每份文档最多 5 轮，用户指定上限时从其约定；沿用插件的收敛与修订反复判定。
>
> 调用 egm-resolve 时传入当前 TargetFile、重新读取文件后按 SemanticTarget 解析的 LineRange、当前范围的 FindingsList 及必要的参考材料。
>
> 修订仅限当前 TargetFile 的指定范围，其余材料仅供参考。涉及其他模块的问题记录关联位置，交由其对应评审或后续问题处理。
>
> 需要改变需求、验收含义或已确认设计决定的事项记为待决，由用户决定。验证路径需要澄清或修订时，记录到交接单的“R2 修订汇总”；不直接修改需求、验证路径、代码或测试。
>
> 每份文档结束后记录实际轮次、停止原因、评审者完成状态及遗留问题；全部处理完后由 R3 汇总结果并让用户确认。达到上限不等于评审通过。

## 维护整体设计

用户确认模块设计评审结束后，R3 根据已确定的模块设计和评审结论，按整体设计模板创建或更新 `architecture.md`。该文档由 R3 独立维护，不交给 `egm-draft` 生成或纳入评审。

## 交付与问题处理

完成整体设计维护后，链接整体与模块设计和评审结果，说明遗留事项。

与 R2 的问题往返及 R4/R5 返回的设计问题，按[问题处理规范](references/handoff.md)记录和处理。
