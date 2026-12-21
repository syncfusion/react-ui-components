# Changelog

## 35.1.37 (2026-12-16)

### Scheduler

#### Features

- **Drag Range Selection for Appointment Creation:** Added support for creating appointments by dragging across time slots or dates in the Scheduler. The selected range is previewed during the interaction, enabling users to quickly create appointments across supported views. Developers can customize the creation workflow using dedicated events and configuration options.

#### Breaking Changes

- Removed the `onOpen`, `onClose`, and `onFilterTarget` properties from the Scheduler's `eventTooltip` public API. Use the `onTooltipOpen` callback instead.

## 35.2.16 (2026-12-01)

### Scheduler

#### Features

- **Vertical view virtual scrolling:** Day, Week, Work Week, and Month views now support virtual scrolling for grouped resources, improving performance when working with large resource collections. Resource columns and appointments can be loaded on demand as users scroll, reducing initial load time and memory usage.

- **Timeline Year view:** Added a new Timeline Year view for displaying schedules across months and years in a timeline layout. It supports resource grouping, custom month and date templates, configurable year ranges, virtual scrolling, lazy loading, and event management capabilities including drag-and-drop, resizing, and recurring events.

- **Year view:** Added a new Year view that provides a compact overview of schedules across an entire year or a configurable range of months. It supports appointment display, recurring events, year-based navigation, custom month templates, and working day customization.

- **Clipboard support:** Added support for copying, cutting, and pasting appointments using keyboard shortcuts. Users can duplicate or move events within the Scheduler, customize paste behaviour, handle recurring events during paste operations, and intercept clipboard actions through dedicated events.

## 35.2.12 (2026-11-18)

### Scheduler

#### Features

- **Timeline view virtual scrolling:** Timeline views now support virtual scrolling for grouped resources, improving performance when working with large resource collections. Resource rows and appointments can be loaded on demand as users scroll, reducing initial load time and memory usage.

- **Minimum and maximum date restriction:** Added support for limiting the Scheduler to a specific date range. Dates outside the allowed range are disabled, navigation is restricted, appointments outside the range are hidden, and scheduling actions beyond the range are prevented.

- **Inline editing:** Added support for creating and editing appointment subjects directly within the Scheduler. Users can create appointments from cells and rename existing appointments without opening the editor dialog.

- **Resource header tooltip:** Added support for displaying custom tooltips on resource headers, making it easier to show additional resource information when hovering over a resource.

- **Resource-specific work hours:** Added support for defining working hours for individual resources. In grouped views, work-hour highlighting is displayed based on each resource's configured schedule.

- **Time and resource drag restriction:** Added support for restricting event drag-and-drop actions. Events can be limited to changing only their time, only their resource assignment, or prevented from being moved altogether.

## 35.1.37 (2026-09-29)

### Scheduler

#### Features

- **Production ready:** The Pure React Scheduler component is now ready for production.

- **Timeline views:** Timeline views are supported in the Scheduler. They display a horizontally scrollable layout in day, week, work week, and month views. They help present appointments in a continuous time range with support for visible time-period customization, time intervals, working days and hours, automatic row heights, header rows, custom templates, drag-and-drop, and event resizing.

- **Resource grouping:** Resource grouping is now available for agenda and timeline views. In agenda view, resources are shown as grouped lists so appointments can be viewed under each resource in an organized schedule layout. In timeline views, resources are displayed in rows while dates and time slots run horizontally, making it easier to compare appointments across multiple resources over a selected time or date range.

- **Adaptive grouping:** The Scheduler now provides an Adaptive grouping layout for resource-grouped schedules. When `group.enableCompactView` is enabled, the multi-resource columns are replaced with a single active-resource view — a sidebar tree lets users pick one resource at a time, and Day, Week, Work Week, Month, Agenda, and Timeline views adapt their chrome so dense groupings remain usable on mobile, tablet, and desktop. The layout activates only when resources are grouped and at least one leaf resource exists; it is inactive when no resources are configured.

## 34.2.4 (2026-08-18)

### Scheduler

#### Bug Fixes

- `#I864369` - Fixed an issue where multi-day block events overflowed the Scheduler content area, creating unwanted empty space in Day, Week, and Work Week views.

## 34.2.3 (2026-08-11)

### Scheduler

#### Features
 
- **Shared event:** The Scheduler now supports shared events across grouped resources in vertical views, allowing a single event to be associated with multiple resources simultaneously, making it easy to coordinate schedules and visualize shared appointments across different resource columns at once.

#### Bug Fixes

