import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FC, HTMLAttributes, ReactNode, RefObject } from 'react';
import { Tooltip } from '@syncfusion/react-popups';
import type { ITooltip } from '@syncfusion/react-popups';
import { useSliderContext } from '../context/slider-context';
import { MAX_VALUE_TOOLTIP_LENGTH, SLIDER_CLASSES } from '../constants';
import type { SliderTooltipPlacement, SliderTooltipVisibility } from '../types';
import type { SliderContextValue, SliderPartProps, SliderTooltipPopupProps } from '../internal-types';
import { mergeProps } from '../utils/merge-props';
import { defaultTooltipText, substituteFormat } from '../utils/format';

/**
 * `SliderTooltip` shows the current value next to a handle. It wraps the Tooltip of `@syncfusion/react-popups`.
 *
 * ```tsx
 * import { Slider, SliderTrack, SliderRange, SliderHandle, SliderTooltip } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <Slider defaultValue={[20, 80]}>
 *             <SliderTrack><SliderRange /></SliderTrack>
 *             <SliderHandle index={0} />
 *             <SliderHandle index={1} />
 *             <SliderTooltip opensOn="Hover" format="{0} to {1}" placement="Before" />
 *         </Slider>
 *     );
 * }
 * ```
 */
export interface SliderTooltipProps {
    /**
     * Specifies the tooltip visibility behavior.
     *
     * @default 'Auto'
     */
    opensOn?: SliderTooltipVisibility;

    /**
     * Specifies the content template.
     *
     * @default -
     */
    format?: string;

    /**
     * Specifies the tooltip position relative to the handle. `Before` is above the handle, or to its left when the slider is
     * vertical; `After` is below it, or to its right when vertical. A vertical slider under an RTL Provider swaps the two sides.
     *
     * @default 'Before'
     */
    placement?: SliderTooltipPlacement;

    /**
     * Specifies a render function that receives the current value.
     *
     * @default -
     */
    children?: (value: number | number[]) => ReactNode;

    /**
     * Specifies additional class names merged onto the tooltip wrapper.
     *
     * @default -
     */
    className?: string;
}

type ISliderTooltipProps = SliderTooltipProps & Omit<HTMLAttributes<HTMLDivElement>, 'children'>;

export const SliderTooltip: FC<ISliderTooltipProps> = memo((props: ISliderTooltipProps): ReactNode => {
    const { opensOn = 'Auto', format, placement = 'Before', children, className, ...restProps } = props;
    const { api, unstyled }: SliderContextValue = useSliderContext();
    const target: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
    const tooltip: RefObject<ITooltip | null> = useRef<ITooltip | null>(null);

    const { open: requested, dragging, position, activeIndex, valueKey, getTarget }: SliderTooltipPopupProps =
        api.getTooltipPopupProps({ opensOn, placement });
    const [closedByScroll, setClosedByScroll] = useState<boolean>(false);
    const open: boolean = dragging || (requested && !closedByScroll);
    const committed: number | number[] = api.value;

    target.current = getTarget();

    useLayoutEffect(() => {
        setClosedByScroll(false);
    }, [requested, valueKey, activeIndex]);

    useLayoutEffect(() => {
        const handle: HTMLElement | null = getTarget();
        target.current = handle;
        if (open && handle) {
            tooltip.current?.openTooltip(handle);
        }
    }, [open, valueKey, activeIndex]);

    useEffect(() => {
        if (!open) {
            return undefined;
        }
        const onScroll: () => void = (): void => {
            setClosedByScroll(true);
        };
        document.addEventListener('scroll', onScroll, true);
        return (): void => document.removeEventListener('scroll', onScroll, true);
    }, [open, opensOn]);

    const content: ReactNode = useMemo((): ReactNode => (
        <Fragment>
            {children ? children(committed) :
                (format === undefined ? defaultTooltipText(committed) : substituteFormat(format, committed))}
        </Fragment>
    ), [children, format, committed]);

    const wrapperClass: string | undefined = useMemo((): string | undefined => (unstyled ? undefined :
        [SLIDER_CLASSES.TOOLTIP, SLIDER_CLASSES.GRID_ITEM, open && SLIDER_CLASSES.SHOW].filter(Boolean).join(' ')), [unstyled, open]);
    const merged: SliderPartProps = mergeProps(api.getTooltipProps(activeIndex) as SliderPartProps, restProps as SliderPartProps);
    const plainValue: boolean = !Array.isArray(committed) && Number.isFinite(committed)
        && String(committed).length <= MAX_VALUE_TOOLTIP_LENGTH;
    const popupClass: string | undefined = useMemo(() => {
        return [
            className,
            !unstyled && children === undefined && format === undefined && plainValue
                ? SLIDER_CLASSES.TOOLTIP_VALUE
                : ''
        ].filter(Boolean).join(' ') || undefined;
    }, [className, unstyled, children, format, plainValue]);

    return (
        <div {...merged} className={wrapperClass}>
            <Tooltip
                ref={tooltip}
                target={target as RefObject<HTMLElement>}
                content={content}
                opensOn="Custom"
                open={open}
                position={position}
                windowCollision={true}
                className={popupClass}
                aria-hidden={true}
            />
        </div>
    );
});

SliderTooltip.displayName = 'SliderTooltip';
