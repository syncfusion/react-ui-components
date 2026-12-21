import type { HTMLAttributes, SyntheticEvent } from 'react';
import { Orientation } from '@syncfusion/react-base';

export { Orientation };

/**
 * Specifies the tooltip visibility behavior.
 */
export type SliderTooltipVisibility = 'Auto' | 'Focus' | 'Hover' | 'Always';

/**
 * Specifies the tooltip position relative to the handle.
 */
export type SliderTooltipPlacement = 'Before' | 'After';

/**
 * Specifies the tick label position relative to the track.
 *
 * - `Before` - The ticks are placed above the track.
 * - `After` - The ticks are placed below the track.
 * - `Both` - The ticks are placed on both sides of the track.
 */
export type SliderTickPlacement = 'Before' | 'After' | 'Both';

/**
 * Specifies the value change event detail.
 */
export interface SliderChangeEvent {
    /**
     * Specifies the committed value after the change.
     */
    value: number | number[];

    /**
     * Specifies the value before the change.
     */
    previousValue: number | number[];

    /**
     * Specifies the originating DOM event, when the change came from an interaction.
     */
    event?: SyntheticEvent;
}

/**
 * Specifies the shared option shape for the component, the hook and the API.
 *
 * @private
 */
export interface SliderBaseOptions {
    /**
     * Specifies the active slider value.
     *
     * @default -
     */
    value?: number | number[];

    /**
     * Specifies the minimum slider value.
     *
     * @default 0
     */
    min?: number;

    /**
     * Specifies the maximum slider value.
     *
     * @default 100
     */
    max?: number;

    /**
     * Specifies the increment/decrement step.
     *
     * @default 1
     */
    step?: number;

    /**
     * Specifies the slider layout orientation.
     *
     * @default 'Orientation.Horizontal'
     */
    orientation?: Orientation;

    /**
     * Specifies whether the slider is disabled.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Specifies whether the slider is read-only.
     *
     * @default false
     */
    readOnly?: boolean;
}

/**
 * Specifies the props accepted by `useSlider`.
 *
 * @private
 */
export interface UseSliderProps extends SliderBaseOptions {
    /**
     * Specifies the default value of the slider at mount.
     *
     * @default -
     */
    defaultValue?: number | number[];

    /**
     * Specifies the callback fired when the value changes.
     *
     * @event onChange
     */
    onChange?: (event: SliderChangeEvent) => void;
}

/**
 * Specifies the interface of the `useSlider` return.
 *
 * @private
 */
export interface UseSliderResult extends SliderBaseOptions {
    /**
     * Specifies the current committed value.
     */
    value: number | number[];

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
     * Specifies whether the slider is disabled.
     */
    disabled: boolean;

    /**
     * Specifies whether the slider is read-only.
     */
    readOnly: boolean;

    /**
     * Specifies whether a handle is currently being dragged.
     */
    dragging: boolean;

    /**
     * Specifies the handle index that currently has keyboard focus.
     */
    focusedIndex: number | null;

    /**
     * Specifies a getter for the spreadable HTML attributes of the root element.
     */
    getRootProps: () => HTMLAttributes<HTMLDivElement>;

    /**
     * Specifies a getter for the spreadable HTML attributes of the track element.
     */
    getTrackProps: () => HTMLAttributes<HTMLDivElement>;

    /**
     * Specifies a getter for the spreadable HTML attributes of the range element.
     */
    getRangeProps: () => HTMLAttributes<HTMLDivElement>;

    /**
     * Specifies a getter for the spreadable HTML attributes of a handle element.
     */
    getHandleProps: (index?: number) => HTMLAttributes<HTMLDivElement>;

    /**
     * Specifies a getter for the spreadable HTML attributes of a tooltip element.
     */
    getTooltipProps: (index?: number) => HTMLAttributes<HTMLDivElement>;
}

/**
 * Specifies the interface of the Slider component.
 *
 * @private
 */
export interface SliderProps extends UseSliderProps {
    /**
     * Specifies whether built-in theme classes are suppressed.
     *
     * @private
     * @default false
     */
    unstyled?: boolean;

    /**
     * Specifies the hidden form input name.
     *
     * @default -
     */
    name?: string;
}
