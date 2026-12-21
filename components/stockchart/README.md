# Syncfusion React Stock Chart Component

The **Syncfusion React Stock Chart** is a feature-rich financial data visualization component designed for building trading platforms, investment dashboards, portfolio tracking applications, and market analytics solutions. It enables developers to visualize historical and real-time market data through interactive stock charts, technical indicators, trend analysis tools, and advanced financial annotations.

Built specifically for financial data analysis, the Stock Chart component provides specialized features such as financial series types, technical indicators, trendlines, period selectors, range navigation, and professional drawing tools. Its flexible architecture supports dynamic data updates, extensive customization options, and seamless integration with modern React applications.

**Key Features**

- **[Multiple Series Types](https://react.syncfusion.com/react-ui/stock-chart/series/):**
 Supports Candle, Hilo Open-Close (OHLC), Hilo, Line, and Spline series types for comprehensive financial data visualization. Multiple series can be rendered simultaneously for comparative market analysis.

- **[Technical Indicators](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Provides built-in support for popular technical indicators, including SMA, EMA, TMA, Momentum, ATR, RSI, Bollinger Bands, MACD, and Stochastic Oscillator. Enables traders and analysts to identify trends, volatility, and market opportunities.

- **[Trendlines and Forecasting](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Supports Linear, Exponential, Logarithmic, Polynomial, Power, and Moving Average trendlines to identify market trends, patterns, and forecast future price movements.

- **[Advanced Drawing and Technical Analysis Tools](https://react.syncfusion.com/react-ui/stock-chart/drawing-tools/):**
 Includes over 100 professional analysis tools such as trend lines, rays, channels, annotations, Fibonacci retracements, Fibonacci extensions, Gann tools, Pitchforks, Elliott waves, harmonic patterns, position tools, forecasting tools, and measurement tools.

- **[Interactive Range Selection](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Features an integrated range navigator that enables users to zoom, pan, and focus on specific date ranges for detailed financial analysis while efficiently navigating large datasets.

- **[Period Selector Support](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Provides predefined period selectors such as 1M, 3M, 6M, YTD, 1Y, 2Y, 5Y, and All, along with custom date range selection capabilities for quick timeframe analysis.

- **[Rich User Interaction](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Supports zooming, panning, crosshairs, trackballs, tooltips, synchronized cursor tracking, and selection interactions for enhanced data exploration and analysis.

- **[Volume Analysis](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Enables volume visualization through dedicated volume series and advanced volume profile tools for identifying trading activity, liquidity zones, value areas, and points of control.

 - **[Accessibility](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Provides keyboard navigation, ARIA support, screen reader compatibility, focus management, and right-to-left (RTL) support. Designed to support WCAG-compliant financial data visualization experiences.

- **[Export and Print](https://react.syncfusion.com/react-ui/stock-chart/print-and-export/):**
 Export stock charts to SVG, PNG, JPG, PDF, and Excel formats. Includes browser print support for creating reports and sharing analytical insights.

- **[Responsive Design](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Automatically adapts to various screen sizes and container dimensions while maintaining readability, usability, and interaction quality across desktop, tablet, and mobile devices.

- **[Rich Styling and Theming](https://react.syncfusion.com/react-ui/stock-chart/getting-started/):**
 Includes Material, Material 3, Fluent, Bootstrap, Tailwind, and Dark theme variants, along with extensive customization options for chart appearance, colors, and visual styling.

- **[Extensive Customization](https://react.syncfusion.com/react-ui/stock-chart/overview/):**
 Enables complete control over series rendering, indicators, trendlines, annotations, drawing tools, axes, legends, range navigation, period selectors, tooltips, and user interactions.

**Setup**

To install stock chart and its dependent packages, use the following command:

```sh
npm install @syncfusion/react-stockchart
```

**Usage**

```tsx
import {
    StockChart,
    StockChartPeriod,
    StockChartPeriods,
    StockChartSeries,
    StockChartSeriesCollection,
} from '@syncfusion/react-stockchart';
import "@syncfusion/react-base/styles/material.css";
import '@syncfusion/react-material-theme/styles/stock-chart/index.css';

const stockData = [
  {
    date: new Date(2026, 0, 1),
    open: 120,
    high: 123,
    low: 119,
    close: 122,
    volume: 1500000,
  },
  {
    date: new Date(2026, 1, 1),
    open: 120,
    high: 123,
    low: 119,
    close: 122,
    volume: 1500000,
  }
];

export default function App() {
  return (
    <StockChart >
      <StockChartSeriesCollection>
        <StockChartSeries type="Candle" dataSource={stockData} xField="date" open="open" high="high" low="low" close="close" volume="volume" />
      </StockChartSeriesCollection>
      <StockChartPeriods>
        <StockChartPeriod text="1M" intervalType="Months" interval={1} />
        <StockChartPeriod text="3M" intervalType="Months" interval={3} />
        <StockChartPeriod text="6M" intervalType="Months" interval={6} />
        <StockChartPeriod text="YTD" intervalType="YTD" />
        <StockChartPeriod text="1Y" intervalType="Years" interval={1} />
        <StockChartPeriod text="All" intervalType="All" selected={true} />
      </StockChartPeriods>
    </StockChart>
  );
}
```

**Resources**

- [Stock chart Demo/Docs](https://react.syncfusion.com/react-ui/stock-chart/overview/)
- [Stock chart API](https://react.syncfusion.com/api/stock-chart/overview/)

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
