# Syncfusion React Data Grid Component

The **Syncfusion React Data Grid** is a high-performance, feature-rich component designed for building scalable, responsive, and data-intensive web applications. Engineered to meet the requirements of enterprise-grade solutions, it provides a robust architecture that supports dynamic data handling, seamless integration with modern react frameworks, and a highly customizable interface.

Ideal for react applications requiring structured data presentation, real-time interaction, and flexible configuration, the grid supports essential functionalities such as sorting, filtering, paging, and editing. Extensibility is achieved through custom templates and a comprehensive API surface, enabling integration with complex business logic and external systems.

**Key Features**

- **[Sorting](https://react.syncfusion.com/react-ui/data-grid/sorting):**
  Enables column-based sorting with support for single and multi-column configurations. Sorting operations are optimized for performance and consistency, allowing structured data to be organized efficiently across large datasets.

- **[Filtering](https://react.syncfusion.com/react-ui/data-grid/filtering/configuration):**
  Provides a built-in filter bar with customizable filter types per column. Supports text, number, date, and dropdown filters, enabling precise data segmentation and contextual filtering based on business logic.

- **[Editing](https://react.syncfusion.com/react-ui/data-grid/editing/configuration):**
  Facilitates inline CRUD operations including add, edit, and delete actions. Editing is integrated with toolbar controls and supports validation, making it suitable for transactional data entry and real-time updates.

- **[Toolbar](https://react.syncfusion.com/react-ui/data-grid/editing/configuration#adding-a-toolbar-for-editing):**
  Offers a configurable toolbar with built-in actions such as Add, Edit, Delete, and Search. Toolbar elements can be extended or replaced with custom components to align with specific operational workflows.

- **[Searching](https://react.syncfusion.com/react-ui/data-grid/searching):**
  Includes a responsive search box within the toolbar for quick data lookup. Supports keyword-based filtering across multiple columns, improving accessibility to relevant records in large datasets.

- **[Find (Ctrl+F)](https://react.syncfusion.com/react-ui/data-grid/find):**
  Adds a distinct in-grid text-locator (separate from row-filter Search) with a toolbar input, match highlighting, current/total status, and Next / Previous / clear controls. Public surface: `findSettings` (`caseSensitive`, `currentPageOnly`, `searchDetail`), `find`, `findNext`, `findPrevious`, `findGoTo`, `findClearActive`, `findGetTotalMatches`, `findGetActiveMatch`. `caseSensitive` defaults to `false`. Direct React text and loaded nested Grid values in expanded detail templates are included automatically when `searchDetail` is enabled; text emitted by an opaque component joins Find only when rendered through `<FindDetailText>{text}</FindDetailText>`. Row-filter Search and its API remain unchanged.

- **[Paging](https://react.syncfusion.com/react-ui/data-grid/paging):**
  Manages large volumes of data using built-in pagination. Supports both client-side and server-side paging strategies to ensure scalable performance and efficient data navigation in distributed environments.

- **[Grouping](https://react.syncfusion.com/react-ui/data-grid/grouping/configuration):** Organizes data into hierarchical groups for better analysis.

- **[Stacked Headers](https://react.syncfusion.com/react-ui/data-grid/columns/configuration#stacked-headers):** Organizes related columns under multiple header levels for clearer data presentation.

- **[Clipboard & Autofill](https://react.syncfusion.com/react-ui/data-grid/clipboard):** Copy and paste cell or row selections, and autofill values to speed up data entry.

- **[Row & Column Spanning](https://react.syncfusion.com/react-ui/data-grid/row/row-spanning):** Supports merging cells across rows and columns for advanced layouts.

- **[Master-Detail & Nested Grids](https://react.syncfusion.com/react-ui/data-grid/master-detail/detail-grid):** Displays related records in expandable detail rows with nested grids.

- **[DOM Virtualization & Virtual Scrolling](https://react.syncfusion.com/react-ui/data-grid/scrolling/virtual-scroll/):**
  Enables efficient rendering of large datasets with improved performance and responsiveness through intelligent DOM virtualization and virtual scrolling techniques.

- **[Infinite Scrolling](https://react.syncfusion.com/react-ui/data-grid/scrolling/infinite-scroll/):**
  Enables continuous data loading during scroll actions without pagination. Designed for scenarios where the total record count is unknown, it dynamically retrieves additional data from the server data source as the user scrolls, ensuring a seamless and uninterrupted browsing experience.

- **[Excel Mode & CheckBox Filtering](https://react.syncfusion.com/react-ui/data-grid/filtering/checkbox-filtering/):**
  Provides advanced filtering options with intuitive, checkbox-based selection for precise data segmentation. Includes Excel-mode filtering for enhanced user experience.

- **[Export](https://react.syncfusion.com/react-ui/data-grid/pdf-export):** Exports Grid data to PDF or Excel, including multiple grids in one operation. See the [multiple-grid export demo](https://react.syncfusion.com/react-ui/data-grid/excel-export/#export-multiple-grids).

- **[Print](https://react.syncfusion.com/react-ui/data-grid/print):** Supports direct printing of Grid content with structured formatting.

- **[Checkbox Selection](https://react.syncfusion.com/react-ui/data-grid/selection/checkbox-selection/):**
  Supports multi-row selection, allowing users to select multiple rows efficiently using checkboxes integrated within the grid interface.

- **[Column Chooser](https://react.syncfusion.com/react-ui/data-grid/columns/column-chooser/):** Shows or hides columns dynamically, with an immediate mode that applies visibility changes as selections change.

- **[Column Resizing](https://react.syncfusion.com/react-ui/data-grid/columns/column-resizing):** Adjust column widths to fit grid content and layout needs.

- **[Column Reordering](https://react.syncfusion.com/react-ui/data-grid/columns/column-reorder):** Reorder columns using drag and drop.

- **[Row Reordering](https://react.syncfusion.com/react-ui/data-grid/row/row-drag-and-drop):** Reorder rows using drag and drop.

- **[Column Pinning](https://react.syncfusion.com/react-ui/data-grid/columns/column-pinning):** Keep important columns visible while scrolling horizontally.

- **[Row Pinning](https://react.syncfusion.com/react-ui/data-grid/row/row-pinning):** Keep important rows visible while scrolling vertically.

- **[Row Numbers](https://react.syncfusion.com/react-ui/data-grid/row/row-numbers):** Display row numbers alongside grid data.

- **[Context Menu](https://react.syncfusion.com/react-ui/data-grid/context-menu):** Provides customizable right-click actions for enhanced interaction.

- **[Formula Cells](https://react.syncfusion.com/react-ui/data-grid/formulas/overview):** Calculate values directly in grid cells.

- **[Customization](https://react.syncfusion.com/react-ui/data-grid/columns/cell-customization):**
  Allows custom cell rendering, conditional styling, and layout adjustments. Enables integration with design systems and branding guidelines, supporting tailored visual experiences and functional enhancements.

- **[Template Extensibility](https://react.syncfusion.com/react-ui/data-grid/columns/templates):**
  Supports column and row templates for embedding custom components, applying conditional formatting, and creating rich, interactive visual layouts. Template logic can be used to integrate charts, buttons, or nested views within grid cells.

- **[Tree Grid](https://react.syncfusion.com/react-ui/data-grid/tree-data/overview):** Display hierarchical data with expandable and collapsible rows.

- **[Pivot View](https://react.syncfusion.com/react-ui/data-grid/pivot/overview):** Summarize and analyze grid data in a pivot layout.

- **[Sidebar Tool Panel](https://react.syncfusion.com/react-ui/data-grid/tool-panel/overview):** Provides sidebar tools for managing columns, filters, and editing.

- **[Aggregates](https://react.syncfusion.com/react-ui/data-grid/aggregates):**
  Displays summary values such as totals, averages, minimums, and maximums using built-in aggregate functions. Aggregation logic can be customized to support analytical dashboards and reporting interfaces.

- **[Status Bar](https://react.syncfusion.com/react-ui/data-grid/status-bar):**
  Opt-in status bar with built-in summary panels for total row count, filtered row count, combined counts, selected row count, and selected-cell aggregates (Sum, Average, Count, Min, Max). Supports configured panel order, placement zones, unique panel keys, custom value formatting, and ref-forwarding React templates for extensibility.

- **[Interactivity](https://react.syncfusion.com/react-ui/data-grid/accessibility#keyboard-shortcuts):**
  Supports clickable headers, row & cell selection, and keyboard navigation. Enhances engagement through responsive UI behavior and intuitive controls, suitable for complex data exploration scenarios.

- **[Accessibility](https://react.syncfusion.com/react-ui/data-grid/accessibility):**
  Compliant with WCAG 2.1 standards, ensuring compatibility with screen readers, keyboard navigation, and assistive technologies. Designed to meet accessibility requirements for public sector and regulated environments.

- **[Globalization](https://react.syncfusion.com/react-ui/data-grid/globalization):**
  Adapts dates, numbers, currencies, and text formats for international audiences. Includes built-in support for localization and internationalization (i18n), enabling deployment across multilingual and multicultural platforms.

- **[Robust API](https://react.syncfusion.com/api/data-grid/overview):**
  Provides a comprehensive and extensible API for programmatic control over grid behavior, data updates, and event handling. Supports integration with external systems, custom business logic, and advanced workflow automation.

**Setup**

To install `grid` and its dependent packages, use the following command,

```sh
npm install @syncfusion/react-grid
```  

**Usage**

```tsx
import { Grid, Columns, Column } from '@syncfusion/react-grid';

export default function App() {
  return (
    <Grid dataSource={data} pageSettings={{ enabled: true }}>
      <Columns>
        <Column field="OrderID" headerText="Order ID" width="120" textAlign="Right"/>
        <Column field="CustomerName" headerText="Customer Name" width="120"/>
        <Column field="Freight" format="C2" width="120" textAlign="Right"/>
        <Column field="OrderDate" headerText="Order Date" format="yMd" width="120" textAlign="Right"/>
        <Column field="ShipCountry" headerText="Ship Country" width="140"/>
      </Columns>
    </Grid>     
  );
};
```

**Resources**

- [Data Grid Demo/Docs](https://react.syncfusion.com/react-ui/data-grid/overview)
- [Data Grid API](https://react.syncfusion.com/api/data-grid/overview)

<p align="center">
Trusted by the world's leading companies
  <a href="https://www.syncfusion.com/">
    <img src="https://raw.githubusercontent.com/SyncfusionExamples/nuget-img/master/syncfusion/syncfusion-trusted-companies.webp" alt="Syncfusion logo">
  </a>
</p>

## Support

Product support is available through following mediums.

* [Support ticket](https://support.syncfusion.com/support/tickets/create) - Guaranteed Response in 24 hours | Unlimited tickets | Holiday support
* Live chat

## Changelog
Check the changelog [here](https://github.com/syncfusion/react-ui-components/blob/master/components/grid/CHANGELOG.md). Get minor improvements and bug fixes every week to stay up to date with frequent updates.

## License and copyright

> This is a commercial product and requires a paid license for possession or use. Syncfusion’s licensed software, including this component, is subject to the terms and conditions of Syncfusion's [EULA](https://www.syncfusion.com/eula/es/). To acquire a license for [React UI components](https://www.syncfusion.com/react-components), you can [purchase](https://www.syncfusion.com/sales/products) or [start a free 30-day trial](https://www.syncfusion.com/account/manage-trials/start-trials).

> A [free community license](https://www.syncfusion.com/products/communitylicense) is also available for companies and individuals whose organizations have less than $1M revenue, 5 or fewer developers, 10 or fewer employees, never greater than $3M outside capital.

See [LICENSE FILE](https://github.com/syncfusion/react-ui-components/blob/master/license?utm_source=npm&utm_campaign=notification) for more info.

&copy; Copyright 2026 Syncfusion®, Inc. All Rights Reserved. The Syncfusion® Essential Studio® license and copyright applies to this distribution.
