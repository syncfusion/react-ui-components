import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import { Button, Color, Variant } from '@syncfusion/react-buttons';
import { CircleCloseIcon } from '@syncfusion/react-icons';
import type { ColorPickerApi } from '../internal-types';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { useColorPickerLocale } from '../hooks/use-color-picker-locale';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerNoColorButton` is a semantic action control for clearing the selected color in `ColorPicker`.
 * Provides consistent styling and structure for selecting no color outside the palette tiles.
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
export interface ColorPickerNoColorButtonProps {
    /**
     * Specifies the child content for the component.
     *
     * @default -
     */
    children?: ReactNode;

    /**
     * Specifies additional class names merged onto the component.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerNoColorButtonProps = ColorPickerNoColorButtonProps & HTMLAttributes<HTMLButtonElement>;

export const ColorPickerNoColorButton: FC<IColorPickerNoColorButtonProps> = memo((props: IColorPickerNoColorButtonProps): ReactNode => {
    const { children, className: customClassName, ...restProps } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const l10n: ReturnType<typeof useColorPickerLocale> = useColorPickerLocale();
    const className: string = useMemo((): string => {
        return composeClass(COLORPICKER_CLASSES.NO_COLOR_BUTTON, customClassName, unstyled);
    }, [customClassName, unstyled]);

    const merged: Record<string, unknown> = useMemo((): Record<string, unknown> => {
        return mergePropsWithClass(
            api.getNoColorButtonProps() as object,
            { variant: Variant.Standard, color: Color.Secondary, icon: <CircleCloseIcon />, ...restProps } as Record<string, unknown>,
            className
        );
    }, [api, restProps, className]);

    return (
        <Button {...merged}>
            {children || l10n.noColor}
        </Button>
    );
});

ColorPickerNoColorButton.displayName = 'ColorPickerNoColorButton';
