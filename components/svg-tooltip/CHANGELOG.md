# Changelog

## 35.2.16 (2026-12-01)

### Svg Tooltip

#### Features

- **Split Tooltip:** Enables splitting a shared tooltip into individual tooltips for each series at the same data point, improving readability for charts with multiple series. It provides per-series markers and formatted content, with automatic placement, overlap prevention, and connectors to keep tooltips clear of overlapping data points.

## 32.1.19 (2025-12-16)

### Svg Tooltip

`The SVG-based Tooltip` is a reusable, high-performance component that renders interactive tooltips using `Scalable Vector Graphics (SVG)`. It provides pixel-perfect, crisp visuals even at different zoom levels and supports rich formatting, animations, and crosshair integration.

**Key features**

- Pure SVG rendering (no HTML fallback by default, ensuring consistency with the chart's SVG output).
- Customizable appearance via themes, borders, shadows, and fill opacity.
- Support for markers, headers, footers, and formatted content (text + values).
- Positioning logic relative to data points, mouse, or fixed anchors.
