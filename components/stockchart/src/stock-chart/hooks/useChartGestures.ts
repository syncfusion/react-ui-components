import { useEffect, useRef, type RefObject } from 'react';
import type { NumericRange } from '../base/internal-interfaces';
import type { StockChartRangeSource } from '../base/enum';
import type { XMapping } from '../utils/helper';

/** Smallest visible window, in bars. */
const MIN_VISIBLE_BARS: number = 5;
/** Pointer travel (px) before a press turns into a pan, so plain clicks still select bars. */
const PAN_THRESHOLD: number = 3;
/** Zoom sensitivity per wheel pixel; a 100 px mouse notch zooms by about 22 %. */
const WHEEL_ZOOM_RATE: number = 0.002;
/** Largest wheel delta (px) applied in one frame. */
const WHEEL_DELTA_LIMIT: number = 250;
/** Elements that own their pointer gestures (drawings, handles, legend, dialogs). */
const OWN_GESTURE_SELECTOR: string = '[data-drawing-ui], [data-drawing-id], [data-drawing-handle]';

/**
 * Latest inputs of the chart gestures.
 *
 * @private
 */
export interface ChartGestureInputs {
    mapping: XMapping | null;
    /** Plot area in the coordinate space of the chart container. */
    plot: { x: number; y: number; width: number; height: number } | null;
    visibleRange: NumericRange | null;
    fullRange: NumericRange | null;
    barCount: number;
    rtl: boolean;
    mouseWheel: boolean;
    pan: boolean;
    /** The active drawing tool: panning applies to the Select and Pan tools only. */
    activeTool: string;
    commitRange: (range: NumericRange, source: StockChartRangeSource, periodIndex: number | undefined, isInteraction: boolean) => boolean;
}

/**
 * Computes the window after zooming by `factor` around the axis value `anchor`, kept inside the full range.
 *
 * @param {number} start - Visible start (axis units).
 * @param {number} end - Visible end (axis units).
 * @param {number} anchor - Value that stays under the pointer (axis units).
 * @param {number} factor - Span multiplier (< 1 zooms in).
 * @param {number} lo - Full-range start (axis units).
 * @param {number} hi - Full-range end (axis units).
 * @param {number} minSpan - Smallest span (axis units).
 * @returns {[number, number]} The new window.
 * @private
 */
export function zoomWindow(start: number, end: number, anchor: number, factor: number, lo: number, hi: number,
                           minSpan: number): [number, number] {
    const span: number = end - start;
    const fullSpan: number = hi - lo;
    const next: number = Math.min(fullSpan, Math.max(Math.min(minSpan, fullSpan), span * factor));
    const ratio: number = span > 0 ? (anchor - start) / span : 0.5;
    return shiftInside(anchor - ratio * next, next, lo, hi);
}

/**
 * Moves a window of fixed span so it lies inside `[lo, hi]`.
 *
 * @param {number} start - Proposed start.
 * @param {number} span - Span.
 * @param {number} lo - Lower bound.
 * @param {number} hi - Upper bound.
 * @returns {[number, number]} The window.
 * @private
 */
export function shiftInside(start: number, span: number, lo: number, hi: number): [number, number] {
    const s: number = Math.min(Math.max(start, lo), Math.max(lo, hi - span));
    return [s, Math.min(hi, s + span)];
}

/**
 * Normalizes a wheel delta to pixels.
 *
 * @param {WheelEvent} e - Wheel event.
 * @param {number} pageHeight - Height used for page-based deltas.
 * @returns {number} Delta in pixels.
 */
function wheelPixels(e: WheelEvent, pageHeight: number): number {
    const delta: number = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    return e.deltaMode === 1 ? delta * 16 : e.deltaMode === 2 ? delta * pageHeight : delta;
}

/**
 * Mouse-wheel zooming and drag panning of the price chart, driven through the controlled visible range.
 *
 * The packaged Chart's own wheel / pan / toolbar zooming leaves it in a state where later axis `minimum` / `maximum`
 * updates are ignored (the price axis stops fitting the visible bars and replaced or appended data keeps the old axis).
 * Routing these gestures through `commitRange`, like the Range Navigator and the period buttons, keeps every axis update
 * flowing through props.
 *
 * @param {RefObject<HTMLDivElement | null>} containerRef - Chart container.
 * @param {RefObject<ChartGestureInputs>} inputs - Latest inputs.
 * @param {boolean} enabled - The chart has data.
 * @returns {void}
 * @private
 */
