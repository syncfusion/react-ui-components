import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';
import { getSliderStackProps } from '../getters/component-props';

/**
 * `ColorPickerSliders` is a semantic layout container for the channel sliders in `ColorPicker`.
 * Provides consistent styling and structure for grouping hue and alpha slider controls.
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
export interface ColorPickerSlidersProps {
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

type IColorPickerSlidersProps = ColorPickerSlidersProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerSliders: FC<IColorPickerSlidersProps> =
    memo((props: IColorPickerSlidersProps): ReactNode => {
        const { children, className, ...restProps } = props;
        const unstyled: boolean = useIsUnstyled();

        const mergedClassName: string = useMemo((): string => {
            return composeClass(
                `${COLORPICKER_CLASSES.SLIDER_STACK} ${COLORPICKER_CLASSES.FLEX_COLUMN}`,
                className,
                unstyled
            );
        }, [className, unstyled]);

        const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
            return mergePropsWithClass(
                {} as object,
                {
                    ...(restProps as object),
                    ...getSliderStackProps()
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

ColorPickerSliders.displayName = 'ColorPickerSliders';
