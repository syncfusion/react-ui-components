# Syncfusion React Layouts Components

The Syncfusion React Layouts package provides layout components for building resizable and collapsible pane arrangements in React applications. It includes the `Splitter` component, which divides a container into panels separated by draggable gutters.

## Setup

```sh
npm install @syncfusion/react-layouts
```

Apply a theme by installing the corresponding theme package and importing its styles, for example with the [Material theme](https://www.npmjs.com/package/@syncfusion/react-material-theme):

```sh
npm install @syncfusion/react-material-theme
```

```css
/* App.css */
@import '../node_modules/@syncfusion/react-material-theme/styles/splitter/index.css';
```
> Note: For other components, use their corresponding index.css files from their respective style folders

## React Splitter

The `Splitter` component divides its container into resizable, collapsible panels. Compose it from `SplitterPanel` and `SplitterGutter` siblings, and place the collapse buttons and the `SplitterHandle` inside each gutter.

### Key Features

- **[Composable Panels and Gutters](https://react.syncfusion.com/react-ui/splitter/#getting-started):** Place `SplitterPanel` and `SplitterGutter` siblings inside `Splitter` to define the layout, with one gutter between each pair of panels.

- **[Orientation](https://react.syncfusion.com/react-ui/splitter/#vertical-orientation):** Arrange panels side by side with `Orientation.Horizontal`, the default, or stack them with `Orientation.Vertical` through the `orientation` prop.

- **[Controlled and Uncontrolled Sizes](https://react.syncfusion.com/react-ui/splitter/#controlled-sizes):** Seed the initial sizes with `defaultSizes`, or own them with `sizes` and `onResize`. Sizes accept pixels or percentages.

- **[Size Constraints](https://react.syncfusion.com/react-ui/splitter/#pane-size-limits):** Limit a panel with `minSize` and `maxSize`, and set the size of a collapsed panel with `collapsedSize`, which defaults to `0`.

- **[Collapsible Panels](https://react.syncfusion.com/react-ui/splitter/#collapsible-panes):** Collapse and restore the adjacent panel with `SplitterFirstButton` and `SplitterSecondButton`, and read the result from the `onCollapse` callback.

- **[Keyboard and Pointer Resizing](https://react.syncfusion.com/react-ui/splitter/#keyboard-interaction):** Resize with the arrow keys on the focused handle, in 10 pixel steps or 50 pixel steps with `Shift`, or drag the handle with a pointer.

**Usage**

```tsx
import { Splitter, SplitterPanel, SplitterGutter, SplitterHandle, SplitterFirstButton, SplitterSecondButton } from "@syncfusion/react-layouts";

export default function App() {
  return (
    <Splitter defaultSizes={["30%", "70%"]} style={{ height: 300 }}>
      <SplitterPanel minSize={100}>Left</SplitterPanel>
      <SplitterGutter>
        <SplitterFirstButton />
        <SplitterHandle />
        <SplitterSecondButton />
      </SplitterGutter>
      <SplitterPanel>Right</SplitterPanel>
    </Splitter>
  );
}
```

**Resources**

- [Splitter Demo/Docs](https://react.syncfusion.com/react-ui/splitter/)
- [Splitter API](https://react.syncfusion.com/api/splitter/overview/)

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

Check the changelog [here](https://github.com/syncfusion/react-ui-components/blob/master/components/layouts/CHANGELOG.md). Get minor improvements and bug fixes every week to stay up to date with frequent updates.

## License and copyright

> This is a commercial product and requires a paid license for possession or use. Syncfusion's licensed software, including this component, is subject to the terms and conditions of Syncfusion's [EULA](https://www.syncfusion.com/eula/es/). To acquire a license for [React UI components](https://www.syncfusion.com/react-components), you can [purchase](https://www.syncfusion.com/sales/products) or [start a free 30-day trial](https://www.syncfusion.com/account/manage-trials/start-trials).

> A [free community license](https://www.syncfusion.com/products/communitylicense) is also available for companies and individuals whose organizations have less than $1 million USD in annual gross revenue and five or fewer developers.

See [LICENSE FILE](https://github.com/syncfusion/react-ui-components/blob/master/license?utm_source=npm&utm_campaign=notification) for more info.

&#169; Copyright 2026 Syncfusion®, Inc. All Rights Reserved. The Syncfusion® Essential Studio® license and copyright applies to this distribution.
