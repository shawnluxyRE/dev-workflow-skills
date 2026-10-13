# {{work_id}} 需求说明

<!-- 记录全部拆解需求，未选入当前开发范围的需求也保留完整说明；按需裁剪章节，多轮讨论更新当前文档。 -->

- 项目：{{project_root}}
- 工作目录：{{work_dir}}
- 修订与分析状态：{{revision_and_analysis_status}}

## 目标与背景

{{original_request_goals_and_overall_boundaries}}

## 项目材料与共同约束

{{project_context_sources_and_shared_constraints}}

## 需求总览

| 需求编号 | 名称 | 业务依赖 | 分析状态 |
| --- | --- | --- | --- |
| REQ-001 | {{requirement_title}} | {{requirement_dependencies}} | {{clarified_or_open_questions}} |

## 需求说明

<!-- 每个拆解后的需求重复以下结构；编号与总览对应，后续选择和修订沿用编号。 -->

### REQ-001 {{requirement_title}}

**需求说明与预期行为**

{{user_scenarios_expected_behavior_and_business_rules}}

**边界与约束**

{{scope_inputs_outputs_exceptions_and_constraints}}

**验收标准**

| 编号 | 可观察的验收条件 |
| --- | --- |
| AC-001 | {{observable_acceptance}} |

## 待决事项

<!-- 记录仍未解决的问题及影响；无内容时省略本节。 -->

{{open_questions_related_requirement_ids_and_impact}}

## 修订记录

<!-- 有修订记录时保留，无则省略本节。 -->

{{changes_and_affected_requirement_ids}}
