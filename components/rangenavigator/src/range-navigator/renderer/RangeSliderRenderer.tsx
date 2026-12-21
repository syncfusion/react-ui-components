/**
 * Range Navigator slider: unselected / selected regions, thumbs, grips, hit testing and the
 * complete EJ2 interaction model (thumb drag, selected-region drag, track click, label click,
 * deferred update, snapping, animation and `changed`).
 *
 * The DOM structure is rendered by React; high-frequency geometry updates are applied to the
 * existing nodes through refs (EJ2 `setSlider`) so pointer moves never re-render the tree.
 */
import {
    forwardRef, useEffect, useImperativeHandle, useRef, type ForwardRefExoticComponent, type JSX, type Ref,
    type RefAttributes, type RefObject
} from 'react';
import type { IChangedEventArgs, Rect } from '../base/interfaces';
import type {
    RenderModel, ResolvedStyleSettings, SliderGeometry, VisibleRangeModel, ResolvedConfig, VisibleLabel
} from '../base/internal-interfaces';
import {
    animate, arrayItem, getExactData, getNearestValue, getRangeValueXByPoint, getXLocation, linear, logBase, n, toTime
} from '../utils/helper';
import { useLayout, type LayoutContextValue, type SelectionState } from '../layout/LayoutContext';

/** Imperative slider API used by the provider / renderer. */
/** @private */
export interface RangeSliderHandle {
    /** EJ2 `renderChart` tail: `setSliderValue` → `renderSlider` (`changed`) → `setSlider` (Always tooltip). */
    afterRender(model: RenderModel): void;
    /** EJ2 `value` property change. */
    applyValue(model: RenderModel): void;
    /** Re-renders tooltips for the current selection (tooltip setting changes). */
    refreshTooltip(model: RenderModel): void;
}

type CurrentSlider = 'Left' | 'Right' | 'Middle' | 'UnSelectedArea' | 'firstLevelLabels' | 'secondLevelLabels' | null | '';

interface SliderState {
    currentStart: number;
    currentEnd: number;
    startX: number;
    endX: number;
    sliderWidth: number;
    thumpY: number;
    sliderY: number;
    isDrag: boolean;
    currentSlider: CurrentSlider;
    previousMoveX: number;
    labelIndex: number | null;
    leftRect: Rect;
    rightRect: Rect;
    midRect: Rect;
    mouseX: number;
    mouseDownX: number;
}

/**
 *
 * @returns {SliderState} The computed result.
 */
function createState(): SliderState {
    const empty: Rect = { x: 0, y: 0, width: 0, height: 0 };
    return {
        currentStart: NaN, currentEnd: NaN, startX: 0, endX: 0, sliderWidth: 0, thumpY: 0, sliderY: 0, isDrag: false,
        currentSlider: null, previousMoveX: 0, labelIndex: null, leftRect: empty, rightRect: empty, midRect: empty,
        mouseX: 0, mouseDownX: 0
    };
}
/** @private */

export interface RangeSliderRendererProps {
    model: RenderModel;
}

type SetSlider = (start: number, end: number, trigger: boolean, showTooltip: boolean, resize?: boolean) => void;
type SetAllowSnapping = (start: number, end: number, trigger: boolean, tooltip: boolean) => void;
type HasEndpoint = (raw: number | Date | null | undefined) => raw is number | Date;
type RenderThumb = (sliderId: string, gripRef: RefObject<SVGPathElement | null>) => JSX.Element[];

/**
 * Renders `{id}_sliders` and drives all slider interaction.
 *
 * @returns {JSX.Element} The computed result.
 * @private
 */
