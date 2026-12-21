/**
 * Keeps pointer and keyboard input away from the packaged Chart while it rebuilds its layout.
 *
 * A series data change makes the packaged Chart reset its layout and measure it again. Until that measuring render has
 * committed, its `mousedown`, `mouseup`, `click`, `mouseenter`, `touchstart`, `touchend`, `keydown` and `keyup` handlers read
 * the (now empty) layout without a check and throw (`Cannot set properties of undefined (setting 'isTouch')`). With live data
 * this window opens on every update, so clicking the chart, or using a drawing tool on it, could raise script errors.
 *
 * The guard holds those events (capture phase on the Chart element) from the commit that changed the series until the
 * Chart's DOM has been rebuilt, then replays them in order, so no input is lost.
 */
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { IChart } from '@syncfusion/react-charts';

/** Events whose packaged handlers read the layout without a check. */
const GUARDED_EVENTS: string[] = ['mousedown', 'mouseup', 'click', 'mouseenter', 'touchstart', 'touchend', 'keydown', 'keyup'];
/** Longest time (ms) input is held when the Chart does not rebuild its layout after a change. */
export const GUARD_TIMEOUT: number = 250;

/** State shared by the guard's listeners. */
interface GuardState {
    pending: boolean;
    queue: Event[];
    replaying: WeakSet<Event>;
    timer: number;
}

/**
 * Copy of a held event for replay.
 *
 * @param {Event} e - Held event.
 * @returns {Event} A new event with the same type and properties.
 * @private
 */
export function cloneEvent(e: Event): Event {
    if (typeof TouchEvent !== 'undefined' && e instanceof TouchEvent) {
        return new TouchEvent(e.type, { bubbles: e.bubbles, cancelable: e.cancelable, composed: e.composed, altKey: e.altKey,
            ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, touches: Array.from(e.touches),
            targetTouches: Array.from(e.targetTouches), changedTouches: Array.from(e.changedTouches) });
    }
    if (e instanceof KeyboardEvent) { return new KeyboardEvent(e.type, e); }
    if (typeof PointerEvent !== 'undefined' && e instanceof PointerEvent) { return new PointerEvent(e.type, e); }
    if (e instanceof MouseEvent) { return new MouseEvent(e.type, e); }
    return new Event(e.type, e);
}

/**
 * Holds input to the packaged Chart while a change of `signature` is being laid out.
 *
 * @param {RefObject<IChart | null>} chart - Packaged Chart instance.
 * @param {unknown[]} signature - Values whose change makes the Chart rebuild its layout (series data, series types, ...).
 * @returns {void}
 * @private
 */
export function useChartEventGuard(chart: RefObject<IChart | null>, signature: unknown[]): void {
    const state: RefObject<GuardState> = useRef<GuardState>({ pending: false, queue: [], replaying: new WeakSet<Event>(), timer: 0 });
    const installed: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
    const release: RefObject<() => void> = useRef<() => void>((): void => undefined);
    const uninstall: RefObject<() => void> = useRef<() => void>((): void => undefined);

    // (Re)install the listeners on the current Chart element (the Chart remounts when its series change).
    useEffect((): void => {
        const element: HTMLElement | null = (chart.current?.element as HTMLElement | undefined) ?? null;
        if (element === installed.current) { return; }
        uninstall.current();
        installed.current = element;
        if (!element) { return; }
        const s: GuardState = state.current;
        const hold: (e: Event) => void = (e: Event): void => {
            if (!s.pending || s.replaying.has(e)) { return; }
            e.stopImmediatePropagation();
            s.queue.push(e);
        };
        release.current = (): void => {
            if (!s.pending) { return; }
            s.pending = false;
            window.clearTimeout(s.timer);
            const queued: Event[] = s.queue.splice(0);
            for (const e of queued) {
                const copy: Event = cloneEvent(e);
                s.replaying.add(copy);
                const target: EventTarget | null = e.target instanceof Node && e.target.isConnected ? e.target : element;
                (target ?? element).dispatchEvent(copy);
            }
        };
        GUARDED_EVENTS.forEach((type: string): void => element.addEventListener(type, hold, true));
        // The measuring render replaces the Chart's series layer; once that is committed the layout is available again.
        // (Crosshair or tooltip updates also change the DOM, so only the series layer counts.)
        const observer: MutationObserver = new MutationObserver((records: MutationRecord[]): void => {
            if (records.some(replacesSeriesLayer)) { release.current(); }
        });
        observer.observe(element, { childList: true, subtree: true });
        uninstall.current = (): void => {
            observer.disconnect();
            GUARDED_EVENTS.forEach((type: string): void => element.removeEventListener(type, hold, true));
        };
    });
    useEffect((): (() => void) => (): void => {
        uninstall.current();
        window.clearTimeout(state.current.timer);
    }, []);

    // A commit that changes the signature opens the window; the packaged Chart resets its layout in its effects right after.
    useLayoutEffect((): void => {
        const s: GuardState = state.current;
        s.pending = true;
        window.clearTimeout(s.timer);
        s.timer = window.setTimeout((): void => release.current(), GUARD_TIMEOUT);
    }, signature);
}

/**
 * Tells whether a DOM mutation removes or adds the Chart's series layer (`<id>_SeriesCollection`).
 *
 * @param {MutationRecord} record - Mutation.
 * @returns {boolean} `true` for a series-layer mutation.
 */
function replacesSeriesLayer(record: MutationRecord): boolean {
    const isLayer: (node: Node) => boolean = (node: Node): boolean => node instanceof Element && /_SeriesCollection$/.test(node.id);
    return Array.prototype.some.call(record.removedNodes, isLayer) || Array.prototype.some.call(record.addedNodes, isLayer);
}
