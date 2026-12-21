import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';
import type { ColorPickerApi } from '../internal-types';

/**
 * `ColorPickerTriggerSwatch` is a semantic preview for the selected color in `ColorPicker`.
 * Provides consistent styling and structure for displaying the trigger swatch color.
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
export interface ColorPickerTriggerSwatchProps {
    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerTriggerSwatchProps = HTMLAttributes<HTMLSpanElement> & ColorPickerTriggerSwatchProps;

export const ColorPickerTriggerSwatch: FC<IColorPickerTriggerSwatchProps> = memo((props: IColorPickerTriggerSwatchProps): ReactNode => {
    const { className: customClassName, ...restProps } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const className: string = useMemo((): string => {
        return composeClass(COLORPICKER_CLASSES.TRIGGER_SWATCH, customClassName, unstyled);
    }, [customClassName, unstyled]);

    const merged: HTMLAttributes<HTMLSpanElement> = useMemo((): HTMLAttributes<HTMLSpanElement> => {
        return mergePropsWithClass(
            api.getTriggerSwatchProps() as object,
            restProps as object,
            className
        ) as HTMLAttributes<HTMLSpanElement>;
    }, [api, restProps, className]);

    return <span {...merged} />;
});

ColorPickerTriggerSwatch.displayName = 'ColorPickerTriggerSwatch';
