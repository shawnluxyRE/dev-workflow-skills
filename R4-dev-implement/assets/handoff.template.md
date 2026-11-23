# {{work_id}} / {{req_id}} R4 交接

<!-- 覆盖更新当前状态，不逐轮叠加报告；已关闭、撤回或被替代的记录压缩到历史表格。其余栏目可用短文、列表或表格。 -->

- stage：R4
- result：{{draft_ready_needs_input_needs_design_or_blocked}}
- work_dir：{{work_dir}}
- req_dir：{{req_dir}}
- 需求依据：{{requirements_path_and_related_ids}}
- 验证路径：{{feature_map_directory_and_path_ids}}
- 设计依据：{{architecture_and_module_design_paths}}
- next_role：{{next_role}}

## 产物

{{task_statuses_code_test_paths_versions_and_changes}}

## 验证证据

<!-- 包含路径覆盖关系及路径、集成/回归、属性测试结果；属性测试失败时记录缩减后的反例与复现方式。 -->

{{path_coverage_commands_actual_results_referenced_evidence_and_unverified_items}}

## 本轮决策

<!-- 有新增决策、重要取舍或修订处理结论时保留，无则省略本节。 -->

{{implementation_choices_and_confirmed_adjustments}}

## R5 返修汇总

<!-- 仅列当前待处理或待 R5 复验的返修，无则省略本节。 -->

### {{review_issue_id}} {{review_issue_title}}

- 问题依据：{{R5_handoff_reference}}
- 处理与验证：{{fix_or_response_summary_and_validation}}
- R5 复验与状态：{{retest_results_or_followup_and_status}}

## R3 修订汇总

<!-- 仅列需 R3 澄清或修订、尚未解决的设计问题，无则省略本节。 -->

### {{design_issue_id}} {{design_issue_title}}

- 关联需求、任务与设计：{{requirement_ids_task_ids_and_design_references}}
- 问题与依据：{{design_issue_evidence_and_impact}}
- 修订请求：{{requested_design_change}}
- 回复与后续：{{response_followup_and_status}}

## R2 修订汇总

<!-- 仅列需 R2 澄清或修订、尚未解决的验证路径问题，无则省略本节。 -->

### {{issue_id}} {{issue_title}}

- 关联需求、任务与路径：{{requirement_ids_task_ids_and_verification_path_references}}
- 问题与依据：{{problem_evidence_and_impact}}
- 修订请求：{{requested_path_clarification_or_revision}}
- 回复与后续：{{response_followup_and_status}}

## 待决事项

<!-- 记录交接时仍未解决的问题及影响；修订汇总中已有的问题不重复记录，无内容时省略本节。 -->

{{other_open_questions_affected_scope_and_resume_conditions}}

## 历史摘要

<!-- 固定使用表格，每个原编号保留一行，“问题简述”和“处理与验证摘要”各不超过 100 字；删除旧轮次标题和逐项过程，新问题不得复用历史编号。无历史内容时省略本节。 -->

| 原编号 | 问题简述 | 最终状态 | 处理与验证摘要 |
| --- | --- | --- | --- |
| {{original_issue_id}} | {{issue_summary}} | {{closed_withdrawn_or_superseded}} | {{resolution_and_verification_summary}} |

## 下一步

{{recipient_next_action_required_inputs_and_expected_output}}
