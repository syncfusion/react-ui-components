import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import type { ColorPickerApi } from '../internal-types';
import { ColorPickerMode } from '../types';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerPaletteView` is a semantic layout container for palette swatches and controls in `ColorPicker`.
 * Provides consistent styling and structure for the palette view when it is active.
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
export interface ColorPickerPaletteViewProps {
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

type IColorPickerPaletteViewProps = ColorPickerPaletteViewProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerPaletteView: FC<IColorPickerPaletteViewProps> = memo((props: IColorPickerPaletteViewProps): ReactNode => {
    const { children, className, ...rest } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();

    const mergedClassName: string = useMemo((): string => {
        return composeClass(COLORPICKER_CLASSES.PALETTE_VIEW + ' ' + COLORPICKER_CLASSES.FLEX_COLUMN, className, unstyled);
    }, [className, unstyled]);

    const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
        return mergePropsWithClass(
            api.getPaletteViewProps() as object,
            rest as object,
            mergedClassName
        ) as HTMLAttributes<HTMLDivElement>;
    }, [api, rest, mergedClassName]);

    if (api.mode !== ColorPickerMode.Palette) {
        return null;
    }

    return (
        <div {...merged}>
            {children}
        </div>
    );
});

ColorPickerPaletteView.displayName = 'ColorPickerPaletteView';
