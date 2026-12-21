/**
 * Range Navigator tooltips (EJ2 `RangeTooltip` + svg-base Tooltip geometry): left / right
 * containers, content formatting, `Always` / `OnDemand` lifecycle, positioning,
 * boundary handling.
 */
import {
    forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties,
    type ForwardRefExoticComponent, type JSX, type ReactNode, type Ref, type RefAttributes, type RefObject
} from 'react';
import type { FontModel, Rect } from '../base/interfaces';
import type { RenderModel, ResolvedTooltip, SliderGeometry, TooltipGeometry } from '../base/internal-interfaces';
import type { Size } from '../base/interfaces';
import type { RangeValueTypeValue } from '../base/enum';
import {
    firstToLowerCase, fontToSvgStyle, formatNumericValue, getDateFormat, getNumberFormat, getSkeleton, measureText, n,
    type NumberFormatter
} from '../utils/helper';
import { useLayout, type LayoutContextValue } from '../layout/LayoutContext';

/**
 * @private
 */
export interface RangeTooltipHandle {
    render(geometry: SliderGeometry, model: RenderModel): void;
    clear(): void;
}

const MARGIN_X: number = 2;
const MARGIN_Y: number = 2;
const PADDING: number = 5;
const ARROW_PADDING: number = 8;
const RADIUS: number = 4;

/**
 * EJ2 `RangeTooltip.getTooltipContent`.
 *
 * @param {RenderModel} model - Parameter description
 *
 * @param {number} value - Parameter description
 * @returns {string[]} The computed result.
 * @private
 */
export function getTooltipContent(model: RenderModel, value: number): string[] {
    const { config, xAxis } = model;
    const tooltip: ResolvedTooltip = config.tooltip;
    const format: string = tooltip.format || xAxis.labelFormat || config.labelFormat || '';
    // `{value}` is a value placeholder, not a number/date format token.
    const isCustom: boolean = format.includes('{value}');
    const valueType: RangeValueTypeValue = config.valueType;
    let text: string;
    const numericValue: number = valueType === 'DateTimeCategory' ? parseInt(model.dtcLabels[Math.floor(value)], 10) : value;
    if (valueType.indexOf('DateTime') > -1) {
        const formattedDate: string = getDateFormat({
            format: format && !isCustom ? format : 'MM/dd/yyyy',
            type: firstToLowerCase(config.skeletonType),
            skeleton: getSkeleton({ ...xAxis, skeleton: config.skeleton })
        }, config.locale)(new Date(numericValue));
        text = isCustom ? format.replace(/\{value\}/g, formattedDate) : formattedDate;
    } else {
        const numberFormatter: NumberFormatter = getNumberFormat({ format: isCustom ? '' : format, useGrouping: config.useGroupingSeparator }, config.locale);
        const formattedNumber: string = formatNumericValue(numberFormatter, false, '', valueType === 'Logarithmic' ? Math.pow(xAxis.logBase, numericValue) : numericValue);
        text = isCustom ? format.replace(/\{value\}/g, formattedNumber) : (format ? numberFormatter(valueType === 'Logarithmic' ? Math.pow(xAxis.logBase, numericValue) : numericValue) : formattedNumber);
    }
    return [text];
}

/**
 * Callout path: rounded rectangle with an arrow pointing to the thumb.
 *
 * @param {number} width - Callout box width
 *
 * @param {number} height - Callout box height
 * @param {'left' | 'right' | 'top'} side - Side the callout is rendered on
 * @param {number} arrowAt - Clamped arrow position along the box edge
 * @returns {void} SVG path data for the callout
 * @private
 */