- `#I861798`, `#FB75103` - Resolved issues where blocked events spanning multiple days were not rendered on every applicable date and blocked appointments did not display the correct background colour.
- `I861797`- The issue with an event rendering with an incorrect resource colour when associated with an array of resource IDs has been fixed.

## 34.1.29 (2026-07-06)

### Scheduler

#### Features

- **Resource grouping:** The Scheduler now supports grouping resources across multiple nested levels, making it easy to track schedules, manage allocations, and compare availability across different resources simultaneously. Grouping can be configured to display dates as the top-level header, establish clear parent-child dependencies between categories, or organize resources in a sequential hierarchy.

- **Agenda view:** A new view that lists upcoming appointments in order by date. This compact layout is optimized for mobile and narrow screens.

- **Time zone:** Support for displaying events accurately across different geographical regions. Features a global `timezone` property to ensure consistent event rendering regardless of the user's local system time, along with support for defining individual start and end time zones at the event level to manage schedules across multiple locations.

- **Load on demand:**  Support for dynamically loading event data based on the active view's date range instead of loading the entire dataset at once. This significantly optimizes performance and reduces memory usage when managing extensive datasets.

- **Following occurrence edit:** Support for editing a chosen occurrence and all subsequent events within an ongoing recurring series.

## 33.1.44 (2026-03-16)

### Scheduler

#### Features

- **Recurrence support:** Built-in support for defining and managing recurring events with flexible repeat patterns such as daily, weekly, monthly, and yearly, including end conditions like end date and occurrence count, with options to edit or delete individual occurrences or the entire series.

- **Event resize customization:** Support for customizing event resize, allowing control over resize actions through events and interactive updating of event duration by dragging the resize handle to the desired time slot.

- **Header customization:** Support for customizing the Scheduler header area using custom templates, allowing modification or replacement of the default navigation bar, view buttons, and date range display with custom content and styles.

- **Editor window customization:** Support for customizing the default event editor dialog with custom fields, templates, and layouts, enabling extension or complete redesign to fit application requirements. Includes built-in field validation to define rules such as required fields, format checks, and custom validation logic before saving an event.

- **Quick pop-up customization:** Support for customizing the quick info pop-up that appears on cell click and event click, allowing override of the default pop-up header, content, and footer sections with custom templates and actions.

- **Header indent customization:** Header indent template support for customizing the indent cell area displayed at the top-left corner, enabling placement of custom content such as labels, icons, or controls in that region.

- **Context menu integration:** Context menu support providing a right click menu on Scheduler cells and events, offering quick access actions such as add, edit, and delete, with full support for custom menu items and action handling.

- **Tooltip integration:** Built-in tooltip support for events, enabling display of additional event details on hover through default or fully customizable tooltip templates.

## 32.1.23 (2026-01-13)

### Scheduler

#### Bug Fixes

- Fixed an issue where event resizing did not work when TimeScale was disabled.
- Fixed an issue that prevented scheduling an event on the same day when its end time matched another event's start time.
- Fixed an issue where the time format of 24 hours was not displayed in the cell and event quick info pop-up.

## 32.1.19 (2025-12-16)

### Scheduler

The **Syncfusion React Scheduler** component is a flexible, configurable, and high-performance event calendar component. It is designed to be highly customizable and extensible, offering a comprehensive feature set that addresses a wide range of scheduling needs. With day, week, work week, and month views, customizable templates, robust event management (CRUD, drag-and-drop, resizing), data binding, globalization and accessibility, the Scheduler integrates seamlessly and delivers an optimal experience on both desktop and mobile devices.

**Key Features**
- **Views:** Day, Week, Work Week, and Month views with per-view configuration (Week is default).

- **Data binding:** Seamless data binding with local arrays/objects and remote APIs with custom field mappings.

- **Customization:** The key elements like events, date header, work cells come with the default template support which allows the flexible end-user customization to embed any kind of text, images, or styles to it.

- **Working days and hours:** Configurable visible/working hours (highlighted) and working/non-working days.

- **Responsiveness:** Adapts with optimal user interfaces for mobile and desktop form-factors, thus helping the user’s application to scale elegantly across all the form-factors without any additional effort.

- **Event interactions:** Built-in CRUD via editor dialog and quick pop-ups.

- **Drag-and-drop and resizing:** Easy rescheduling and duration adjustments.

- **Accessibility:** ARIA support and full keyboard navigation.

- **Localization:** All the static text and date content can be localized to any desired language. Also, it can be displayed with appropriate time mode and date-format as per the localized language.

- **RTL:** Supports displaying the component to display in the direction from right to left.
