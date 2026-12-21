import type { ColorPickerApi } from '../internal-types';
import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { Button } from '@syncfusion/react-buttons';
import { ChevronLeftIcon, ChevronRightIcon } from '@syncfusion/react-icons';
import { Color, useProviderContext, Variant } from '@syncfusion/react-base';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';
import { getFormatSelectComponentProps } from '../getters/component-props';

/**
 * `ColorPickerFormatSelect` is a semantic control for switching numeric channel formats in `ColorPicker`.
 * Provides consistent styling and structure for changing the displayed color value format within the picker.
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
export interface ColorPickerFormatSelectProps {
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

type IColorPickerFormatSelectProps = HTMLAttributes<HTMLButtonElement> & ColorPickerFormatSelectProps;

export const ColorPickerFormatSelect: FC<IColorPickerFormatSelectProps> = memo((props: IColorPickerFormatSelectProps): ReactNode => {
    const { children, className, ...restProps } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const { dir } = useProviderContext();
    const merged: Record<string, unknown> = useMemo((): Record<string, unknown> => {
        return mergePropsWithClass(
            api.getFormatSelectProps() as object,
            {
                ...restProps,
                color: Color.Secondary,
                variant: Variant.Standard,
                icon: dir === 'rtl' ? <ChevronLeftIcon /> : <ChevronRightIcon />,
                ...getFormatSelectComponentProps()
            } as Record<string, unknown>,
            composeClass(COLORPICKER_CLASSES.FORMAT_SELECT, className, unstyled)
        ) as Record<string, unknown>;
    }, [api, dir, restProps, className, unstyled]);

    return (
        <Button {...merged}>
            {children}
        </Button>
    );
});

ColorPickerFormatSelect.displayName = 'ColorPickerFormatSelect';
