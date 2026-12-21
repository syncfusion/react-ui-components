import { SankeyInternals } from '../base/default-properties';
import type { SankeyLegendProps, SankeyNodeInfo, SankeyRect, SankeyTitleProps } from '../base/interfaces';
import { measureText, toPx, trimText, wrapText, type SankeyFontSpec } from '../utils/helper';
import type { SankeyThemeStyle } from '../utils/theme';

/* ------------------------------------------------------------------ */
/* Title / subtitle                                                    */
/* ------------------------------------------------------------------ */

/** @private */
export interface SankeyTextBlockLayout {
    kind: 'title' | 'subtitle';
    props: SankeyTitleProps;
    lines: string[];
    font: SankeyFontSpec;
    color: string;
    lineHeight: number;
    /** Local box (before transform). */
    width: number;
    height: number;
    /** x of text in local box & anchor. */
    textX: number;
    anchor: 'start' | 'middle' | 'end';
    transform: string;
}

/** @private */
export interface SankeyBands {
    top: number;
    bottom: number;
    left: number;
    right: number;
}

/**
 * Resolves title font specification with fallbacks to theme defaults.
 *
 * @param {SankeyTitleProps} props - The title properties.
 * @param {SankeyThemeStyle} theme - The theme providing default styles.
 * @param {'title' | 'subtitle'} kind - The text block kind whose font is being resolved.
 * @returns {SankeyFontSpec} The resolved font specification.
 * @private
 */
function titleFont(
    props: SankeyTitleProps,
    theme: SankeyThemeStyle,
    kind: 'title' | 'subtitle'
): SankeyFontSpec {
    const themeFont: import('../utils/theme').SankeyThemeFont =
    kind === 'title'
        ? theme.titleFont
        : theme.subtitleFont;

    return {
        fontFamily:
      props.fontFamily ||
      themeFont.fontFamily,

        fontSize:
      props.fontSize ||
      themeFont.fontSize,

        fontWeight:
      props.fontWeight ||
      themeFont.fontWeight,

        fontStyle:
      props.fontStyle ||
      themeFont.fontStyle
    };
}

/**
 * Breaks title text into lines based on the specified text overflow mode.
 *
 * @param {SankeyTitleProps} props - The title properties including text overflow mode.
 * @param {number} maxWidth - The maximum width for text wrapping/trimming.
 * @param {SankeyFontSpec} font - The font specification for measurement.
 * @returns {string[]} Array of text lines.
 * @private
 */
function linesFor(props: SankeyTitleProps, maxWidth: number, font: SankeyFontSpec): string[] {
    const text: string = props.text ?? '';
    if (!text) {return []; }
    switch (props.textOverflow) {
    case 'Trim':
        return [trimText(text, maxWidth, font)];
    case 'None':
        return [text];
    case 'Wrap':
    default:
        return wrapText(text, maxWidth, font);
    }
}

/**
 * Measures title and subtitle blocks and reserves space (bands) around the area.
 *
 * The title is always placed outermost, and the subtitle follows on the same side.
 *
 * @param {Object[]} blocks - The title and subtitle blocks to layout.
 * @param {SankeyRect} area - The area in which to layout titles.
 * @param {SankeyThemeStyle} theme - The theme for text styling.
 * @param {boolean} rtl - Whether right-to-left layout is enabled.
 * @returns {Object} Object containing layouts and reserved bands.
 * @private
 */
