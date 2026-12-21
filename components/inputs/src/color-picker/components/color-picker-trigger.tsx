import { forwardRef, memo, useCallback, useMemo, type ForwardedRef, type ForwardRefExoticComponent, type HTMLAttributes, type ReactNode, type RefAttributes, type RefObject } from 'react';
import { Button, Variant } from '@syncfusion/react-buttons';
import { ChevronDownFillIcon } from '@syncfusion/react-icons';
import { useColorPickerApi, useIsUnstyled, useRootOptions } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';
import { getCaretButtonProps, getTriggerWrapperProps } from '../getters/component-props';

/**
 * `ColorPickerTrigger` is a semantic split-button control for opening the popup in `ColorPicker`.
 * Provides consistent styling and structure for displaying the trigger swatch and popup caret.
 *
 * ```tsx
 * import { ColorPicker, ColorPickerTrigger, ColorPickerTriggerSwatch, ColorPickerPanel, ColorPickerPickerView, ColorPickerArea, ColorPickerEditRow, ColorPickerSliders, ColorPickerHueSlider, ColorPickerAlphaSlider, ColorPickerPreview, ColorPickerPreviewCurrent, ColorPickerPreviewPrevious, ColorPickerInputRow, ColorPickerFormatSelect, ColorPickerInput, ColorPickerChannelHexInput, ColorPickerFooter, ColorPickerApplyButton, ColorPickerCancelButton, ColorPickerAreaThumb } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <ColorPicker>
 *             <ColorPickerTrigger>
 *                 <ColorPickerTriggerSwatch />
 *             </ColorPickerTrigger>
 *             <ColorPickerPanel>
 *                 <ColorPickerPickerView>
 *                     <ColorPickerArea>
 *                         <ColorPickerAreaThumb />
 *                     </ColorPickerArea>
 *                     <ColorPickerEditRow>
 *                         <ColorPickerSliders>
 *                             <ColorPickerHueSlider />
 *                             <ColorPickerAlphaSlider />
 *                         </ColorPickerSliders>
 *                         <ColorPickerPreview>
 *                             <ColorPickerPreviewCurrent />
 *                             <ColorPickerPreviewPrevious />
 *                         </ColorPickerPreview>
 *                     </ColorPickerEditRow>
 *                     <ColorPickerInputRow>
 *                         <ColorPickerChannelHexInput />
 *                         <ColorPickerInput />
 *                         <ColorPickerFormatSelect />
 *                     </ColorPickerInputRow>
 *                     <ColorPickerFooter>
 *                         <ColorPickerCancelButton />
 *                         <ColorPickerApplyButton />
 *                     </ColorPickerFooter>
 *                 </ColorPickerPickerView>
 *             </ColorPickerPanel>
 *         </ColorPicker>
 *     );
 * }
 * ```
 */
export interface ColorPickerTriggerProps {
    /**
     * Specifies whether the trigger is disabled.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;

    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;
}

type IColorPickerTriggerProps = ColorPickerTriggerProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerTrigger: ForwardRefExoticComponent<IColorPickerTriggerProps & RefAttributes<HTMLDivElement>> =
    memo(forwardRef<HTMLDivElement, IColorPickerTriggerProps>(
        (props: IColorPickerTriggerProps, ref: ForwardedRef<HTMLDivElement>): ReactNode => {
            const { children, className, disabled: isDisabled, ...restProps } = props;
            const disabled: boolean = Boolean(isDisabled);
            const api: ReturnType<typeof useColorPickerApi> = useColorPickerApi();
            const unstyled: boolean = useIsUnstyled();
            const rootOptions: ReturnType<typeof useRootOptions> = useRootOptions();

            const setTriggerRef: (node: HTMLDivElement | null) => void = useCallback(
                (node: HTMLDivElement | null): void => {
                    rootOptions.triggerRef.current = node;
                    if (typeof ref === 'function') {
                        ref(node);
                    } else if (ref) {
                        (ref as RefObject<HTMLDivElement | null>).current = node;
                    }
                },
                [ref, rootOptions.triggerRef]
            );

            const setTriggerButtonRef: (node: unknown) => void = useCallback(
                (node: unknown): void => {
                    const element: HTMLElement | null =
                        node && typeof node === 'object' && 'element' in (node as Record<string, unknown>)
                            ? ((node as { element?: HTMLElement | null }).element ?? null)
                            : (node as HTMLElement | null);
                    rootOptions.triggerButtonRef.current = element;
                },
                [rootOptions.triggerButtonRef]
            );

            const wrapperClassName: string = useMemo((): string => {
                return composeClass(`${COLORPICKER_CLASSES.TRIGGER_WRAP} ${COLORPICKER_CLASSES.DISPLAY_INLINE_FLEX}`, className, unstyled);
            }, [className, unstyled]);

            const wrapperProps: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => ({
                className: wrapperClassName,
                ...getTriggerWrapperProps()
            }), [wrapperClassName]);

            const triggerProps: Record<string, unknown> = useMemo((): Record<string, unknown> => {
                return mergePropsWithClass(
                    api.getTriggerProps() as object,
                    {
                        ...restProps,
                        disabled,
                        variant: Variant.Filled,
                        ref: setTriggerButtonRef
                    } as Record<string, unknown>,
                    composeClass(COLORPICKER_CLASSES.TRIGGER, undefined, unstyled)
                );
            }, [api, disabled, restProps, setTriggerButtonRef, unstyled]);

            const caretProps: Record<string, unknown> = useMemo((): Record<string, unknown> => {
                return mergePropsWithClass(
                    api.getCaretProps() as object,
                    {
                        variant: Variant.Filled,
                        disabled,
                        ...getCaretButtonProps(),
                        icon: <ChevronDownFillIcon />
                    } as Record<string, unknown>,
                    composeClass(COLORPICKER_CLASSES.CARET, undefined, unstyled)
                );
            }, [api, disabled, unstyled]);

            return (
                <div ref={setTriggerRef} {...wrapperProps}>
                    <Button {...triggerProps}>
                        {children}
                    </Button>
                    <Button {...caretProps} />
                </div>
            );
        }
    ));

ColorPickerTrigger.displayName = 'ColorPickerTrigger';
