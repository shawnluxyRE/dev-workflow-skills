# {{module_name}} 模块设计

<!-- 跨需求维护同一模块文档；类图仅列核心类及关键接口、成员，时序图仅保留关键交互。图文须对应实际接口设计。 -->

- 关联需求：{{related_work_ids_and_requirement_references}}
- 修订：{{revision}}
- 整体设计：{{architecture_document_path}}
- 相关代码：{{module_and_interface_paths}}
- 关联模块：{{related_module_documents}}

## 模块职责与范围

{{responsibilities_and_boundaries}}

## 类与对象简介

<!-- 覆盖类图与时序图中的类和对象，每项用一句话说明职责；对象别名注明对应类或角色，同一元素不重复介绍。 -->

| 图中名称 | 简介 |
| --- | --- |
| {{class_name_or_object_alias}} | {{brief_responsibility_and_corresponding_class_or_role}} |

## 简化类图

```mermaid
{{core_class_diagram}}
```

## 关键交互时序图

```mermaid
{{key_interaction_sequence_diagram}}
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
