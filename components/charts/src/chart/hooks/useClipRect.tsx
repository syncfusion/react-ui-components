import { JSX } from 'react';
import { Chart, Rect } from '../chart-area/chart-interfaces';
import {
    ChartIdSource, createScopedRegistry, notifyScoped, ScopedListenerRegistry, triggerScopedVersion, UNSCOPED_ID,
    useScopedCounter, useScopedVersion, VersionInfo
} from '../../common/scoped-render-registry';

export type { ChartIdSource } from '../../common/scoped-render-registry';
/**
 * A registered clip rectangle setter and the chart it belongs to.
 */
interface ClipRectSetterEntry {
    setter: (clipRect: Rect) => void;
    getChartId: () => string | undefined;
}

/**
 * Registered clip rectangle setters, most recent last. Each chart registers its own setter, so the axes of a chart
 * update the clip rectangle of that chart only. Earlier a single setter was shared by all the charts on a page: the
 * axes of every chart updated (and re-rendered) the chart area of the chart that was mounted last.
 */
const clipRectSetters: ClipRectSetterEntry[] = [];

export const useRegisterClipRectSetter: () => (fn: (clipRect: Rect) => void, chartId?: string | (() => string | undefined)) => void
    = () => {
        return (fn: (clipRect: Rect) => void, chartId?: string | (() => string | undefined)) => {
            const getChartId: () => string | undefined = typeof chartId === 'function' ? chartId : () => chartId;
            clipRectSetters.push({ setter: fn, getChartId });
        };
    };

export const useUnregisterClipRectSetter: () => (fn?: (clipRect: Rect) => void) => void = () => {
    return (fn?: (clipRect: Rect) => void) => {
        if (!fn) {
            clipRectSetters.length = 0;
            return;
        }
        for (let i: number = clipRectSetters.length - 1; i >= 0; i--) {
            if (clipRectSetters[i as number].setter === fn) {
                clipRectSetters.splice(i, 1);
            }
        }
    };
};

/**
 * Returns the clip rectangle setter of a chart.
 *
 * @param {string} [chartId] - The chart id. When omitted, the most recently registered setter is returned.
 * @returns {Function | null} The setter, or `null` when none is registered.
 * @private
 */
export const useClipRectSetter: (chartId?: string) => ((clipRect: Rect) => void) | null = (chartId?: string) => {
    for (let i: number = clipRectSetters.length - 1; i >= 0; i--) {
        const entry: ClipRectSetterEntry = clipRectSetters[i as number];
        if (!chartId || entry.getChartId() === chartId) {
            return entry.setter;
        }
    }
    return null;
};

const axisRenderVersions: {[chartId: string]: number} = {};
const axisRenderListeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();

export const useRegisterAxisRender: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(axisRenderListeners, axisRenderVersions, chartId);
    };
};

export const useAxisRenderVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource) => {
    return useScopedVersion(axisRenderListeners, axisRenderVersions, chartId);
};

// For series render version
const seriesRenderVersions: {[chartId: string]: number} = {};
const seriesListeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();

export const useRegisterSeriesRender: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(seriesListeners, seriesRenderVersions, chartId);
    };
};

export const useSeriesRenderVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource) => {
    return useScopedVersion(seriesListeners, seriesRenderVersions, chartId);
};

let zoomToolkitVersion: number = 0;
const zoomToolkitListeners: ScopedListenerRegistry<number> = createScopedRegistry<number>();

export const useRegisterZoomToolkitVisibility: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        zoomToolkitVersion++;
        notifyScoped(zoomToolkitListeners, chartId || UNSCOPED_ID, zoomToolkitVersion);
    };
};

export const useZoomToolkitVisibility: (chartId?: ChartIdSource) => number = (chartId?: ChartIdSource): number => {
    return useScopedCounter(zoomToolkitListeners, zoomToolkitVersion, chartId);
};

/**
 * Represents a generic event handler for chart interactions.
 *
 * @param {Event} e - The DOM event object triggered by the user interaction.
 * @param {Chart} chart - The chart instance associated with the event.
 * @param args - Additional optional arguments that may include:
 *   - `number`, `string`, `boolean`, `null`, or `undefined`
 *   - An object with optional properties:
 *     - `x`: The x-coordinate related to the event.
 *     - `y`: The y-coordinate related to the event.
 *     - `targetId`: Identifier of the target element involved in the event.
 *
 * @private
 */
export type ChartEventHandler = (
    e: Event,
    chart: Chart,
    ...args: (number | string | boolean | null | undefined | { x?: number; y?: number; targetId?: string })[]
) => void;
type EventType = 'click' | 'mouseMove' | 'mouseDown' | 'mouseUp' | 'mouseWheel' | 'mouseLeave';

interface EventHandlers {
    [key: string]: ChartEventHandler[];
}

// Initialize with chart-specific event types
const chartEventHandlers: {[chartId: string]: EventHandlers} = {};


/**
 * Registers an event handler for a specific chart event type.
 *
 * @param {EventType} eventType - The type of chart event to listen for (e.g., 'click', 'hover').
 * @param {ChartEventHandler} handler - The function to handle the event when triggered.
 * @param {string} chartId - Optional identifier for the chart instance. Defaults to 'default' if not provided.
 * @returns {void} A function that can be called to unregister the event handler.
 * @private
 */
