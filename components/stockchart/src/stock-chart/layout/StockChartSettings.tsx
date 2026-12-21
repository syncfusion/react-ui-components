/**
 * Declarative configuration children of the Stock Chart. They render no UI of their own.
 */
import { Children, isValidElement, useContext, useId, useLayoutEffect, type JSX, type ReactNode } from 'react';
import type {
    StockChartDataTableSettingsProps, StockChartDrawingToolSettingsProps,
    StockChartLegendSettingsProps, StockChartPeriodProps, StockChartRangeNavigatorSettingsProps, StockChartSeriesProps,
    StockChartToolbarSettingsProps, StockChartTooltipSettingsProps
} from '../base/interfaces';
import { OrderContext, useRegistration } from './StockChartProvider';
import type { SettingsKind, StockChartRegistration } from '../base/internal-interfaces';
import { StockChartSeriesChildren } from './StockChartChildren';

/** @private */
interface StockChartCollectionProps {
    /** @private */
    children?: ReactNode;
}

/** @private */
type StockChartSeriesProperty = StockChartSeriesProps & {
    /** @private */
    children?: ReactNode;
};

/**
 * Wraps children with their order inside the collection.
 *
 * @param {ReactNode} children - Children.
 * @returns {ReactNode} The ordered children.
 */
function withOrder(children: ReactNode): ReactNode {
    let order: number = 0;
    return Children.map(children, (child: ReactNode): ReactNode => {
        if (!isValidElement(child)) { return child; }
        const value: number = order++;
        return <OrderContext.Provider value={value}>{child}</OrderContext.Provider>;
    });
}

/**
 * Properties without `children`.
 *
 * @template T
 * @param {T} props - Properties.
 * @returns {Omit<T, 'children'>} The properties.
 */
function stripChildren<T extends { children?: ReactNode }>(props: T): Omit<T, 'children'> {
    const { children: _children, ...rest } = props;
    void _children;
    return rest;
}

/**
 * Collection of `StockChartSeries`. The first series is the primary financial series.
 *
 * @param {StockChartCollectionProps} props - Collection children.
 * @returns {JSX.Element} The ordered children.
 * @private
 */
export function StockChartSeriesCollection(props: StockChartCollectionProps): JSX.Element {
    const registration: StockChartRegistration | null = useRegistration();
    useLayoutEffect((): (() => void) => {
        registration?.setCollection('series', true);
        return (): void => registration?.setCollection('series', false);
    }, [registration]);
    return <>{withOrder(props.children)}</>;
}

/**
 * A Stock Chart series.
 *
 * @param {StockChartSeriesProps} props - Series configuration.
 * @returns {null} Renders nothing.
 * @private
 */
export function StockChartSeries(props: StockChartSeriesProperty): JSX.Element {
    const registration: StockChartRegistration | null = useRegistration();
    const order: number = useContext(OrderContext);
    const key: string = useId();
    useLayoutEffect((): void => {
        registration?.setSeries(key, order, stripChildren(props));
    });
    useLayoutEffect((): (() => void) => (): void => registration?.setSeries(key, order, null), [registration, key, order]);
    return <StockChartSeriesChildren seriesKey={key}>{props.children}</StockChartSeriesChildren>;
}

/**
 * Collection of `StockChartPeriod` buttons.
 *
 * @param {StockChartCollectionProps} props - Collection children.
 * @returns {JSX.Element} The ordered children.
 * @private
 */
export function StockChartPeriods(props: StockChartCollectionProps): JSX.Element {
    const registration: StockChartRegistration | null = useRegistration();
    useLayoutEffect((): (() => void) => {
        registration?.setCollection('periods', true);
        return (): void => registration?.setCollection('periods', false);
    }, [registration]);
    return <>{withOrder(props.children)}</>;
}

/**
 * A period button of the period selector.
 *
 * @param {StockChartPeriodProps} props - Period configuration.
 * @returns {null} Renders nothing.
 * @private
 */
export function StockChartPeriod(props: StockChartPeriodProps): null {
    const registration: StockChartRegistration | null = useRegistration();
    const order: number = useContext(OrderContext);
    const key: string = useId();
    useLayoutEffect((): void => {
        registration?.setPeriod(key, order, { ...props });
    });
    useLayoutEffect((): (() => void) => (): void => registration?.setPeriod(key, order, null), [registration, key, order]);
    return null;
}

/**
 * Registers the properties of a settings child.
 *
 * @param {SettingsKind} kind - Settings kind.
 * @param {object} props - Settings.
 * @returns {void}
 */
function useSettings(kind: SettingsKind, props: object): void {
    const registration: StockChartRegistration | null = useRegistration();
    useLayoutEffect((): void => {
        registration?.setSettings(kind, stripChildren(props));
    });
    useLayoutEffect((): (() => void) => (): void => registration?.setSettings(kind, null), [registration, kind]);
}

/**
 * Top toolbar configuration.
 *
 * @param {StockChartToolbarSettingsProps} props - Settings.
 * @returns {null} Renders nothing.
 * @private
 */
export function StockChartToolbarSettings(props: StockChartToolbarSettingsProps): null {
    useSettings('toolbar', props);
    return null;
}

/**
 * Range Navigator configuration.
 *
 * @param {StockChartRangeNavigatorSettingsProps} props - Settings.
 * @returns {null} Renders nothing.
 * @private
 */
export function StockChartRangeNavigatorSettings(props: StockChartRangeNavigatorSettingsProps): null {
    useSettings('rangeNavigator', props);
    return null;
}

/**
 * Drawing Tool configuration.
 *
 * @param {StockChartDrawingToolSettingsProps} props - Settings.
 * @returns {null} Renders nothing.
 * @private
 */
export function StockChartDrawingToolSettings(props: StockChartDrawingToolSettingsProps): null {
    useSettings('drawingTool', props);
    return null;
}

/**
 * Data Table configuration.
 *
 * @param {StockChartDataTableSettingsProps} props - Settings.
 * @returns {null} Renders nothing.
 * @private
 */
export function StockChartDataTableSettings(props: StockChartDataTableSettingsProps): null {
    useSettings('dataTable', props);
    return null;
}

/**
 * Legend configuration.
 *
 * @param {StockChartLegendSettingsProps} props - Settings.
 * @returns {null} Renders nothing.
 * @private
 */
export function StockChartLegendSettings(props: StockChartLegendSettingsProps): null {
    useSettings('legend', props);
    return null;
}

/**
 * Tooltip configuration.
 *
 * @param {StockChartTooltipSettingsProps} props - Settings.
 * @returns {null} Renders nothing.
 * @private
 */
export function StockChartTooltipSettings(props: StockChartTooltipSettingsProps): null {
    useSettings('tooltip', props);
    return null;
}
