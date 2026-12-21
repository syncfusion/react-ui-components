/** @private */
import type { JSX, ReactNode } from 'react';
import type { StockChartAxisLabelProps, StockChartAxisType, StockChartAxisTitleProps, StockChartMajorGridLinesProps, StockChartMajorTickLinesProps, StockChartMinorGridLinesProps, StockChartMinorTickLinesProps, StockChartStripLineProps } from '../../base/interfaces';
import { provideChildren, useChartChild, type StockChartChildProps } from '../../layout/StockChartChild';

/**
 * Groups additional axes.
 *
 * @param {object} props - Axis declarations.
 * @returns {JSX.Element} The axes declaration.
 * @private
 */
export function StockChartAxes(props: StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('axes', props);
    return provideChildren('axes', child.key, child.children);
}

/**
 * Declares an additional value axis.
 *
 * @param {StockChartAxisType} props - Axis properties.
 * @returns {JSX.Element} The axis declaration.
 * @private
 */
export function StockChartAxis(props: StockChartAxisType): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('axis', props);
    return provideChildren('axis', child.key, child.children);
}

/**
 * Declares an axis title.
 *
 * @param {StockChartAxisTitleProps} props - Axis-title properties.
 * @returns {JSX.Element} The axis-title declaration.
 * @private
 */
export function StockChartAxisTitle(props: StockChartAxisTitleProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('axisTitle', props);
    return provideChildren('axisTitle', child.key, child.children);
}

/**
 * Declares minor grid lines for an axis.
 *
 * @param {StockChartMinorGridLinesProps} props - Grid-line properties.
 * @returns {JSX.Element} The grid-line declaration.
 * @private
 */
export function StockChartMinorGridLines(props: StockChartMinorGridLinesProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('minorGridLines', props);
    return provideChildren('minorGridLines', child.key, child.children);
}

/**
 * Declares minor tick lines for an axis.
 *
 * @param {StockChartMinorTickLinesProps} props - Tick-line properties.
 * @returns {JSX.Element} The tick-line declaration.
 * @private
 */
export function StockChartMinorTickLines(props: StockChartMinorTickLinesProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('minorTickLines', props);
    return provideChildren('minorTickLines', child.key, child.children);
}

/**
 * Groups strip lines for an axis.
 *
 * @param {object} props - Strip-line declarations.
 * @returns {JSX.Element} The strip-lines declaration.
 * @private
 */
export function StockChartStripLines(props: StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('stripLines', props);
    return provideChildren('stripLines', child.key, child.children);
}

/**
 * Declares the primary time axis.
 *
 * @param {StockChartAxisType} props - Time-axis properties.
 * @returns {JSX.Element} The primary time-axis declaration.
 * @private
 */
export function StockChartChildPrimaryXAxis(props: StockChartAxisType<Date | number> & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('primaryXAxis', props);
    return provideChildren('primaryXAxis', child.key, child.children);
}

/**
 * Declares the primary price axis.
 *
 * @param {StockChartAxisType} props - Price-axis properties.
 * @returns {JSX.Element} The primary price-axis declaration.
 * @private
 */
export function StockChartChildPrimaryYAxis(props: StockChartAxisType & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('primaryYAxis', props);
    return provideChildren('primaryYAxis', child.key, child.children);
}

/**
 * Declares labels for an axis.
 *
 * @param {StockChartAxisLabelProps} props - Axis-label properties.
 * @returns {JSX.Element} The axis-label declaration.
 * @private
 */
export function StockChartChildAxisLabel(props: StockChartAxisLabelProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('axisLabel', props);
    return provideChildren('axisLabel', child.key, child.children);
}

/**
 * Declares major grid lines for an axis.
 *
 * @param {StockChartMajorGridLinesProps} props - Grid-line properties.
 * @returns {JSX.Element} The grid-line declaration.
 * @private
 */
export function StockChartChildMajorGridLines(props: StockChartMajorGridLinesProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('majorGridLines', props);
    return provideChildren('majorGridLines', child.key, child.children);
}

/**
 * Declares major tick lines for an axis.
 *
 * @param {StockChartMajorTickLinesProps} props - Tick-line properties.
 * @returns {JSX.Element} The tick-line declaration.
 * @private
 */
export function StockChartChildMajorTickLines(props: StockChartMajorTickLinesProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('majorTickLines', props);
    return provideChildren('majorTickLines', child.key, child.children);
}

/**
 * Declares an axis strip line.
 *
 * @param {StockChartStripLineProps} props - Strip-line properties.
 * @returns {JSX.Element} The strip-line declaration.
 * @private
 */
export function StockChartChildStripLine(props: StockChartStripLineProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('stripLine', props);
    return provideChildren('stripLine', child.key, child.children);
}

export {
    StockChartChildAxisLabel as StockChartAxisLabel,
    StockChartChildMajorGridLines as StockChartMajorGridLines,
    StockChartChildMajorTickLines as StockChartMajorTickLines,
    StockChartChildPrimaryXAxis as StockChartPrimaryXAxis,
    StockChartChildPrimaryYAxis as StockChartPrimaryYAxis,
    StockChartChildStripLine as StockChartStripLine
};

