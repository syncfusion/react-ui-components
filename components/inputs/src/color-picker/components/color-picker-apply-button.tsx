import type { ColorPickerApi } from '../internal-types';
import { memo, useEffect, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { Button } from '@syncfusion/react-buttons';
import { Color, Variant } from '@syncfusion/react-base';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerApplyButton` is a semantic action control for applying the pending color in `ColorPicker`.
 * Provides consistent styling and structure for committing the selected color and closing the picker.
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
export interface ColorPickerApplyButtonProps {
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

type IColorPickerApplyButtonProps = ColorPickerApplyButtonProps & HTMLAttributes<HTMLButtonElement>;

export const ColorPickerApplyButton: FC<IColorPickerApplyButtonProps> = memo((props: IColorPickerApplyButtonProps): ReactNode => {
    const { children, className: customClassName, ...restProps } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const className: string = useMemo((): string => {
        return composeClass(COLORPICKER_CLASSES.APPLY_BUTTON, customClassName, unstyled);
    }, [customClassName, unstyled]);

    useEffect(() => {
        api.setHasApplyButton(true);
        return (): void => {
            api.setHasApplyButton(false);
        };
    }, [api.setHasApplyButton]);

    const merged: Record<string, unknown> = useMemo((): Record<string, unknown> => {
        return mergePropsWithClass(
            api.getApplyButtonProps() as object,
            {
                color: Color.Primary,
                variant: Variant.Standard,
                ...restProps
            } as Record<string, unknown>,
            className
        );
    }, [api, restProps, className]) as Record<string, unknown>;

    return (
        <Button {...merged}>
            {children || 'Apply'}
        </Button>
    );
});

ColorPickerApplyButton.displayName = 'ColorPickerApplyButton';
