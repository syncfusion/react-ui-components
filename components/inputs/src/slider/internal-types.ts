import type { ButtonHTMLAttributes, HTMLAttributes, SyntheticEvent } from 'react';
import type { Position } from '@syncfusion/react-popups';
import type { Orientation } from '@syncfusion/react-base';
import type {
    UseSliderResult, SliderTickPlacement, SliderTooltipPlacement, SliderTooltipVisibility
} from './types';
import type { LimitWindow, SliderLimitsState } from './utils/limits';
import type { TickDescriptor } from './utils/ticks';

/**
 * Specifies the reducer state shape.
 *
 * @private
 */
export interface SliderState {
    /**
     * Specifies the committed value.
     */
    committed: number | number[];

    /**
     * Specifies whether a handle is currently being dragged.
     */
    dragging: boolean;

    /**
     * Specifies the handle index being dragged, or `null`.
     */
    dragIndex: number | null;

    /**
     * Specifies the handle index that currently has keyboard focus.
     */
    focusedIndex: number | null;

    /**
     * Specifies the handle index that last had keyboard focus.
     */
    lastFocusedIndex: number | null;

    /**
     * Specifies whether the focused handle matches `:focus-visible`.
     */
    focusVisible: boolean;

    /**
     * Specifies the handle index under the pointer, or `null`.
     */
    hoveredIndex: number | null;

    /**
     * Specifies whether the user has interacted with the slider.
     */
    interacted: boolean;

    /**
     * Specifies the normalized minimum value.
     */
    min: number;

    /**
     * Specifies the normalized maximum value.
     */
    max: number;

    /**
     * Specifies the normalized step.
     */
    step: number;

    /**
     * Specifies the resolved layout orientation.
     */
    orientation: Orientation;

    /**
     * Specifies the slider type, inferred from the shape of the value.
     */
    type: 'single' | 'range';

    /**
     * Specifies the last value emitted through `onChange`.
     */
    lastEmitted: number | number[];

    /**
     * Specifies the snapshot of `committed` immediately before the most recent `COMMIT`.
     */
    previousValue: number | number[];

    /**
     * Specifies whether the `disabled` prop is set.
     */
    disabled: boolean;

    /**
     * Specifies whether the `readOnly` prop is set.
     */
    readOnly: boolean;

    /**
     * Specifies whether the slider is controlled.
     */
    controlled: boolean;
}

/**
 * Specifies the source of a commit.
 *
 * @private
 */
export type SliderCommitSource = 'drag' | 'keyboard' | 'programmatic';

/**
 * Specifies the reducer action union.
 *
 * @private
 */
export type SliderAction =
    | { type: 'COMMIT'; value: number | number[]; previousValue: number | number[]; source: SliderCommitSource;
        event?: SyntheticEvent; index?: number }
    | { type: 'DRAG_START'; index: number; value?: number | number[] }
    | { type: 'DRAG_END' }
    | { type: 'FOCUS'; index: number | null; visible?: boolean }
    | { type: 'HOVER'; index: number | null }
    | { type: 'INTERACT' }
    | { type: 'SET_DISABLED'; disabled: boolean };

/**
 * Specifies the per-handle entry recorded in the hook's registry.
 *
 * @private
 */
export interface RegisteredHandle {
    /**
     * Specifies the handle index.
     */
    index: number;

    /**
     * Specifies the live handle host element for pointer capture and the Tooltip target.
     */
    ref: HTMLElement;

    /**
     * Specifies the per-handle `locked` prop.
     */
    locked: boolean;
}

/**
 * @private
 */
export type SliderButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'>;

/**
 * @private
 */
export type SliderDataAttributes = { [key: `data-${string}`]: string | number | undefined };

/**
 * @private
 */
export type SliderPartProps<T extends HTMLElement = HTMLDivElement> = HTMLAttributes<T> & SliderDataAttributes;

export interface SliderTooltipPopupOptions {
    opensOn: SliderTooltipVisibility;
    placement: SliderTooltipPlacement;
}

export interface SliderTooltipPopupProps {
    open: boolean;
    dragging: boolean;
    position: Position;
    activeIndex: number;
    valueKey: string;
    getTarget: () => HTMLElement | null;
}

/**
 * Specifies the API the `Slider` tree receives. `getHandleProps` also takes the handle's `locked` prop so it can return
 * `data-locked` and register the lock; the public `UseSliderResult` signature is unchanged. The other getters are used by the
 * composition components only.
 *
 * @private
 */
