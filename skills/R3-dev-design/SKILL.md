---
name: R3-dev-design
description: "调用 egm-draft 按模块编写设计文档并生成评审索引，按用户指示启动 egm-review-loop，评审完成后维护整体设计。"
disable-model-invocation: true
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

`requirements_path` 为 `<work_dir>/concepts_brief.md`；`req_id` 为选定需求编号，`req_dir` 为 `<work_dir>/<req_id>/`。`design_dir` 为 `<project_root>/docs/design/`；验证路径目录为 `<req_dir>/feature-map/`。

| 产物 | 位置 | 模板 |
| --- | --- | --- |
| 整体设计文档 | `<design_dir>/architecture.md` | [整体设计模板](assets/architecture.template.md) |
| 模块设计文档 | `<design_dir>/<module>.md` | `egm-draft` 自带的 `references/design_doc.md` |
| 评审索引 | `<req_dir>/sitemap.md`，所有模块草稿完成后生成 | — |
| 问题处理交接单 | `<req_dir>/handoff-r3.md` | [问题处理模板](assets/handoff.template.md) |
| EGM 草稿与评审产物 | `<req_dir>/archive/R3/draft/<module>/` 与 `review/<module>/` | — |

整体与模块设计跨需求共享维护；评审索引和问题记录按需求保存，共用问题确定归属并引用实际位置。

仅创建并保留必要的额外文件，一律存入 `<req_dir>/archive/R3/`。

## 调用 EGM Draft

先结合需求、验证路径、已有 `architecture.md` 及现有模块设计确定本次涉及的模块列表与文档名（`<design_dir>/<module>.md`）。再读取已安装的 `egm-draft` Skill 和[设计文档要求](references/design-guide.md)，在当前对话按模块逐份执行其流程，并用以下约定覆盖默认语言、路径、范围、确认门和结束行为（将路径替换为实际绝对路径）：

- `Context File`：`<requirements_path>`、`<req_dir>/feature-map/`（目录下全部文档）、已有 `<design_dir>/architecture.md`（如有）及相关模块设计
- `EGM artifact directory`：`<req_dir>/archive/R3/draft/<module>`
- **语言与文档范围**：用中文讨论和交付，仅编写文档。针对 `<req_id>`，按[设计文档要求](references/design-guide.md)和 `egm-draft` 自带的 `references/design_doc.md` 模板，在 `<design_dir>/<module>.md` 中直接迭代，不另建 `design_draft.md`；`architecture.md` 仅作上下文。确认豁免的极端边界写入 `Non-Goals` 或约束章节。
- **连续起草与确认门**：跳过 `egm-draft` 的常规阶段、逐节及目录确认门，按模块列表连续写完全部章节并落盘到 `<design_dir>/<module>.md`（前置简报未列备选方案时结合上下文直接补充）。仅在遇到未定案的关键架构取舍或与前置文档的实质矛盾时暂停确认。
- **外部与大型存量代码基线**：若设计依赖大型存量或外部宿主源码实现，草拟阶段将已核实的关键调用链、状态时序及精确文件路径/行号整理为简短代码基线摘录存入 `<req_dir>/archive/R3/`，供评审定点核查。
- **索引与结束**：全部涉及模块完成草稿后，按[设计文档要求](references/design-guide.md)在 `<req_dir>/sitemap.md` 生成或更新当前需求的评审索引；返回模块设计文档与 `sitemap.md` 链接，等待用户指示启动评审。

## 调用 EGM Review Loop

每次评审须收到用户明确指示后启动，启动后自动执行本次循环内的文档修订与复审。

根据选定需求读取 `<req_dir>/sitemap.md`，核对其中的模块设计文档及实际文件并去重，作为本次评审目标清单；共享模块文档仅聚焦本次需求相关变更。其他非目标文档仅作为参考，不纳入评审或自动修订。

读取已安装的 `egm-review-loop` Skill，在当前对话按其流程执行，以 [design-guide.md](references/design-guide.md)（重点按其中的评审标准）作为审查标准，并用以下约定覆盖默认语言、范围和结束行为（路径替换为实际绝对路径，每份文档独立使用报告目录）：

