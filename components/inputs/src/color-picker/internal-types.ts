import type { ButtonHTMLAttributes, HTMLAttributes, RefObject, SyntheticEvent } from 'react';
import type { ColorInputFormat, ColorPickerMode, ColorPickerProps, ColorPickerSwatchKind, ColorPreset } from './types';
import type { Hsva, ColorChannel, Rgba } from './color-core';

/**
 * Specifies the origin of a color change.
 *
 * @private
 */
export type ColorChangeSource =
    | 'picker'
    | 'hue'
    | 'opacity'
    | 'hex'
    | 'channel'
    | 'format'
    | 'previous'
    | 'palette'
    | 'nocolor'
    | 'preset'
    | 'recent'
    | 'api'
    | 'external';

/**
 * Specifies the payload exposed via `ColorPickerContext`.
 *
 * @private
 */
export type ColorPickerContextValue = ColorPickerApi;

/**
 * Specifies the root-level options shared with every subcomponent.
 *
 * @private
 */
export interface ColorPickerRootOptions extends Required<Pick<ColorPickerProps, 'disabled' | 'unstyled'>> {
    /**
     * Specifies whether the composition includes an alpha slider.
     */
    hasAlphaSlider?: boolean;

    /**
     * Specifies the root element.
     */
    rootRef: RefObject<HTMLDivElement | null>;

    /**
     * Specifies the trigger wrapper element.
     */
    triggerRef: RefObject<HTMLElement | null>;

    /**
     * Specifies the HSV area element.
     */
    areaRef: RefObject<HTMLElement | null>;

    /**
     * Specifies the trigger button element.
     */
    triggerButtonRef: RefObject<HTMLElement | null>;
}

interface ColorPickerColumnSettings {
    columns: number;
}

/**
 * Specifies the state of the Color Picker.
 *
 * @private
 */
export interface ColorPickerState extends Required<Pick<ColorPickerProps, 'mode' | 'inputFormat' | 'open'>> {
    /**
     * Specifies the committed value.
     */
    committed: string;

    /**
     * Specifies the live draft color.
     */
    pending: Hsva;

    /**
     * Specifies whether the live draft is the no-color state.
     * The `pending` color is kept so the picker view still has a position to show.
     */
    pendingNoColor: boolean;

    /**
     * Specifies the recent committed values, newest first.
     */
    recent: string[];

    /**
     * Specifies the value at the time of last open.
     */
    openedWith: string;

    /**
     * Specifies the last value emitted via onChange.
     */
    lastEmitted: string;

    /**
     * Specifies whether an Apply button is present in the composition.
     *
     * The Apply button decides the commit policy: while it is present the
     * edits stay in the pending draft until Apply commits them, and without
     * it every edit commits immediately.
     */
    hasApplyButton?: boolean;
}

/**
 * Hook options are the component options that affect hook state and behavior.
 *
 * @private
 */
export type UseColorPickerOptions = Pick<
ColorPickerProps,
| 'value'
| 'defaultValue'
| 'onChange'
| 'onOpenChange'
| 'disabled'
| 'mode'
| 'inputFormat'
| 'open'
| 'inline'
| 'presets'
| 'columns'
| 'recentColorsLimit'
>;

/**
 * Specifies a preset group after its colors were normalised.
 *
 * @private
 */
export type ResolvedPresetGroup = ColorPreset & ColorPickerColumnSettings;

/**
 * Internal state actions.
 *
 * @private
 */
export type ColorAction =
    | { type: 'SET_HSVA'; hsva: Hsva; source: ColorChangeSource }
    | { type: 'SET_INPUT_FORMAT'; format: ColorInputFormat }
    | { type: 'SET_MODE'; mode: ColorPickerMode }
    | { type: 'SET_NO_COLOR' }
    | { type: 'COMMIT_PENDING'; recentLimit?: number }
    | { type: 'APPLY'; recentLimit?: number }
    | { type: 'CANCEL' }
    | { type: 'SET_LAST_EMITTED'; value: string }
    | { type: 'SET_OPEN'; open: boolean }
    | { type: 'SET_HAS_APPLY_BUTTON'; present: boolean };

/**
 * Default initial value.
 *
 * @private
 */
export const DEFAULT_COLOR_VALUE: string = '#008000ff';

/**
 * Props getter signatures shared by the hook API and its getter factory.
 *
 * @private
 */
