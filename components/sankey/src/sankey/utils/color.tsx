import type { ResolvedLabelOptions } from '../base/default-properties';
import type {
    SankeyLayoutModel,
    SankeyLinkInfo,
    SankeyLinkProps,
    SankeyNodeInfo,
    SankeyNodeSettingsProps,
    SankeySeriesProps,
    SankeyNodeRenderEvent,
    SankeyLinkRenderEvent,
    SankeyLabelRenderEvent
} from '../base/interfaces';
import { clampOpacity, nonNegative, toSafeId } from './helper';
import { linkGeometry, type SankeyLabelModel } from './layout';
import type { SankeyThemeStyle } from './theme';

/**
 * Resolved border configuration for a diagram element (node or link).
 *
 * @private
 */
export interface ResolvedBorder {
    /** Border color (CSS color value). */
    color: string;
    /** Border width in pixels. */
    width: number;
    /** Border opacity (0..1). */
    opacity: number;
    /** SVG dash array string for dashed/dotted borders. */
    dashArray: string;
}

/**
 * Resolved visual properties for a node, used during rendering.
 *
 * @private
 */
export interface SankeyNodeVisual {
    /** The underlying node model. */
    node: SankeyNodeInfo;
    /** Fill color (CSS color or gradient reference). */
    fill: string;
    /** Fill opacity (0..1). */
    opacity: number;
    /** Border configuration. */
    border: ResolvedBorder;
    /** Whether the node should be rendered. */
    visible: boolean;
}

/**
 * Resolved visual properties for a link, used during rendering.
 * May include a gradient definition when colorType is 'Blend'.
 *
 * @private
 */
export interface SankeyLinkVisual {
    /** The underlying link model. */
    link: SankeyLinkInfo;
    /** Fill color (CSS color or gradient reference like 'url(#gradient-id)'). */
    fill: string;
    /** Fill opacity (0..1). */
    opacity: number;
    /** Border configuration. */
    border: ResolvedBorder;
    /** Whether the link should be rendered. */
    visible: boolean;
    /**
     * SVG linear gradient definition (when colorType is 'Blend').
     * Undefined for solid colors.
     */
    gradient?: {
    /** Unique gradient ID for SVG references. */
        id: string;
        /** Start color (gradient from). */
        from: string;
        /** End color (gradient to). */
        to: string;
        /** Gradient x1 coordinate (0 for vertical, flow-axis for horizontal). */
        x1: number;
        /** Gradient y1 coordinate. */
        y1: number;
        /** Gradient x2 coordinate. */
        x2: number;
        /** Gradient y2 coordinate. */
        y2: number;
    };
}

/**
 * Resolved visual properties for a node label.
 *
 * @private
 */
export interface SankeyLabelVisual extends SankeyLabelModel {
    /** Label text color (CSS color value). */
    color: string;
    /** Whether the label should be rendered. */
    visible: boolean;
}

/**
 * Resolved visual properties for a link label (flow value).
 *
 * @private
 */
export interface SankeyLinkLabelVisual {
    /** The link this label refers to. */
    link: SankeyLinkInfo;
    /** X coordinate for label placement. */
    x: number;
    /** Y coordinate for label placement. */
    y: number;
    /** Formatted label text. */
    text: string;
    /** Optional template-rendered size (for complex label templates). */
    templateSize?: { width: number; height: number };
}

/**
 * Complete set of resolved visuals for all diagram elements (nodes, links, labels).
 * Ready for rendering.
 *
 * @private
 */
export interface SankeyVisuals {
    /** Visual properties for all nodes. */
    nodes: SankeyNodeVisual[];
    /** Visual properties for all links. */
    links: SankeyLinkVisual[];
    /** Visual properties for all node labels. */
    labels: SankeyLabelVisual[];
    /** Visual properties for all link labels. */
    linkLabels: SankeyLinkLabelVisual[];
}

/**
 * Cleans a color palette by removing null, undefined, and empty string entries.
 *
 * @param {string[] | undefined} palette - The palette to clean.
 * @returns {string[] | null} Cleaned palette array, or null if the result is empty.
 *
 * @private
 */
