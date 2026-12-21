import { JSX } from 'react';
import type { DrawingPane } from '../../drawing-tool';
import type { FinancialRow } from '../base/internal-interfaces';
import type { StockChartEventMarkerType } from '../base/enum';
import type { StockChartStockEventProps } from '../base/interfaces';
import { toTime, valueAt } from '../utils/helper';

interface EventSeries {
    rows: FinancialRow[];
    visible: boolean;
}

interface StockChartEventMarkersProps {
    events: StockChartStockEventProps[];
    series: EventSeries[];
    panes: DrawingPane[];
    textColor: string;
    fontFamily: string;
}

/**
 * Finds the source bar nearest an event date.
 *
 * @param {FinancialRow[]} rows - Sorted source bars.
 * @param {number} time - Event time.
 * @returns {FinancialRow | null} The nearest bar.
 */
function nearestRow(rows: FinancialRow[], time: number): FinancialRow | null {
    let low: number = 0;
    let high: number = rows.length;
    while (low < high) {
        const middle: number = (low + high) >>> 1;
        const row: FinancialRow | undefined = valueAt(rows, middle);
        if (!row) { return null; }
        if (row.x < time) { low = middle + 1; } else { high = middle; }
    }
    const before: FinancialRow | undefined = valueAt(rows, low - 1);
    const after: FinancialRow | undefined = valueAt(rows, low);
    if (!before) { return after ?? null; }
    if (!after) { return before; }
    return time - before.x <= after.x - time ? before : after;
}

/**
 * Shape for one event marker.
 *
 * @param {StockChartEventMarkerType} type - Marker shape.
 * @param {number} width - Marker width.
 * @param {number} height - Marker height.
 * @param {number} top - Marker top relative to its anchor.
 * @param {string} background - Fill color.
 * @param {string} borderColor - Border color.
 * @param {number} borderWidth - Border width.
 * @param {string | undefined} dashArray - Border dash pattern.
 * @returns {JSX.Element} SVG shape.
 */
function markerShape(type: StockChartEventMarkerType, width: number, height: number, top: number, background: string,
                     borderColor: string, borderWidth: number, dashArray: string | undefined): JSX.Element {
    const left: number = -width / 2;
    const bottom: number = top + height;
    const common: { fill: string; stroke: string; strokeWidth: number; strokeDasharray?: string } = {
        fill: background, stroke: borderColor, strokeWidth: borderWidth, ...(dashArray ? { strokeDasharray: dashArray } : {})
    };
    switch (type) {
    case 'Circle':
        return <circle cx={0} cy={top + height / 2} r={Math.max(width, height) / 2} {...common} />;
    case 'Square':
        return <rect x={left} y={top} width={width} height={height} {...common} />;
    case 'Flag':
        return <path d={`M0 0 L0 ${top} L${width / 2} ${top} L${width / 2} ${bottom} L0 ${bottom} Z`} {...common} />;
    case 'Text':
        return <path d={`M${left} ${top} H${-left} V${bottom - 5} H5 L0 0 L-5 ${bottom - 5} H${left} Z`} {...common} />;
    case 'Triangle':
        return <path d={`M0 ${top} L${-width / 2} ${bottom} H${width / 2} Z`} {...common} />;
    case 'InvertedTriangle':
        return <path d={`M${-width / 2} ${top} H${width / 2} L0 ${bottom} Z`} {...common} />;
    case 'ArrowUp':
        return <path
            d={`M0 ${top} L${width / 2} ${top + height / 3} L${width / 5} ${top + height / 3} L${width / 5} ${bottom} H${-width / 5} L${-width / 5} ${top + height / 3} H${-width / 2} Z`}
            {...common} />;
    case 'ArrowDown':
        return <path
            d={`M${-width / 2} ${top} H${-width / 5} L${-width / 5} ${bottom - height / 3} H${-width / 2} L0 ${bottom} L${width / 2} ${bottom - height / 3} H${width / 5} L${width / 5} ${top} H${-width / 2} Z`}
            {...common} />;
    case 'ArrowLeft':
        return <path
            d={`M${left} ${top + height / 2} L${left + width / 3} ${top} V${top + height / 3} H${-left} V${top + height * 2 / 3} H${left + width / 3} V${bottom} Z`}
            {...common} />;
    case 'ArrowRight':
        return <path
            d={`M${-left} ${top} V${top + height / 3} H${left - width / 3} V${top + height / 2} L${left} ${top + height / 2} L${left - width / 3} ${bottom} V${top + height * 2 / 3} H${-left} V${top + height / 3} Z`}
            {...common} />;
    case 'Pin':
    case 'Sign':
        return <path
            d={`M${left} ${top} H${-left} V${top + height * 0.65} L0 0 L${left} ${top + height * 0.65} Z`}
            {...common} />;
    default:
        return <rect x={left} y={top} width={width} height={height} {...common} />;
    }
}