export const RangeSliderRenderer: ForwardRefExoticComponent<RangeSliderRendererProps & RefAttributes<RangeSliderHandle>> =
    forwardRef<RangeSliderHandle, RangeSliderRendererProps>(function RangeSliderRenderer(
        props: RangeSliderRendererProps, ref: Ref<RangeSliderHandle>
    ): JSX.Element {
        const { model } = props;
        const layout: LayoutContextValue = useLayout();
        const { id } = layout;
        const state: RefObject<SliderState> = useRef<SliderState>(createState());
        const modelRef: RefObject<RenderModel> = useRef(model);
        modelRef.current = model;
        const leftUnselected: RefObject<SVGRectElement | null> = useRef<SVGRectElement | null>(null);
        const rightUnselected: RefObject<SVGRectElement | null> = useRef<SVGRectElement | null>(null);
        const selected: RefObject<SVGRectElement | null> = useRef<SVGRectElement | null>(null);
        const leftSlider: RefObject<SVGGElement | null> = useRef<SVGGElement | null>(null);
        const rightSlider: RefObject<SVGGElement | null> = useRef<SVGGElement | null>(null);
        const leftGrip: RefObject<SVGPathElement | null> = useRef<SVGPathElement | null>(null);
        const rightGrip: RefObject<SVGPathElement | null> = useRef<SVGPathElement | null>(null);
        const animations: RefObject<Set<() => void>> = useRef<Set<() => void>>(new Set());

        const { config, bounds, themeStyle } = model;
        const style: ResolvedStyleSettings = config.navigatorStyleSettings;
        const thumb: ResolvedStyleSettings['thumb'] = style.thumb;
        const thumbColor: string | null = thumb.fill || themeStyle.thumbBackground;
        const thumbWidth: number = themeStyle.thumbWidth;
        const thumbHeight: number = themeStyle.thumbHeight;
        const thumpPadding: number = thumbWidth / 2;
        const thumbVisible: boolean = thumbWidth !== 0 && thumbHeight !== 0;
        const sliderCenterY: number = bounds.y + bounds.height / 2;
        const thumpY: number = sliderCenterY - (thumbHeight / 2);
        state.current.thumpY = thumpY;
        state.current.sliderY = bounds.y > thumpY ? thumpY : bounds.y;

        /* -------------------------------------------------------------- */
        /* Core EJ2 slider logic                                           */
        /* -------------------------------------------------------------- */

        const triggerEvent: (range: VisibleRangeModel) => void = (range: VisibleRangeModel): void => {
            const renderModel: RenderModel | null = modelRef.current;
            const sliderState: SliderState = state.current;
            const valueType: string = renderModel?.xAxis.valueType || '';
            const isLog: boolean = valueType === 'Logarithmic';
            const argsData: IChangedEventArgs = {
                cancel: false,
                start: valueType === 'DateTime' ? new Date(sliderState.currentStart) : valueType === 'DateTimeCategory' ? sliderState.currentStart :
                    (isLog ? Math.pow(renderModel.xAxis.logBase, sliderState.currentStart) : sliderState.currentStart),
                end: valueType === 'DateTime' ? new Date(sliderState.currentEnd) : valueType === 'DateTimeCategory' ? sliderState.currentEnd :
                    (isLog ? Math.pow(renderModel.xAxis.logBase, sliderState.currentEnd) : sliderState.currentEnd),
                name: 'changed',
                selectedData: getExactData(
                    renderModel.sliderPoints, sliderState.currentStart, sliderState.currentEnd,
                    isLog ? renderModel.xAxis.logBase : undefined
                ),
                zoomPosition: (
                    renderModel.config.rtl ? range.max - sliderState.currentEnd : sliderState.currentStart - range.min
                ) / range.delta,
                zoomFactor: (sliderState.currentEnd - sliderState.currentStart) / range.delta,
                selectedPeriod: ''
            };
            layout.selection.lastEmitted = [argsData.start, argsData.end];
            layout.events.current.changed?.(argsData);
        };

        const geometry: () => SliderGeometry = (): SliderGeometry => {
            const sliderState: SliderState = state.current;
            return {
                startX: sliderState.startX, endX: sliderState.endX, sliderY: sliderState.sliderY,
                currentStart: sliderState.currentStart, currentEnd: sliderState.currentEnd,
                leftRect: { ...sliderState.leftRect }, rightRect: { ...sliderState.rightRect }, midRect: { ...sliderState.midRect }
            };
        };

        /**
         * EJ2 `RangeSlider.setSlider`.
         *
         * @param {number} start - Parameter description
         *
         * @param {number} end - Parameter description
         * @param {boolean} trigger - Parameter description
         * @param {boolean} showTooltip - Parameter description
         * @param {boolean} resize - Parameter description
         * @returns {void} No return value.
         */
        const setSlider: SetSlider = (
            start: number, end: number, trigger: boolean, showTooltip: boolean, resize: boolean = false
        ): void => {
            const renderModel: RenderModel | null = modelRef.current;
            const sliderState: SliderState = state.current;
            if (!renderModel) {
                return;
            }
            const range: ResolvedConfig = renderModel.config;
            const padding: number = renderModel.bounds.x ?? 0;
            const actualRange: VisibleRangeModel = renderModel.xAxis.actualRange;
            const isLeightWeight: boolean = renderModel?.isLightWeight ?? false;
            if (!isFinite(start)) {
                start = isFinite(sliderState.currentStart) ? sliderState.currentStart : actualRange.min;
            }
            if (!isFinite(end)) {
                end = isFinite(sliderState.currentEnd) ? sliderState.currentEnd : actualRange.max;
            }
            if (!(end >= start)) {
                const temp: number = start; start = end; end = temp;
            }
            start = Math.max(start, actualRange.min);
            end = Math.min(end, actualRange.max);
            sliderState.startX = padding + getXLocation(start, actualRange, renderModel.bounds.width, range.rtl);
            sliderState.endX = padding + getXLocation(end, actualRange, renderModel.bounds.width, range.rtl);
            const selectedX: number = range.rtl ? sliderState.endX : sliderState.startX;
            const rightPadding: number = range.rtl ? sliderState.startX : sliderState.endX;
            sliderState.sliderWidth = Math.abs(sliderState.endX - sliderState.startX);
            selected.current?.setAttribute('x', String(n(selectedX)));
            selected.current?.setAttribute('width', String(Math.max(n(sliderState.sliderWidth), 0)));
            leftUnselected.current?.setAttribute('width', String(Math.max(n(selectedX - padding), 0)));
            rightUnselected.current?.setAttribute('x', String(n(rightPadding)));
            rightUnselected.current?.setAttribute('width', String(Math.max(n(renderModel.bounds.width - (rightPadding - padding)), 0)));
            leftSlider.current?.setAttribute('transform', 'translate(' + n(sliderState.startX - thumpPaddingOf(renderModel)) + ', 0)');
            rightSlider.current?.setAttribute('transform', 'translate(' + n(sliderState.endX - thumpPaddingOf(renderModel)) + ', 0)');
            const root: HTMLDivElement | null = layout.rootRef.current;
            const svg: SVGSVGElement | null = layout.svgRef.current;
            const left: number = root && svg ? svg.getBoundingClientRect().left - root.getBoundingClientRect().left : 0;
            const leftX: number = range.rtl ? sliderState.endX : sliderState.startX;
            const rightX: number = range.rtl ? sliderState.startX : sliderState.endX;
            sliderState.leftRect = {
                x: isLeightWeight ? left + padding : padding,
                y: isLeightWeight ? 0 : renderModel.bounds.y,
                width: isLeightWeight ? leftX - padding : leftX,
                height: isLeightWeight ? sliderState.thumpY : renderModel.bounds.height
            };
            sliderState.rightRect = {
                x: isLeightWeight ? left + rightX : rightX,
                y: isLeightWeight ? 0 : renderModel.bounds.y,
                width: (renderModel.bounds.width - (rightPadding - padding)),
                height: isLeightWeight ? sliderState.thumpY : renderModel.bounds.height
            };
            sliderState.midRect = {
                x: isLeightWeight ? leftX + left : 0,
                y: isLeightWeight ? 0 : renderModel.bounds.y,
                width: isLeightWeight ? Math.abs(sliderState.endX - sliderState.startX) : rightX,
                height: isLeightWeight ? sliderState.thumpY : renderModel.bounds.height
            };
            sliderState.currentStart = start;
            sliderState.currentEnd = end;
            if (showTooltip) {
                layout.tooltipRef.current?.render(geometry(), renderModel);
            }
            if (trigger && !resize) {
                triggerEvent(actualRange);
            }
        };

        /**
         * EJ2 `RangeNavigator.getRangeValue` (DateTimeCategory value → index).
         *
         * @param {number} value - Parameter description
         *
         * @param {boolean} isStart - Parameter description
         * @returns {number} The computed result.
         */
        const getCategoryRangeValue: (value: number, isStart: boolean) => number = (value: number, isStart: boolean): number => {
            const renderModel: RenderModel | null = modelRef.current;
            const labels: string[] = renderModel?.xAxis.labels ?? [];
            let index: number = labels.length - 1;
            while (index >= 0 && parseInt(arrayItem(labels, index), 10) > value) {
                index--;
            }
            return isStart
                ? (index !== -1 ? index : renderModel.xAxis.actualRange.min)
                : (index === 0 ? renderModel.xAxis.actualRange.max : index);
        };

        /**
         * EJ2 `RangeNavigator.setSliderValue`.
         *
         * @returns {void} No return value.
         */
        const setSliderValue: () => void = (): void => {
            const renderModel: RenderModel | null = modelRef.current;
            const selection: SelectionState = layout.selection;
            if (!renderModel) {
                return;
            }
            const value: (number | Date)[] = renderModel.config.value ?? [];
            const valueType: string = renderModel.config.valueType ?? '';
            const isDateTime: boolean = valueType === 'DateTime';
            const isDateTimeCategory: boolean = valueType === 'DateTimeCategory';
            const range: VisibleRangeModel = renderModel.xAxis.actualRange;
            const convert: (raw: number | Date, isStart: boolean) => number = (raw: number | Date, isStart: boolean): number => {
                if (isDateTime) { return toTime(raw); }
                if (isDateTimeCategory) { return getCategoryRangeValue(toTime(raw), isStart); }
                if (valueType === 'Logarithmic') { return logBase(+raw, renderModel?.config.logBase ?? 10); }
                return +raw;
            };
            // Explicit null checks: numeric `0` is a valid retained selection and a valid `value` endpoint.
            const hasEndpoint: HasEndpoint = (raw: number | Date | null | undefined): raw is number | Date =>
                raw !== null && raw !== undefined && isFinite(toTime(raw));
            const startCandidate: number = hasEndpoint(value[0]) ? convert(value[0], true) : NaN;
            const endCandidate: number = hasEndpoint(value[1]) ? convert(value[1], false) : NaN;
            selection.startValue = (selection.startValue !== null && isFinite(selection.startValue)) ? selection.startValue :
                (isFinite(startCandidate) ? startCandidate : range.min);
            selection.endValue = (selection.endValue !== null && isFinite(selection.endValue)) ? selection.endValue :
                (isFinite(endCandidate) ? endCandidate : range.max);
        };

        const showAlways: (renderModel: RenderModel) => boolean =
            (renderModel: RenderModel): boolean => renderModel.config.tooltip.enable && renderModel.config.tooltip.displayMode === 'Always';

        /**
         * EJ2 `setAllowSnapping`.
         *
         * @param {number} start - Parameter description
         *
         * @param {number} end - Parameter description
         * @param {boolean} trigger - Parameter description
         * @param {boolean} tooltip - Parameter description
         * @returns {void} No return value.
         */
        const setAllowSnapping: SetAllowSnapping = (
            start: number, end: number, trigger: boolean, tooltip: boolean
        ): void => {
            const renderModel: RenderModel | null = modelRef.current;
            const values: number[] = renderModel?.axis.lowerValues ?? [];
            values.push(renderModel.xAxis.actualRange.max);
            setSlider(getNearestValue(values, start), getNearestValue(values, end), trigger, tooltip);
            layout.selection.startValue = state.current.currentStart;
            layout.selection.endValue = state.current.currentEnd;
        };

        /**
         * EJ2 `performAnimation`.
         *
         * @param {number} start - Parameter description
         *
         * @param {number} end - Parameter description
         * @returns {void} No return value.
         */
        const performAnimation: (start: number, end: number) => void = (start: number, end: number): void => {
            const renderModel: RenderModel | null = modelRef.current;
            const sliderState: SliderState = state.current;
            const currentStart: number = sliderState.currentStart;
            const currentEnd: number = sliderState.currentEnd;
            const isDeffered: boolean = renderModel?.config.enableDeferredUpdate ?? false;
            const enableTooltip: boolean = renderModel?.config.tooltip.enable ?? false;
            let cancel: () => void = () => undefined;
            cancel = animate({
                duration: renderModel?.config.animationDuration ?? 0,
                progress: (timeStamp: number, duration: number) => {
                    setSlider(linear(timeStamp, 0, start - currentStart, duration) + currentStart,
                              linear(timeStamp, 0, end - currentEnd, duration) + currentEnd, !isDeffered, enableTooltip);
                },
                end: () => {
                    animations.current.delete(cancel);
                    if (modelRef.current?.config.allowSnapping) {
                        setAllowSnapping(start, end, true, enableTooltip);
                    } else {
                        setSlider(start, end, true, enableTooltip);
                    }
                    layout.selection.startValue = state.current.currentStart;
                    layout.selection.endValue = state.current.currentEnd;
                }
            });
            animations.current.add(cancel);
        };

        const getRangeValue: (x: number) => number = (x: number): number => {
            const renderModel: RenderModel | null = modelRef.current;
            if (!renderModel) {
                return 0;
            }
            return getRangeValueXByPoint(
                x, renderModel.bounds.width, renderModel.xAxis.actualRange, renderModel.config.rtl
            );
        };

        /**
         * EJ2 `getCurrentSlider` (also applies the EJ2 hover fill to the third thumb child).
         *
         * @param {string} targetId - Parameter description
         * @returns {CurrentSlider} The active slider region.
         */
        const getCurrentSlider: (targetId: string) => CurrentSlider = (targetId: string): CurrentSlider => {
            const renderModel: RenderModel | null = modelRef.current;
            const hoverColor: string = renderModel?.themeStyle.thumbHoverColor ?? '';
            const tColor: string | null = renderModel?.config.navigatorStyleSettings.thumb.fill || renderModel?.themeStyle.thumbBackground;
            const valueType: string = renderModel?.config.valueType ?? '';
            if (targetId.indexOf(id + '_LeftSlider') > -1) {
                leftGrip.current?.setAttribute('fill', hoverColor);
                return 'Left';
            } else if (targetId.indexOf(id + '_RightSlider') > -1) {
                rightGrip.current?.setAttribute('fill', hoverColor);
                return 'Right';
            } else if (targetId.indexOf(id + '_SelectedArea') > -1) {
                return 'Middle';
            } else if (targetId.indexOf('UnSelectedArea') > -1) {
                leftGrip.current?.setAttribute('fill', tColor);
                rightGrip.current?.setAttribute('fill', tColor);
                return 'UnSelectedArea';
            } else if (targetId.indexOf(id + '_AxisLabel_') > -1 && (valueType === 'DateTime' || valueType === 'DateTimeCategory')) {
                state.current.labelIndex = +targetId.substring(targetId.lastIndexOf('_') + 1, targetId.length);
                return 'firstLevelLabels';
            } else if (targetId.indexOf(id + '_SecondaryLabel') > -1 && (valueType === 'DateTime' || valueType === 'DateTimeCategory')) {
                state.current.labelIndex = +targetId.substring(targetId.lastIndexOf('_') + 1, targetId.length);
                return 'secondLevelLabels';
            }
            leftGrip.current?.setAttribute('fill', tColor);
            rightGrip.current?.setAttribute('fill', tColor);
            return null;
        };

        /* -------------------------------------------------------------- */
        /* Pointer handlers (EJ2 RangeNavigator + RangeSlider handlers)    */
        /* -------------------------------------------------------------- */

        const setMouseX: (e: PointerEvent) => number = (e: PointerEvent): number => {
            const root: HTMLDivElement | null = layout.rootRef.current;
            const svg: SVGSVGElement | null = layout.svgRef.current;
            if (!root || !svg) { return 0; }
            const rootRect: DOMRect = root.getBoundingClientRect();
            const svgRect: DOMRect = svg.getBoundingClientRect();
            return (e.clientX - rootRect.left) - Math.max(svgRect.left - rootRect.left, 0);
        };

        const targetId: (e: Event) => string = (e: Event): string => {
            const target: Element | null = e.target as Element | null;
            return (target && target.id) || '';
        };

        const mouseMoveHandler: (e: PointerEvent) => void = (e: PointerEvent): void => {
            const renderModel: RenderModel | null = modelRef.current;
            if (!renderModel) {
                return;
            }
            const sliderState: SliderState = state.current;
            const selection: SelectionState = layout.selection;
            const actualRange: VisibleRangeModel = renderModel.xAxis.actualRange;
            const navigatorBounds: Rect = renderModel.bounds;
            getCurrentSlider(targetId(e));
            if (sliderState.isDrag && sliderState.mouseX >= navigatorBounds.x) {
                switch (sliderState.currentSlider) {
                case 'Left':
                    selection.startValue = getRangeValue(Math.abs(sliderState.mouseX - navigatorBounds.x));
                    break;
                case 'Right':
                    selection.endValue = getRangeValue(Math.abs(sliderState.mouseX - navigatorBounds.x));
                    break;
                case 'Middle': {
                    const deltaX: number = sliderState.previousMoveX - sliderState.mouseX;
                    const start: number = Math.max(
                        getRangeValue(Math.abs(sliderState.startX - deltaX - navigatorBounds.x)), actualRange.min
                    );
                    const end: number = Math.min(
                        getRangeValue(Math.abs(sliderState.endX - deltaX - navigatorBounds.x)), actualRange.max
                    );
                    const rtl: boolean = renderModel.config.rtl;
                    const endLocation: number = getXLocation(end, actualRange, navigatorBounds.width, rtl);
                    const startLocation: number = getXLocation(start, actualRange, navigatorBounds.width, rtl);
                    const currentWidth: number = Math.floor(Math.abs(endLocation - startLocation));
                    if (currentWidth === Math.floor(sliderState.sliderWidth)) {
                        selection.startValue = start;
                        selection.endValue = end;
                    } else {
                        if (end === actualRange.max) {
                            selection.endValue = actualRange.max;
                        }
                        if (Math.floor(sliderState.startX) === navigatorBounds.x) {
                            selection.startValue = actualRange.min;
                        }
                    }
                    break;
                }
                }
                if (e.pointerType === 'touch' && e.cancelable) {
                    e.preventDefault();
                }
                setSlider(
                    selection.startValue as number, selection.endValue as number,
                    !renderModel.config.enableDeferredUpdate, renderModel.config.tooltip.enable
                );
                sliderState.previousMoveX = sliderState.mouseX;
            }
        };

        const mouseDownHandler: (e: PointerEvent) => void = (e: PointerEvent): void => {
            const sliderState: SliderState = state.current;
            sliderState.currentSlider = getCurrentSlider(targetId(e));
            if (selected.current) { selected.current.style.cursor = '-webkit-grabbing'; }
            sliderState.isDrag = !(sliderState.currentSlider === 'UnSelectedArea' || !sliderState.currentSlider);
            sliderState.previousMoveX = sliderState.mouseDownX;
        };

        const mouseUpHandler: () => void = (): void => {
            const renderModel: RenderModel | null = modelRef.current;
            if (!renderModel) {
                return;
            }
            const sliderState: SliderState = state.current;
            const selection: SelectionState = layout.selection;
            const range: VisibleRangeModel = renderModel.xAxis.actualRange;
            let trigger: boolean = renderModel?.config.enableDeferredUpdate ?? false;
            const enabledTooltip: boolean = renderModel?.config.tooltip.enable ?? false;
            if (sliderState.currentSlider === 'UnSelectedArea') {
                let value: number; let start: number; let end: number;
                const isRtl: boolean = renderModel?.config.rtl ?? false;
                const difference: number = (selection.endValue as number) - (selection.startValue as number);
                if (sliderState.mouseDownX < sliderState.startX) {
                    const candidate: number = getRangeValue(
                        sliderState.mouseDownX - (sliderState.sliderWidth / 2) - (renderModel.bounds.x ?? 0)
                    );
                    value = Math.max(candidate, range.min);
                    end = isRtl ? value : (value + difference);
                    start = isRtl ? (value - difference) : value;
                } else {
                    const candidate: number = getRangeValue(
                        sliderState.mouseDownX + (sliderState.sliderWidth / 2) - (renderModel.bounds.x ?? 0)
                    );
                    value = Math.min(candidate, range.max);
                    start = isRtl ? value : (value - difference);
                    end = isRtl ? (value + difference) : value;
                }
                performAnimation(start, end);
                trigger = false;
            } else if (sliderState.currentSlider === 'firstLevelLabels' || sliderState.currentSlider === 'secondLevelLabels') {
                const labels: VisibleLabel[] = sliderState.currentSlider === 'firstLevelLabels' ? renderModel?.axis.firstLevelLabels ?? [] : renderModel?.axis.secondLevelLabels ?? [];
                const index: number = sliderState.labelIndex as number;
                const currentLabel: VisibleLabel = arrayItem(labels, index);
                const secondLabel: VisibleLabel = arrayItem(labels, index + 1);
                if (currentLabel) {
                // One millisecond is subtracted from the next label to indicate the previous label value.
                    const endValue: number = secondLabel && renderModel.config.allowIntervalData
                        ? secondLabel.value - 1
                        : secondLabel?.value ?? range.max;
                    performAnimation(currentLabel.value, endValue);
                }
                trigger = false;
            } else if (sliderState.currentSlider === null) {
                trigger = false;
            }
            if (sliderState.isDrag && renderModel.config.allowSnapping) {
                setAllowSnapping(sliderState.currentStart, sliderState.currentEnd, true, enabledTooltip);
                trigger = false;
            }
            if (trigger) {
                setSlider(sliderState.currentStart, sliderState.currentEnd, true, enabledTooltip);
            }
            if (selected.current) { selected.current.style.cursor = '-webkit-grab'; }
            selection.startValue = sliderState.currentStart;
            selection.endValue = sliderState.currentEnd;
            sliderState.isDrag = false;
            sliderState.labelIndex = null;
            sliderState.currentSlider = null;
        };

        const mouseCancelHandler: () => void = (): void => {
            const renderModel: RenderModel | null = modelRef.current;
            const sliderState: SliderState = state.current;
            if (sliderState.isDrag && renderModel.config.allowSnapping) {
                setAllowSnapping(sliderState.currentStart, sliderState.currentEnd, false, renderModel.config.tooltip.enable);
            }
            sliderState.isDrag = false;
            sliderState.currentSlider = '';
            layout.selection.startValue = sliderState.currentStart;
            layout.selection.endValue = sliderState.currentEnd;
        };

        // Latest handlers, so listeners are bound once per root element.
        const handlers: React.RefObject<{
            mouseMoveHandler: typeof mouseMoveHandler;
            mouseDownHandler: typeof mouseDownHandler;
            mouseUpHandler: typeof mouseUpHandler;
            mouseCancelHandler: typeof mouseCancelHandler;
            setMouseX: typeof setMouseX;
            setAllowSnapping: typeof setAllowSnapping;
            triggerEvent: typeof triggerEvent;
        }> = useRef({ mouseMoveHandler, mouseDownHandler, mouseUpHandler, mouseCancelHandler, setMouseX, setAllowSnapping, triggerEvent });
        handlers.current = {
            mouseMoveHandler, mouseDownHandler, mouseUpHandler, mouseCancelHandler,
            setMouseX, setAllowSnapping, triggerEvent
        };

        useEffect(() => {
            const root: HTMLDivElement | null = layout.rootRef.current;
            if (!root) { return undefined; }
            const onDown: (e: PointerEvent) => void = (e: PointerEvent): void => {
                state.current.mouseDownX = handlers.current.setMouseX(e);
                state.current.mouseX = state.current.mouseDownX;
                handlers.current.mouseDownHandler(e);
            };
            const onMove: (e: PointerEvent) => void = (e: PointerEvent): void => {
                if (!layout.svgRef.current) { return; }
                state.current.mouseX = handlers.current.setMouseX(e);
                handlers.current.mouseMoveHandler(e);
            };
            const onUp: (e: PointerEvent) => void = (e: PointerEvent): void => {
                state.current.mouseX = handlers.current.setMouseX(e);
                handlers.current.mouseUpHandler();
            };
            const onLeave: (e: PointerEvent) => void = (e: PointerEvent): void => {
                const sliderState: SliderState = state.current;
                const renderModel: RenderModel | null = modelRef.current;
                if (sliderState.isDrag) {
                    if (renderModel.config.allowSnapping) {
                        sliderState.isDrag = false;
                        handlers.current.setAllowSnapping(
                            sliderState.currentStart, sliderState.currentEnd, false, renderModel.config.tooltip.enable
                        );
                    }
                    handlers.current.triggerEvent(renderModel.xAxis.actualRange);
                }
                sliderState.mouseX = handlers.current.setMouseX(e);
                handlers.current.mouseCancelHandler();
            };
            root.addEventListener('pointerdown', onDown);
            root.addEventListener('pointermove', onMove);
            root.addEventListener('pointerup', onUp);
            root.addEventListener('pointerleave', onLeave);
            return () => {
                root.removeEventListener('pointerdown', onDown);
                root.removeEventListener('pointermove', onMove);
                root.removeEventListener('pointerup', onUp);
                root.removeEventListener('pointerleave', onLeave);
            };
        }, [layout.rootRef, layout.svgRef]);

        // Cancel running slider animations on unmount.
        useEffect(() => {
            const running: Set<() => void> = animations.current;
            return () => {
                running.forEach((cancel: () => void) => cancel());
                running.clear();
            };
        }, []);

        useImperativeHandle(ref, () => ({
            afterRender(renderModel: RenderModel): void {
                modelRef.current = renderModel;
                setSliderValue();
                const selection: SelectionState = layout.selection;
                // renderSlider
                setSlider(selection.startValue as number, selection.endValue as number, true, showAlways(renderModel), renderModel.resize);
                setSlider(selection.startValue as number, selection.endValue as number, false, showAlways(renderModel), renderModel.resize);
            },
            applyValue(renderModel: RenderModel): void {
                modelRef.current = renderModel;
                const selection: SelectionState = layout.selection;
                selection.startValue = null;
                selection.endValue = null;
                setSliderValue();
                // Apply the supplied range (not the full axis range). A controlled value is reflected
                // state owned by the parent, so it does not raise `changed` again.
                setSlider(layout.selection.startValue ?? NaN, layout.selection.endValue ?? NaN, false, showAlways(renderModel));
                selection.startValue = state.current.currentStart;
                selection.endValue = state.current.currentEnd;
                selection.lastEmitted = null;
            },
            refreshTooltip(renderModel: RenderModel): void {
                modelRef.current = renderModel;
                if (showAlways(renderModel)) {
                    layout.tooltipRef.current?.render(geometry(), renderModel);
                } else {
                    layout.tooltipRef.current?.clear();
                }
            }
        }));

        /* -------------------------------------------------------------- */
        /* Render                                                          */
        /* -------------------------------------------------------------- */

        const lineColor: string = thumb.border?.color || themeStyle.thumpLineColor;
        const unselectedFill: string = style.unselectedRegionColor || themeStyle.unselectedRectColor;
        const selectedFill: string = style.selectedRegionColor || themeStyle.selectedRegionColor;
        const borderDash: string | undefined = thumb.border?.dashArray || undefined;
        const tickLength: number = (thumbHeight / 2) - 5;
        const hasSeries: boolean = !model.isLightWeight;
        const thumbX: number = thumpPadding;
        const gripPath: string = 'M ' + (thumbX + 2) + ' ' + (sliderCenterY + tickLength) + ' L ' + (thumbX + 2) + ' ' + (sliderCenterY - tickLength) + ' ' +
        ((model.theme.indexOf('Fluent2') > -1 || model.theme.indexOf('Bootstrap5') > -1 || model.theme.indexOf('Tailwind3') > -1) ? '' :
            'M ' + (thumbX) + ' ' + (sliderCenterY + tickLength) + ' L ' + (thumbX) + ' ' + (sliderCenterY - tickLength) + ' ') +
        'M ' + (thumbX - 2) + ' ' + (sliderCenterY + tickLength) + ' L ' + (thumbX - 2) + ' ' + (sliderCenterY - tickLength) + ' ';

        const renderThumb: RenderThumb = (
            sliderId: string, gripRef: RefObject<SVGPathElement | null>
        ): JSX.Element[] => {
            const elements: JSX.Element[] = [
                <path key="line" id={sliderId + '_ThumpLine'} fill="transparent" strokeWidth={thumb.border?.width ?? undefined}
                    stroke={hasSeries ? lineColor : 'transparent'} opacity={1} strokeDasharray={borderDash}
                    d={'M ' + thumbX + ' ' + bounds.y + ' L ' + thumbX + ' ' + (bounds.y + bounds.height) + ' '} />
            ];
            if (thumb.type === 'Circle') {
                elements.push(
                    <ellipse key="symbol" id={sliderId + '_ThumpSymbol'} fill={thumbColor} strokeWidth={thumb.border?.width ?? undefined}
                        stroke={lineColor} opacity={1} rx={thumbWidth / 2} ry={thumbHeight / 2} cx={thumbX} cy={sliderCenterY} />
                );
            } else {
                elements.push(
                    <rect key="symbol" id={sliderId + '_ThumpSymbol'} fill={thumbColor} strokeWidth={thumb.border?.width ?? undefined}
                        stroke={lineColor} opacity={1} x={thumbX - (thumbWidth / 2)} y={sliderCenterY - (thumbHeight / 2)}
                        width={thumbWidth} height={thumbHeight}
                        rx={2} ry={2} strokeDasharray={borderDash} />
                );
            }
            if (thumbVisible) {
                elements.push(
                    <path key="grip" ref={gripRef} id={sliderId + '_ThumpGrip'} fill="transparent" strokeWidth={1}
                        stroke={themeStyle.gripColor} opacity={1} d={gripPath} />
                );
            }
            return elements;
        };

        const regionRect: Rect = {
            x: n(bounds.x), y: n(bounds.y), width: Math.max(n(bounds.width / 3), 0), height: Math.max(n(bounds.height), 0)
        };
        return (
            <g id={id + '_sliders'}>
                <rect ref={leftUnselected} id={id + '_leftUnSelectedArea'} fill={unselectedFill} opacity={1} {...regionRect} strokeDasharray={borderDash} />
                <rect ref={rightUnselected} id={id + '_rightUnSelectedArea'} fill={unselectedFill} opacity={1} {...regionRect} strokeDasharray={borderDash} />
                <rect ref={selected} id={id + '_SelectedArea'} fill={selectedFill} opacity={1} {...regionRect} strokeDasharray={borderDash}
                    role="region" aria-label={'Range Slider with ' + model.sliderPoints.length + ' data points'} style={{ cursor: '-webkit-grab' }} />
                <g ref={leftSlider} id={id + '_LeftSlider'} style={{ cursor: 'ew-resize' }}>
                    {renderThumb(id + '_LeftSlider', leftGrip)}
                </g>
                <g ref={rightSlider} id={id + '_RightSlider'} style={{ cursor: 'ew-resize' }}>
                    {renderThumb(id + '_RightSlider', rightGrip)}
                </g>
            </g>
        );
    });

/**
 * @param {RenderModel} renderModel - Parameter description
 * @returns {number} The computed result.
 */
function thumpPaddingOf(renderModel: RenderModel): number {
    return renderModel.themeStyle.thumbWidth / 2;
}