export function cleanPalette(palette: string[] | undefined): string[] | null {
    if (!palette || !palette.length) {return null; }

    const cleaned: string[] = palette.filter((c: string) => typeof c === 'string' && c.trim() !== '');
    return cleaned.length ? cleaned : null;
}

/**
 * Picks a color from a palette using cyclic indexing.
 *
 * @param {string[]} palette - The color palette (must not be empty).
 * @param {number} index - The index to pick.
 * @returns {string} The color at `index % palette.length`.
 *
 * @private
 */
const pick: (palette: string[], index: number) => string = (palette: string[], index: number) => {
    const color: string | undefined = palette[index % palette.length];
    if (color === undefined) {
        throw new Error('Cannot select a color from an empty palette.');
    }
    return color;
};

/**
 * Input parameters for resolving visual properties of diagram elements.
 *
 * @private
 */
export interface ResolveVisualsInput {
    /** Computed diagram layout containing nodes and links. */
    layout: SankeyLayoutModel;
    /** Label layout models for node labels. */
    labels: SankeyLabelModel[];
    /** Series configuration including palettes. */
    series: SankeySeriesProps;
    /** Root-level render event callbacks. */
    nodeRender?: (args: SankeyNodeRenderEvent) => void;
    nodeRenderArgs?: ReadonlyMap<string, SankeyNodeRenderEvent>;
    linkRender?: (args: SankeyLinkRenderEvent) => void;
    labelRender?: (args: SankeyLabelRenderEvent) => void;
    /** Resolved node styling options. */
    node: Required<SankeyNodeSettingsProps>;
    /** Resolved link styling options. */
    link: Required<SankeyLinkProps>;
    /** Resolved label styling options. */
    label: ResolvedLabelOptions;
    /** Current theme providing default colors and styles. */
    theme: SankeyThemeStyle;
    /** Diagram ID used for unique gradient and element IDs. */
    sankeyId: string;
    /** True if the diagram is in RTL mode. */
    rtl: boolean;
}

/**
 * Resolves visual properties (colors, opacities, borders, gradients) for all diagram elements.
 *
 * Uses a strict precedence order:
 * 1. Render event callback result (`nodeRender`, `linkRender`, `labelRender`)
 * 2. Global styling option (e.g., `node.fill`)
 * 3. Palette color (from `series.palettes` or theme palette)
 * 4. Theme default
 *
 * Node fills are resolved first so link color strategies can use palette or nodeRender colors.
 * The global node fill is applied only to nodes. Mutates `fill` and `borderColor` on layout
 * models so that templates and the legend display resolved colors. Does not modify topology or totals.
 *
 * @param {ResolveVisualsInput} input - Visual resolution parameters.
 * @returns {SankeyVisuals} Complete set of resolved visuals ready for rendering.
 *
 * @private
 */
