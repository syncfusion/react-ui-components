import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type FC, type ReactNode, type RefObject } from 'react';
import type { ChangeEvent, HTMLAttributes, KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useColorPickerApi, useIsUnstyled, useRootOptions } from '../context/color-picker-context';
import { composeClass } from '../utils/merge-props';
import { hsvaToRgba, parse, rgbaToHex, rgbaToHsva } from '../color-core';
import type { Rgba } from '../color-core';
import { TextBox } from '../../textbox/textbox';
import { COLORPICKER_CLASSES } from '../constants';
import { getHexInputProps } from '../getters/component-props';

/**
 * `ColorPickerChannelHexInput` is a semantic input for entering a hexadecimal color in `ColorPicker`.
 * Provides consistent styling and structure for editing the hexadecimal color value within the picker.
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
export interface ColorPickerChannelHexInputProps {

    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerChannelHexInputProps = ColorPickerChannelHexInputProps & HTMLAttributes<HTMLInputElement>;

export const ColorPickerChannelHexInput: FC<IColorPickerChannelHexInputProps> =
    memo((props: IColorPickerChannelHexInputProps): ReactNode => {
        const { className: customClassName } = props;
        const { hsva, inputFormat, setColor }: ReturnType<typeof useColorPickerApi> = useColorPickerApi();
        const unstyled: boolean = useIsUnstyled();
        const { hasAlphaSlider } = useRootOptions();
        const live: string = useMemo((): string => {
            const rgba: Rgba = hsvaToRgba(hsva);
            const full: string = rgbaToHex(rgba);
            if (hasAlphaSlider === undefined) {
                return rgba.a >= 1 ? full.slice(0, 7).toUpperCase() : full.toUpperCase();
            }
            return hasAlphaSlider ? full.toUpperCase() : full.slice(0, 7).toUpperCase();
        }, [hsva, hasAlphaSlider]);
        const [draft, setDraft] = useState<string | null>(null);
        const displayed: string = draft ?? live;
        const focusedRef: RefObject<boolean> = useRef<boolean>(false);
        const dirtyRef: RefObject<boolean> = useRef<boolean>(false);

        const mergedClassName: string = useMemo((): string => {
            return composeClass(
                `${COLORPICKER_CLASSES.CHANNEL_CELL} ${COLORPICKER_CLASSES.CHANNEL_HEX_INPUT} ${COLORPICKER_CLASSES.FLEX_COLUMN}`,
                customClassName,
                unstyled
            );
        }, [customClassName, unstyled]);

        useEffect(() => {
            if (!focusedRef.current) {
                setDraft(null);
            }
        }, [live]);

        useEffect(() => {
            setDraft(null);
            focusedRef.current = false;
        }, [inputFormat]);

        const commit: (text: string, event?: ChangeEvent<HTMLInputElement>) => void = useCallback(
            (text: string, event?: ChangeEvent<HTMLInputElement>): void => {
                const rgba: Rgba | null = parse(text);
                if (rgba !== null) {
                    setColor(rgbaToHsva(rgba), 'hex', event);
                }
            },
            [setColor]
        );

        const handleFocus: () => void = useCallback((): void => {
            focusedRef.current = true;
        }, []);

        const commitDraft: () => void = useCallback((): void => {
            if (dirtyRef.current) {
                dirtyRef.current = false;
                commit(displayed);
            }
        }, [commit, displayed]);

        const handleBlur: () => void = useCallback((): void => {
            focusedRef.current = false;
            commitDraft();
        }, [commitDraft]);

        const handleKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void = useCallback(
            (event: ReactKeyboardEvent<HTMLInputElement>): void => {
                if (event.key === 'Enter') {
                    commitDraft();
                    (event.target as HTMLInputElement).blur();
                }
            },
            [commitDraft]
        );

        const handleChange: (change: { value?: string; event?: ChangeEvent<HTMLInputElement> }) => void =
            useCallback((change: { value?: string; event?: ChangeEvent<HTMLInputElement> }): void => {
                const next: string = (change.value || '').toUpperCase();
                setDraft(next);
                dirtyRef.current = true;
                commit(next, change.event);
            }, [commit]);

        const textboxProps: ComponentProps<typeof TextBox> = useMemo(() => ({
            value: displayed,
            onChange: handleChange,
            onFocus: handleFocus,
            onBlur: handleBlur,
            onKeyDown: handleKeyDown,
            ...getHexInputProps(),
            labelMode: 'Always' as const,
            placeholder: 'Hex',
            className: mergedClassName
        }), [displayed, handleChange, handleFocus, handleBlur, handleKeyDown, mergedClassName]);

        return <TextBox {...textboxProps} />;
    });

ColorPickerChannelHexInput.displayName = 'ColorPickerChannelHexInput';
