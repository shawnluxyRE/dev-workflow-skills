# {{module_name}} 模块设计

<!-- 跨需求维护同一模块文档；按模块需要组织内容，架构图/类图与文字说明须对应实际接口设计。 -->

- 关联需求：{{related_work_ids_and_requirement_references}}
- 修订：{{revision}}
- 相关代码：{{module_and_interface_paths}}
- 关联模块：{{related_module_documents}}

## 模块职责与范围

{{responsibilities_and_boundaries}}

## 架构图 / 类图

```mermaid
{{architecture_or_class_diagram}}
```

## 设计说明

{{structure_collaboration_data_flow_key_choices_and_rationale}}

## 接口与验证依据

| 接口或符号 | 代码与注释位置 | 关联验收与黑盒用例 |
| --- | --- | --- |
| {{interface_name}} | {{code_and_contract_reference}} | {{acceptance_and_test_references}} |

{{test_entrypoints_coverage_isolated_dependencies_and_integration_gaps}}

## 待决事项

<!-- 记录仍未解决的问题及影响；无内容时省略本节。 -->

{{open_questions_and_affected_scope}}

## 修订说明

<!-- 修改既有设计或处理修订请求时保留，无则省略本节。 -->

{{changes_and_related_revision_requests}}
