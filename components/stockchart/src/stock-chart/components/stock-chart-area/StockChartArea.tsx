/** @private */
import type { JSX, ReactNode } from 'react';
import type { StockChartAnnotationProps, StockChartAreaProps, StockChartTitleProps } from '../../base/interfaces';
import { provideChildren, useChartChild, type StockChartChildProps } from '../../layout/StockChartChild';

/**
 * Declares the chart title.
 *
 * @param {StockChartTitleProps} props - Title properties.
 * @returns {JSX.Element} The title declaration.
 * @private
 */
export function StockChartTitle(props: StockChartTitleProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('title', props);
    return provideChildren('title', child.key, child.children);
}

/**
 * Declares the chart subtitle.
 *
 * @param {StockChartTitleProps} props - Subtitle properties.
 * @returns {JSX.Element} The subtitle declaration.
 * @private
 */
export function StockChartSubtitle(props: StockChartTitleProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('subtitle', props);
    return provideChildren('subtitle', child.key, child.children);
}

/**
 * Declares chart-area appearance.
 *
 * @param {StockChartAreaProps} props - Chart-area properties.
 * @returns {JSX.Element} The chart-area declaration.
 * @private
 */
export function StockChartArea(props: StockChartAreaProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('chartArea', props);
    return provideChildren('chartArea', child.key, child.children);
}

/**
 * Groups chart annotations.
 *
 * @param {object} props - Annotation declarations.
 * @returns {JSX.Element} The annotations declaration.
 * @private
 */
export function StockChartAnnotationCollection(props: StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('annotations', props);
    return provideChildren('annotations', child.key, child.children);
}

/**
 * Declares an annotation.
 *
 * @param {StockChartAnnotationProps} props - Annotation properties.
 * @returns {JSX.Element} The annotation declaration.
 * @private
 */
export function StockChartAnnotation(props: StockChartAnnotationProps & StockChartChildProps): JSX.Element {
    const child: { key: string; children: ReactNode } = useChartChild('annotation', props);
    return provideChildren('annotation', child.key, child.children);
}

export { StockChartAnnotationCollection as StockChartAnnotations };

