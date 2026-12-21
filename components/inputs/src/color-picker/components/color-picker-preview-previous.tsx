import type { ColorPickerApi } from '../internal-types';
import { HTMLAttributes, memo, useMemo, type ButtonHTMLAttributes, type FC, type ReactNode } from 'react';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerPreviewPrevious` is a semantic preview for the previously committed color in `ColorPicker`.
 * Provides consistent styling and structure for displaying the color before changes are applied.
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
export interface ColorPickerPreviewPreviousProps {
    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerPreviewPreviousProps = HTMLAttributes<HTMLButtonElement> & ColorPickerPreviewPreviousProps;

export const ColorPickerPreviewPrevious: FC<IColorPickerPreviewPreviousProps> =
    memo((props: IColorPickerPreviewPreviousProps): ReactNode => {
        const { className: customClassName, ...restProps } = props;
        const api: ColorPickerApi = useColorPickerApi();
        const unstyled: boolean = useIsUnstyled();
        const className: string = useMemo((): string => {
            return composeClass(`${COLORPICKER_CLASSES.PREVIEW_PREVIOUS} ${COLORPICKER_CLASSES.CURSOR_POINTER}`, customClassName, unstyled);
        }, [customClassName, unstyled]);

        const merged: ButtonHTMLAttributes<HTMLButtonElement> = useMemo((): ButtonHTMLAttributes<HTMLButtonElement> => {
            return mergePropsWithClass(
                api.getPreviewPreviousProps() as object,
                restProps as object,
                className
            ) as ButtonHTMLAttributes<HTMLButtonElement>;
        }, [api, restProps, className]);

        return (
            <button {...merged} />
        );
    });

ColorPickerPreviewPrevious.displayName = 'ColorPickerPreviewPrevious';
