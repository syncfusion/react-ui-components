import { useEffect, useRef, useState } from 'react';

/**
 * Render notification registries shared by the Chart and the Pie Chart components.
 *
 * Components of a chart subscribe to "render version" registries and re-render when another part of the same chart
 * asks them to (for example after zooming, panning, a legend click or a data update). These registries are module
 * level, so they are shared by every chart on a page.
 *
 * Earlier every notification was broadcast to the subscribers of every chart. Each subscriber stored the notification
 * in React state and only compared the chart id afterwards, so an interaction or an animation in one chart re-rendered
 * (and re-ran the effects of) the subscribed components of all the other charts as well. With many charts on a page
 * the cost of every interaction and animation frame grew with the number of charts. The chart id is now compared
 * before the subscriber is called, so the other charts are not touched.
 *
 * Delivery rules (compatible with the earlier behavior, where the subscribers ignored notifications of other charts):
 * - A notification for a chart reaches the subscribers of that chart and the subscribers that are not bound to a chart.
 * - A notification without a chart id reaches every subscriber.
 *
 * @private
 */

/**
 * Version information delivered by a render version registry.
 *
 * @private
 */
export interface VersionInfo {
    /** The version counter of the chart that triggered the notification. */
    version: number;
    /** The id of the chart that triggered the notification, or `'default'` when it is not bound to a chart. */
    id: string;
}

/**
 * Identifier used when a render request or a subscription is not bound to a specific chart.
 *
 * @private
 */
export const UNSCOPED_ID: string = 'default';

/**
 * Identifies the chart a subscriber belongs to. Either a chart id, or a function that returns the current chart id.
 * A function is preferred because the chart id is then read when a notification arrives, so it stays correct when the
 * `id` of the chart changes at runtime.
 *
 * @private
 */
export type ChartIdSource = string | (() => string | undefined);

/**
 * A subscriber of a scoped registry.
 *
 * @private
 */
interface ScopedListener<T> {
    /** Called with the notification. */
    listener: (info: T) => void;
    /** Returns the chart the subscriber belongs to, or `undefined` for a subscriber that is not bound to a chart. */
    getChartId: () => string | undefined;
}

/**
 * A listener registry that delivers chart specific notifications only to the subscribers of that chart.
 *
 * @private
 */
export type ScopedListenerRegistry<T> = Set<ScopedListener<T>>;

/**
 * Creates an empty scoped listener registry.
 *
 * @returns {ScopedListenerRegistry} The new registry.
 * @private
 */
export function createScopedRegistry<T>(): ScopedListenerRegistry<T> {
    return new Set<ScopedListener<T>>();
}

/**
 * Converts a chart id source into a function that returns the chart id.
 *
 * @param {ChartIdSource} [chartId] - A chart id, or a function that returns the chart id.
 * @returns {Function} A function that returns the chart id, or `undefined` for a subscriber not bound to a chart.
 * @private
 */
export function toChartIdGetter(chartId?: ChartIdSource): () => string | undefined {
    if (typeof chartId === 'function') {
        return chartId;
    }
    const id: string | undefined = chartId && chartId !== UNSCOPED_ID ? chartId : undefined;
    return () => id;
}

/**
 * Adds a listener to a scoped registry.
 *
 * @param {ScopedListenerRegistry} registry - The registry to add the listener to.
 * @param {ChartIdSource | undefined} chartId - The chart the listener belongs to. When omitted the listener receives every notification.
 * @param {Function} listener - The listener to add.
 * @returns {Function} A function that removes the listener.
 * @private
 */
export function subscribeScoped<T>(registry: ScopedListenerRegistry<T>, chartId: ChartIdSource | undefined,
                                   listener: (info: T) => void): () => void {
    const entry: ScopedListener<T> = { listener, getChartId: toChartIdGetter(chartId) };
    registry.add(entry);
    return () => { registry.delete(entry); };
}

