# Syncfusion React Sankey Component

The **Syncfusion React Sankey** is a high-performance, feature-rich component designed for visualizing hierarchical flows and relationships between entities with extensive customization options. Engineered to meet the requirements of enterprise-grade data visualization solutions, it provides a robust architecture that supports dynamic data handling, seamless integration with modern React frameworks, and a highly customizable interface.

Ideal for React applications requiring flow analysis, process visualization, and hierarchical relationship mapping, the Sankey component supports multiple layout strategies, flexible data binding, and interactive elements. Extensibility is achieved through custom templates and a comprehensive API surface, enabling integration with complex business logic and external systems.

**Key Features**

- **[Multiple Layout Strategies](https://react.syncfusion.com/react-ui/sankey/node-layout/?theme=material#orientation):**
  Offers Hierarchical (default), Circular, and custom layout algorithms for visualizing data flows in various configurations. Layout selection adapts to different data structures and visualization requirements, ensuring optimal presentation for diverse use cases.

- **[Flexible Data Binding](https://react.syncfusion.com/react-ui/sankey/getting-started/?theme=material#run-the-project):**
  Define nodes and links with custom properties, values, and colors for rich data representation. Supports various data sources including arrays, promises, and remote data via DataManager.

- **[Interactive Elements](https://react.syncfusion.com/react-ui/sankey/tooltip/):**
  Hover highlighting of nodes and connected links, click-based selection with visual feedback, and customizable tooltips with flexible content and positioning. Enhances engagement through responsive UI behavior.

- **[Rich Styling and Theming](https://react.syncfusion.com/react-ui/sankey/labels/?theme=material#overview):**
  Built-in Material, Tailwind, and Bootstrap themes, each with a dark variant. Supports custom node and link styling with gradients and color mapping for precise visual control.

- **[Labels and Annotations](https://react.syncfusion.com/react-ui/sankey/labels/?theme=material#label-customization):**
  Data labels on nodes and links with customizable positioning, text styling, alignment, and overflow handling. Configurable legend display with flexible positioning and interaction.

- **[Node Customization](https://react.syncfusion.com/react-ui/sankey/node-layout/?theme=material#horizontal-alignment):**
  Multiple alignment strategies (start, middle, end, justified), configurable node sorting and ordering, and custom rendering templates for advanced use cases.

- **[Link Rendering](https://react.syncfusion.com/react-ui/sankey/node-and-link-styling/?theme=material#link-color-type):**
  Curved and straight line options with color mapping based on link properties or gradient definitions. Configurable opacity and border customization for flexible styling.

- **[Accessibility](https://react.syncfusion.com/react-ui/sankey/keyboard-navigation/?theme=material#keyboard-interaction-sample):**
  Keyboard navigation (Tab, Arrow keys), ARIA roles and labels, configurable focus management, and right-to-left (RTL) support. Compliant with WCAG 2.1 standards for inclusive design.

- **[Export and Print](https://react.syncfusion.com/react-ui/sankey/print-and-export/?theme=material):**
  Export diagrams as images (SVG, PNG, JPG) or PDF. Browser print integration for direct output to physical media.

- **[Responsive Design](https://react.syncfusion.com/react-ui/sankey/layout-and-styling/?theme=material#size-for-sankey):**
  Automatically adapts to container dimensions with configurable minimum sizing. Maintains layout integrity across various screen sizes and device types.

- **[Customization](https://react.syncfusion.com/react-ui/sankey/labels/?theme=material#label-customization):**
  Allows custom node and link rendering, conditional styling, and layout adjustments. Enables integration with design systems and branding guidelines.

- **[Robust API](https://react.syncfusion.com/api/sankey/overview/):**
  Provides a comprehensive and extensible API for programmatic control over diagram behavior, data updates, and event handling. Supports integration with external systems and advanced workflow automation.

**Setup**

To install `sankey` and its dependent packages, use the following command,

```sh
npm install @syncfusion/react-sankey
```

**Usage**

```tsx
import {
  Sankey,
  SankeyLegend,
  SankeySeries,
  SankeyTitle,
  SankeyTooltip,
} from "@syncfusion/react-sankey";
import "@syncfusion/react-base/styles/material.css";

const flowData = [
  { from: "A", to: "C", value: 100 },
  { from: "B", to: "C", value: 150 },
  { from: "C", to: "D", value: 120 },
  { from: "C", to: "E", value: 130 },
];

export default function App() {
  return (
    <Sankey width="100%" height="420px">
      <SankeyTitle text="Flow Analysis" />
      <SankeyTooltip enable={true} />
      <SankeyLegend visible={true} />
      <SankeySeries
        dataSource={flowData}
        sourceField="from"
        targetField="to"
        valueField="value"
        nodeSettings={{ width: 40, padding: 50, alignment: "Center" }}
      />
    </Sankey>
  );
}
```

**Resources**

- [Sankey Demo/Docs](https://react.syncfusion.com/react-ui/sankey/overview)
- [Sankey API](https://react.syncfusion.com/api/sankey/overview)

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

Check the changelog [here](https://github.com/syncfusion/react-ui-components/blob/master/components/sankey/CHANGELOG.md). Get minor improvements and bug fixes every week to stay up to date with frequent updates.

## License and copyright

> This is a commercial product and requires a paid license for possession or use. Syncfusion's licensed software, including this component, is subject to the terms and conditions of Syncfusion's [EULA](https://www.syncfusion.com/eula/es/). To acquire a license for [React UI components](https://www.syncfusion.com/react-components), you can [purchase](https://www.syncfusion.com/sales/products) or [start a free 30-day trial](https://www.syncfusion.com/account/manage-trials/start-trials).

> A [free community license](https://www.syncfusion.com/products/communitylicense) is also available for companies and individuals whose organizations have less than $1M revenue, 5 or fewer developers, 10 or fewer employees, never greater than $3M outside capital.

See [LICENSE FILE](https://github.com/syncfusion/react-ui-components/blob/master/license?utm_source=npm&utm_campaign=notification) for more info.

&copy; Copyright 2026 Syncfusion®, Inc. All Rights Reserved. The Syncfusion® Essential Studio® license and copyright applies to this distribution.
