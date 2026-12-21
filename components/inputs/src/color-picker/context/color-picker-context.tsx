import { createContext, createElement, useContext, type Context, type FunctionComponent, type ReactNode } from 'react';
import type { ColorPickerContextValue, ColorPickerRootOptions } from '../internal-types';

/**
 * Specifies the React context carrying the Color Picker state.
 *
 * @private
 */
export const ColorPickerContext: Context<ColorPickerContextValue | undefined> =
    createContext<ColorPickerContextValue | undefined>(undefined);

/**
 * Specifies the props of the `ColorPickerProvider` component.
 *
 * @private
 */
export interface ColorPickerProviderProps {
    /**
     * Specifies the Color Picker state shared with every subcomponent.
     */
    value: ColorPickerContextValue;

    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;
}

/**
 * Renders the provider for Color Picker state.
 *
 * @param {ColorPickerProviderProps} props - The provider props.
 * @returns {ReactNode} The provider element.
 * @private
 */
export const ColorPickerProvider: FunctionComponent<ColorPickerProviderProps> =
    (props: ColorPickerProviderProps): ReactNode =>
        createElement(ColorPickerContext.Provider, { value: props.value }, props.children);

ColorPickerProvider.displayName = 'ColorPickerProvider';

/**
 * Specifies the React context carrying the root-level options.
 *
 * @private
 */
export const ColorPickerRootContext: Context<ColorPickerRootOptions> = createContext<ColorPickerRootOptions>({
    unstyled: false,
    disabled: false,
    rootRef: { current: null },
    triggerRef: { current: null },
    areaRef: { current: null },
    triggerButtonRef: { current: null }
});

/**
 * Reads the Color Picker state, or `undefined` when there is no provider.
 *
 * @private
 * @returns {ColorPickerContextValue | undefined} The Color Picker state, if a provider exists.
 */
export const useColorPickerContext: () => ColorPickerContextValue | undefined = (): ColorPickerContextValue | undefined =>
    useContext(ColorPickerContext);

/**
 * Reads the Color Picker state. Throws when used outside a `<ColorPicker>`.
 *
 * @private
 * @returns {ColorPickerContextValue} The Color Picker state.
 */
export const useColorPickerApi: () => ColorPickerContextValue = (): ColorPickerContextValue => {
    const api: ColorPickerContextValue | undefined = useContext(ColorPickerContext);
    if (typeof api === 'undefined') {
        throw new Error('ColorPicker subcomponents must be rendered inside a <ColorPicker> root.');
    }
    return api;
};

/**
 * Reads the root-level options (`unstyled`, `disabled`).
 *
 * @private
 * @returns {ColorPickerRootOptions} The root-level options.
 */
export const useRootOptions: () => ColorPickerRootOptions = (): ColorPickerRootOptions =>
    useContext(ColorPickerRootContext);

/**
 * True when the root `ColorPicker` is unstyled; subcomponents then drop theme classes.
 *
 * @private
 * @returns {boolean} Whether the root is unstyled.
 */
export const useIsUnstyled: () => boolean = (): boolean => useContext(ColorPickerRootContext).unstyled;
