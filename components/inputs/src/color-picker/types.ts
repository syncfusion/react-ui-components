import type { SyntheticEvent } from 'react';
import type { Rgba } from './color-core';

/**
 * Specifies the Picker mode.
 */
export enum ColorPickerMode {
    /**
     * Specifies that the ColorPicker component should be rendered with the picker mode.
     */
    Picker = 'Picker',

    /**
     * Specifies that the ColorPicker component should be rendered with the palette mode.
     */
    Palette = 'Palette'
}

/**
 * Specifies the display format for numeric channel inputs. The hexadecimal text input is separate.
 */
export enum ColorInputFormat {
    /**
     * Specifies red, green, blue, and opacity numeric inputs.
     */
    Rgb = 'Rgb',

    /**
     * Specifies hue, saturation, value, and opacity numeric inputs.
     */
    Hsv = 'Hsv'
}

/**
 * Specifies the source of colors displayed in a swatch group.
 *
 * - `preset` - Specifies colors from configured preset groups or the default palette.
 * - `recent` - Specifies colors selected and committed previously.
 */
export type ColorPickerSwatchKind = 'preset' | 'recent';

/**
 * Specifies a labeled group of preset colors shown in the palette view.
 */
export interface ColorPreset {
    /**
     * Specifies the label of the group.
     */
    label: string;

    /**
     * Specifies the colors of the group. Any color string accepted by the Color Picker can be used.
     */
    colors: string[];
}

/**
 * Specifies the reason for an open/close transition.
 *
 * - `trigger`: The open state changed because the trigger was used.
 * - `api`: The open state changed through a public API or controlled state update.
 * - `escape`: The open state changed when the Escape key was pressed.
 * - `outside`: The open state changed because an outside area was interacted with.
 */
export type OpenChangeReason = 'trigger' | 'api' | 'escape' | 'outside';

/**
 * Specifies the payload of the `onOpenChange` event callback.
 *
 */
export interface OpenChangeEventArgs {
    /**
     * Specifies the new open state.
     */
    open: boolean;

    /**
     * Specifies the trigger source.
     */
    reason?: OpenChangeReason;

    /**
     * Specifies the React synthetic event triggered by the user interaction.
     */
    event?: SyntheticEvent;
}

/**
 * Specifies the payload of the `onChange` event callback.
 */
export interface ColorPickerEventArgs {
    /**
     * Specifies the optional form-field name.
     */
    name?: string;

    /**
     * Specifies the new committed color.
     */
    value: string;

    /**
     * Specifies the color committed before this change.
     */
    previousValue: string;

    /**
     * Specifies the normalized channels.
     */
    currentValue: { hex: string; rgba: Rgba };

    /**
     * Specifies the alpha as 0 to 1.
     */
    opacity: number;

    /**
     * Specifies whether the change was user-initiated.
     */
    interacted: boolean;

    /**
     * Specifies the React synthetic event triggered by the user interaction.
     */
    event?: SyntheticEvent;
}

/**
 * Specifies the props for the Color Picker component.
 *
 */
export interface ColorPickerProps {
    /**
     * Specifies the controlled value.
     */
    value?: string;

    /**
     * Specifies the uncontrolled initial value.
     */
    defaultValue?: string;

    /**
     * Specifies the callback fired when the value changes.
     *
     * @event onChange
     */
    onChange?: (event: ColorPickerEventArgs) => void;

    /**
     * Specifies the disabled state.
     */
    disabled?: boolean;

    /**
     * Specifies the picker or palette mode. The value sets the view shown first, and the mode
     * switcher can still change it. When the prop changes, the view follows the new value.
     * When omitted, the view starts as `Picker`.
     */
    mode?: ColorPickerMode;

    /**
     * Specifies whether the Color Picker is rendered in place instead of a popup.
     * Every change in inline mode commits immediately.
     *
     * @default false
     */
    inline?: boolean;

    /**
     * Specifies the preset color groups. When non-empty, they replace the default 100-color palette.
     *
     * @default []
     */
    presets?: ColorPreset[];

    /**
     * Specifies the number of tiles per row in each preset group. Only positive integers are accepted;
     * any other value falls back to 10. It applies to the preset groups and to the default palette.
     *
     * @default 10
     */
    columns?: number;

    /**
     * Specifies the maximum number of colors kept in the recent colors group. Only positive integers
     * are accepted; any other value falls back to 10. The recent colors group is shown only when a
     * `ColorPickerSwatchGroup` with `kind="recent"` is part of the composition.
     *
     * @default 10
     */
    recentColorsLimit?: number;

    /**
     * Specifies the initial numeric channel format. The hexadecimal text input is separate.
     */
    inputFormat?: ColorInputFormat;

    /**
     * Specifies the controlled popup state.
     */
    open?: boolean;

    /**
     * Specifies the callback fired when the popup state changes.
     *
     * @event onOpenChange
     */
    onOpenChange?: (event: OpenChangeEventArgs) => void;

    /**
     * Specifies whether to remove theme classes.
     *
     * @private
     */
    unstyled?: boolean;
}
