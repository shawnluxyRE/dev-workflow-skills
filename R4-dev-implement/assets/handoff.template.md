# {{work_id}} / {{req_id}} R4 交接

<!-- 覆盖更新当前状态，不逐轮叠加报告；已关闭、撤回或被替代的记录压缩到历史表格。其余栏目可用短文、列表或表格。 -->

- stage：R4
- result：{{draft_ready_needs_input_needs_design_or_blocked}}
- work_dir：{{work_dir}}
- req_dir：{{req_dir}}
- 需求依据：{{requirements_path_and_related_ids}}
- 计划依据：{{plan_path_and_revision}}
- next_role：{{next_role}}

## 产物

{{task_statuses_code_test_paths_versions_and_changes}}

## 验证证据

{{checks_commands_actual_results_referenced_evidence_and_unverified_items}}

## 本轮决策

<!-- 有新增决策、重要取舍或修订处理结论时保留，无则省略本节。 -->

{{implementation_choices_and_confirmed_adjustments}}

## R5 返修汇总

<!-- 仅列当前待处理或待 R5 确认的返修，无则省略本节。 -->

### {{review_issue_id}} {{review_issue_title}}

- 问题依据：{{R5_handoff_reference}}
- 处理与验证：{{fix_or_response_summary_and_validation}}
- R5 复验与状态：{{retest_confirmation_or_followup_and_status}}

## R3 修订汇总

<!-- 仅列当前未解决或待确认的问题，无则省略本节。 -->

### {{plan_issue_id}} {{plan_issue_title}}

- 关联任务与计划依据：{{task_ids_and_plan_references}}
- 问题与依据：{{plan_issue_evidence_and_impact}}
- 调整请求：{{requested_plan_change}}
- R3 回复与 R4 反馈：{{response_followup_or_confirmation_and_status}}

## R2 修订汇总

<!-- 仅列当前未解决或待确认的问题，无则省略本节。区分待处理问题与已自行修正、待确认的测试错误。 -->

### {{issue_id}} {{issue_title}}

- 关联任务与产物：{{task_ids_and_artifact_paths}}
- 问题与依据：{{problem_evidence_and_impact}}
- 处理与请求：{{requested_change_or_applied_test_fix_and_validation}}
- R2 回复与 R4 确认：{{response_confirmation_and_status}}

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
