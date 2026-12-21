import { Children, forwardRef, isValidElement, memo, useCallback, useImperativeHandle, useRef, useMemo, useId, type ForwardRefExoticComponent, type HTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode, type Ref, type RefAttributes, type RefObject } from 'react';
import { useColorPicker } from './use-color-picker';
import { ColorPickerProvider, ColorPickerRootContext } from './context/color-picker-context';
import { ColorPickerTrigger, ColorPickerTriggerSwatch, ColorPickerPanel, ColorPickerPickerView, ColorPickerArea, ColorPickerAreaThumb, ColorPickerEditRow, ColorPickerSliders, ColorPickerHueSlider, ColorPickerAlphaSlider, ColorPickerPreview, ColorPickerPreviewCurrent, ColorPickerPreviewPrevious, ColorPickerInputRow, ColorPickerFormatSelect, ColorPickerInput, ColorPickerChannelHexInput, ColorPickerFooter, ColorPickerApplyButton, ColorPickerCancelButton, ColorPickerPaletteView, ColorPickerSwatchGroup, ColorPickerModeSwitcher, ColorPickerFooterControls } from './components';
import { preRender, useProviderContext } from '@syncfusion/react-base';
import { COLORPICKER_CLASSES } from './constants';
import { ColorPickerEventArgs, ColorPickerMode, ColorPickerProps } from './types';
import type { ColorPickerApi } from './internal-types';
import { getColorPickerTriggerProps, getRootStateProps } from './getters/component-props';

/**
 * Interface for the Color Picker component instance.
 */
export interface IColorPicker extends ColorPickerProps {
    /**
     * Specifies the DOM element of the Color Picker.
     *
     * @private
     * @default null
     */
    element: HTMLDivElement | null;
}

type ColorPickerComponentProps = ColorPickerProps & Pick<InputHTMLAttributes<HTMLInputElement>, 'name'> & Omit<HTMLAttributes<HTMLDivElement>, keyof ColorPickerProps>;

/**
 * The ColorPicker component enables users to choose a color from a color area, hue and opacity sliders, numeric and hex inputs, or a palette of preset colors. It opens as a popup from a trigger swatch or renders inline on the page.
 *
 * ```typescript
 * import { ColorPicker } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <ColorPicker defaultValue="#ff0000ff" />
 *     );
 * }
 * ```
 */