export function registerChartEventHandler(
    eventType: EventType,
    handler: ChartEventHandler,
    chartId?: string
): () => void {
    const id: string = chartId || 'default';

    // Initialize handlers for this chart ID if they don't exist
    if (!chartEventHandlers[id as string]) {
        chartEventHandlers[id as string] = {
            click: [],
            mouseDown: [],
            mouseMove: [],
            mouseUp: [],
            mouseWheel: [],
            mouseLeave: []
        };
    }

    if (Object.prototype.hasOwnProperty.call(chartEventHandlers[id as string], eventType)) {
        chartEventHandlers[id as string][eventType as string].push(handler);
        return () => {
            if (chartEventHandlers[id as string] && Object.prototype.hasOwnProperty.call(chartEventHandlers[id as string], eventType)) {
                chartEventHandlers[id as string][eventType as string] =
                    chartEventHandlers[id as string][eventType as string].filter((h: ChartEventHandler) => h !== handler);
            }
        };
    }
    return () => { /* No-op if eventType is invalid */ };
}

/**
 * Defines the value type for chart event, loaction and target.
 *
 * @private
 */
export type ChartEventArg = number | string | boolean | null | undefined;

/**
 * Represents a location in chart coordinate space.
 *
 * @private
 */
export type ChartLocationArg = { x: number; y: number };

/**
 * Represents a reference to a chart target element.
 *
 * @private
 */
export type ChartTargetArg = { targetId: string };

/**
 * Calls all registered handlers for a specific event type
 *
 * @param {EventType} eventType - Type of event to trigger
 * @param {MouseEvent|TouchEvent|WheelEvent} e - The event object
 * @param {Chart} chart - The chart instance
 * @param {...any} args - Additional arguments to pass to handlers
 * @returns {void}
 * @private
 */
export function callChartEventHandlers(
    eventType: EventType,
    e: MouseEvent | TouchEvent | WheelEvent,
    chart: Chart,
    ...args: (ChartEventArg | ChartLocationArg | ChartTargetArg)[]
): void {
    const chartId: string = chart && chart.element ? chart.element.id : 'default';

    // Call handlers registered for this specific chart
    if (chartEventHandlers[chartId as string] && Object.prototype.hasOwnProperty.call(chartEventHandlers[chartId as string], eventType)) {
        for (const handler of chartEventHandlers[chartId as string][eventType as string]) {
            handler(e, chart, ...args);
        }
    }

    // Also call default handlers for backward compatibility
    if (chartId !== 'default' && chartEventHandlers['default'] &&
        Object.prototype.hasOwnProperty.call(chartEventHandlers['default'], eventType)) {
        for (const handler of chartEventHandlers['default'][eventType as string]) {
            handler(e, chart, ...args);
        }
    }
}

// Shorthand for zoom rect setter (keeping for backward compatibility)
let zoomRectSetter: ((rect: JSX.Element | null) => void) | null = null;
/**
 * Registers a function to set the zoom rectangle
 *
 * @param {Function} setter - Function to set the zoom rectangle
 * @returns {void}
 * @private
 */
export function registerZoomRectSetter(setter: (rect: JSX.Element | null) => void): void {
    zoomRectSetter = setter;
}

/**
 * Unregisters the zoom rectangle setter if currently registered.
 * Useful for cleanup when a component unmounts to avoid retaining closures.
 *
 * @returns {void} Nothing — clears the registered zoom rectangle setter.
 * @private
 */
export function unregisterZoomRectSetter(): void {
    zoomRectSetter = null;
}

/**
 * Returns the current zoom rectangle setter
 *
 * @returns {Function|null} The current zoom rectangle setter or null
 * @private
 */
export function getZoomRectSetter(): ((rect: JSX.Element | null) => void) | null {
    return zoomRectSetter;
}

const axisVersion: { [chartId: string]: number } = {};
const axisListeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();

export const useRegisterAxesRender: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(axisListeners, axisVersion, chartId);
    };
};

export const useAxesRendereVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource) => {
    return useScopedVersion(axisListeners, axisVersion, chartId);
};

const legendShapeVersions: {[chartId: string]: number} = {};
const legendShapeListeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();

/**
 * Hook to register legend shape change trigger function
 *
 * @returns {Function} Function to trigger legend shape updates
 */
export const useRegisterLegendShapeRender: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(legendShapeListeners, legendShapeVersions, chartId);
    };
};

/**
 * Hook to subscribe to legend shape changes
 *
 * @param {ChartIdSource} [chartId] - Optional chart ID, or a function returning it. When provided, only the changes of this chart are received.
 * @returns {VersionInfo} The current version info for legend shape changes
 */
export const useLegendShapeRenderVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource): VersionInfo => {
    return useScopedVersion(legendShapeListeners, legendShapeVersions, chartId);
};

let axisOutSideVersion: number = 0;
const axisOutsideListeres: ScopedListenerRegistry<number> = createScopedRegistry<number>();
export const useRegisterAxieOutsideRender: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        axisOutSideVersion++;
        setTimeout(() => {
            notifyScoped(axisOutsideListeres, chartId || UNSCOPED_ID, axisOutSideVersion);
        }, 0);
    };
};

export const useAxisOutsideRendereVersion: (chartId?: ChartIdSource) => number = (chartId?: ChartIdSource): number => {
    return useScopedCounter(axisOutsideListeres, axisOutSideVersion, chartId);
};

/**
 * Removes the render notification versions and the event handler lists stored for a chart that has been removed
 * from the page.
 *
 * @param {string} chartId - The id of the removed chart element.
 * @returns {void}
 * @private
 */
export function releaseChartRegistryEntries(chartId: string): void {
    delete axisRenderVersions[chartId as string];
    delete seriesRenderVersions[chartId as string];
    delete axisVersion[chartId as string];
    delete legendShapeVersions[chartId as string];
    delete chartEventHandlers[chartId as string];
}