export function layoutTitles(
    blocks: Array<{ kind: 'title' | 'subtitle'; props: SankeyTitleProps | null }>,
    area: SankeyRect,
    theme: SankeyThemeStyle,
    rtl: boolean
): { layouts: SankeyTextBlockLayout[]; bands: SankeyBands } {
    const bands: SankeyBands = { top: 0, bottom: 0, left: 0, right: 0 };
    const layouts: SankeyTextBlockLayout[] = [];
    const pad: (titleProps: SankeyTitleProps) => 0 | 4 = (titleProps: SankeyTitleProps) => (
        titleProps.background || (titleProps.border?.width ?? 0) > 0 ? 4 : 0
    );
    const gap: number = SankeyInternals.titleGap;

    // Bottom stacks are placed after measuring so that the title stays outermost.
    const pendingBottom: SankeyTextBlockLayout[] = [];

    // The subtitle follows the title's position unless it sets its own.
    const titlePosition: import('../base/enum').SankeyTitlePosition = blocks.find(
        (block: (typeof blocks)[number]) => block.kind === 'title' && block.props?.text
    )?.props?.position ?? 'Top';
    let customTitle: { x: number; y: number; height: number } | null = null;

    for (const { kind, props } of blocks) {
        if (!props || !props.text) {continue; }
        const position: import('../base/enum').SankeyTitlePosition = props.position ?? (kind === 'subtitle' ? titlePosition : 'Top');
        const font: SankeyFontSpec = titleFont(props, theme, kind);
        const lineHeight: number = toPx(font.fontSize, 14) * 1.3;
        const vertical: boolean = position === 'Left' || position === 'Right';
        const maxWidth: number = Math.max(0, (vertical ? area.height : area.width) - pad(props) * 2);
        const lines: string[] = linesFor(props, maxWidth, font);
        if (!lines.length) {continue; }
        const textWidth: number = Math.max(...lines.map((line: string) => measureText(line, font).width));
        const height: number = lines.length * lineHeight + pad(props) * 2;
        const width: number = position === 'Custom' ? textWidth + pad(props) * 2 : vertical ? area.height : area.width;

        let align: import('../base/enum').SankeyTitleAlignment = props.align ?? 'Center';
        if (rtl && align !== 'Center') {align = align === 'Left' ? 'Right' : 'Left'; }
        const anchor: 'start' | 'end' | 'middle' = align === 'Left' ? 'start' : align === 'Right' ? 'end' : 'middle';
        const textX: number = position === 'Custom' ? width / 2 : align === 'Left' ? pad(props) : align === 'Right' ? width - pad(props) : width / 2;

        const color: string = props.color || (kind === 'title' ? theme.titleFont.color : theme.subtitleFont.color);
        const layout: SankeyTextBlockLayout = {
            kind,
            props,
            lines,
            font,
            color,
            lineHeight,
            width,
            height,
            textX,
            anchor: position === 'Custom' ? 'middle' : anchor,
            transform: ''
        };

        switch (position) {
        case 'Top':
            layout.transform = `translate(${area.x},${area.y + bands.top})`;
            bands.top += height + gap;
            break;
        case 'Bottom':
            pendingBottom.push(layout);
            bands.bottom += height + gap;
            break;
        case 'Left': {
            const cx: number = area.x + bands.left + height / 2;
            const cy: number = area.y + area.height / 2;
            layout.transform = `translate(${cx},${cy}) rotate(-90) translate(${-width / 2},${-height / 2})`;
            bands.left += height + gap;
            break;
        }
        case 'Right': {
            const cx: number = area.x + area.width - bands.right - height / 2;
            const cy: number = area.y + area.height / 2;
            layout.transform = `translate(${cx},${cy}) rotate(90) translate(${-width / 2},${-height / 2})`;
            bands.right += height + gap;
            break;
        }
        case 'Custom': {
        // A subtitle without its own x/y sits centered below a custom-positioned title.
            let cx: number | undefined = props.x;
            let cy: number | undefined = props.y;
            if (kind === 'subtitle' && (cx === undefined || cy === undefined) && customTitle) {
                cx = cx ?? customTitle.x;
                cy = cy ?? customTitle.y + customTitle.height / 2 + gap + height / 2;
            }
            cx = cx ?? area.x + area.width / 2;
            cy = cy ?? area.y + height / 2;
            layout.transform = `translate(${cx - width / 2},${cy - height / 2})`;
            if (kind === 'title') {customTitle = { x: cx, y: cy, height }; }
            break;
        }
        }
        layouts.push(layout);
    }

    let y: number = area.y + area.height - bands.bottom + gap;
    for (const pendingLayout of pendingBottom) {
        pendingLayout.transform = `translate(${area.x},${y})`;
        y += pendingLayout.height + gap;
    }
    return { layouts, bands };
}

/* ------------------------------------------------------------------ */
/* Legend                                                              */
/* ------------------------------------------------------------------ */

/** @private */
export interface SankeyLegendItemLayout {
    node: SankeyNodeInfo;
    text: string;
    templateSize?: { width: number; height: number };
    x: number;
    y: number;
    width: number;
    height: number;
    shapeX: number;
    textX: number;
    anchor: 'start' | 'end';
}

