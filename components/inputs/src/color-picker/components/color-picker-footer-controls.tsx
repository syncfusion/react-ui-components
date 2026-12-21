import { memo, useMemo, type FC, type HTMLAttributes, type ReactNode } from 'react';
import type { ColorPickerApi } from '../internal-types';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerFooterControls` is a semantic layout container for the footer controls in `ColorPicker`.
 * Provides consistent styling and structure for grouping the mode switcher and footer actions.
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
export interface ColorPickerFooterControlsProps {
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

type IColorPickerFooterControlsProps = ColorPickerFooterControlsProps & HTMLAttributes<HTMLDivElement>;

export const ColorPickerFooterControls: FC<IColorPickerFooterControlsProps> = memo((props: IColorPickerFooterControlsProps): ReactNode => {
    const { children, className, ...rest } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();

    const mergedClassName: string = useMemo((): string => {
        return composeClass(
            `${COLORPICKER_CLASSES.FOOTER_CONTROLS} ${COLORPICKER_CLASSES.CONTENT_BETWEEN}`,
            className,
            unstyled
        );
    }, [className, unstyled]);

    const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
        return mergePropsWithClass(
            api.getFooterControlsProps() as object,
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

ColorPickerFooterControls.displayName = 'ColorPickerFooterControls';
