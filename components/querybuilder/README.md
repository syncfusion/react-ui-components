# Syncfusion React Query Builder Component

The Syncfusion React Query Builder package provides an interactive React editor for creating, editing, and serializing structured query rules. It supports nested conditions, typed fields, customizable operators, and a headless hook for custom interfaces.

## Setup

```sh
npm install @syncfusion/react-querybuilder
```

Apply a theme by installing the corresponding theme package and importing its styles, for example with the [Material theme](https://www.npmjs.com/package/@syncfusion/react-material-theme):

```sh
npm install @syncfusion/react-material-theme
```

```css
/* App.css */
@import '../node_modules/@syncfusion/react-material-theme/styles/querybuilder/material.css';
```

> Note: For other themes, import the Query Builder stylesheet from the corresponding theme package.

## React Query Builder

The `QueryBuilder` component builds and edits queries from typed columns. Use `rule` with `onChange` for controlled state, or `defaultRule` to provide an initial rule tree.

### Key Features

- **[Rule Conditions](https://react.syncfusion.com/react-ui/querybuilder/#not-condition):** Combine conditions with `AND` and `OR`, add nested groups, and optionally negate a group with the `NOT` condition.
- **[Separator Connectors](https://react.syncfusion.com/react-ui/querybuilder/#separator-connectors):** Enable `separatorConnector` to choose `AND` or `OR` between individual rules.
- **[Custom Values and Rules](https://react.syncfusion.com/react-ui/querybuilder/#custom-values):** Customize the value editors and rule UI to fit application-specific query requirements.
- **[Query Conversion](https://react.syncfusion.com/react-ui/querybuilder/#sql-and-mongodb-output):** Generate SQL and MongoDB output, with support for SQL parameterization.
- **[Data Integration and Remote Data](https://react.syncfusion.com/react-ui/querybuilder/#remote-data):** Connect the Query Builder to application data and use remote data sources.
- **[Draggable Rules and Groups](https://react.syncfusion.com/react-ui/querybuilder/#draggable):** Enable `draggable` to reorder rules and groups within the query tree.
- **[Summary View](https://react.syncfusion.com/react-ui/querybuilder/#summary-view):** Enable `summaryView` to display the current rule tree as SQL.
- **[Accessibility](https://react.syncfusion.com/react-ui/querybuilder/#accessibility):** Support accessible interactions with WAI-ARIA attributes and keyboard navigation.

**Usage**

```tsx
import { QueryBuilder, type Column } from '@syncfusion/react-querybuilder';

const columns: Column[] = [{ field: 'age', label: 'Age', type: 'number' }];

export default function App() {
    return <QueryBuilder columns={columns} />;
}
```

**Resources**

- [Query Builder Demo/Docs](https://react.syncfusion.com/react-ui/querybuilder/)
- [React UI Components repository](https://github.com/syncfusion/react-ui-components)
- [Syncfusion React components](https://www.syncfusion.com/react-components)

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

Check the changelog [here](https://github.com/syncfusion/react-ui-components/blob/master/components/querybuilder/CHANGELOG.md). Get minor improvements and bug fixes every week to stay up to date with frequent updates.

## License and copyright

> This is a commercial product and requires a paid license for possession or use. Syncfusion's licensed software, including this component, is subject to the terms and conditions of Syncfusion's [EULA](https://www.syncfusion.com/eula/es/). To acquire a license for [React UI components](https://www.syncfusion.com/react-components), you can [purchase](https://www.syncfusion.com/sales/products) or [start a free 30-day trial](https://www.syncfusion.com/account/manage-trials/start-trials).

> A [free community license](https://www.syncfusion.com/products/communitylicense) is also available for companies and individuals whose organizations have less than $1 million USD in annual gross revenue and five or fewer developers.

See [LICENSE FILE](https://github.com/syncfusion/react-ui-components/blob/master/license?utm_source=npm&utm_campaign=notification) for more info.

&#169; Copyright 2026 Syncfusion®, Inc. All Rights Reserved. The Syncfusion® Essential Studio® license and copyright applies to this distribution.