/** @private */
export interface SankeyLegendLayout {
    rect: SankeyRect;
    items: SankeyLegendItemLayout[];
    font: SankeyFontSpec;
    color: string;
    opacity: number;
    shapeSize: number;
    horizontal: boolean;
}

/** @private */
type MeasuredLegendNode = {
    node: SankeyNodeInfo;
    text: string;
    w: number;
    tpl: { width: number; height: number } | null;
};

const LEGEND_PADDING: number = 8;
const LEGEND_ROW_GAP: number = 6;
const LEGEND_MAX_TEXT: number = 160;

/**
 * Resolves legend font specification with fallbacks to theme defaults.
 *
 * @param {SankeyLegendProps} legend - The legend properties.
 * @param {SankeyThemeStyle} theme - The theme providing default styles.
 * @returns {SankeyFontSpec} The resolved font specification for the legend.
 * @private
 */
export function legendFont(legend: SankeyLegendProps, theme: SankeyThemeStyle): SankeyFontSpec {
    return {
        fontFamily: legend.textStyle?.fontFamily || theme.legendLabelFont.fontFamily,
        fontSize: legend.textStyle?.fontSize || theme.legendLabelFont.fontSize,
        fontWeight: legend.textStyle?.fontWeight || theme.legendLabelFont.fontWeight,
        fontStyle: legend.textStyle?.fontStyle || theme.legendLabelFont.fontStyle
    };
}

/**
 * Measures and positions the legend inside the specified area.
 *
 * Returns both the legend layout with positioned items and the reserved space (bands)
 * around the area that the legend occupies.
 *
 * @param {SankeyLegendProps} legend - The legend properties.
 * @param {SankeyNodeInfo[]} nodes - The nodes to include in the legend.
 * @param {SankeyRect} area - The area in which to position the legend.
 * @param {SankeyThemeStyle} theme - The theme for styling the legend.
 * @param {boolean} rtl - Whether right-to-left layout is enabled.
 * @param {Function} [templateSizeOf] - Optional function to get template sizes for nodes.
 * @returns {Object} Object containing the legend layout and reserved bands.
 * @private
 */
