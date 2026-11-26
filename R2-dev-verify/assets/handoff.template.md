# {{work_id}} / {{req_id}} R2 问题处理

<!-- 收到问题时创建，覆盖更新当前状态，不逐轮叠加报告；已关闭、撤回或被替代的记录压缩到历史表格。 -->

- stage：R2
- result：{{draft_ready_needs_input_or_blocked}}
- work_dir：{{work_dir}}
- req_dir：{{req_dir}}
- next_role：{{requesting_role}}

## 问题与处理

<!-- 仅列当前待处理或待回复的问题，无则省略本节。 -->

### {{source_role}} / {{issue_id}} {{issue_title}}

- 关联需求与路径：{{requirement_acceptance_and_path_references}}
- 问题与依据：{{problem_basis_and_impact}}
- 处理结论：{{resolution_and_rationale}}
- 修改与复审：{{changed_document_paths_review_reports_and_results}}

## 待决事项

<!-- 记录问题条目之外的待决事项及影响；无则省略本节。 -->

{{open_questions_affected_scope_and_resume_conditions}}

## 历史摘要

<!-- 固定使用表格，每个来源角色和原编号保留一行，“问题简述”和“处理与验证摘要”各不超过 100 字；删除旧轮次标题和逐项过程，新问题不得复用同一来源角色的历史编号。无历史内容时省略本节。 -->

| 来源角色 / 原编号 | 问题简述 | 最终状态 | 处理与验证摘要 |
| --- | --- | --- | --- |
| {{source_role}} / {{original_issue_id}} | {{issue_summary}} | {{closed_withdrawn_or_superseded}} | {{resolution_and_verification_summary}} |

## 下一步

{{recipient_and_requested_followup}}
