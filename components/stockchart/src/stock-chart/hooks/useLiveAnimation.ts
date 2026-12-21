/**
 * Animation of live data updates.
 *
 * The packaged Chart re-measures its whole layout whenever series data changes. With the series `animation` enabled it then
 * replays the initial reveal (the series disappears and is redrawn: a visible blink on every update), and its line morphing
 * writes coordinates such as `1.6e-8` back into paths as `1.6 e -8` (an invalid path). The Stock Chart therefore hands the
 * series animation to the packaged Chart only for the initial reveal, and animates later updates itself: when only the last
 * bar changed, or one bar was appended, the changed bars are tweened from their previous to their new values.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { StockChartAnimationProps } from '../base/interfaces';
import type { ChartAreaSeries } from '../renderer/StockChartChartArea';

/** A drawn bar. */
type Bar = ChartAreaSeries['data'][number];

/** Duration (ms) of an update animation when the series animation sets none. */
export const DEFAULT_UPDATE_DURATION: number = 300;
/** Series animation used when a series declares none (series are animated by default). */
const DEFAULT_SERIES_ANIMATION: StockChartAnimationProps = { enable: true, duration: 1000, delay: 0 };
/** Animation handed to the packaged Chart after the initial reveal: updates are tweened by the Stock Chart instead. */
const REVEALED: StockChartAnimationProps = { enable: false, duration: 0, delay: 0 };

/**
 * Effective animation of a series: the declared animation over the series defaults.
 *
 * @param {ChartAreaSeries} s - Chart series.
 * @returns {StockChartAnimationProps} The animation.
 */
function animationOf(s: ChartAreaSeries): StockChartAnimationProps {
    return { ...DEFAULT_SERIES_ANIMATION, ...s.animation };
}
/** A frame slower than this (ms) ends the running update animation at its final values. */
const SLOW_FRAME: number = 120;

/**
 * Index of the first bar that differs between two data arrays when the change is a live update: the same bars with only
 * the last bar changed, or one bar appended (the previous last bar may also have changed).
 *
 * @param {Bar[]} previous - Previous data.
 * @param {Bar[]} next - New data.
 * @returns {number} The index of the first changed bar, or -1 when the change is not a live update.
 * @private
 */
export function liveUpdateStart(previous: Bar[], next: Bar[]): number {
    if (!previous.length || (next.length !== previous.length && next.length !== previous.length + 1)) { return -1; }
    const last: number = previous.length - 1;
    const following: Iterator<Bar> = next.values();
    for (const bar of previous.slice(0, last)) {
        if (!sameBar(bar, following.next().value as Bar)) { return -1; }
    }
    const previousLast: Bar = previous.slice(last)[0] as Bar;
    const nextLast: Bar = next.slice(last, last + 1)[0] as Bar;
    if (+previousLast.x !== +nextLast.x) { return -1; }
    const changed: boolean = next.length !== previous.length || !sameBar(previousLast, nextLast);
    return changed ? last : -1;
}

/**
 * Tells whether two bars hold the same values.
 *
 * @param {Bar} a - First bar.
 * @param {Bar} b - Second bar.
 * @returns {boolean} `true` when equal.
 */
function sameBar(a: Bar, b: Bar): boolean {
    return +a.x === +b.x && a.open === b.open && a.high === b.high && a.low === b.low && a.close === b.close && a.volume === b.volume;
}

/**
 * Tells whether two series data arrays hold the same values.
 *
 * @param {Bar[] | undefined} previous - Previous data.
 * @param {Bar[]} next - Current data.
 * @returns {boolean} `true` when equal.
 */
function sameSeriesData(previous: Bar[] | undefined, next: Bar[]): boolean {
    if (!previous || previous.length !== next.length) { return false; }
    const nextBars: Iterator<Bar> = next.values();
    return previous.every((bar: Bar): boolean => {
        const nextBar: IteratorResult<Bar> = nextBars.next();
        return !nextBar.done && !!nextBar.value && sameBar(bar, nextBar.value) && +bar.xAlt === +nextBar.value.xAlt;
    });
}