export const ColorPicker: ForwardRefExoticComponent<ColorPickerComponentProps & RefAttributes<IColorPicker>> =
    memo(forwardRef<IColorPicker, ColorPickerComponentProps>((props: ColorPickerComponentProps, ref: Ref<IColorPicker>) => {
        const {
            value,
            defaultValue,
            name,
            onChange,
            onOpenChange,
            mode,
            inline = false,
            presets,
            columns,
            recentColorsLimit,
            disabled = false,
            inputFormat,
            open,
            id,
            unstyled = false,
            className,
            children,
            ...rest
        } = props;

        const { dir } = useProviderContext();
        const generatedId: string = useId();

        preRender('color-picker');

        const rootRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
        const triggerRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
        const areaRef: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
        const triggerButtonRef: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
        const hiddenInputRef: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement | null>(null);
        const handleChange: (event: ColorPickerEventArgs) => void = useCallback(
            (event: ColorPickerEventArgs): void => {
                const hiddenInput: HTMLInputElement | null = hiddenInputRef.current;
                if (hiddenInput) {
                    hiddenInput.value = event.value;
                    hiddenInput.dispatchEvent(new Event('input', { bubbles: true }));
                    hiddenInput.dispatchEvent(new Event('change', { bubbles: true }));
                }
                onChange?.(event);
            },
            [onChange]
        );

        const hasView: (nodes: ReactNode, view: unknown) => boolean = (nodes: ReactNode, view: unknown): boolean =>
            Children.toArray(nodes).some((child: ReactNode) => (
                isValidElement<{ children?: ReactNode }>(child) &&
                (child.type === view || hasView(child.props.children, view))
            ));
        const resolvedModeProp: ColorPickerMode | undefined = mode ?? (
            hasView(children, ColorPickerPaletteView) && !hasView(children, ColorPickerPickerView)
                ? ColorPickerMode.Palette
                : undefined
        );

        const api: ColorPickerApi = useColorPicker({
            value,
            defaultValue,
            onChange: handleChange,
            onOpenChange,
            mode: resolvedModeProp,
            disabled,
            inputFormat,
            open,
            inline,
            presets,
            columns,
            recentColorsLimit
        });

        useImperativeHandle(
            ref,
            (): IColorPicker => ({
                value,
                defaultValue,
                onChange,
                onOpenChange,
                mode,
                inline,
                presets,
                columns,
                recentColorsLimit,
                disabled,
                inputFormat,
                open,
                unstyled,
                element: rootRef.current
            }),
            [value, defaultValue, onChange, onOpenChange, mode, inline, presets, columns,
                recentColorsLimit, disabled, inputFormat, open, unstyled, rootRef]
        );

        const rootClassName: string = useMemo((): string => {
            if (unstyled) {
                return className ?? '';
            }
            return [
                COLORPICKER_CLASSES.ROOT,
                COLORPICKER_CLASSES.FLEX_COLUMN,
                disabled ? COLORPICKER_CLASSES.DISABLED : '',
                dir === 'rtl' ? COLORPICKER_CLASSES.RTL : '',
                className
            ].filter(Boolean).join(' ');
        }, [disabled, dir, className, unstyled]);

        const childrenProvided: boolean = Children.toArray(children).length > 0;
        const showTrigger: boolean = !childrenProvided && !inline;
        const hasAlphaSliderInComposition: (nodes: ReactNode) => boolean = (nodes: ReactNode): boolean =>
            Children.toArray(nodes).some((child: ReactNode) => (
                isValidElement<{ children?: ReactNode }>(child) &&
                (child.type === ColorPickerAlphaSlider || hasAlphaSliderInComposition(child.props.children))
            ));
        const hasAlphaSlider: boolean = childrenProvided ? hasAlphaSliderInComposition(children) : true;

        const mergedRootProps: HTMLAttributes<HTMLDivElement> = useMemo(() => ({
            ...(api.getRootProps() as HTMLAttributes<HTMLDivElement>),
            className: rootClassName,
            id: id ?? generatedId,
            ...getRootStateProps(unstyled)
        }), [api, rootClassName, id, unstyled, generatedId]);

        interface ProviderValue {
            hasAlphaSlider: boolean;
            unstyled: boolean;
            disabled: boolean;
            rootRef: RefObject<HTMLDivElement | null>;
            triggerRef: RefObject<HTMLDivElement | null>;
            areaRef: RefObject<HTMLElement | null>;
            triggerButtonRef: RefObject<HTMLElement | null>;
        }

        const providerValue: ProviderValue = useMemo((): ProviderValue => ({
            hasAlphaSlider,
            unstyled,
            disabled,
            rootRef,
            triggerRef,
            areaRef,
            triggerButtonRef
        }), [hasAlphaSlider, unstyled, disabled, rootRef, triggerRef, areaRef, triggerButtonRef]);

        const defaultTree: ReactElement = (
            <ColorPickerPanel>
                <ColorPickerPickerView>
                    <ColorPickerArea>
                        <ColorPickerAreaThumb />
                    </ColorPickerArea>
                    <ColorPickerEditRow>
                        <ColorPickerSliders>
                            <ColorPickerHueSlider />
                            <ColorPickerAlphaSlider />
                        </ColorPickerSliders>
                        <ColorPickerPreview>
                            <ColorPickerPreviewCurrent />
                            <ColorPickerPreviewPrevious />
                        </ColorPickerPreview>
                    </ColorPickerEditRow>
                    <ColorPickerInputRow>
                        <ColorPickerChannelHexInput />
                        <ColorPickerInput />
                        <ColorPickerFormatSelect />
                    </ColorPickerInputRow>
                    <ColorPickerFooterControls>
                        <ColorPickerModeSwitcher />
                        {inline ? null : (
                            <ColorPickerFooter>
                                <ColorPickerApplyButton />
                                <ColorPickerCancelButton />
                            </ColorPickerFooter>
                        )}
                    </ColorPickerFooterControls>
                </ColorPickerPickerView>
                <ColorPickerPaletteView>
                    <ColorPickerSwatchGroup kind='preset' />
                    <ColorPickerFooterControls>
                        <ColorPickerModeSwitcher />
                        {inline ? null : (
                            <ColorPickerFooter>
                                <ColorPickerApplyButton />
                                <ColorPickerCancelButton />
                            </ColorPickerFooter>
                        )}
                    </ColorPickerFooterControls>
                </ColorPickerPaletteView>
            </ColorPickerPanel>
        );

        return (
            <ColorPickerRootContext.Provider value={providerValue}>
                <ColorPickerProvider value={api}>
                    <div {...mergedRootProps} {...rest} ref={rootRef}>
                        <input
                            ref={hiddenInputRef}
                            type='hidden'
                            id={`${id ?? generatedId}-input`}
                            name={name}
                            value={api.value}
                            readOnly={true}
                        />
                        {showTrigger ? (
                            <ColorPickerTrigger
                                {...getColorPickerTriggerProps()}
                                disabled={disabled}
                            >
                                <ColorPickerTriggerSwatch />
                            </ColorPickerTrigger>
                        ) : null}
                        {childrenProvided ? children : defaultTree}
                    </div>
                </ColorPickerProvider>
            </ColorPickerRootContext.Provider>
        );
    }));

ColorPicker.displayName = 'ColorPicker';
