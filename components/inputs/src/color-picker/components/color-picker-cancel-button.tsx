import type { ColorPickerApi } from '../internal-types';
import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { Button } from '@syncfusion/react-buttons';
import { Color, Variant } from '@syncfusion/react-base';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerCancelButton` is a semantic action control for canceling changes in `ColorPicker`.
 * Provides consistent styling and structure for restoring the committed color and closing the picker.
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
export interface ColorPickerCancelButtonProps {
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

type IColorPickerCancelButtonProps = ColorPickerCancelButtonProps & HTMLAttributes<HTMLButtonElement>;

export const ColorPickerCancelButton: FC<IColorPickerCancelButtonProps> = memo((props: IColorPickerCancelButtonProps): ReactNode => {
    const { children, className: customClassName, ...restProps } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const className: string = useMemo((): string => {
        return composeClass(COLORPICKER_CLASSES.CANCEL_BUTTON, customClassName, unstyled);
    }, [customClassName, unstyled]);

    const merged: Record<string, unknown> = useMemo((): Record<string, unknown> => {
        return mergePropsWithClass(
            api.getCancelButtonProps() as object,
            {
                color: Color.Secondary,
                variant: Variant.Standard,
                ...restProps
            } as Record<string, unknown>,
            className
        );
    }, [api, restProps, className]) as Record<string, unknown>;

    return (
        <Button {...merged}>
            {children || 'Cancel'}
        </Button>
    );
});

ColorPickerCancelButton.displayName = 'ColorPickerCancelButton';