/**
 * Notifies the listeners of a scoped registry.
 *
 * @param {ScopedListenerRegistry} registry - The registry whose listeners are notified.
 * @param {string} chartId - The chart the notification is meant for, or `'default'` for every chart.
 * @param {*} info - The value passed to the listeners.
 * @returns {void}
 * @private
 */
export function notifyScoped<T>(registry: ScopedListenerRegistry<T>, chartId: string, info: T): void {
    // Copy before iterating, so listeners added or removed by a notified component do not affect this pass.
    const entries: ScopedListener<T>[] = Array.from(registry);
    for (const entry of entries) {
        if (!registry.has(entry)) {
            continue;
        }
        if (chartId !== UNSCOPED_ID) {
            const ownChartId: string | undefined = entry.getChartId();
            if (ownChartId && ownChartId !== chartId) {
                continue;
            }
        }
        entry.listener(info);
    }
}

/**
 * Subscribes a component to a version registry and returns the latest version information received.
 *
 * @param {ScopedListenerRegistry} registry - The registry to subscribe to.
 * @param {object} versions - The version counters of the registry, by chart id.
 * @param {ChartIdSource} [chartId] - The chart the component belongs to. When omitted, the component receives the notifications of every chart.
 * @returns {VersionInfo} The latest version information.
 * @private
 */
export function useScopedVersion(registry: ScopedListenerRegistry<VersionInfo>, versions: { [chartId: string]: number },
                                 chartId?: ChartIdSource): VersionInfo {
    // The initial value keeps the earlier semantics: it only refers to a chart when a chart id string is given,
    // so components do not mistake the initial value for a notification of their own chart.
    const id: string = typeof chartId === 'string' && chartId ? chartId : UNSCOPED_ID;

    if (versions[id as string] === undefined) {
        versions[id as string] = 0;
    }

    const [versionInfo, setVersionInfo] = useState<VersionInfo>({
        version: versions[id as string],
        id
    });

    // Keep the latest id source without re-subscribing on every render.
    const chartIdRef: React.RefObject<ChartIdSource | undefined> = useRef<ChartIdSource | undefined>(chartId);
    chartIdRef.current = chartId;

    useEffect(() => {
        return subscribeScoped(registry, () => toChartIdGetter(chartIdRef.current)(), (info: VersionInfo) => {
            setVersionInfo(info);
        });
    }, []);

    return versionInfo;
}

/**
 * Subscribes a component to a registry whose notifications carry a plain counter, and returns the latest counter received.
 *
 * @param {ScopedListenerRegistry} registry - The registry to subscribe to.
 * @param {number} initialValue - The current counter value.
 * @param {ChartIdSource} [chartId] - The chart the component belongs to. When omitted, the component receives the notifications of every chart.
 * @returns {number} The latest counter value.
 * @private
 */
export function useScopedCounter(registry: ScopedListenerRegistry<number>, initialValue: number, chartId?: ChartIdSource): number {
    const [version, setVersion] = useState(initialValue);

    // Keep the latest id source without re-subscribing on every render.
    const chartIdRef: React.RefObject<ChartIdSource | undefined> = useRef<ChartIdSource | undefined>(chartId);
    chartIdRef.current = chartId;

    useEffect(() => {
        return subscribeScoped(registry, () => toChartIdGetter(chartIdRef.current)(), setVersion);
    }, []);

    return version;
}

/**
 * Increments the version of a chart and notifies the subscribers of that chart.
 *
 * @param {ScopedListenerRegistry} registry - The registry to notify.
 * @param {object} versions - The version counters of the registry, by chart id.
 * @param {string} [chartId] - The chart to notify. When omitted every subscriber is notified.
 * @returns {void}
 * @private
 */
export function triggerScopedVersion(registry: ScopedListenerRegistry<VersionInfo>, versions: { [chartId: string]: number },
                                     chartId?: string): void {
    const id: string = chartId || UNSCOPED_ID;
    versions[id as string] = (versions[id as string] || 0) + 1;
    notifyScoped(registry, id, { version: versions[id as string], id });
}
