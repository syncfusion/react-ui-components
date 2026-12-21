import { Chart } from '../base/internal-interfaces';
import {
    ChartIdSource, createScopedRegistry, ScopedListenerRegistry, triggerScopedVersion, useScopedVersion, VersionInfo
} from '../../common/scoped-render-registry';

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
const chartEventHandlers: { [chartId: string]: EventHandlers } = {};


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
    const id: string = chartId as string;

    // Initialize handlers for this chart ID if they don't exist
    if (!chartEventHandlers[id as string]) {
        chartEventHandlers[id as string] = {
            click: [],
            mouseDown: [],
            mouseMove: [],
            mouseUp: [],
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
 * @param {ChartEventArg} args - Chart event arguments.
 * @returns {void} - No return value
 * @private
 */
export function callChartEventHandlers(
    eventType: EventType,
    e: MouseEvent | TouchEvent | WheelEvent,
    chart: Chart,
    ...args: (ChartEventArg | { x?: number; y?: number; targetId?: string } | boolean)[]
): void {
    const chartId: string = chart?.element?.id;

    // Call handlers registered for this specific chart
    if (chartEventHandlers[chartId as string] && Object.prototype.hasOwnProperty.call(chartEventHandlers[chartId as string], eventType)) {
        for (const handler of chartEventHandlers[chartId as string][eventType as string]) {
            handler(e, chart, ...args);
        }
    }

}
/**
 * Render notification registries of the Pie Chart.
 *
 * Each registry delivers a notification only to the subscribers of the chart that triggered it (see
 * `scoped-render-registry`). Earlier every notification was broadcast to every Pie Chart on the page, so a legend
 * click, a data update or an animation frame in one Pie Chart re-rendered, and re-ran the effects of, the subscribed
 * components of all the other Pie Charts.
 */

// For center label render version
const centerLabelVersions: { [chartId: string]: number } = {};
const centerLabelListeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();

/**
 * Hook to register center label change trigger function
 *
 * @returns {Function} Function to trigger center label updates
 */
export const useRegisterCenterLabelRender: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(centerLabelListeners, centerLabelVersions, chartId);
    };
};

/**
 * Hook to subscribe to center label changes
 *
 * @param {ChartIdSource} [chartId] - Optional chart ID, or a function returning it. When provided, only the changes of this chart are received.
 * @returns {VersionInfo} The current version info for center label changes
 */
export const useCenterLabelRenderVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource): VersionInfo => {
    return useScopedVersion(centerLabelListeners, centerLabelVersions, chartId);
};

const seriesRenderVersions: { [chartId: string]: number } = {};
const listeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();

export const useRegisterChartRender: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(listeners, seriesRenderVersions, chartId);
    };
};

export const useChartRenderVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource) => {
    return useScopedVersion(listeners, seriesRenderVersions, chartId);
};

// For series render version
const legendSeriesRenderVersions: {[chartId: string]: number} = {};
const seriesListeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();
export const useRegisterSeriesRender: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(seriesListeners, legendSeriesRenderVersions, chartId);
    };
};
export const useSeriesRenderVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource) => {
    return useScopedVersion(seriesListeners, legendSeriesRenderVersions, chartId);
};

// Legend manual update hooks
const legendUpdateVersions: { [chartId: string]: number } = {};
const legendUpdateListeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();

export const useRegisterLegendUpdate: () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(legendUpdateListeners, legendUpdateVersions, chartId);
    };
};

export const useLegendUpdateVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource): VersionInfo => {
    return useScopedVersion(legendUpdateListeners, legendUpdateVersions, chartId);
};

const pieAnnotationVersions: {[chartId: string]: number} = {};
const pieAnnotationListeners: ScopedListenerRegistry<VersionInfo> = createScopedRegistry<VersionInfo>();
export const useRegisterPieAnnotationRender : () => (chartId?: string) => void = () => {
    return (chartId?: string) => {
        triggerScopedVersion(pieAnnotationListeners, pieAnnotationVersions, chartId);
    };
};
export const usePieAnnotationRenderVersion: (chartId?: ChartIdSource) => VersionInfo = (chartId?: ChartIdSource) => {
    return useScopedVersion(pieAnnotationListeners, pieAnnotationVersions, chartId);
};
