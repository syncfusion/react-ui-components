import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';
import { getSliderRowProps } from '../getters/component-props';

/**
 * `ColorPickerEditRow` is a semantic layout container for the color editing controls in `ColorPicker`.
 * Provides consistent styling and structure for grouping sliders and preview controls within the picker.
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
export interface ColorPickerEditRowProps {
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

type IColorPickerEditRowProps = ColorPickerEditRowProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerEditRow: FC<IColorPickerEditRowProps> =
    memo((props: IColorPickerEditRowProps): ReactNode => {
        const { children, className, ...restProps } = props;
        const unstyled: boolean = useIsUnstyled();

        const mergedClassName: string = useMemo((): string => {
            return composeClass(
                `${COLORPICKER_CLASSES.SLIDER_PREVIEW_ROW} ${COLORPICKER_CLASSES.CONTENT_CENTER}`,
                className,
                unstyled
            );
        }, [className, unstyled]);

        const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
            return mergePropsWithClass(
                {} as object,
                {
                    ...(restProps as object),
                    ...getSliderRowProps()
                } as Record<string, unknown>,
                mergedClassName
            ) as HTMLAttributes<HTMLDivElement>;
        }, [restProps, mergedClassName]);

        return (
            <div {...merged}>
                {children}
            </div>
        );
    });

ColorPickerEditRow.displayName = 'ColorPickerEditRow';