export function resolveVisuals(input: ResolveVisualsInput): SankeyVisuals {
    const { layout, series, node: nodeOpts, link: linkOpts, label: labelOpts, theme, sankeyId } = input;
    const palette: string[] = cleanPalette(series.palettes) ?? theme.palette;
    const borderPalette: string[] | null = cleanPalette(series.borderPalettes);
    const nodeLinkColors: Map<SankeyNodeInfo, string> = new Map<SankeyNodeInfo, string>();

    const nodes: SankeyNodeVisual[] = layout.nodes.map((node: SankeyNodeInfo) => {
        const paletteFill: string = pick(palette, node.index);
        const cachedArgs: SankeyNodeRenderEvent | undefined = input.nodeRenderArgs?.get(node.id);
        const args: SankeyNodeRenderEvent = cachedArgs ? { ...cachedArgs, node } : {
            node,
            fill: nodeOpts.fill || paletteFill,
            opacity: clampOpacity(nodeOpts.opacity, 1),
            border: {
                color: nodeOpts.border?.color || (borderPalette ? pick(borderPalette, node.index) : theme.nodeBorder),
                width: nonNegative(nodeOpts.border?.width, 1),
                opacity: clampOpacity(nodeOpts.border?.opacity, 1),
                dashArray: nodeOpts.border?.dashArray ?? ''
            },
            offset: 0
        };
        if (!cachedArgs) {input.nodeRender?.(args); }
        node.offset = Number.isFinite(args.offset) ? args.offset : 0;
        node.fill = args.fill;
        node.borderColor = args.border.color ?? '';
        nodeLinkColors.set(node, nodeOpts.fill && args.fill === nodeOpts.fill ? paletteFill : args.fill);
        return {
            node,
            fill: args.fill,
            opacity: clampOpacity(args.opacity, 1),
            border: {
                color: args.border.color ?? '',
                width: nonNegative(args.border.width, 0),
                opacity: clampOpacity(args.border.opacity, 1),
                dashArray: args.border.dashArray ?? ''
            },
            visible: true
        };
    });

    const safeId: string = toSafeId(sankeyId);
    const links: SankeyLinkVisual[] = layout.links.map((link: SankeyLinkInfo) => {
        let fill: string;
        let gradient: SankeyLinkVisual['gradient'];
        if (linkOpts.fill) {
            fill = linkOpts.fill;
        } else if (linkOpts.colorType === 'Source') {
            fill = nodeLinkColors.get(link.source) ?? link.source.fill;
        } else if (linkOpts.colorType === 'Target') {
            fill = nodeLinkColors.get(link.target) ?? link.target.fill;
        } else if (linkOpts.colorType === 'Blend') {
            const id: string = `${safeId}_link_gradient_${link.index}`;
            const vertical: boolean = layout.orientation === 'Vertical';
            const g: ReturnType<typeof linkGeometry> = linkGeometry(link, vertical, input.rtl);
            const sourceColor: string = nodeLinkColors.get(link.source) ?? link.source.fill;
            const targetColor: string = nodeLinkColors.get(link.target) ?? link.target.fill;
            gradient = vertical
                ? { id, from: sourceColor, to: targetColor, x1: 0, y1: g.sFlow, x2: 0, y2: g.tFlow }
                : { id, from: sourceColor, to: targetColor, x1: g.sFlow, y1: 0, x2: g.tFlow, y2: 0 };
            fill = `url(#${id})`;
        } else {
            fill = pick(palette, link.index);
        }
        const args: SankeyLinkRenderEvent = {
            link,
            fill,
            opacity: clampOpacity(linkOpts.opacity, 0.35),
            border: {
                color: linkOpts.border?.color || (borderPalette ? pick(borderPalette, link.index) : theme.linkBorder),
                width: nonNegative(linkOpts.border?.width, 0),
                opacity: clampOpacity(linkOpts.border?.opacity, 0.25),
                dashArray: linkOpts.border?.dashArray ?? ''
            }
        };
        input.linkRender?.(args);
        if (gradient && args.fill !== fill) {gradient = undefined; } // render event replaced the gradient
        link.fill = args.fill;
        link.borderColor = args.border.color ?? '';
        link.gradientId = gradient?.id;
        return {
            link,
            fill: args.fill,
            opacity: clampOpacity(args.opacity, 0.35),
            border: {
                color: args.border.color ?? '',
                width: nonNegative(args.border.width, 0),
                opacity: clampOpacity(args.border.opacity, 0.25),
                dashArray: args.border.dashArray ?? ''
            },
            visible: true,
            gradient
        };
    });

    const labels: SankeyLabelVisual[] = input.labels.map((l: SankeyLabelModel) => {
        const args: SankeyLabelRenderEvent = {
            node: l.node,
            text: l.text,
            color: labelOpts.color || theme.labelFont.color,
            x: l.x,
            y: l.y
        };
        if (labelOpts.visible) {input.labelRender?.(args); }
        return { ...l, text: args.text, x: args.x, y: args.y, color: args.color, visible: labelOpts.visible && !!args.text };
    });

    return { nodes, links, labels, linkLabels: [] };
}
