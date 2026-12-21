# Changelog

## 35.1.37 (2026-12-15)

### Query Builder

The Query Builder component lets users create and edit structured queries through a rule editor. It supports typed fields, recursive rule groups, customizable rendering, and conversion between rule trees, SQL, and MongoDB query formats.

  **Key features**

  - **Controlled and Uncontrolled State:** Manage the rule tree with `rule` and `onChange`, or initialize it with `defaultRule`.
  - **Typed Fields and Operators:** Configure flat or hierarchical columns with type-specific operators and value editors.
  - **Nested Groups and Conditions:** Combine rules with AND/OR conditions, nest groups, and optionally enable NOT conditions and per-rule connectors.
  - **Data Binding:** Define columns directly or infer fields from a local data source or Syncfusion `DataManager`.
  - **Validation:** Validate required fields and numeric bounds, inspect validation errors, and retrieve valid rules.
  - **SQL and MongoDB Conversion:** Convert rules to SQL, positional or named-parameter SQL, and MongoDB query JSON; import supported SQL and MongoDB queries.
  - **Templates:** Customize a column's value editor with `template`, or replace its entire rule row with `ruleTemplate`. Renderer callbacks receive the rule and column context plus change handlers, so custom controls stay connected to Query Builder state.
  - **Layout:** Choose `Horizontal` or `Vertical` with `displayMode` to arrange each rule's field, operator, and value controls across a row or stacked vertically.
  - **Summary View:** Enable `summaryView` to show the current rule tree as SQL, with a built-in toggle that lets users switch between the query editor and its SQL summary.
  - **Drag and Drop:** Enable `draggable` so users can reorder rules and groups directly in the query tree, with `onDragStart` and `onDragStop` callbacks for responding to drag interactions.
