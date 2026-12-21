# Changelog

## 35.1.37 (2026-12-04)

### Data Grid

**Features**

- **Hierarchical Group Selection:** Adds `selectionSettings.groupSelects` (`Self`, `Descendants`, `FilteredDescendants`) so a group caption checkbox selects, clears, and reflects the state of its descendant records in a grouped Grid with a checkbox column. The header checkbox, `selectRow`/`selectRows` on caption indexes, filtering, paging with `persistSelection`, virtualization, and remote data are supported; caption rows never appear in selected records or indexes. View [Hierarchical Group Selection](#) demo.
- **CSV Export:** Adds CSV data export to the Grid toolbar and content-row context menu, with an opt-in `useGridCsvExport` hook. View [CSV Export](https://react.syncfusion.com/react-ui/data-grid/csv-export) demo.
- **Advanced Filtering:** Adds a visual rule builder for nested AND/OR filter groups that can be combined with existing column filters. View [Advanced Filtering](https://react.syncfusion.com/react-ui/data-grid/filtering/advanced-filtering) demo.
- **Immediate Search:** Adds opt-in toolbar search that submits after the user stops typing, with a configurable delay through `searchSettings.immediateModeDelay`. Users can still submit immediately or clear a pending search. View [Immediate Search](https://react.syncfusion.com/react-ui/data-grid/searching/?theme=material#immediate-search) demo.
- **Date Search:** Supports searching date, date-only, and datetime columns using their configured parser, format, and locale. Local search uses the formatted column value when available; remote search uses standard typed filters and supports mixed text and date queries without custom date metadata. View [Date Search](https://react.syncfusion.com/react-ui/data-grid/searching/?theme=material#search-records-by-date) demo.
- **Date Range Filtering:** Adds DateRangePicker-based filtering for date and date-only columns in Excel, Menu, and FilterBar. Supports presets, inclusive open-ended ranges, the `Between` operator, and local, remote DataManager, and custom-bound data. FilterBar also renders a DateTimePicker for single-value `datetime` filtering. View [Date Range Filtering](#) demo.
- **Mobile Adaptive Grid and Dialogues:** Supports adaptive vertical row rendering that stacks each record with its field labels and values, plus responsive full-screen dialogues for Filter, Sort, Column Chooser, Add/Edit, and Column Menu on narrow grids. Dialogues use a theme-styled backdrop and touch-friendly targets. The Filter dialogue uses the configured filter UI, including Excel, CheckBox, Menu, and custom operators. The Add/Edit dialogue honours `editSettings.popupSettings`, including its header, `className`, and footer. View [Mobile Adaptive Grid and Dialogues](#) demo.
- **TreeGrid Row Drag and Drop:** Supports hierarchy-aware movement of complete subtrees with `Above`, `Below`, and `Child` drop positions. Preserves hierarchy and expansion state, supports multi-row and cross-TreeGrid moves, and keeps existing Grid row drag-and-drop behaviour unchanged. View [TreeGrid Row Drag and Drop](#) demo.
- **TreeGrid Context Menu and Clipboard:** Maintains row selection in TreeGrid and Grid with sorting enabled when the consumer's `onContextMenuClick` handler triggers a Host re-render. Selection follows stable row identity after view updates, while no-op view updates preserve the existing selection. Cut, Copy, and Paste operate on hierarchical rows: Copy serializes the right-clicked row as TSV, Cut removes the row only after copying succeeds, and Paste creates a record under the focused row's parent. Flat Grid cell-based commands and keyboard handlers remain unchanged. View [Context Menu](#) demo.
- **Custom Data Binding with SSR Cache:** Provides in-memory caching of paged data responses for custom data binding via `pageSettings.enableCache`, caching page records and total count to avoid redundant `onDataRequest` calls during pagination. View [Custom Data Binding with SSR Cache](https://react.syncfusion.com/react-ui/data-grid/data-binding/ssr-custom-binding/?theme=material#custom-binding-with-caching) demo.
- **Cell Text Selection:** Enables selecting and copying text content directly from grid cells without interfering with standard row or cell selection. View [Cell Text Selection](https://react.syncfusion.com/react-ui/data-grid/cell/cell-text-selection) demo.
- **Find and Highlight in Grid:** Added Find (Ctrl+F) toolbar and API support with in-grid text matching, visual highlighting, and navigation across visible columns and detail rows. View [Find and Highlight](https://react.syncfusion.com/react-ui/data-grid/find-and-highlight) demo. The public API includes `findSettings`, `find`, `findNext`, `findPrevious`, `findGoTo`, `findClearActive`, `findGetTotalMatches`, and `findGetActiveMatch`; `caseSensitive` defaults to `false`. Row-filter Search remains unchanged.
- **Full Row Width:** Supports full-width row rendering across the entire grid width using custom templates via `fullWidthRow`. View [Full Width Rows](https://react.syncfusion.com/react-ui/data-grid/row/full-width-rows) demo.
- **Highlighting Data Change:** Dynamically highlights modified cell values with configurable background and text transitions on data source updates. View [Highlighting Data Changes](https://react.syncfusion.com/react-ui/data-grid/cell/highlighting-changes) demo.
- **Status Bar:** Provides an opt-in summary panel displaying row counts, filtered counts, selection summaries, and cell aggregate statistics with customizable templates and positioning. View [Status Bar](https://react.syncfusion.com/react-ui/data-grid/status-bar) demo. Configuration supports total and filtered row counts, combined counts, selected row counts, selected-cell aggregates (Sum, Average, Count, Min, Max), panel order and placement, unique panel keys, typed `statusPanelParams`, ref-forwarding React templates, and `Grid.getStatusPanel(key)`.
- **Tree Grid Normal/Inline Row Editing Improvement:** Enhanced inline row editing in Tree Grid with support for row positioning (`Above`, `Below`, `Child`) and hierarchical CRUD data operations. View [Tree Data Editing](https://react.syncfusion.com/react-ui/data-grid/tree-data/editing) demo.
- **Stacked Header Column Chooser:** Enables managing the visibility of parent and child columns in stacked header layouts through a hierarchical column chooser interface, providing improved control over multi-level column structures. View [Column Chooser](https://react.syncfusion.com/react-ui/data-grid/columns/configuration/?theme=material#multilevel-headers) demo.
- **#I889180 - Ellipsis Tooltip Customization:** Enables customization of tooltips displayed for cells with `clipMode: 'EllipsisWithTooltip'` using `clipModeSettings.tooltipProps` for greater control over tooltip appearance and behaviour.
- **TreeGrid toolbar `'Indent'` and `'Outdent'`** — New built-in `ToolbarItems` values for TreeGrid. Indent makes the single selected row a child of the previous visible row (last child, destination expanded); Outdent moves it one level up, directly after its former parent (to the root with a `null` `treeDataParentIdField` in self-referential mode). The row's subtree moves with it and selection and expansion are preserved. Works with both `treeDataChildrenField` and `treeDataIdMapping`/`treeDataParentIdField` data; not recorded in Undo/Redo and does not raise CRUD edit events, consistent with tree row drag and drop.

**Bug Fixes**

- Removed body-appended hidden measurement tables for `EllipsisWithTooltip`, preserving ellipsis and full-text tooltip behaviour.
- Fixed dynamic `clipMode` updates leaving a stale `sf-clip` or `sf-ellipsistooltip` class on cells. Each cell now keeps only the class for the active clip mode when `clipMode` changes between `Clip`, `Ellipsis`, and `EllipsisWithTooltip`.

## 35.2.12 (2026-11-18)

### Data Grid

**Bug Fixes**

- **#I887657** - Added support for customizing the tree indentation through the `ThemeDefaults` property. The new `ThemeDefaults[theme].treeGridLevelIndent` property holds the indentation in pixels applied at each hierarchy level of the Tree Grid. It defaults to `20`, so the rendered appearance remains unchanged unless the value is customized.
- **#I887168** - Fixed hidden measurement elements accumulating in the DOM during initial Grid rendering with `clipMode: 'EllipsisWithTooltip'` under React StrictMode. The measurement elements are now reused and cleaned up correctly.
- **#I886970** - Resolved an issue where the Tree Grid rendered every row twice after the data source was replaced.

## 35.1.46 (2026-11-12)

### Data Grid

**Bug Fixes**

- **#I887338** - Resolved issues with programmatic filter clearing leaving stale filter-bar values, `clearFilter` with an empty array and without arguments not clearing all filters, React StrictMode inconsistencies, and header or aggregate cell clicks incorrectly exposing row data.
- **#I886968** - Resolved an issue where collapsing a tree-grid node could hide a following shallower sibling row.

## 35.1.43 (2026-11-04)

### Data Grid

**Bug Fixes**

- **#F198640** - Resolved an issue where the Popup Edit dialog could not be closed when the Grid was bound to an empty data source.

## 35.1.39 (2026-10-08)

### Data Grid

**Bug Fixes**

- **#I878266** - Resolved an issue where the Excel Filter `Blanks` option did not return matching records when using the `ODataV4Adaptor`.

## 35.1.37 (2026-09-29)

### Data Grid

**Features**
 
- Added column resizing, reordering, and pinning: Flexible layout control with dynamic column adjustments. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/columns/column-resizing).
- Introduced row ordering and pinning: Organize rows with intuitive drag‑drop ordering and pinning. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/row/row-drag-and-drop).
- Enabled batch editing with undo/redo: Simplified bulk data entry with reversible actions. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/editing/batch-editing).
- Added formula cell support: Perform calculations directly in grid cells. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/formulas/overview).
- Introduced Tree Grid and Pivot Table views: Hierarchical and analytical views integrated with Data Grid. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/tree-data/overview).
- Provided `async` data operations: Improved responsiveness with asynchronous data handling.
- Delivered multi exporting: Export data in Excel, PDF, and CSV formats. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/excel-export/#export-multiple-grids).
- Added filter menu support: Enhanced filtering with menu‑based options. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/filtering/menu-filter).
- Provided sidebar tools: Manage columns, filters, and editing tools via sidebar. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/tool-panel/overview).
- Delivered clipboard and autofill: Copy/paste grid content and autofill for faster workflows. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/clipboard).
- Enhanced bundle optimization: Reduced package size with module‑wise feature loading. Explore the demo [here](https://react.syncfusion.com/react-ui/data-grid/getting-started/#registering-feature-modules).
 
| Module              | Feature                 |
|---------------------|-------------------------|
| `PagerModule`         | Paging                  |
| `FilterModule`        | Filtering               |
| `GroupModule`         | Grouping                |
| `AggregateModule`     | Aggregates              |
| `ToolbarModule`       | Toolbar                 |
| `ContextMenuModule`   | Context Menu            |
| `ClipboardModule`     | Clipboard               |
| `SearchModule`        | Searching               |
| `ColumnChooserModule` | Column Chooser          |
| `EditModule`          | Editing                 |
| `CommandColumnModule` | Command Column Editing  |
| `AutoFillModule`      | AutoFill                |
| `ReorderModule`       | Column & Row Reordering |
| `ResizeModule`        | Column Resizing         |
| `DetailGridModule`    | Master‑Detail View      |
| `PinningModule`       | Row & Column Pinning    |

## 34.2.2 (2026-08-05)

### Data Grid

**Features**

- **Excel Export:** Enables exporting Grid data to Excel format while preserving row and column structure for efficient data sharing and analysis. Supports Blob-based export operations and grouped records with outline layouts for enhanced export flexibility. View [Excel Export](https://react.syncfusion.com/react-ui/data-grid/excel-export) demo.
- **PDF Export Enhancements:** Enables exporting grouped Grid data to PDF format and supports Blob-based export operations for greater flexibility in PDF generation workflows. View [PDF Export Blob](https://react.syncfusion.com/react-ui/data-grid/pdf-export#export-grid-as-blob) demo.

**Breaking Changes**

- Enhanced PDF export header and footer customization support. The `headerText` and `footerText` PDF export properties have been deprecated and replaced by the new customization options.

## 34.1.31 (2026-07-14)

### Data Grid

**Bug Fixes**

- **#I854402** - Resolved an issue where sorting was not performed when clicking column headers while `selectionSettings.checkboxOnly` was enabled.
- **#I854799** - Resolved an issue where clearing Excel and Checkbox filters resulted in incomplete data being displayed when using Infinite Scrolling.

## 34.1.30 (2026-07-09)

### Data Grid

**Bug Fixes**

- Fixed header icon misalignment during sorting by reserving dedicated space, ensuring consistent placement in both LTR and RTL layouts.

## 34.1.29 (2026-07-06)

### Data Grid

**Features**
- **Infinite Scrolling:** Enables seamless data loading when the total record count is unknown by dynamically fetching additional data during scroll actions, without relying on pagination. This ensures a smooth and continuous scrolling experience for large datasets. View [Infinite Scrolling](https://react.syncfusion.com/react-ui/data-grid/scrolling/infinite-scroll/) demo.
- **Cell Selection:** Enables selection of individual cells within the Grid for granular data interaction. Supports single and multiple cell selection modes and integrates seamlessly with existing selection functionalities. View [Cell Selection](https://react.syncfusion.com/react-ui/data-grid/selection/cell-selection/) demo.
- **Column Chooser:** Provides an interactive interface to show or hide Grid columns dynamically, enabling users to customize the visible columns based on their preferences without affecting the underlying data. View [Column Chooser](https://react.syncfusion.com/react-ui/data-grid/columns/column-chooser/) demo.
- **PDF Export:** Enables exporting Grid data to PDF format while preserving layout, styling, and column structure for consistent document generation. View [PDF Export](https://react.syncfusion.com/react-ui/data-grid/pdf-export) demo.
- **Print:** Supports direct printing of Grid content with maintained formatting and structure for improved readability in printed output. View [Print](https://react.syncfusion.com/react-ui/data-grid/print) demo.
- **Grouping:** Allows organizing data into hierarchical groups based on column values for enhanced data visualization and analysis. View [Grouping](https://react.syncfusion.com/react-ui/data-grid/grouping/configuration) demo.
- **Conditional Selection:** Enables dynamic row selection based on custom conditions, providing greater control over user interaction. View [Conditional Selection](https://react.syncfusion.com/react-ui/data-grid/selection/conditional-selection) demo.
- **Master-Detail:** Supports hierarchical data representation by displaying related records within expandable detail rows. View [Master-Detail](https://react.syncfusion.com/react-ui/data-grid/master-detail/detail-grid) demo.
- **Cell Editing:** Enables in-place editing of individual cells for efficient and seamless data modification within the Grid. View [Cell Editing](https://react.syncfusion.com/react-ui/data-grid/editing/cell-editing) demo.
- **Immediate Filtering:** Provides real-time filtering in both Excel and Checkbox modes by applying filter conditions instantly. View [Excel Immediate Mode](https://react.syncfusion.com/react-ui/data-grid/filtering/excel-mode/?theme=material#excel-filter-with-immediate-mode) and [Checkbox Immediate Mode](https://react.syncfusion.com/react-ui/data-grid/filtering/checkbox-filtering/?theme=material#checkbox-filter-with-immediate-mode) demos.
- **Row and Column Spanning:** Supports merging of adjacent cells across rows and columns to enable advanced layout customization and improved data presentation. View [Row Spanning](https://react.syncfusion.com/react-ui/data-grid/row/row-spanning) and [Column Spanning](https://react.syncfusion.com/react-ui/data-grid/columns/column-spanning) demos.
- **Context Menu:** Provides a customizable right-click menu with built-in and custom actions to enhance user interaction within the Grid. View [Context Menu](https://react.syncfusion.com/react-ui/data-grid/context-menu) demo.

**Bug Fixes**

- **I1007744**: Resolved a React state update warning in `Next.js` during Grid component initialization by aligning state management with React life-cycle best practices.
- Resolved a script error occurring during initial rendering when `virtualizationSettings.scrollMode` is set to `ScrollMode.Virtual` by adding a safeguard to handle undefined `scrollModule` in the row generation logic
- Resolved an issue where Excel and Checkbox filtering failed with `UrlAdaptor` remote data binding due to unsupported `notEqual` operator casing that caused an HTTP 405 ("Method Not Allowed") error by updating the request to use the server-compatible `notequal` format ensuring consistent filter execution

## 33.1.44 (2026-03-16)

### Data Grid

**Features**

- **DOM `Virtualization` & Virtual Scrolling:** Enables efficient rendering of large datasets with improved performance and responsiveness. View [DOM `virtualization` configuration](https://react.syncfusion.com/react-ui/data-grid/scrolling/configuration/#dom-virtualization) & [Virtual Scrolling](https://react.syncfusion.com/react-ui/data-grid/scrolling/virtual-scroll/) demo.
- **Excel Mode & CheckBox Filtering:** Provides advanced filtering options with intuitive, checkbox-based selection. Try [Excel mode filtering](https://react.syncfusion.com/react-ui/data-grid/filtering/excel-mode/) & [CheckBox mode Filtering](https://react.syncfusion.com/react-ui/data-grid/filtering/checkbox-filtering/) demo.
- **Enhanced CheckBox Selection:** Supports multi-row selection, allowing users to select multiple rows efficiently using checkboxes. Try [CheckBox Selection](https://react.syncfusion.com/react-ui/data-grid/selection/checkbox-selection/) demo.

## 32.1.19 (2025-12-16)

### Data Grid

**Features**

- Added Command column line editing support, enabling CRUD actions directly through action buttons in the grid.
- Introduced `Popup` editing and customizable `Popup` template editing, allowing CRUD operations within internal or external forms.
- Enabled filter bar operator `popup` support, letting users select and apply different operators based on their needs.
- Added Checkbox selection, making it possible to select multiple rows efficiently using checkboxes.

## 31.1.17 (2025-09-05)

### Data Grid

The Syncfusion® React `Data Grid component` is a fast and feature-rich UI component built specifically for React. It enables high-performance data display in tabular formats and integrates smoothly into React applications. Supporting both local and remote data sources, it efficiently manages complex data operations while maintaining responsiveness and flexibility.

**Key features**

- **Editing** : Perform inline CRUD operations (add, edit, and delete) using toolbar actions, built-in methods, or keyboard shortcuts for a seamless editing experience.

- **Paging** : Efficiently handle large datasets with built-in pagination. Supports both client-side and server-side paging strategies to optimize performance.

- **Filtering** : Includes a filter bar with customizable UI for selected columns. Features numeric input fields for number columns, date pickers for date columns, and text boxes that support both string and numeric expressions.

- **Sorting** : Sort data by clicking column headers, with support for multi-column sorting.

- **Searching** : Quickly search data using a toolbar-integrated search box.

- **Toolbar** : Customizable toolbar with built-in actions such as Add, Edit, Delete, and Search.

- **Customization** : Supports custom styling, icons, images, and component injection within content and header cells to enhance flexibility and visual presentation.

- **Accessibility and Keyboard** : Fully compliant with WCAG 2.1 standards, offering robust screen reader and keyboard navigation support.

- **Globalization** : Automatically adapts dates, numbers, and text formats for global audiences.
