import type { ColorPickerApi, ColorPickerAreaTooltipProps } from '../internal-types';
import { memo, useLayoutEffect, useMemo, useRef, type FC, type CSSProperties, type HTMLAttributes, type ReactNode, type RefObject } from 'react';
import { Tooltip } from '@syncfusion/react-popups';
import type { ITooltip, TooltipAnimationOptions } from '@syncfusion/react-popups';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';

/**
 * `ColorPickerAreaThumb` is a semantic handle for selecting the saturation and value position in `ColorPicker`.
 * Provides consistent styling and structure for marking the selected position within the color area.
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
export interface ColorPickerAreaThumbProps {
    /**
     * Specifies additional class names merged onto the header.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerAreaThumbProps = ColorPickerAreaThumbProps & HTMLAttributes<HTMLDivElement>;

const POINTER_TOOLTIP_ANIMATION: TooltipAnimationOptions = {
    open: { effect: 'None' },
    close: { effect: 'None' }
};


export const ColorPickerAreaThumb: FC<IColorPickerAreaThumbProps> = memo((props: IColorPickerAreaThumbProps): ReactNode => {
    const { className: customClassName, ...restProps } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const thumbRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const tooltipRef: RefObject<ITooltip | null> = useRef<ITooltip | null>(null);
    const { open, color, ...tooltipColorProps }: ColorPickerAreaTooltipProps = api.getAreaTooltipProps();
    const className: string = useMemo((): string => {
        const themeClass: string = open
            ? `${COLORPICKER_CLASSES.AREA_THUMB} ${COLORPICKER_CLASSES.CURSOR_POINTER} ${COLORPICKER_CLASSES.AREA_THUMB_HIDDEN}`
            : `${COLORPICKER_CLASSES.AREA_THUMB} ${COLORPICKER_CLASSES.CURSOR_POINTER}`;
        return composeClass(themeClass, customClassName, unstyled);
    }, [customClassName, unstyled, open]);

    const merged: HTMLAttributes<HTMLDivElement> = useMemo((): HTMLAttributes<HTMLDivElement> => {
        return mergePropsWithClass(
            api.getAreaThumbProps() as object,
            restProps as object,
            className
        ) as HTMLAttributes<HTMLDivElement>;
    }, [api, restProps, className]);

    const { left, top }: CSSProperties = merged.style ?? {};

    useLayoutEffect((): void => {
        if (open && thumbRef.current) {
            tooltipRef.current?.refresh();
        }
    }, [open, left, top]);

    const content: ReactNode = useMemo((): ReactNode => (
        <span
            {...tooltipColorProps}
            className={`${COLORPICKER_CLASSES.AREA_TOOLTIP_COLOR} ${COLORPICKER_CLASSES.DISPLAY_BLOCK}`}
            style={{ background: color }}
        />
    ), [color, tooltipColorProps]);

    return (
        <>
            <div {...merged} ref={thumbRef} />
            <Tooltip
                ref={tooltipRef}
                target={thumbRef as RefObject<HTMLElement>}
                content={content}
                opensOn="Custom"
                open={open}
                position="TopCenter"
                arrow={false}
                animation={POINTER_TOOLTIP_ANIMATION}
                windowCollision={true}
                className={unstyled ? undefined : COLORPICKER_CLASSES.AREA_TOOLTIP}
                aria-hidden={true}
            />
        </>
    );
});

ColorPickerAreaThumb.displayName = 'ColorPickerAreaThumb';