export function layoutLegend(
    legend: SankeyLegendProps,
    nodes: SankeyNodeInfo[],
    area: SankeyRect,
    theme: SankeyThemeStyle,
    rtl: boolean,
    templateSizeOf?: (node: SankeyNodeInfo) => { width: number; height: number } | null
): { layout: SankeyLegendLayout | null; bands: SankeyBands } {
    const bands: SankeyBands = { top: 0, bottom: 0, left: 0, right: 0 };
    if (!legend.visible || !nodes.length || area.width <= 0 || area.height <= 0) {return { layout: null, bands }; }

    const font: SankeyFontSpec = legendFont(legend, theme);
    const shapeSize: 10 = SankeyInternals.legendShapeSize;
    const shapeGap: 6 = SankeyInternals.legendShapeGap;
    const itemPadding: number = Math.max(0, legend.itemPadding ?? 12);
    const position: import('../base/enum').SankeyLegendPosition = legend.position ?? 'Bottom';
    const horizontal: boolean =
     position === 'Top' || position === 'Bottom';
    const textHeight: number = toPx(font.fontSize, 12) * 1.25;
    const sizes: Array<{ width: number; height: number } | null> = nodes.map(
        (node: SankeyNodeInfo) => templateSizeOf?.(node) ?? null
    );
    const rowHeight: number = Math.max(
        shapeSize,
        textHeight,
        ...sizes.map((size: { width: number; height: number } | null) => size?.height ?? 0)
    );

    const measured: MeasuredLegendNode[] = nodes.map(
        (node: SankeyNodeInfo, index: number): MeasuredLegendNode => {
            const templateSize: { width: number; height: number } | null = sizes.slice(index, index + 1)[0] ?? null;
            const text: string = templateSize ? node.label : trimText(node.label, LEGEND_MAX_TEXT, font);
            const itemWidth: number = shapeSize + shapeGap + (templateSize ? templateSize.width : measureText(text, font).width);
            return { node, text, w: itemWidth, tpl: templateSize };
        }
    );

    const items: SankeyLegendItemLayout[] = [];
    let contentW: number = 0;
    let contentH: number = 0;

    if (horizontal) {
        const maxW: number = Math.max(40, area.width - LEGEND_PADDING * 2);
        const maxRows: number = Math.max(
            1,
            Math.floor((area.height * 0.3 - LEGEND_PADDING * 2 + LEGEND_ROW_GAP) / (rowHeight + LEGEND_ROW_GAP))
        );
        const rows: MeasuredLegendNode[][] = [[]];
        let rowW: number = 0;
        for (const measuredItem of measured) {
            const need: number = rowW === 0 ? measuredItem.w : rowW + itemPadding + measuredItem.w;
            if (need > maxW && rowW > 0) {
                if (rows.length >= maxRows) {break; }
                rows.push([]);
                rowW = 0;
            }
            const currentRow: MeasuredLegendNode[] | null = rows.slice(-1)[0] ?? null;
            if (currentRow) {currentRow.push(measuredItem); }
            rowW = rowW === 0 ? Math.min(measuredItem.w, maxW) : rowW + itemPadding + measuredItem.w;
        }
        const rowWidths: number[] = rows.map(
            (row: MeasuredLegendNode[]) =>
                row.reduce(
                    (sum: number, measuredItem: MeasuredLegendNode, itemIndex: number) =>
                        sum + Math.min(measuredItem.w, maxW) + (itemIndex ? itemPadding : 0),
                    0
                )
        );
        contentW = Math.max(...rowWidths);
        contentH = rows.length * rowHeight + (rows.length - 1) * LEGEND_ROW_GAP;
        rows.forEach((row: MeasuredLegendNode[], rowIndex: number) => {
            const rowWidth: number = rowWidths.slice(rowIndex, rowIndex + 1)[0] ?? 0;
            let x: number = (contentW - rowWidth) / 2;
            for (const measuredItem of row) {
                const itemWidth: number = Math.min(measuredItem.w, maxW);
                const text: string = itemWidth < measuredItem.w && !measuredItem.tpl
                    ? trimText(measuredItem.text, itemWidth - shapeSize - shapeGap, font)
                    : measuredItem.text;
                items.push(makeItem(
                    measuredItem.node, text, x, rowIndex * (rowHeight + LEGEND_ROW_GAP), itemWidth, rowHeight, measuredItem.tpl
                ));
                x += itemWidth + itemPadding;
            }
        });
    } else {
        const maxH: number = Math.max(rowHeight, area.height - LEGEND_PADDING * 2);
        const perColumn: number = Math.max(1, Math.floor((maxH + LEGEND_ROW_GAP) / (rowHeight + LEGEND_ROW_GAP)));
        const maxTotalW: number = area.width * 0.3;
        let x: number = 0;
        for (let columnIndex: number = 0; columnIndex * perColumn < measured.length; columnIndex++) {
            const col: MeasuredLegendNode[] = measured.slice(columnIndex * perColumn, (columnIndex + 1) * perColumn);
            const colW: number = Math.max(...col.map((measuredItem: MeasuredLegendNode) => measuredItem.w));
            if (columnIndex > 0 && x + colW > maxTotalW) {break; }
            col.forEach((measuredItem: MeasuredLegendNode, rowIndex: number) =>
                items.push(makeItem(
                    measuredItem.node, measuredItem.text, x, rowIndex * (rowHeight + LEGEND_ROW_GAP), colW, rowHeight, measuredItem.tpl
                ))
            );
            contentH = Math.max(contentH, col.length * rowHeight + (col.length - 1) * LEGEND_ROW_GAP);
            x += colW + itemPadding;
        }
        contentW = Math.max(0, x - itemPadding);
    }

    /**
     * Creates the layout descriptor for a single legend item.
     *
     * @param {SankeyNodeInfo} node - The node represented by the legend item.
     * @param {string} text - The visible label text for the item.
     * @param {number} x - The x-coordinate for the item.
     * @param {number} y - The y-coordinate for the item.
     * @param {number} width - The item width.
     * @param {number} height - The item height.
     * @param {Object|null} templateSize - Optional measured template size.
     * @returns {SankeyLegendItemLayout} The configured legend item descriptor.
     * @private
     */
    function makeItem(
        node: SankeyNodeInfo,
        text: string,
        x: number,
        y: number,
        width: number,
        height: number,
        templateSize: { width: number; height: number } | null
    ): SankeyLegendItemLayout {
        return { node, text, x, y, width: width, height: height, shapeX: 0, textX: shapeSize + shapeGap, anchor: 'start', templateSize: templateSize ?? undefined };
    }

    if (rtl) {
        for (const it of items) {
            it.x = contentW - it.x - it.width;
            it.shapeX = it.width - shapeSize;
            it.textX = it.width - shapeSize - shapeGap;
            it.anchor = 'end';
        }
    }

    const width: number = contentW + LEGEND_PADDING * 2;
    const height: number = contentH + LEGEND_PADDING * 2;
    for (const it of items) {
        it.x += LEGEND_PADDING;
        it.y += LEGEND_PADDING;
    }

    const alignment: import('@syncfusion/react-base').HorizontalAlignment | import('@syncfusion/react-base').VerticalAlignment =
        legend.align ?? 'Center';
    let hAlign: import('@syncfusion/react-base').HorizontalAlignment =
        horizontal ? alignment as import('@syncfusion/react-base').HorizontalAlignment : 'Center';
    const vAlign: import('@syncfusion/react-base').VerticalAlignment =
        horizontal ? 'Center' : alignment as import('@syncfusion/react-base').VerticalAlignment;

    if ( rtl && hAlign !== 'Center') {
        hAlign = hAlign === 'Left' ? 'Right' : 'Left';
    }

    const alignHorizontal: (start: number, availableSize: number, ownSize: number) => number = (
        start: number,
        availableSize: number,
        ownSize: number
    ): number => {
        switch (hAlign) {
        case 'Left':
            return start;

        case 'Right':
            return ( start + availableSize - ownSize );

        case 'Center':
        default:
            return ( start + ( availableSize - ownSize ) / 2 );
        }
    };

    const alignVertical: (start: number, availableSize: number, ownSize: number) => number = (
        start: number,
        availableSize: number,
        ownSize: number
    ): number => {
        switch (vAlign) {
        case 'Top':
            return start;

        case 'Bottom':
            return (
                start +
        availableSize -
        ownSize
            );

        case 'Center':
        default:
            return (
                start +
        (
            availableSize -
          ownSize
        ) /
          2
            );
        }
    };
    const rect: SankeyRect = { x: 0, y: 0, width, height };
    const gap: 10 = SankeyInternals.legendGap;
    switch (position) {
    case 'Top':
        rect.x =
      alignHorizontal(
          area.x,
          area.width,
          width
      );
        rect.y = area.y;
        bands.top =
      height + gap;
        break;

    case 'Bottom':
        rect.x =
      alignHorizontal(
          area.x,
          area.width,
          width
      );
        rect.y =
      area.y +
      area.height -
      height;
        bands.bottom =
      height + gap;
        break;

    case 'Left':
        rect.x = area.x;
        rect.y =
      alignVertical(
          area.y,
          area.height,
          height
      );
        bands.left =
      width + gap;
        break;

    case 'Right':
        rect.x =
      area.x +
      area.width -
      width;
        rect.y =
      alignVertical(
          area.y,
          area.height,
          height
      );
        bands.right =
      width + gap;
        break;
    }

    return {
        layout: {
            rect,
            items,
            font,
            color: legend.textStyle?.color || theme.legendLabelFont.color,
            opacity: legend.textStyle?.opacity ?? 1,
            shapeSize,
            horizontal
        },
        bands
    };
}

/**
 * Shrinks a rectangle by the specified bands on all sides.
 *
 * @param {SankeyRect} rect - The rectangle to shrink.
 * @param {SankeyBands} bands - The bands to remove from each side.
 * @returns {SankeyRect} The shrunken rectangle.
 * @private
 */
export function shrinkRect(rect: SankeyRect, bands: SankeyBands): SankeyRect {
    return {
        x: rect.x + bands.left,
        y: rect.y + bands.top,
        width: Math.max(0, rect.width - bands.left - bands.right),
        height: Math.max(0, rect.height - bands.top - bands.bottom)
    };
}
