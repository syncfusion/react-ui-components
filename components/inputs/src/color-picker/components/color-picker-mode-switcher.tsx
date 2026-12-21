import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { Button, Variant } from '@syncfusion/react-buttons';
import type { ColorPickerApi } from '../internal-types';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerModeSwitcher` is a semantic control for switching between the picker and palette views in `ColorPicker`.
 * Provides consistent styling and structure for changing the active Color Picker view.
 *
 * ```tsx
 * import { ColorPicker, ColorPickerPanel, ColorPickerPaletteView, ColorPickerNoColorButton, ColorPickerSwatchGroup, ColorPickerFooterControls, ColorPickerModeSwitcher, ColorPickerFooter, ColorPickerApplyButton, ColorPickerCancelButton } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <ColorPicker>
 *             <ColorPickerPanel>
 *                 <ColorPickerPaletteView>
 *                     <ColorPickerNoColorButton />
 *                     <ColorPickerSwatchGroup kind="recent" />
 *                     <ColorPickerSwatchGroup kind="preset" />
 *                     <ColorPickerFooterControls>
 *                         <ColorPickerModeSwitcher />
 *                         <ColorPickerFooter>
 *                             <ColorPickerCancelButton />
 *                             <ColorPickerApplyButton />
 *                         </ColorPickerFooter>
 *                     </ColorPickerFooterControls>
 *                 </ColorPickerPaletteView>
 *             </ColorPickerPanel>
 *         </ColorPicker>
 *     );
 * }
 * ```
 */
export interface ColorPickerModeSwitcherProps {
    /**
     * Specifies additional class names merged onto the component.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerModeSwitcherProps = ColorPickerModeSwitcherProps & HTMLAttributes<HTMLButtonElement>;

export const ColorPickerModeSwitcher: FC<IColorPickerModeSwitcherProps> = memo((props: IColorPickerModeSwitcherProps): ReactNode => {
    const { className: customClassName, ...restProps } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const className: string = useMemo((): string => {
        return composeClass(COLORPICKER_CLASSES.MODE_SWITCHER, customClassName, unstyled);
    }, [customClassName, unstyled]);

    const merged: Record<string, unknown> = useMemo((): Record<string, unknown> => {
        return mergePropsWithClass(
            api.getModeSwitcherProps() as object,
            { variant: Variant.Standard, ...restProps } as Record<string, unknown>,
            className
        );
    }, [api, restProps, className]);

    return <Button {...merged} />;
});

ColorPickerModeSwitcher.displayName = 'ColorPickerModeSwitcher';
