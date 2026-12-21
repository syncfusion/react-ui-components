/**
 * Sizes of the root and the chart container and the plot area of the rendered Chart (read from its public
 * chart-area element), with the `resized` event.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { DrawingRect } from '../../drawing-tool';
import type { StockChartProps, StockChartSize } from '../base/interfaces';

/**
 * Plot area state.
 *
 * @private
 */
export interface PlotArea {
    containerRef: RefObject<HTMLDivElement | null>;
    setContainer: (element: HTMLDivElement | null) => void;
    chartSize: StockChartSize | null;
    plotRect: DrawingRect | null;
    onRootResize: (size: StockChartSize) => void;
    onContainerResize: (size: StockChartSize) => void;
}

/**
 * Tells whether two rectangles are equal within half a pixel.
 *
 * @param {DrawingRect | null} a - First rectangle.
 * @param {DrawingRect} b - Second rectangle.
 * @returns {boolean} `true` when equal.
 */
function sameRect(a: DrawingRect | null, b: DrawingRect): boolean {
    return !!a && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.width - b.width) < 0.5 &&
        Math.abs(a.height - b.height) < 0.5;
}

/**
 * Measures the plot area of the chart whenever the chart DOM changes.
 *
 * @param {*} containerRef - Chart container.
 * @param {*} chartId - Chart id.
 * @param {*} setPlotRect - Setter.
 * @returns {void} No value is returned.
 */
function usePlotMeasure(containerRef: RefObject<HTMLDivElement | null>, chartId: string,
                        setPlotRect: (update: (prev: DrawingRect | null) => DrawingRect | null) => void): void {
    useEffect((): (() => void) | undefined => {
        const container: HTMLDivElement | null = containerRef.current;
        if (!container) { return undefined; }
        let frame: number = 0;
        const measure: () => void = (): void => {
            frame = 0;
            const area: Element | null = container.querySelector('[id="' + chartId + '_ChartAreaBorder"]');
            if (!area) { setPlotRect((): null => null); return; }
            const a: DOMRect = area.getBoundingClientRect();
            const c: DOMRect = container.getBoundingClientRect();
            const next: DrawingRect = { x: a.left - c.left, y: a.top - c.top, width: a.width, height: a.height };
            setPlotRect((prev: DrawingRect | null): DrawingRect | null => (sameRect(prev, next) ? prev : next));
        };
        const schedule: () => void = (): void => { if (!frame) { frame = window.requestAnimationFrame(measure); } };
        const observer: MutationObserver = new MutationObserver(schedule);
        observer.observe(container, { subtree: true, childList: true, attributes: true, attributeFilter: ['x', 'y', 'width', 'height'] });
        schedule();
        return (): void => {
            observer.disconnect();
            if (frame) { window.cancelAnimationFrame(frame); }
        };
    }, [chartId, containerRef, setPlotRect]);
}

/**
 * Plot area of the Stock Chart.
 *
 * @param {RefObject<StockChartProps>} propsRef - Latest properties.
 * @param {string} chartId - Chart id.
 * @param {boolean} hasData - The chart has data.
 * @returns {PlotArea} The plot area state.
 * @private
 */
export function usePlotArea(propsRef: RefObject<StockChartProps>, chartId: string): PlotArea {
    const containerRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const [chartSize, setChartSize] = useState<StockChartSize | null>(null);
    const [plotRect, setPlotRect] = useState<DrawingRect | null>(null);
    const rootSize: RefObject<StockChartSize | null> = useRef<StockChartSize | null>(null);
    const setContainer: (element: HTMLDivElement | null) => void = useCallback((element: HTMLDivElement | null): void => {
        containerRef.current = element;
    }, []);
    const onRootResize: (size: StockChartSize) => void = useCallback((size: StockChartSize): void => {
        const previous: StockChartSize | null = rootSize.current;
        rootSize.current = size;
        if (previous && (previous.width !== size.width || previous.height !== size.height)) {
            propsRef.current.resized?.({ name: 'resized', previousSize: previous, currentSize: size });
        }
    }, [propsRef]);
    const onContainerResize: (size: StockChartSize) => void = useCallback((size: StockChartSize): void => {
        setChartSize((prev: StockChartSize | null): StockChartSize | null => (prev && prev.width === size.width &&
            prev.height === size.height ? prev : size));
    }, []);
    usePlotMeasure(containerRef, chartId, setPlotRect);
    return { containerRef, setContainer, chartSize, plotRect, onRootResize, onContainerResize };
}
