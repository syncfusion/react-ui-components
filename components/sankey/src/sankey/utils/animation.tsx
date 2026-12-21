import { clamp } from './helper';

/**
 * Animation timeline windows, expressed as fractions of total animation duration [start, end].
 * Defines staggered animation timing for different diagram elements.
 * For example, nodes animate from 0% to 70%, links from 10% to 100%, labels from 70% to 100%.
 *
 * @private
 */
export const ANIMATION_WINDOWS: {
    readonly nodes: readonly [number, number];
    readonly links: readonly [number, number];
    readonly labels: readonly [number, number];
} = {
    nodes: [0, 0.7],
    links: [0.1, 1],
    labels: [0.7, 1]
} as const;

/**
 * Easing function applying cubic ease-in-out interpolation.
 * Provides smooth acceleration and deceleration at the start and end of animations.
 *
 * @param {number} t - Normalized time value between 0 and 1.
 * @returns {number} Eased progress value between 0 and 1.
 *
 * @private
 */
export function easeInOutCubic(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Maps global animation progress (0..1) into a local time window with easing applied.
 *
 * Used to stagger animations of different elements. For example, if nodes animate in window [0, 0.7],
 * this function maps the global progress 0..1 to the node window and applies easing.
 *
 * @param {number} progress - Global animation progress (0 = start, 1 = end).
 * @param {Array<number>} window - [start, end] fractions of the global duration defining the local window.
 * @returns {number} Eased progress within the local window.
 * @private
 */
export function windowProgress(progress: number, window: readonly [number, number]): number {
    const [start, end] = window;
    if (end <= start) {return progress >= end ? 1 : 0; }
    return easeInOutCubic(clamp((progress - start) / (end - start), 0, 1));
}

/**
 * Handle for controlling a running animation.
 *
 * @private
 */
export interface AnimationHandle {
    /** Cancels the animation immediately. */
    cancel: () => void;
}

/**
 * Runs an animation using requestAnimationFrame, calling onFrame with progress until completion.
 *
 * The animation runs for `duration` ms after an optional `delay` ms. The `onFrame` callback
 * receives progress values from 0 to 1. Once progress reaches 1, `onComplete` is called once.
 *
 * The `raf` and `caf` callbacks are injectable for testing purposes.
 *
 * @param {number} duration - Animation duration in milliseconds. Clamped to 0 or greater.
 * @param {number} delay - Delay before the animation starts, in milliseconds. Clamped to 0 or greater.
 * @param {Function} onFrame - Callback invoked each frame with progress (0..1).
 * @param {Function} onComplete - Callback invoked once when animation completes (progress = 1).
 * @param {Function} raf - RequestAnimationFrame implementation.
 * @param {Function} caf - CancelAnimationFrame implementation.
 * @returns {AnimationHandle} Handle to cancel the animation.
 * @private
 */
export function runAnimation(
    duration: number,
    delay: number,
    onFrame: (progress: number) => void,
    onComplete: () => void,
    raf: (cb: FrameRequestCallback) => number = (cb: FrameRequestCallback) => requestAnimationFrame(cb),
    caf: (id: number) => void = (id: number) => cancelAnimationFrame(id)
): AnimationHandle {
    let frame: number = 0;
    let start: number | null = null;
    let done: boolean = false;
    const total: number = Math.max(0, duration);
    const wait: number = Math.max(0, delay);

    const tick: (time: number) => void = (time: number) => {
        if (done) {return; }

        if (start === null) {start = time; }

        const elapsed: number = time - start - wait;
        const progress: number = total === 0 ? (elapsed >= 0 ? 1 : 0) : clamp(elapsed / total, 0, 1);

        onFrame(progress);

        if (progress >= 1) {
            done = true;
            onComplete();
            return;
        }

        frame = raf(tick);
    };

    frame = raf(tick);

    return {
        cancel: () => {
            done = true;
            caf(frame);
        }
    };
}
