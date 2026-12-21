import { JSX, useMemo } from 'react';
import {
    calculateShapes,
    createPathOption,
    createRect,
    createSize,
    createTooltipLocation,
    findDirection,
    measureText
} from './helper';
import {
    ITooltipThemeStyle,
    Rect,
    RenderOption,
    Size,
    TextStyle,
    TooltipLocation,
    TooltipProps
} from './models';

interface SplitTooltipProps {
    tooltipId: string;
    tooltipProps: TooltipProps;
    themeStyle: ITooltipThemeStyle;
    opacity: number;
}

interface FormattedTextSegment {
    text: string;
    bold: boolean;
    italic: boolean;
}

interface SplitLayoutItem {
    index: number;
    content: string;
    lines: FormattedTextSegment[][];
    lineHeight: number;
    width: number;
    height: number;
    rect: Rect;
    point: TooltipLocation;
    displaced: boolean;
    connectorPath: string;
    bodyPath: string;
}

function parseFormattedText(content: string): FormattedTextSegment[][] {
    const normalizedContent: string = content.replace(/\s*(<br\b[^>]*>)\s*/gi, '$1');
    const tagPattern: RegExp = /<br\b[^>]*>|<\/?(?:b|strong|i|em)>|<[^>]*>/gi;
    const lines: FormattedTextSegment[][] = [[]];
    let boldDepth: number = 0;
    let italicDepth: number = 0;
    let lastIndex: number = 0;
    let match: RegExpExecArray | null = tagPattern.exec(normalizedContent);

    while (match !== null) {
        const segmentText: string = normalizedContent.slice(lastIndex, match.index);

        if (segmentText) {
            lines[lines.length - 1].push({
                text: segmentText,
                bold: boldDepth > 0,
                italic: italicDepth > 0
            });
        }

        const tag: string = match[0].toLowerCase();
        if (tag.startsWith('<br')) {
            lines.push([]);
        } else if ( tag === '<b>' || tag === '<strong>' || tag === '<i>' || tag === '<em>' ) {
            if (tag === '<i>' || tag === '<em>') {
                italicDepth++;
            } else {
                boldDepth++;
            }
        } else if ( tag === '</b>' || tag === '</strong>' || tag === '</i>' || tag === '</em>' ) {
            if (tag === '</i>' || tag === '</em>') {
                italicDepth = Math.max(0, italicDepth - 1);
            } else {
                boldDepth = Math.max(0, boldDepth - 1);
            }
        }
        lastIndex = tagPattern.lastIndex;
        match = tagPattern.exec(normalizedContent);
    }

    const remainingText: string = normalizedContent.slice(lastIndex);

    if (remainingText) {
        lines[lines.length - 1].push({
            text: remainingText,
            bold: boldDepth > 0,
            italic: italicDepth > 0
        });
    }
    return lines;
}

/**
 * Measures, arranges, and renders the split-tooltip items.
 *
 * @param {SplitTooltipProps} props - Properties used to configure and render
 * the split tooltip.
 * @returns {JSX.Element} The rendered split-tooltip SVG group.
 *
 * @private
 */
