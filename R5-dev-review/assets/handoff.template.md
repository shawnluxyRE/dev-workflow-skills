# {{work_id}} / {{req_id}} R5 验收交接

<!-- 覆盖更新当前状态，不逐轮叠加报告；已关闭、撤回或被替代的记录压缩到历史表格。其余栏目可用短文、列表或表格。 -->

- stage：R5
- result：{{draft_needs_fix_needs_input_blocked_or_passed}}
- work_dir：{{work_dir}}
- req_dir：{{req_dir}}
- 需求依据：{{requirements_path_and_related_ids}}
- 验收依据：{{requirements_plan_design_and_R4_handoff_references}}
- 审查对象：{{baseline_reviewed_scope_and_code_version_or_snapshot}}
- next_role：{{next_role}}

## 产物

{{added_test_paths_and_other_evidence_artifacts}}

## 验证证据

{{acceptance_coverage_commands_actual_results_referenced_evidence_and_unverified_items}}

## 本轮决策

{{acceptance_conclusion_reasons_and_remaining_limitations}}

## R4 修订汇总

<!-- 仅列当前未解决或待确认的问题，无则省略本节。 -->

### {{issue_id}} {{issue_title}}

- 关联需求、验收或任务：{{requirement_acceptance_and_task_references}}
- 涉及位置与影响：{{code_test_locations_and_impact}}
- 预期与实际行为：{{expected_and_actual_behavior}}
- 复现或验证依据：{{reproduction_steps_commands_and_evidence}}
- 处理请求：{{requested_action_or_clarification}}
- R4 回复与 R5 复验：{{response_retest_confirmation_or_followup_and_status}}

## R2 修订汇总

<!-- 仅列需要 R2 澄清或修订、仍未解决或待确认的问题，无则省略本节。 -->

### {{issue_id}} {{issue_title}}

- 依据与验收影响：{{requirement_design_or_test_reference_and_impact}}
- 澄清或修订请求：{{question_or_requested_revision}}
- 处理结论与状态：{{resolution_and_status}}

## 待决事项

<!-- 记录交接时仍未解决的问题及影响；修订汇总中已有的问题不重复记录，无内容时省略本节。 -->

{{other_open_questions_verification_limits_and_required_input}}

## 历史摘要

<!-- 固定使用表格，每个原编号保留一行，“问题简述”和“处理与验证摘要”各不超过 100 字；删除旧轮次标题和逐项过程，新问题不得复用历史编号。无历史内容时省略本节。 -->

| 原编号 | 问题简述 | 最终状态 | 处理与验证摘要 |
| --- | --- | --- | --- |
| {{original_issue_id}} | {{issue_summary}} | {{closed_withdrawn_or_superseded}} | {{resolution_and_verification_summary}} |

## 下一步

{{recipient_next_action_required_inputs_and_expected_output}}
