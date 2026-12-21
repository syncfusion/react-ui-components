import type { ColorPickerApi } from '../internal-types';
import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerPreviewCurrent` is a semantic preview for the current color in `ColorPicker`.
 * Provides consistent styling and structure for displaying the color being edited.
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
export interface ColorPickerPreviewCurrentProps {
    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerPreviewCurrentProps = HTMLAttributes<HTMLSpanElement> & ColorPickerPreviewCurrentProps;

export const ColorPickerPreviewCurrent: FC<IColorPickerPreviewCurrentProps> =
    memo((props: IColorPickerPreviewCurrentProps): ReactNode => {
        const { className: customClassName, ...restProps } = props;
        const api: ColorPickerApi = useColorPickerApi();
        const unstyled: boolean = useIsUnstyled();
        const className: string = useMemo((): string => {
            return composeClass(`${COLORPICKER_CLASSES.PREVIEW_CURRENT} ${COLORPICKER_CLASSES.CURSOR_POINTER}`, customClassName, unstyled);
        }, [customClassName, unstyled]);

        const merged: HTMLAttributes<HTMLSpanElement> = useMemo((): HTMLAttributes<HTMLSpanElement> => {
            return mergePropsWithClass(
                api.getPreviewCurrentProps() as object,
                restProps as object,
                className
            ) as HTMLAttributes<HTMLSpanElement>;
        }, [api, restProps, className]);

        return (
            <span {...merged} />
        );
    });

ColorPickerPreviewCurrent.displayName = 'ColorPickerPreviewCurrent';