export function useChartGestures(containerRef: RefObject<HTMLDivElement | null>, inputs: RefObject<ChartGestureInputs>,
                                 enabled: boolean): void {
    const frame: RefObject<number> = useRef<number>(0);
    useEffect((): (() => void) | undefined => {
        const container: HTMLDivElement | null = containerRef.current;
        if (!enabled || !container) { return undefined; }
        let wheelDelta: number = 0;
        let wheelX: number = 0;
        let pan: { pointerId: number; x0: number; start: number; end: number; active: boolean; dx: number } | null = null;
        const local: (clientX: number, clientY: number) => { x: number; y: number } =
            (clientX: number, clientY: number): { x: number; y: number } => {
                const r: DOMRect = container.getBoundingClientRect();
                return { x: clientX - r.left, y: clientY - r.top };
            };
        const inPlot: (p: { x: number; y: number }) => boolean = (p: { x: number; y: number }): boolean => {
            const plot: ChartGestureInputs['plot'] = inputs.current.plot;
            return !!plot && p.x >= plot.x && p.x <= plot.x + plot.width && p.y >= plot.y && p.y <= plot.y + plot.height;
        };
        const axisBounds: () => { lo: number; hi: number; minSpan: number } | null = (): { lo: number; hi: number; minSpan: number } |
        null => {
            const { mapping, fullRange, barCount } = inputs.current;
            if (!mapping || !fullRange) { return null; }
            const lo: number = mapping.toAxis(fullRange.start);
            const hi: number = mapping.toAxis(fullRange.end);
            if (!isFinite(lo) || !isFinite(hi) || hi <= lo) { return null; }
            return { lo, hi, minSpan: (hi - lo) / Math.max(1, barCount - 1) * MIN_VISIBLE_BARS };
        };
        const commit: (start: number, end: number) => void = (start: number, end: number): void => {
            const { mapping, commitRange } = inputs.current;
            if (mapping) { commitRange({ start: mapping.toTime(start), end: mapping.toTime(end) }, 'Chart', undefined, true); }
        };
        const flush: () => void = (): void => {
            frame.current = 0;
            const { mapping, visibleRange, plot, rtl } = inputs.current;
            const bounds: { lo: number; hi: number; minSpan: number } | null = axisBounds();
            if (!mapping || !visibleRange || !plot || !bounds) { wheelDelta = 0; return; }
            if (pan && pan.active) {
                const span: number = pan.end - pan.start;
                const shift: number = (rtl ? pan.dx : -pan.dx) / plot.width * span;
                const [s, e] = shiftInside(pan.start + shift, span, bounds.lo, bounds.hi);
                commit(s, e);
            }
            if (wheelDelta !== 0) {
                const delta: number = Math.max(-WHEEL_DELTA_LIMIT, Math.min(WHEEL_DELTA_LIMIT, wheelDelta));
                wheelDelta = 0;
                const start: number = mapping.toAxis(visibleRange.start);
                const end: number = mapping.toAxis(visibleRange.end);
                const fraction: number = Math.min(1, Math.max(0, (wheelX - plot.x) / plot.width));
                const anchor: number = start + (rtl ? 1 - fraction : fraction) * (end - start);
                const [s, e] = zoomWindow(start, end, anchor, Math.exp(delta * WHEEL_ZOOM_RATE), bounds.lo, bounds.hi, bounds.minSpan);
                if (Math.abs(s - start) > 1e-9 || Math.abs(e - end) > 1e-9) { commit(s, e); }
            }
        };
        const schedule: () => void = (): void => {
            if (!frame.current) { frame.current = window.requestAnimationFrame(flush); }
        };
        const onWheel: (e: WheelEvent) => void = (e: WheelEvent): void => {
            if (!inputs.current.mouseWheel || e.ctrlKey && e.deltaMode !== 0) { return; }
            const target: Element | null = e.target instanceof Element ? e.target : null;
            const p: { x: number; y: number } = local(e.clientX, e.clientY);
            if (target && target.closest(OWN_GESTURE_SELECTOR) || !inPlot(p)) { return; }
            e.preventDefault();
            wheelDelta += wheelPixels(e, inputs.current.plot ? inputs.current.plot.height : 400);
            wheelX = p.x;
            schedule();
        };
        const onMove: (e: PointerEvent) => void = (e: PointerEvent): void => {
            if (!pan || e.pointerId !== pan.pointerId) { return; }
            pan.dx = e.clientX - pan.x0;
            if (!pan.active && Math.abs(pan.dx) >= PAN_THRESHOLD) {
                pan.active = true;
                container.classList.add('sf-stock-chart-panning');
            }
            if (pan.active) { schedule(); }
        };
        const end: (e: PointerEvent) => void = (e: PointerEvent): void => {
            if (!pan || e.pointerId !== pan.pointerId) { return; }
            pan = null;
            container.classList.remove('sf-stock-chart-panning');
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
        };
        const onDown: (e: PointerEvent) => void = (e: PointerEvent): void => {
            const s: ChartGestureInputs = inputs.current;
            const target: Element | null = e.target instanceof Element ? e.target : null;
            if (pan || e.button !== 0 || !e.isPrimary || !s.pan || (s.activeTool !== 'Select' && s.activeTool !== 'Pan') ||
                !s.mapping || !s.visibleRange || target && target.closest(OWN_GESTURE_SELECTOR) || !inPlot(local(e.clientX, e.clientY))) {
                return;
            }
            pan = { pointerId: e.pointerId, x0: e.clientX, start: s.mapping.toAxis(s.visibleRange.start),
                end: s.mapping.toAxis(s.visibleRange.end), active: false, dx: 0 };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', end);
            window.addEventListener('pointercancel', end);
        };
        container.addEventListener('wheel', onWheel, { passive: false });
        container.addEventListener('pointerdown', onDown);
        return (): void => {
            container.removeEventListener('wheel', onWheel);
            container.removeEventListener('pointerdown', onDown);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
            container.classList.remove('sf-stock-chart-panning');
            if (frame.current) { window.cancelAnimationFrame(frame.current); frame.current = 0; }
        };
    }, [containerRef, inputs, enabled]);
}
