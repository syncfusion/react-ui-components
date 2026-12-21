import { Children, forwardRef, memo, useCallback, useImperativeHandle, useEffect, useMemo, useRef } from 'react';
import type { ForwardedRef, ForwardRefExoticComponent, HTMLAttributes, ReactNode, RefAttributes, RefObject } from 'react';
import { preRender } from '@syncfusion/react-base';
import type { SliderContextValue } from './internal-types';
import { SliderProps, UseSliderResult } from './types';
import { SLIDER_CLASSES } from './constants';
import { useSlider } from './use-slider';
import { getSliderInternals } from './slider-internals';
import type { SliderInternals } from './internal-types';
import { SliderContextProvider } from './context/slider-context';
import { SliderTrack } from './components/slider-track';
import { SliderRange } from './components/slider-range';
import { SliderHandle } from './components/slider-handle';
import { mergeProps } from './utils/merge-props';

type SliderComponentProps = SliderProps & Omit<HTMLAttributes<HTMLDivElement>, keyof SliderProps>;

const formString: (value: number | number[]) => string = (value: number | number[]): string =>
    (Array.isArray(value) ? value.join(',') : String(value));

/**
 * Interface for Slider component instance, returned through its `ref`.
 *
 */
export interface ISlider extends SliderProps {
    /**
     * Specifies the root DOM element of the Slider. It is `null` until the Slider is mounted.
     *
     * @private
     * @default null
     */
    element: HTMLDivElement | null;
}

/**
 * The Slider lets a user pick a single value or a range of values by dragging handles or using the keyboard.
 *
 * ```tsx
 * import { Slider } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return <Slider defaultValue={[20, 80]} min={0} max={100} step={5} aria-label="Price" />;
 * }
 * ```
 */
export const Slider: ForwardRefExoticComponent<SliderComponentProps & RefAttributes<ISlider>> =
memo(forwardRef<ISlider, SliderComponentProps>((props: SliderComponentProps, ref: ForwardedRef<ISlider>) => {
    const {
        value, defaultValue, min, max, step, orientation, disabled = false, readOnly = false, onChange,
        unstyled = false, name, className, children, ...otherProps
    } = props;
    const rootElement: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);

    const slider: UseSliderResult = useSlider({
        value, defaultValue, min, max, step, orientation, disabled, readOnly, onChange
    });
    const { api, state, isRtl, rootRef }: SliderInternals = getSliderInternals(slider);

    useEffect(() => {
        preRender('slider');
    }, []);

    useImperativeHandle(ref, (): ISlider => ({
        value, defaultValue, min, max, step, orientation, disabled, readOnly, onChange, unstyled, name,
        element: rootElement.current
    }), [value, defaultValue, min, max, step, orientation, disabled, readOnly, onChange, unstyled, name]);

    const isRange: boolean = state.type === 'range';

    const context: SliderContextValue = useMemo(() => ({
        api, unstyled, isRtl
    }), [api, unstyled, isRtl]);

    const { orientation: resolvedOrientation, dragging, disabled: isDisabled, readOnly: isReadOnly } = state;
    const rootClassName: string = useMemo((): string => (unstyled ? (className ?? '') : [
        SLIDER_CLASSES.CONTROL,
        SLIDER_CLASSES.ROOT,
        SLIDER_CLASSES.CONTENT_CENTER,
        isRange ? SLIDER_CLASSES.RANGE_SLIDER : SLIDER_CLASSES.SINGLE,
        resolvedOrientation === 'Vertical' ? SLIDER_CLASSES.VERTICAL : '',
        dragging ? SLIDER_CLASSES.DRAGGING : '',
        isDisabled ? SLIDER_CLASSES.DISABLED : '',
        isReadOnly ? SLIDER_CLASSES.READONLY : '',
        isRtl ? SLIDER_CLASSES.RTL : '',
        className
    ].filter(Boolean).join(' ')), [unstyled, className, isRange, resolvedOrientation, dragging, isDisabled, isReadOnly, isRtl]);

    const rootProps: HTMLAttributes<HTMLDivElement> = mergeProps(api.getRootProps(), otherProps);

    const setRoot: (element: HTMLDivElement | null) => void = useCallback((element: HTMLDivElement | null): void => {
        rootElement.current = element;
        rootRef(element);
    }, [rootRef]);

    const defaultBody: ReactNode = useMemo((): ReactNode => (
        <>
            <SliderTrack><SliderRange /></SliderTrack>
            {isRange ? (<><SliderHandle index={0} /><SliderHandle index={1} /></>) : <SliderHandle index={0} />}
        </>
    ), [isRange]);
    const body: ReactNode = Children.count(children) > 0 ? children : defaultBody;

    return (
        <SliderContextProvider value={context}>
            <div {...rootProps} ref={setRoot} className={rootClassName || undefined}>
                {body}
                {name ? <input type="hidden" name={name} value={formString(state.committed)} readOnly /> : null}
            </div>
        </SliderContextProvider>
    );
}));

Slider.displayName = 'Slider';
