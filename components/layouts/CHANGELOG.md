# Changelog

## 35.1.37 (2026-12-11)

### Splitter

The Splitter component divides its container into resizable, collapsible panels separated by draggable gutters. It supports horizontal and vertical layouts, controlled and uncontrolled sizes in pixels or percentages, per-panel size constraints, and collapsible panels, with keyboard and pointer resizing.

  **Key features**

  - **Composable Panels and Gutters:** Build the layout from `SplitterPanel` and `SplitterGutter` siblings inside `Splitter`.
  - **Orientation:** Use `Orientation.Horizontal` (default) or `Orientation.Vertical` through the `orientation` prop.
  - **Controlled and Uncontrolled Sizes:** Seed sizes with `defaultSizes`, or own them with `sizes` and `onResize`, in pixels or percentages.
  - **Size Constraints:** Limit a panel with `minSize` and `maxSize`, and set its collapsed size with `collapsedSize`.
  - **Collapsible Panels:** Collapse and restore the adjacent panel with `SplitterFirstButton` and `SplitterSecondButton`, and receive `onCollapse` events.
  - **Keyboard and Pointer Resizing:** Resize the focused `SplitterHandle` with the arrow keys, `Home`, `End`, and `Enter`, or drag it with a pointer.