/**
 * Draws event markers over the chart using the same pane scale as drawings.
 *
 * @param {StockChartEventMarkersProps} props - Events and chart coordinates.
 * @returns {JSX.Element | null} The marker layer.
 * @private
 */
export function StockChartEventMarkers(props: StockChartEventMarkersProps): JSX.Element | null {
    const pane: DrawingPane | undefined = props.panes[0];
    if (!pane || !props.events.length) { return null; }
    const plot: DrawingPane['scale']['plot'] = pane.scale.plot;
    const markers: JSX.Element[] = [];
    props.events.forEach((event: StockChartStockEventProps, eventIndex: number): void => {
        const time: number = toTime(event.date);
        if (!isFinite(time)) { return; }
        const indexes: number[] = event.seriesIndexes?.length ? event.seriesIndexes :
            props.series.map((_series: EventSeries, index: number): number => index);
        indexes.forEach((seriesIndex: number): void => {
            const series: EventSeries | undefined = valueAt(props.series, seriesIndex);
            if (!series || !series.visible) { return; }
            const row: FinancialRow | null = nearestRow(series.rows, time);
            if (!row) { return; }
            const x: number = pane.scale.toPixelX(row.x);
            const y: number = event.showOnSeries === false ? plot.y + plot.height :
                pane.scale.toPixelY(row[event.placeAt ?? 'close']);
            if (!isFinite(x) || !isFinite(y) || x < plot.x || x > plot.x + plot.width ||
                y < plot.y || y > plot.y + plot.height) { return; }
            markers.push(<EventMarker key={eventIndex + ':' + seriesIndex} event={event} type={event.type ?? 'Circle'}
                x={x} y={y} textColor={props.textColor} fontFamily={props.fontFamily} />);
        });
    });
    if (!markers.length) { return null; }
    return (
        <svg className="sf-stock-chart-event-markers" aria-label="Stock chart events" role="group"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }}>
            {markers}
        </svg>
    );
}

interface EventMarkerProps {
    event: StockChartStockEventProps;
    type: StockChartEventMarkerType;
    x: number;
    y: number;
    textColor: string;
    fontFamily: string;
}

function EventMarker(props: EventMarkerProps): JSX.Element {
    const event: StockChartStockEventProps = props.event;
    const text: string = event.text ?? '';
    const fontSize: number = parseFloat(event.textStyle?.fontSize ?? '12px') || 12;
    const width: number = Math.max(20, text.length * fontSize * 0.65 + 12);
    const height: number = Math.max(20, fontSize + 8);
    const top: number = -height - 6;
    const borderColor: string = event.border?.color || 'black';
    const borderWidth: number = event.border?.width ?? 1;
    const dashArray: string | undefined = event.border?.dashArray;
    const hasArrow: boolean = props.type.startsWith('Arrow');
    const textX: number = props.type === 'Flag' ? width / 4 : 0;
    const description: string = event.description || text || 'Stock event';
    return (
        <g transform={`translate(${props.x} ${props.y})`} role="img" aria-label={description} pointerEvents="visiblePainted">
            <title>{description}</title>
            {!hasArrow ? <line x1={0} y1={0} x2={0} y2={-4} stroke={borderColor} strokeWidth={borderWidth}
                strokeDasharray={dashArray} /> : null}
            {markerShape(props.type, width, height, top, event.background ?? 'transparent', borderColor, borderWidth, dashArray)}
            {!hasArrow && text ? <text x={textX} y={top + height / 2} textAnchor="middle" dominantBaseline="central"
                fill={event.textStyle?.color || props.textColor} fontFamily={event.textStyle?.fontFamily || props.fontFamily}
                fontSize={event.textStyle?.fontSize || '12px'} fontStyle={event.textStyle?.fontStyle}
                fontWeight={event.textStyle?.fontWeight} opacity={event.textStyle?.opacity ?? 1}>{text}</text> : null}
        </g>
    );
}