export interface SliderInternalApi extends Omit<UseSliderResult, 'getHandleProps'> {
    /**
     * Specifies a getter for the spreadable HTML attributes of a handle element.
     */
    getHandleProps: (index?: number, locked?: boolean) => SliderPartProps;

    getTooltipPopupProps: (options: SliderTooltipPopupOptions) => SliderTooltipPopupProps;

    getIncrementButtonProps: () => SliderButtonProps;

    getDecrementButtonProps: () => SliderButtonProps;

    getTicks: (largeStep: number | undefined, smallStep: number | undefined, smallTicks: boolean) => TickDescriptor[];

    getTicksProps: (placement: SliderTickPlacement) => SliderPartProps;

    getTickSideProps: (side: 'Before' | 'After') => SliderPartProps;

    getTickProps: (value: number) => SliderPartProps<HTMLSpanElement>;

    getLimitsProps: () => SliderPartProps;

    getStartHandleLimitProps: (start?: number, end?: number) => SliderPartProps;

    getEndHandleLimitProps: (start?: number, end?: number) => SliderPartProps | null;
}

/**
 * Specifies the payload exposed via `SliderContext`.
 *
 * @private
 */
export interface SliderContextValue {
    /**
     * Specifies the hook return, including the internal getters.
     */
    api: SliderInternalApi;

    /**
     * Specifies whether the styled component omits its default classes.
     *
     * @default false
     */
    unstyled: boolean;

    /**
     * Specifies whether the layout is right-to-left. Derived once from the Provider `dir` by the hook.
     */
    isRtl: boolean;
}

/**
 * Specifies the value emitted on `SliderItemContext`.
 *
 * @private
 */
export interface SliderItemContextValue {
    /**
     * Specifies the handle index owning this context.
     */
    index: number;

    /**
     * Specifies the per-handle `locked` prop.
     */
    locked: boolean;

    /**
     * Specifies the current committed value for this handle.
     */
    value: number;
}

/**
 * Specifies the private pieces `Slider` takes from `useSlider`. They are not part of `UseSliderResult`.
 *
 * @private
 */
export interface SliderInternals {
    /**
     * Specifies the hook result, typed with the internal getters.
     */
    api: SliderInternalApi;

    /**
     * Specifies the reducer state.
     */
    state: SliderState;

    /**
     * Specifies the dispatch function of the reducer.
     */
    dispatch: (action: SliderAction) => void;

    /**
     * Specifies the live handle registry.
     */
    registry: Map<number, RegisteredHandle>;

    /**
     * Specifies whether the layout is right-to-left.
     */
    isRtl: boolean;

    /**
     * Specifies the callback ref for the root element.
     */
    rootRef: (element: HTMLDivElement | null) => void;

    /**
     * Specifies the private commit action. The value goes through the same snapping, bounds, limit, non-crossing, dedup and
     * `onChange` rules as a drag or keyboard commit. It bypasses `locked` and `readOnly`, which restrict user interaction on the
     * handles only.
     */
    commit: (value: number | number[], source: 'programmatic', event?: SyntheticEvent) => void;

    /**
     * Specifies the registered limit windows.
     */
    limits: SliderLimitsState;

    /**
     * Specifies the registration function of the limit windows. `null` removes the window.
     */
    setLimit: (kind: 'min' | 'max', window: LimitWindow | null) => void;
}

/**
 * Specifies the value emitted on `SliderTickContext` for each tick `SliderTicks` renders. `getTickProps` only changes with the
 * geometry of the slider, so a tick does not subscribe to `SliderContext` (which changes on every commit) and is not re-rendered
 * while a handle moves.
 *
 * @private
 */
export interface SliderTickContextValue {
    /**
     * Specifies the value the tick marks.
     */
    value: number;

    /**
     * Specifies whether the tick is a major (`largeStep`) tick. Only major ticks draw a label.
     */
    major: boolean;

    /**
     * Specifies the label text for the tick, already formatted with the `format` of `SliderTicks`.
     */
    label: string;

    /**
     * Specifies whether built-in theme classes are suppressed.
     */
    unstyled: boolean;

    /**
     * Specifies the hook getter for the position attributes of a tick.
     */
    getTickProps: (value: number) => SliderPartProps<HTMLSpanElement>;
}