function calloutPath(width: number, height: number, side: 'left' | 'right' | 'top', arrowAt: number): string {
    const radius: number = RADIUS;
    const arrowPad: number = ARROW_PADDING;
    if (side === 'top') {
        // box above the location, arrow at the bottom
        const arrowCenterX: number = Math.min(Math.max(arrowAt, radius + arrowPad / 2), width - radius - arrowPad / 2);
        return 'M ' + radius + ' 0 L ' + (width - radius) + ' 0 Q ' + width + ' 0 ' + width + ' ' + radius + ' L ' + width + ' ' + (height - radius) +
            ' Q ' + width + ' ' + height + ' ' + (width - radius) + ' ' + height + ' L ' + (arrowCenterX + arrowPad / 2) + ' ' + height + ' L ' + arrowCenterX + ' ' + (height + arrowPad) +
            ' L ' + (arrowCenterX - arrowPad / 2) + ' ' + height + ' L ' + radius + ' ' + height + ' Q 0 ' + height + ' 0 ' + (height - radius) + ' L 0 ' + radius + ' Q 0 0 ' + radius + ' 0 Z';
    }
    const arrowCenterY: number = Math.min(Math.max(arrowAt, radius + arrowPad / 2), height - radius - arrowPad / 2);
    if (side === 'left') {
        // box left of location, arrow on the right edge (box spans 0..width, arrow tip at width + arrowPad)
        return 'M ' + radius + ' 0 L ' + (width - radius) + ' 0 Q ' + width + ' 0 ' + width + ' ' + radius + ' L ' + width + ' ' + (arrowCenterY - arrowPad / 2) +
            ' L ' + (width + arrowPad) + ' ' + arrowCenterY + ' L ' + width + ' ' + (arrowCenterY + arrowPad / 2) + ' L ' + width + ' ' + (height - radius) +
            ' Q ' + width + ' ' + height + ' ' + (width - radius) + ' ' + height + ' L ' + radius + ' ' + height + ' Q 0 ' + height + ' 0 ' + (height - radius) +
            ' L 0 ' + radius + ' Q 0 0 ' + radius + ' 0 Z';
    }
    // box right of location, arrow on the left edge (box spans arrowPad..arrowPad+width, arrow tip at 0)
    return 'M ' + (arrowPad + radius) + ' 0 L ' + (arrowPad + width - radius) + ' 0 Q ' + (arrowPad + width) + ' 0 ' + (arrowPad + width) + ' ' + radius + ' L ' + (arrowPad + width) + ' ' + (height - radius) +
        ' Q ' + (arrowPad + width) + ' ' + height + ' ' + (arrowPad + width - radius) + ' ' + height + ' L ' + (arrowPad + radius) + ' ' + height + ' Q ' + arrowPad + ' ' + height + ' ' + arrowPad + ' ' + (height - radius) +
        ' L ' + arrowPad + ' ' + (arrowCenterY + arrowPad / 2) + ' L 0 ' + arrowCenterY + ' L ' + arrowPad + ' ' + (arrowCenterY - arrowPad / 2) + ' L ' + arrowPad + ' ' + radius + ' Q ' + arrowPad + ' 0 ' + (arrowPad + radius) + ' 0 Z';
}

interface TooltipState {
    left: TooltipGeometry | null;
    right: TooltipGeometry | null;
    fading: boolean;
}

interface RangeTooltipRendererProps {
    model: RenderModel;
}

/**
 * Renders `{id}_leftTooltip` / `{id}_rightTooltip` inside the secondary element.
 *
 * @returns {JSX.Element | null} The computed result.
 * @private
 */