/**
 * Bar between two states. The open is kept, and the high and low always enclose the open and the interpolated close, so
 * every intermediate bar is a valid OHLC bar.
 *
 * @param {Bar} from - Start state.
 * @param {Bar} to - End state.
 * @param {number} t - Eased progress (0–1).
 * @returns {Bar} The bar.
 * @private
 */
export function tweenBar(from: Bar, to: Bar, t: number): Bar {
    const lerp: (a: number, b: number) => number = (a: number, b: number): number => (isFinite(a) ? a + (b - a) * t : b);
    const close: number = lerp(from.close, to.close);
    return {
        ...to, close,
        high: Math.max(lerp(from.high, to.high), to.open, close),
        low: Math.min(lerp(from.low, to.low), to.open, close),
        volume: lerp(from.volume, to.volume)
    };
}

/**
 * Ease-out cubic.
 *
 * @param {number} t - Linear progress (0–1).
 * @returns {number} Eased progress.
 */
function easeOut(t: number): number {
    return 1 - Math.pow(1 - t, 3);
}

/** A running update animation of one series. */
interface Tween {
    start: number;
    from: Bar[];
    target: Bar[];
    began: number;
    duration: number;
}

/**
 * Series data handed to the packaged Chart: the series `animation` only for the initial reveal, and live updates (last
 * bar changed or one bar appended) tweened over the series animation duration when the series animation is enabled.
 *
 * @param {ChartAreaSeries[]} series - Chart series with their final data.
 * @returns {ChartAreaSeries[]} The series to draw.
 * @private
 */
export function useLiveAnimation(series: ChartAreaSeries[]): ChartAreaSeries[] {
    const reveal: RevealState = useRevealDone(series);
    const revealed: boolean = reveal.revealed;
    const displayed: RefObject<Map<string, Bar[]>> = useRef<Map<string, Bar[]>>(new Map<string, Bar[]>());
    const tweens: RefObject<Map<string, Tween>> = useRef<Map<string, Tween>>(new Map<string, Tween>());
    const [, setFrame] = useState<number>(0);
    const frameRef: RefObject<number> = useRef<number>(0);
    const output: RefObject<Map<string, Drawn>> = useRef<Map<string, Drawn>>(new Map<string, Drawn>());

    // Start (or retarget) an update animation for every animated series whose data received a live update.
    const now: number = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const s of series) {
        const shown: Bar[] | undefined = displayed.current.get(s.key);
        const tween: Tween | undefined = tweens.current.get(s.key);
        if (tween && tween.target === s.data) { continue; }
        const animate: boolean = revealed && !!animationOf(s).enable && !!shown;
        const start: number = animate && shown ? liveUpdateStart(tween ? tween.target : shown, s.data) : -1;
        if (start < 0 || !shown) {
            tweens.current.delete(s.key);
            displayed.current.set(s.key, s.data);
            continue;
        }
        // The new bar (when one was appended) grows from its open; a retargeted animation continues from what is shown.
        const from: Bar[] = s.data.slice(start).map((bar: Bar, i: number): Bar => {
            const current: Bar | undefined = shown[start + i];
            return current && +current.x === +bar.x ? current : { ...bar, high: bar.open, low: bar.open, close: bar.open, volume: 0 };
        });
        tweens.current.set(s.key, { start, from, target: s.data, began: now,
            duration: Math.max(0, animationOf(s).duration || DEFAULT_UPDATE_DURATION) });
    }
    for (const key of Array.from(tweens.current.keys())) {
        if (!series.some((s: ChartAreaSeries): boolean => s.key === key)) { tweens.current.delete(key); }
    }

    useEffect((): (() => void) | undefined => {
        if (!tweens.current.size || frameRef.current) { return undefined; }
        let last: number = performance.now();
        const step: (time: number) => void = (time: number): void => {
            frameRef.current = 0;
            const slow: boolean = time - last > SLOW_FRAME;
            last = time;
            tweens.current.forEach((tween: Tween, key: string): void => {
                if (slow || time - tween.began >= tween.duration) {
                    // Finished (or the chart is too slow to animate): the final data is what is shown from now on.
                    tweens.current.delete(key);
                    displayed.current.set(key, tween.target);
                }
            });
            setFrame((f: number): number => f + 1);
            if (tweens.current.size) { frameRef.current = window.requestAnimationFrame(step); }
        };
        frameRef.current = window.requestAnimationFrame(step);
        return undefined;
    });
    useEffect((): (() => void) => (): void => {
        if (frameRef.current) { window.cancelAnimationFrame(frameRef.current); frameRef.current = 0; }
    }, []);

    return series.map((s: ChartAreaSeries): ChartAreaSeries => {
        const tween: Tween | undefined = tweens.current.get(s.key);
        let data: Bar[] = reveal.hold?.get(s.key) ?? s.data;
        if (tween && !reveal.hold) {
            const t: number = tween.duration > 0 ? easeOut(Math.min(1, Math.max(0, (now - tween.began) / tween.duration))) : 1;
            data = s.data.slice(0, tween.start).concat(s.data.slice(tween.start).map((bar: Bar, i: number): Bar =>
                tweenBar(tween.from.slice(i, i + 1)[0] as Bar, bar, t)));
        }
        displayed.current.set(s.key, data);
        // The packaged reveal animation runs once; later renders must not replay it (see the module comment).
        const animation: StockChartAnimationProps | undefined = revealed ? REVEALED : s.animation;
        if (data === s.data && animation === s.animation) { return s; }
        const cached: Drawn | undefined = output.current.get(s.key);
        if (cached && cached.source === s && cached.data === data && cached.revealed === revealed) { return cached.series; }
        const drawn: ChartAreaSeries = { ...s, data, animation };
        output.current.set(s.key, { source: s, data, revealed, series: drawn });
        return drawn;
    });
}

