import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import type { ColorPickerApi } from '../internal-types';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerFooter` is a semantic action container for the footer actions in `ColorPicker`.
 * Provides consistent styling and structure for the Apply and Cancel controls within the picker.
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
export interface ColorPickerFooterProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerFooterProps = ColorPickerFooterProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerFooter: FC<IColorPickerFooterProps> = memo((props: IColorPickerFooterProps): ReactNode => {
    const { children, className, ...rest } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();

    const mergedClassName: string = useMemo((): string => {
        return composeClass(
            `${COLORPICKER_CLASSES.FOOTER} ${COLORPICKER_CLASSES.CONTENT_END}`,
            className,
            unstyled
        );
    }, [className, unstyled]);

    const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
        return mergePropsWithClass(
            api.getFooterProps() as object,
            rest as object,
            mergedClassName
        ) as HTMLAttributes<HTMLDivElement>;
    }, [api, rest, mergedClassName]);

    return (
        <div {...merged}>
            {children}
        </div>
    );
});

ColorPickerFooter.displayName = 'ColorPickerFooter';