export const RangeTooltipRenderer: ForwardRefExoticComponent<RangeTooltipRendererProps & RefAttributes<RangeTooltipHandle>> =
    forwardRef<RangeTooltipHandle, RangeTooltipRendererProps>(function RangeTooltipRenderer(
        props: RangeTooltipRendererProps, ref: Ref<RangeTooltipHandle>
    ): JSX.Element | null {
        const layout: LayoutContextValue = useLayout();
        const { id } = layout;
        const [state, setState] = useState<TooltipState>({ left: null, right: null, fading: false });
        const fadeTimer: RefObject<number | undefined> = useRef<number | undefined>(undefined);
        const removeTimer: RefObject<number | undefined> = useRef<number | undefined>(undefined);
        const hasRight: RefObject<boolean> = useRef(false);

        useEffect(() => () => {
            window.clearTimeout(fadeTimer.current);
            window.clearTimeout(removeTimer.current);
        }, []);

        /**
         * EJ2 `fadeOutTooltip`.
         *
         * @param {RenderModel} model - Parameter description
         * @returns {void} No return value.
         */
        const fadeOutTooltip: (model: RenderModel) => void = (model: RenderModel): void => {
            if (model.config.tooltip.displayMode === 'OnDemand') {
                window.clearTimeout(fadeTimer.current);
                window.clearTimeout(removeTimer.current);
                if (hasRight.current) {
                    fadeTimer.current = window.setTimeout(() => {
                        setState((s: TooltipState) => ({ ...s, fading: true }));
                        removeTimer.current = window.setTimeout(() => {
                            hasRight.current = false;
                            setState({ left: null, right: null, fading: false });
                        }, 400);
                    }, 1000);
                }
            }
        };

        const contentWidth: (model: RenderModel, text: string[]) => number = (model: RenderModel, text: string[]): number => {
            const tooltip: ResolvedTooltip = model.config.tooltip;
            // 20 for tooltip padding
            return measureText(text[0], tooltip.textStyle, model.themeStyle.tooltipLabelFont).width + 20;
        };

        const renderTooltip: (model: RenderModel, side: 'left' | 'right', area: Rect, pointX: number, sliderY: number, content: string[]) => TooltipGeometry | null = (
            model: RenderModel,
            side: 'left' | 'right',
            area: Rect,
            pointX: number,
            sliderY: number,
            content: string[]
        ): TooltipGeometry | null => {
            const { config } = model;
            const tooltip: ResolvedTooltip = config.tooltip;
            const textStyle: FontModel = { ...tooltip.textStyle };

            textStyle.fontWeight =
            tooltip.textStyle.fontWeight ||
            model.themeStyle.tooltipLabelFont.fontWeight;

            const text: string[] = content;
            const size: Size = measureText(
                text.join(' '),
                textStyle,
                model.themeStyle.tooltipLabelFont
            );

            const width: number = size.width + 2 * (MARGIN_X + PADDING);
            const height: number = size.height + 2 * (MARGIN_Y + PADDING);
            const inverted: boolean = !model.isLightWeight;
            const avail: Size = model.availableSize;

            let tooltipX: number;
            let tooltipY: number;
            let callout: string;
            let svgWidth: number;
            let svgHeight: number;

            if (inverted) {
                const placeLeft: boolean =
                pointX + width + ARROW_PADDING > area.x + area.width;

                tooltipY = Math.max(sliderY, area.y);

                if (tooltipY + height > avail.height) {
                    tooltipY = Math.max(avail.height - height, 0);
                }

                const arrowAt: number =
                Math.max(sliderY - tooltipY, 0) +
                model.themeStyle.thumbHeight / 2;

                tooltipX = placeLeft
                    ? pointX - width - ARROW_PADDING
                    : pointX;

                callout = calloutPath(
                    width,
                    height,
                    placeLeft ? 'left' : 'right',
                    Math.min(arrowAt, height / 2)
                );

                svgWidth = width + ARROW_PADDING;
                svgHeight = height;
            } else {
                tooltipX = pointX - width / 2;
                tooltipY = sliderY - height - ARROW_PADDING;

                if (tooltipX < 0) {
                    tooltipX = 0;
                }

                if (tooltipX + width > avail.width) {
                    tooltipX = avail.width - width;
                }

                callout = calloutPath(
                    width,
                    height,
                    'top',
                    pointX - tooltipX
                );

                svgWidth = width;
                svgHeight = height + ARROW_PADDING;
            }

            if (tooltipY < 0 && !inverted) {
                tooltipY = 0;
            }

            const textOffsetX: number =
            inverted &&
                !(pointX + width + ARROW_PADDING > area.x + area.width)
                ? ARROW_PADDING
                : 0;

            const opacity: number = tooltip.opacity;

            return {
                side,
                x: n(tooltipX),
                y: n(tooltipY),
                width: n(svgWidth),
                height: n(svgHeight),
                path: callout,
                textX: n(textOffsetX + width / 2),
                textY: n(MARGIN_Y + PADDING + size.height * 0.75),
                text,
                textStyle,
                fill: tooltip.fill || model.themeStyle.tooltipBackground,
                opacity,
                border: tooltip.border
            };
        };

        useImperativeHandle(ref, () => ({
            render(geometry: SliderGeometry, model: RenderModel): void {
                const rtl: boolean = model.config.rtl;
                // renderLeftTooltip
                fadeOutTooltip(model);
                const leftContent: string[] = getTooltipContent(model, geometry.currentStart);
                let leftRect: Rect = rtl ? geometry.rightRect : geometry.leftRect;
                if (contentWidth(model, leftContent) > leftRect.width) {
                    leftRect = geometry.midRect;
                }
                const left: TooltipGeometry | null = renderTooltip(model, 'left', leftRect, geometry.startX, geometry.sliderY, leftContent);
                // renderRightTooltip
                fadeOutTooltip(model);
                const rightContent: string[] = getTooltipContent(model, geometry.currentEnd);
                let rightRect: Rect = rtl ? geometry.leftRect : geometry.rightRect;
                if (contentWidth(model, rightContent) > rightRect.width) {
                    rightRect = { ...geometry.midRect };
                    rightRect.x = model.isLightWeight ? rightRect.x : 0;
                }
                const right: TooltipGeometry | null = renderTooltip(model, 'right', rightRect, geometry.endX, geometry.sliderY, rightContent);
                hasRight.current = true;
                setState({ left, right, fading: false });
            },
            clear(): void {
                window.clearTimeout(fadeTimer.current);
                window.clearTimeout(removeTimer.current);
                hasRight.current = false;
                setState({ left: null, right: null, fading: false });
            }
        }));

        const model: RenderModel = props.model;
        const themeFont: FontModel = model.themeStyle.tooltipLabelFont;

        const renderOne: (side: 'left' | 'right', geo: TooltipGeometry | null) => JSX.Element | null =
        (side: 'left' | 'right', geo: TooltipGeometry | null): JSX.Element | null => {
            if (!geo) { return null; }
            const tid: string = id + '_' + side + 'Tooltip';
            const style: ReturnType<typeof fontToSvgStyle> = fontToSvgStyle(geo.textStyle, themeFont);
            const containerStyle: CSSProperties = {
                pointerEvents: 'none', position: 'absolute', zIndex: 1, left: geo.x + 'px', top: geo.y + 'px',
                opacity: state.fading ? 0 : 1, transition: state.fading ? 'opacity 400ms' : undefined
            };
            const content: ReactNode = (
                <svg id={tid + '_svg'} width={geo.width} height={geo.height} style={{ display: 'block', opacity: geo.opacity }}>
                    <g id={tid + '_group'}>
                        <path id={tid + '_path'} d={geo.path} fill={geo.fill}
                            stroke={geo.border.width && geo.border.color ? geo.border.color : undefined}
                            strokeWidth={geo.border.width && geo.border.color ? geo.border.width : undefined} />
                        <text id={tid + '_text'} x={geo.textX} y={geo.textY} textAnchor="middle" fontSize={style.fontSize}
                            fontFamily={style.fontFamily} fontWeight={style.fontWeight} fontStyle={style.fontStyle}
                            fill={geo.textStyle.color || model.themeStyle.tooltipFontColor}>
                            {geo.text.map((line: string, i: number) => <tspan key={i} x={geo.textX} dy={i ? '1.2em' : undefined}>{line}</tspan>)}
                        </text>
                    </g>
                </svg>
            );
            return (
                <div id={tid} className="ejSVGTooltip e-lib e-tooltip e-control" style={containerStyle}>
                    {content}
                </div>
            );
        };

        return (
            <>
                {renderOne('left', state.left)}
                {renderOne('right', state.right)}
            </>
        );
    });
