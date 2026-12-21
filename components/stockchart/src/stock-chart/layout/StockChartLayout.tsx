/**
 * Structural shell of the Stock Chart: root region, theme variables, the top toolbar, the chart body (drawing
 * palette, chart and drawing overlay), and the Range Navigator. It measures the root and the
 * chart container and reports their sizes; it owns no product state.
 */
import {
    forwardRef, useImperativeHandle, useLayoutEffect, useRef, type CSSProperties, type ForwardRefExoticComponent, type JSX,
    type KeyboardEvent, type ReactNode, type Ref, type RefAttributes, type RefObject
} from 'react';
import type { StockChartSize } from '../base/interfaces';
import type { StockChartThemeStyle } from '../utils/theme';
import { observe, themeVariables } from './StockChartLayoutHelper';

/** @private */
export interface StockChartLayoutProps {
    id: string;
    width: string | undefined;
    height: string | undefined;
    background: string;
    themeStyle: StockChartThemeStyle;
    enableRtl: boolean;
    locale: string;
    topToolbar: ReactNode;
    drawingToolbar: ReactNode;
    chart: ReactNode;
    overlay: ReactNode;
    navigator: ReactNode;
    navigatorHeight: number;
    /** Modal dialogs (Data Table). */
    dialogs?: ReactNode;
    /** Keyboard handling of the chart container (bar selection). */
    onChartKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
    /** Receives the chart container element. */
    onChartContainer: (element: HTMLDivElement | null) => void;
    onChartContainerResize: (size: StockChartSize) => void;
    onRootResize: (size: StockChartSize) => void;
}

/**
 * Structural shell of the Stock Chart.
 *
 * @private
 */
export const StockChartLayout: ForwardRefExoticComponent<StockChartLayoutProps & RefAttributes<HTMLDivElement>> =
    forwardRef(function StockChartLayout(props: StockChartLayoutProps, ref: Ref<HTMLDivElement>): JSX.Element {
        const rootRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
        const containerRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
        const callbacks: RefObject<{ root: (size: StockChartSize) => void; container: (size: StockChartSize) => void }> =
            useRef({ root: props.onRootResize, container: props.onChartContainerResize });
        useLayoutEffect((): void => { callbacks.current = { root: props.onRootResize, container: props.onChartContainerResize }; });
        useImperativeHandle(ref, (): HTMLDivElement => rootRef.current as HTMLDivElement, []);
        const { onChartContainer } = props;
        useLayoutEffect((): (() => void) => observe(rootRef.current, (size: StockChartSize): void => callbacks.current.root(size)), []);
        useLayoutEffect((): (() => void) => observe(containerRef.current, (size: StockChartSize): void =>
            callbacks.current.container(size)), []);
        const setContainer: (el: HTMLDivElement | null) => void = (el: HTMLDivElement | null): void => {
            containerRef.current = el;
            onChartContainer(el);
        };

        const t: StockChartThemeStyle = props.themeStyle;
        const vars: CSSProperties = themeVariables(t, props.background);

        return (
            <div
                ref={rootRef}
                id={props.id}
                className={'e-control e-stockchart e-lib sf-stock-chart-root' + (t.isDark ? ' sf-dark-mode sf-stock-chart-dark' : ' sf-light-mode') +
                    (props.enableRtl ? ' sf-stock-chart-rtl' : '')}
                dir={props.enableRtl ? 'rtl' : 'ltr'}
                lang={props.locale}
                role="region"
                aria-label="Stock chart"
                style={{ width: props.width, height: props.height ?? 'inherit', ...vars }}
            >
                {props.topToolbar}
                <div className="sf-stock-chart-body">
                    {props.drawingToolbar}
                    <div ref={setContainer} className="sf-stock-chart-chart-container" onKeyDown={props.onChartKeyDown}>
                        <div className="sf-stock-chart-chart-host">{props.chart}</div>
                        {props.overlay}
                    </div>
                </div>
                {props.navigator && (
                    <div className="sf-stock-chart-navigator" style={{ height: props.navigatorHeight }}>{props.navigator}</div>
                )}
                {props.dialogs}
            </div>
        );
    });