/** A series handed to the Chart, kept while its inputs are unchanged. */
interface Drawn {
    source: ChartAreaSeries;
    data: Bar[];
    revealed: boolean;
    series: ChartAreaSeries;
}

/**
 * Whether the initial reveal animation of the series is over: its time has elapsed, or the data values changed in the
 * meantime (the packaged Chart cannot morph a running reveal into different data, so a change ends the reveal at once).
 *
 * @param {ChartAreaSeries[]} series - Chart series.
 * @returns {RevealState} Whether the reveal is over, and the data to keep for one more commit when a change ended it.
 */
function useRevealDone(series: ChartAreaSeries[]): RevealState {
    const first: ChartAreaSeries | undefined = series.find((s: ChartAreaSeries): boolean => !!animationOf(s).enable &&
        s.data.length > 0);
    const animated: StockChartAnimationProps | undefined = first ? animationOf(first) : undefined;
    const hasData: boolean = series.some((s: ChartAreaSeries): boolean => s.data.length > 0);
    const [done, setDone] = useState<boolean>(false);
    const revealedData: RefObject<Map<string, Bar[]> | null> = useRef<Map<string, Bar[]> | null>(null);
    const ended: RefObject<boolean> = useRef<boolean>(false);
    if (!ended.current && hasData) {
        if (!revealedData.current) {
            revealedData.current = new Map<string, Bar[]>(series.map((s: ChartAreaSeries): [string, Bar[]] => [s.key, s.data]));
        } else if (series.length !== revealedData.current.size ||
            series.some((s: ChartAreaSeries): boolean => !sameSeriesData(revealedData.current?.get(s.key), s.data))) {
            ended.current = true;
        }
    }
    const wait: number = animated ? (animated.delay || 0) + (animated.duration || 1000) + 100 : 0;
    useEffect((): (() => void) | undefined => {
        if (done) { return undefined; }
        if (ended.current) { setDone(true); return undefined; }
        if (!hasData) { return undefined; }
        const timer: number = window.setTimeout((): void => { ended.current = true; setDone(true); }, wait);
        return (): void => window.clearTimeout(timer);
    });
    // The packaged Chart reads the animation of its current layout when the data changes: the reveal is switched off with
    // the revealed data first, and the changed data follows in the next commit.
    return { revealed: done || ended.current, hold: !done && ended.current ? revealedData.current : null };
}

/** State of the initial reveal animation. */
interface RevealState {
    revealed: boolean;
    /** Data to draw for one more commit (with the reveal switched off) before a change that ended the reveal is drawn. */
    hold: Map<string, Bar[]> | null;
}