export interface ColorPickerPropGetters {
    getRootProps(): HTMLAttributes<HTMLDivElement>;
    getPanelProps(): HTMLAttributes<HTMLDivElement>;
    getPickerViewProps(): HTMLAttributes<HTMLDivElement>;
    getPaletteViewProps(): HTMLAttributes<HTMLDivElement>;
    getFooterControlsProps(): HTMLAttributes<HTMLDivElement>;
    getModeSwitcherProps(): HTMLAttributes<HTMLButtonElement>;
    getNoColorButtonProps(): HTMLAttributes<HTMLButtonElement>;
    getSwatchGroupProps(kind: ColorPickerSwatchKind, label?: string): HTMLAttributes<HTMLDivElement>;
    getSwatchProps(kind: ColorPickerSwatchKind, color: string, tabbable?: boolean): HTMLAttributes<HTMLSpanElement>;
    getTriggerProps(): HTMLAttributes<HTMLButtonElement>;
    getCaretProps(): HTMLAttributes<HTMLButtonElement>;
    getTriggerSwatchProps(): HTMLAttributes<HTMLSpanElement>;
    getAreaProps(): HTMLAttributes<HTMLDivElement>;
    getAreaThumbProps(): HTMLAttributes<HTMLDivElement>;
    getAreaTooltipProps(): ColorPickerAreaTooltipProps;
    getHueSliderTrackProps(): HTMLAttributes<HTMLDivElement>;
    getAlphaSliderTrackProps(): HTMLAttributes<HTMLDivElement>;
    getSliderThumbProps(kind?: 'hue' | 'opacity'): HTMLAttributes<HTMLDivElement>;
    getPreviewProps(): HTMLAttributes<HTMLDivElement>;
    getPreviewCurrentProps(): HTMLAttributes<HTMLSpanElement>;
    getPreviewPreviousProps(): ButtonHTMLAttributes<HTMLButtonElement>;
    getFormatSelectProps(): HTMLAttributes<HTMLButtonElement>;
    getChannelInputProps(channel: ColorChannel): HTMLAttributes<HTMLInputElement>;
    getFooterProps(): HTMLAttributes<HTMLDivElement>;
    getApplyButtonProps(): HTMLAttributes<HTMLButtonElement>;
    getCancelButtonProps(): HTMLAttributes<HTMLButtonElement>;
}

/**
 * State of the tooltip shown above the area handle while it is dragged.
 *
 * @private
 */
export interface ColorPickerAreaTooltipProps extends HTMLAttributes<HTMLSpanElement> {
    open: boolean;
    color: string;
}

/**
 * Specifies the API surface returned by `useColorPicker()`.
 *
 * @private
 */
export interface ColorPickerApi extends
    ColorPickerPropGetters,
    ColorPickerColumnSettings,
    Required<Pick<ColorPickerProps, 'inline'>>,
    Pick<ColorPickerState, 'open' | 'mode' | 'inputFormat'> {
    /**
     * Specifies the committed value.
     */
    value: ColorPickerState['committed'];

    /**
     * Specifies the live draft as hex string.
     *
     */
    draft: ColorPickerState['committed'];

    /**
     * Specifies the live draft in HSV format.
     *
     */
    hsva: ColorPickerState['pending'];

    /**
     * Specifies whether the live draft is the no-color state.
     */
    noColor: ColorPickerState['pendingNoColor'];

    /**
     * Specifies the recent committed values, newest first, capped at the recent colors limit.
     */
    recent: ColorPickerState['recent'];

    /**
     * Specifies the preset groups to render. The default palette when no preset is supplied.
     */
    presetGroups: ResolvedPresetGroup[];

    /**
     * Specifies the function to open or close the popup.
     *
     */
    setOpen(next: ColorPickerState['open'], reason?: string, event?: SyntheticEvent): void;

    /**
     * Specifies the function to update the color.
     *
     */
    setColor(next: string | ColorPickerState['pending'] | Rgba | null, source?: ColorChangeSource, event?: SyntheticEvent): void;

    /**
     * Specifies the function to commit the pending draft and close.
     *
     */
    apply(): void;

    /**
     * Specifies the function to discard pending draft and close.
     *
     */
    cancel(event?: SyntheticEvent, reason?: string): void;

    /**
     * Specifies the function to select the no-color state.
     *
     */
    setNoColor(source?: ColorChangeSource, event?: SyntheticEvent): void;

    /**
     * Specifies the function to switch display format.
     *
     */
    setInputFormat(format: ColorPickerState['inputFormat']): void;

    /**
     * Specifies the function to switch mode.
     *
     */
    setMode(mode: ColorPickerState['mode']): void;

    /**
     * Specifies whether the composition carries an Apply button.
     *
     */
    setHasApplyButton(present: NonNullable<ColorPickerState['hasApplyButton']>): void;


}