- `TargetFile`：`<当前模块设计文档的绝对路径>`
- `SemanticTarget`：`<本次需求涉及的章节或变更范围；全文均属本次需求或改动分散全篇时用 full file>`
- `Reviewers`：`[design_critic, structural, implementation_readiness]`
- `Standards`：`{design_critic: <design-guide.md 的绝对路径>, structural: <同一标准路径>, implementation_readiness: <同一标准路径>}`
- `GoldfishContext`：`<仅传入当前模块直接关联的 requirements_path、对应功能的验证路径文档、已有 architecture.md（如有）、有直接接口依赖的模块设计，以及最小必要源码或代码基线摘录；egm-draft 自带模板仅提供给 structural；有代码基线摘录时提示评审者优先定点核查、仅在怀疑遗漏或失真时扩展检索>`
- `EGM artifact directory`：`<req_dir>/archive/R3/review/<module>`
- **多模块并发与收敛**：用户指示启动后按轮次推进：每轮并发派发所有未收敛模块的活跃评审者（按各自 `TargetFile`、`GoldfishContext` 与报告目录独立执行；多模块优先每模块 1 个 `egm-synthesizer`，宿主不支持嵌套或模块较多时每批并发 3～4 个模块）；收齐本轮报告后，主对话先统一对齐跨模块契约，再逐份自动应用不改变需求、验收含义与已确认设计决定的修订，无需逐项、逐轮确认。各文档独立计轮次（默认最多 5 轮，用户指定上限时从其约定）与收敛状态，沿用插件的修订反复判定；已收敛模块移出后续并发列表。当文档其余章节已连续两轮无未决 Blocker/Major、仅剩局部章节修订时，后续轮次可将 `SemanticTarget` 收窄至受修订章节及关联接口契约。单个 Reviewer 连续两轮无未决 Blocker/Major 后在后续轮次暂停；待该文档其余 Reviewer 收敛后，仅当暂停期间发生了影响其审查维度的修改时（纯排版或链接调整不触发 `design_critic` 与 `implementation_readiness`），对改动范围补跑 1 轮终检（无新增未决 Blocker/Major 即通过）。
- **修订边界与跨模块回溯**：按模块逐份执行 `egm-resolve`，传入当前 `TargetFile`、重新读取文件后按 `SemanticTarget` 定位的 `LineRange`（改动分散多处时按范围分段或用 `full file`，仅修订本次需求相关内容）、当前范围的 `FindingsList` 及必要参考材料。修订仅限目标清单内对应模块的指定范围，非目标文档仅供参考；涉及其他模块的问题记录关联位置，若影响本轮其他目标模块（含已收敛模块），一并同步契约并将受影响范围重新加入下一轮并发评审（受每份文档轮次上限约束），否则留待后续处理。
- **待决与结束**：需要改变需求、验收含义或已确认设计决定的事项记为待决，由用户决定。验证路径需要澄清或修订时，按[问题处理规范](references/handoff.md)记入交接单的“R2 修订汇总”；不直接修改需求、验证路径、代码或测试。每份文档结束后记录实际轮次、停止原因、评审者完成状态及遗留问题；全部处理完后汇总结果并让用户确认。达到上限不等于评审通过。

## 维护整体设计

用户确认模块设计评审结束后，R3 根据已确定的模块设计和评审结论，按整体设计模板创建或更新 `architecture.md`。该文档由 R3 独立维护，不交给 `egm-draft` 生成或纳入评审。

## 沟通、交付与问题处理

向用户提问、确认架构取舍或汇报评审待决项时，默认用户不熟悉项目目录与代码细节：先用一两句直白语言说明涉及模块的功能职责与具体触发场景并附简短例子；多方案按行为表现、改动复杂度与风险对比说明。

完成整体设计维护后，链接整体与模块设计和评审结果，说明遗留事项。

与 R2 的问题往返及 R4/R5 返回的设计问题，按[问题处理规范](references/handoff.md)记录和处理。
