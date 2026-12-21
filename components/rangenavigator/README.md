# Syncfusion React Range Navigator Component

The **Syncfusion React Range Navigator** is a lightweight, high-performance component for displaying and selecting a range of data with extensive customization options. Engineered for enterprise-grade data visualization solutions, it provides a robust architecture that supports dynamic data handling, seamless integration with modern React frameworks, and a highly customizable interface.

Ideal for React applications requiring range selection, data filtering, and temporal navigation, the Range Navigator component supports multiple axis types, flexible series rendering, and interactive elements. Extensibility is achieved through custom templates and a comprehensive API surface, enabling integration with complex business logic and external systems.

**Key Features**

- **[Range Selection](https://react.syncfusion.com/react-ui/range-navigator/overview):**
  Select and drag a range with interactive thumbs for intuitive data range specification. Supports both single and multi-range selection modes with configurable constraints and snap-to-interval behavior.

- **[Multiple Axis Types](https://npmci-react.syncfusion.com/development-react-ui/range-navigator/axis/):**
  Supports Numeric (`Double`), `DateTime`, `Logarithmic`, and `DateTimeCategory` axes for flexible data representation. Axis selection adapts to various data types and visualization requirements.

- **[Series Support](https://react.syncfusion.com/react-ui/range-navigator/series):**
  Line, Area, and Step-line series with configurable animation, fill, border, opacity, and width. Multiple series visualization enables comparative analysis across multiple datasets.

- **[Tooltips](https://react.syncfusion.com/react-ui/range-navigator/overview/):**
  Display formatted values on demand or continuously, with custom templates and flexible positioning. Enhances user experience through contextual information display.

- **[Styling and Theming](https://react.syncfusion.com/react-ui/range-navigator/getting-started):**
  Material, Material Dark, Tailwind, Tailwind Dark, Bootstrap, and Bootstrap Dark themes, plus custom colors and margins. Built-in themes with dark variants for consistent visual presentation.

- **[Events](https://react.syncfusion.com/react-ui/range-navigator/integrate-with-chart/):**
  Handle Range Navigator events such as changed and resized. Respond to range selection changes and component resizing through event callbacks, enabling synchronization with application state and custom application logic.

- **[Export and Print](https://react.syncfusion.com/react-ui/range-navigator/print-and-export):**
  Export one or more Range Navigators as SVG, PNG, JPEG, or PDF. Browser print integration for direct output to physical media.

- **[Right-to-Left (RTL) Support](https://react.syncfusion.com/react-ui/range-navigator/rtl):**  
  Supports right-to-left (RTL) layout through the `Provider` direction property. Configure the direction as `rtl` for right-to-left layouts or `ltr` for left-to-right layouts. This allows the Range Navigator to adapt to applications that use right-to-left languages and layouts.


**Setup**

To install `range-navigator` and its dependent packages, use the following command,

```sh
npm install @syncfusion/react-rangenavigator
```

**Usage**

```tsx
import {
  RangeNavigator,
  RangeNavigatorSeries,
  RangeNavigatorSeriesCollection,
} from '@syncfusion/react-rangenavigator';
import '@syncfusion/react-base/styles/material.css';
const data = [
  { date: new Date(2026, 0, 1), value: 32 },
  { date: new Date(2026, 1, 1), value: 42 },
  { date: new Date(2026, 2, 1), value: 36 },
  { date: new Date(2026, 3, 1), value: 51 },
];

export default function App() {
  return (
    <RangeNavigator
      width="100%"
      height="180px"
      valueType="DateTime"
      dataSource={data}
      xName="date"
      yName="value"
      theme="Material"
    >
      <RangeNavigatorSeriesCollection>
        <RangeNavigatorSeries type="Area" />
      </RangeNavigatorSeriesCollection>
    </RangeNavigator>
  );
}
```

**Resources**

- [Range Navigator Demo/Docs](https://react.syncfusion.com/react-ui/range-navigator/overview)
- [Range Navigator API](https://react.syncfusion.com/api/range-navigator/overview/)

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

Check the changelog [here](https://github.com/syncfusion/react-ui-components/blob/master/components/charts/CHANGELOG.md). Get minor improvements and bug fixes every week to stay up to date with frequent updates.

## License and copyright

> This is a commercial product and requires a paid license for possession or use. Syncfusion's licensed software, including this component, is subject to the terms and conditions of Syncfusion's [EULA](https://www.syncfusion.com/eula/es/). To acquire a license for [React UI components](https://www.syncfusion.com/react-components), you can [purchase](https://www.syncfusion.com/sales/products) or [start a free 30-day trial](https://www.syncfusion.com/account/manage-trials/start-trials).

> A [free community license](https://www.syncfusion.com/products/communitylicense) is also available for companies and individuals whose organizations have less than $1M revenue, 5 or fewer developers, 10 or fewer employees, never greater than $3M outside capital.

See [LICENSE FILE](https://github.com/syncfusion/react-ui-components/blob/master/license?utm_source=npm&utm_campaign=notification) for more info.

&copy; Copyright 2026 Syncfusion®, Inc. All Rights Reserved. The Syncfusion® Essential Studio® license and copyright applies to this distribution.