export const SplitTooltip: (props: SplitTooltipProps) => JSX.Element =
( props: SplitTooltipProps ): JSX.Element =>
{ const { tooltipId, tooltipProps, themeStyle, opacity }: SplitTooltipProps = props;
    const splitLayout: SplitLayoutItem[] = useMemo(() => {
        if (
            !tooltipProps.split ||
            !tooltipProps.content?.length ||
            !tooltipProps.areaBounds
        ) {
            return [];
        }

        const locations: TooltipLocation[] =
            tooltipProps.splitLocations || [];
        const clipBounds: Rect[] =
            tooltipProps.splitClipBounds || [];
        const textStyle: TextStyle = tooltipProps.textStyle || {};
        const paddingX: number = tooltipProps.marginX ?? 5;
        const paddingY: number = tooltipProps.marginY ?? 5;
        const markerSpace: number = tooltipProps.shapes?.length ? 15 : 0;
        const splitPadding: number = 20;
        const minimumGap: number = 5;
        const overflowBuffer: number = 5;
        const bounds: Rect = tooltipProps.areaBounds as Rect;

        const items: SplitLayoutItem[] = tooltipProps.content.map(
            (content: string, index: number): SplitLayoutItem => {
                const lines: FormattedTextSegment[][] = parseFormattedText(content);
                const lineSizes: Size[] = lines.map(
                    (line: FormattedTextSegment[]): Size => {
                        let width: number = 0;
                        let height: number = 0;

                        for (const segment of line) {
                            const segmentStyle: TextStyle = {
                                ...textStyle,
                                ...(segment.bold
                                    ? { fontWeight: 'bold' }
                                    : {}),
                                ...(segment.italic
                                    ? { fontStyle: 'italic' }
                                    : {})
                            };
                            const measuredSegment: Size = measureText(
                                segment.text,
                                segmentStyle,
                                themeStyle.textStyle,
                                false
                            );

                            width += measuredSegment.width;
                            height = Math.max(height, measuredSegment.height);
                        }

                        return { width, height };
                    }
                );
                const configuredFontSize: number = Number.parseFloat(
                    textStyle.size || themeStyle.textStyle.size || '12px');
                const fallbackLineHeight: number =
                    (Number.isFinite(configuredFontSize) && configuredFontSize > 0
                        ? configuredFontSize : 12) * 1.2;
                const lineHeight: number = Math.max(
                    ...lineSizes.map((lineSize: Size): number => lineSize.height),
                    fallbackLineHeight
                );
                const width: number = Math.max(...lineSizes.map((lineSize: Size): number =>
                    lineSize.width)) + markerSpace + (paddingX * 4);
                const height: number = Math.max(
                    lineHeight * lines.length + (paddingY * 2), 28
                );
                const clip: Rect = clipBounds[index as number] ||
                    createRect(0, 0, 0, 0);
                const relative: TooltipLocation = locations[index as number] ||
                    createTooltipLocation(0, 0);
                const point: TooltipLocation = createTooltipLocation(
                    relative.x + clip.x,
                    relative.y + clip.y
                );
                const rect: Rect = tooltipProps.inverted
                    ? createRect(
                        point.x - width / 2,
                        point.y + splitPadding,
                        width,
                        height
                    )
                    : createRect(
                        point.x + splitPadding,
                        point.y - height / 2,
                        width,
                        height
                    );

                return {
                    index,
                    content,
                    lines,
                    lineHeight,
                    width,
                    height,
                    rect,
                    point,
                    displaced: false,
                    connectorPath: '',
                    bodyPath: ''
                };
            }
        );

        if (!items.length) {
            return items;
        }

        if (!tooltipProps.inverted) {
            const right: number = bounds.x + bounds.width;
            const hasColumnOrBarSeries: boolean = items.some(
                (item: SplitLayoutItem): boolean => {
                    const seriesType: string =
                        tooltipProps.seriesTypes?.[item.index] ?? '';

                    return seriesType.includes('Column') ||
                        seriesType.includes('Bar');
                }
            );
            const maximumTooltipWidth: number = Math.max(
                ...items.map(
                    (item: SplitLayoutItem): number => item.rect.width
                )
            );
            const rightmostPointX: number = Math.max(
                ...items.map(
                    (item: SplitLayoutItem): number => item.point.x
                )
            );
            const leftmostPointX: number = Math.min(
                ...items.map(
                    (item: SplitLayoutItem): number => item.point.x
                )
            );
            const averageX: number = items.reduce(
                (sum: number, item: SplitLayoutItem): number =>
                    sum + item.rect.x,
                0
            ) / items.length;
            const commonRightX: number = hasColumnOrBarSeries
                ? rightmostPointX + splitPadding
                : averageX;
            const commonLeftEdge: number =
                leftmostPointX - splitPadding;
            const availableLeft: number = 0;
            const availableRight: number = tooltipProps.availableSize?.width ?? right;
            const canFitRight: boolean = commonRightX + maximumTooltipWidth <= availableRight;
            const canFitLeft: boolean = commonLeftEdge - maximumTooltipWidth >= availableLeft;
            const rightSpace: number = availableRight - commonRightX;
            const leftSpace: number = commonLeftEdge - availableLeft;
            const placeOnLeft: boolean = (!canFitRight && canFitLeft) || (!canFitRight && !canFitLeft && leftSpace > rightSpace);

            for (const item of items) {
                item.rect.x = placeOnLeft
                    ? commonLeftEdge - item.rect.width
                    : commonRightX;
                item.rect.x = Math.max(availableLeft, Math.min(item.rect.x, availableRight - item.rect.width));
            }

            const ordered: SplitLayoutItem[] = [...items].sort(
                (a: SplitLayoutItem, b: SplitLayoutItem): number =>
                    a.rect.y - b.rect.y
            );
            let cursor: number = 0;
            let previousClusterBottom: number = -Infinity;

            while (cursor < ordered.length) {
                const cluster: SplitLayoutItem[] = [ordered[cursor as number]];
                let next: number = cursor + 1;

                while (next < ordered.length) {
                    const previous: SplitLayoutItem =
                        cluster[cluster.length - 1];
                    const current: SplitLayoutItem = ordered[next as number];

                    if (
                        current.rect.y <
                        previous.rect.y + previous.rect.height + minimumGap
                    ) {
                        cluster.push(current);
                        next++;
                    } else {
                        break;
                    }
                }

                if (cluster.length > 1) {
                    const center: number = cluster.reduce(
                        (sum: number, item: SplitLayoutItem): number =>
                            sum + item.rect.y + item.rect.height / 2,
                        0
                    ) / cluster.length;
                    const totalHeight: number = cluster.reduce(
                        (sum: number, item: SplitLayoutItem): number =>
                            sum + item.rect.height,
                        0
                    ) + minimumGap * (cluster.length - 1);
                    let y: number = Math.max(
                        center - totalHeight / 2,
                        previousClusterBottom + minimumGap
                    );

                    for (const item of cluster) {
                        item.rect.y = y;
                        y += item.rect.height + minimumGap;
                    }
                    previousClusterBottom = y - minimumGap;
                } else {
                    const item: SplitLayoutItem = cluster[0];
                    item.rect.y = Math.max(
                        item.rect.y,
                        previousClusterBottom + minimumGap
                    );
                    previousClusterBottom =
                        item.rect.y + item.rect.height;
                }

                cursor = next;
            }

            const combinedTop: number = clipBounds.length
                ? Math.min(...clipBounds.map((rect: Rect): number => rect.y))
                : bounds.y;
            const combinedBottom: number = clipBounds.length
                ? Math.max(...clipBounds.map(
                    (rect: Rect): number => rect.y + rect.height
                ))
                : bounds.y + bounds.height;
            const first: SplitLayoutItem = ordered[0];
            const last: SplitLayoutItem = ordered[ordered.length - 1];

            if (last.rect.y + last.rect.height > combinedBottom) {
                const shift: number =
                    last.rect.y + last.rect.height -
                    combinedBottom + overflowBuffer;
                for (const item of ordered) {
                    item.rect.y -= shift;
                }
            }

            if (first.rect.y < combinedTop) {
                const shift: number =
                    combinedTop - first.rect.y + overflowBuffer;
                for (const item of ordered) {
                    item.rect.y += shift;
                }
            }

            for (const item of items) {
                const centerY: number =
                    item.rect.y + item.rect.height / 2;
                const seriesType: string =
                    tooltipProps.seriesTypes?.[item.index] ?? '';
                const isColumnOrBarSeries: boolean =
                    seriesType.includes('Column') ||
                    seriesType.includes('Bar');
                const isVerticallyDisplaced: boolean =
                    Math.abs(item.point.y - centerY) > 0.5;
                const usesConnector: boolean =
                    isColumnOrBarSeries || isVerticallyDisplaced;

                item.displaced = usesConnector;

                if (usesConnector) {
                    const startX: number = item.point.x - item.rect.x;
                    const startY: number = item.point.y - item.rect.y;
                    const endX: number = placeOnLeft ? item.rect.width : 0;
                    const endY: number = item.rect.height / 2;

                    item.connectorPath =
                        `M ${startX} ${startY} ` +
                        `L ${endX} ${endY}`;
                } else {
                    item.connectorPath = '';
                }

                const localRect: Rect = createRect(
                    0.5,
                    0.5,
                    item.rect.width - 1,
                    item.rect.height - 1
                );
                const arrow: TooltipLocation = createTooltipLocation(
                    placeOnLeft ? item.rect.width : 0,
                    item.rect.height / 2
                );

                item.bodyPath = findDirection(
                    tooltipProps.rx ?? 4,
                    tooltipProps.ry ?? 4,
                    localRect,
                    arrow,
                    usesConnector ? 0 : (tooltipProps.arrowPadding ?? 7),
                    false,
                    false,
                    placeOnLeft,
                    arrow.x,
                    arrow.y
                );
            }
        } else {
            const ordered: SplitLayoutItem[] = [...items].sort(
                (a: SplitLayoutItem, b: SplitLayoutItem): number =>
                    a.rect.x - b.rect.x
            );

            for (let index: number = 1; index < ordered.length; index++) {
                const previous: SplitLayoutItem = ordered[index - 1];
                const current: SplitLayoutItem = ordered[index as number];
                current.rect.x = Math.max(
                    current.rect.x,
                    previous.rect.x + previous.rect.width + minimumGap
                );
            }

            for (const item of items) {
                item.rect.x = Math.max(
                    bounds.x,
                    Math.min(
                        item.rect.x,
                        bounds.x + bounds.width - item.rect.width
                    )
                );
                item.rect.y = Math.max(
                    bounds.y,
                    Math.min(
                        item.rect.y,
                        bounds.y + bounds.height - item.rect.height
                    )
                );

                const seriesType: string = tooltipProps.seriesTypes?.[item.index] ?? '';
                const isBarSeries: boolean = seriesType.includes('Bar');
                const usesConnector: boolean = isBarSeries;
                item.displaced = usesConnector;
                item.connectorPath = '';

                const localRect: Rect = createRect(
                    0.5,
                    0.5,
                    item.rect.width - 1,
                    item.rect.height - 1
                );
                if (usesConnector) {
                    const startX: number = item.point.x - item.rect.x;
                    const startY: number = item.point.y - item.rect.y;
                    const endX: number = item.rect.width / 2;
                    const endY: number = 0;
                    item.connectorPath = `M ${startX} ${startY} ` +
                        `L ${endX} ${endY}`;
                }
                const arrowLocation: TooltipLocation = createTooltipLocation(item.rect.width / 2, 0);
                item.bodyPath = findDirection(
                    tooltipProps.rx ?? 4,
                    tooltipProps.ry ?? 4,
                    localRect,
                    arrowLocation,
                    tooltipProps.arrowPadding ?? 7,
                    false,
                    true,
                    false,
                    item.rect.width / 2,
                    0
                );
            }
        }

        return items;
    }, [
        tooltipProps.split,
        tooltipProps.content,
        tooltipProps.splitLocations,
        tooltipProps.splitClipBounds,
        tooltipProps.seriesTypes,
        tooltipProps.shapes,
        tooltipProps.areaBounds,
        tooltipProps.inverted,
        tooltipProps.marginX,
        tooltipProps.marginY,
        tooltipProps.rx,
        tooltipProps.ry,
        tooltipProps.arrowPadding,
        tooltipProps.textStyle,
        tooltipProps.enableRTL,
        themeStyle.textStyle
    ]);

    const markerSize: number = tooltipProps.markerSize ?? 7;

    return (
        <g
            id={`${tooltipId}_split_root`}
            opacity={opacity}
            pointerEvents="none"
        >
            {splitLayout.map((item: SplitLayoutItem) => {
                const color: string =
                    tooltipProps.palette?.[item.index] ||
                    themeStyle.tooltipLightLabel;
                const shape: string =
                    tooltipProps.shapes?.[item.index] || 'None';
                const margin: number = tooltipProps.marginX ?? 5;
                const hasMarker: boolean = shape !== 'None';
                const markerX: number = tooltipProps.enableRTL
                    ? item.width - (margin * 2) - markerSize
                    : margin * 2;
                const markerLocation: TooltipLocation =
                    createTooltipLocation( markerX + markerSize / 2, item.height / 2);
                const markerShape: {
                    renderOption: RenderOption;
                    functionName: string;
                } = calculateShapes(
                    markerLocation,
                    createSize(markerSize, markerSize),
                    shape,
                    createPathOption(
                        `${tooltipId}_marker_${item.index}`,
                        color,
                        1,
                        color,
                        1,
                        null
                    )
                );
                const textX: number = tooltipProps.enableRTL
                    ? margin * 2
                    : (margin * 2) + (hasMarker ? markerSize + 5 : 0);
                const textY: number =
                    item.height / 2 + (item.lineHeight / 4) -
                    ((item.lines.length - 1) * item.lineHeight / 2);

                return (
                    <g
                        key={item.index}
                        id={`${tooltipId}_group_${item.index}`}
                        transform={`translate(${item.rect.x},${item.rect.y})`}
                    >
                        {item.displaced && (
                            <path
                                id={`${tooltipId}_tooltip_connector_${item.index}`}
                                d={item.connectorPath}
                                fill="none"
                                stroke={color}
                                strokeWidth={1}
                                opacity={tooltipProps.opacity ?? 1}
                                pointerEvents="none"
                            />
                        )}
                        <path
                            id={`${tooltipId}_path_${item.index}`}
                            d={item.bodyPath}
                            fill={tooltipProps.fill || themeStyle.tooltipFill}
                            opacity={
                                tooltipProps.opacity === 0.75
                                    ? 1
                                    : tooltipProps.opacity
                            }
                            stroke={tooltipProps.border?.color || color}
                            strokeWidth={tooltipProps.border?.width || 1}
                            strokeDasharray={tooltipProps.border?.dashArray}
                        />
                        {hasMarker && shape === 'Circle' ? (
                            <circle
                                id={`${tooltipId}_marker_${item.index}`}
                                cx={markerShape.renderOption.cx}
                                cy={markerShape.renderOption.cy}
                                r={markerSize / 2}
                                fill={markerShape.renderOption.fill}
                                stroke={markerShape.renderOption.stroke}
                                strokeWidth={markerShape.renderOption.strokeWidth}
                            />
                        ) : hasMarker && shape === 'Rectangle' ? (
                            <rect
                                id={`${tooltipId}_marker_${item.index}`}
                                x={markerLocation.x - markerSize / 2}
                                y={markerLocation.y - markerSize / 2}
                                width={markerSize}
                                height={markerSize}
                                fill={markerShape.renderOption.fill}
                                stroke={markerShape.renderOption.stroke}
                                strokeWidth={markerShape.renderOption.strokeWidth}
                            />
                        ) : hasMarker && markerShape.functionName === 'Ellipse' ? (
                            <ellipse
                                id={`${tooltipId}_marker_${item.index}`}
                                cx={markerShape.renderOption.cx}
                                cy={markerShape.renderOption.cy}
                                rx={markerShape.renderOption.rx}
                                ry={markerShape.renderOption.ry}
                                fill={markerShape.renderOption.fill}
                                stroke={markerShape.renderOption.stroke}
                                strokeWidth={markerShape.renderOption.strokeWidth}
                            />
                        ) : hasMarker && markerShape.functionName === 'Image' ? (
                            <image
                                id={`${tooltipId}_marker_${item.index}`}
                                x={markerShape.renderOption.x}
                                y={markerShape.renderOption.y}
                                width={markerShape.renderOption.width}
                                height={markerShape.renderOption.height}
                                xlinkHref={markerShape.renderOption.href}
                            />
                        ) : hasMarker ? (
                            <path
                                id={`${tooltipId}_marker_${item.index}`}
                                d={markerShape.renderOption.d}
                                fill={markerShape.renderOption.fill}
                                stroke={markerShape.renderOption.stroke}
                                strokeWidth={markerShape.renderOption.strokeWidth}
                            />
                        ) : null}
                        <text
                            id={`${tooltipId}_text_${item.index}`}
                            x={textX}
                            y={textY}
                            direction="ltr"
                            textAnchor="start"
                            unicodeBidi="plaintext"
                            fontFamily={
                                tooltipProps.textStyle?.fontFamily ||
                                themeStyle.textStyle.fontFamily
                            }
                            fontSize={
                                tooltipProps.textStyle?.size ||
                                themeStyle.textStyle.size
                            }
                            fill={
                                tooltipProps.textStyle?.color ||
                                themeStyle.tooltipLightLabel
                            }
                        >
                            {item.lines.map(
                                (
                                    line: FormattedTextSegment[],
                                    lineIndex: number
                                ) => line.map(
                                    (
                                        segment: FormattedTextSegment,
                                        segmentIndex: number
                                    ) => (
                                        <tspan
                                            key={`${lineIndex}_${segmentIndex}`}
                                            x={
                                                segmentIndex === 0
                                                    ? textX
                                                    : undefined
                                            }
                                            y={
                                                segmentIndex === 0
                                                    ? textY +
                                                        (lineIndex * item.lineHeight)
                                                    : undefined
                                            }
                                            direction="ltr"
                                            unicodeBidi="isolate"
                                            fontWeight={
                                                segment.bold
                                                    ? 'bold'
                                                    : undefined
                                            }
                                            fontStyle={
                                                segment.italic
                                                    ? 'italic'
                                                    : undefined
                                            }
                                        >
                                            {segment.text}
                                        </tspan>
                                    )
                                )
                            )}
                        </text>
                    </g>
                );
            })}
        </g>
    );
};

export default SplitTooltip;
