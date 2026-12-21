import type {
    SankeyEdgeLabelPlacement,
    SankeyLabelPlacement,
    SankeyLayoutModel,
    SankeyLinkInfo,
    SankeyNodeAlignment,
    SankeyNodeInfo,
    SankeyNodeSort,
    SankeyOrientation,
    SankeyRect,
    SankeyVerticalAlignment
} from '../base/interfaces';
import { SankeyInternals } from '../base/default-properties';
import { cloneGraph, type SankeyGraph } from './data';
import { measureText, toPx, trimText, type SankeyFontSpec } from './helper';
import { linkRibbonPath } from './path';

/** @private */
export interface SankeyLayoutOptions {
    nodeWidth: number;
    nodePadding: number;
    alignment: SankeyNodeAlignment;
    verticalAlignment: SankeyVerticalAlignment;
    sort: SankeyNodeSort;
    curvature: number;
    rtl: boolean;
    /** Default `Horizontal`. */
    orientation?: SankeyOrientation;
    /** Space reserved along the flow axis for outside edge labels, in logical (before/after) terms. */
    labelReserve?: { before: number; after: number };
    /** Per-node breadth-axis pixel offsets, applied after layout. */
    nodeOffsets?: Map<string, number>;
    iterations?: number;
}

/** @private */
export interface SankeyLinkGeometry {
    sFlow: number;
    tFlow: number;
    sBreadth: number;
    tBreadth: number;
    mid: { x: number; y: number };
}

/**
 * Resolves the physical flow-axis and breadth-axis
 * coordinates used to render a Sankey link ribbon.
 *
 * For horizontal orientation, the flow coordinates are
 * derived from node x-coordinates. For vertical
 * orientation, the flow coordinates are derived from
 * node y-coordinates.
 *
 * @param {SankeyLinkInfo} link - The link whose geometry
 * is to be resolved.
 * @param {boolean} vertical - Indicates whether the
 * Sankey orientation is vertical.
 * @param {boolean} rtl - Indicates whether right-to-left
 * layout is enabled.
 * @returns {SankeyLinkGeometry} The resolved link
 * geometry and midpoint.
 *
 * @private
 */
export function linkGeometry(link: SankeyLinkInfo, vertical: boolean, rtl: boolean): SankeyLinkGeometry {
    if (!vertical) {
        const sFlow: number = rtl ? link.source.x0 : link.source.x1;
        const tFlow: number = rtl ? link.target.x1 : link.target.x0;
        return {
            sFlow, tFlow, sBreadth: link.y0, tBreadth: link.y1,
            mid: { x: (sFlow + tFlow) / 2, y: (link.y0 + link.y1) / 2 + link.width / 2 }
        };
    }
    const sFlow: number = link.source.y1;
    const tFlow: number = link.target.y0;
    return {
        sFlow, tFlow, sBreadth: link.y0, tBreadth: link.y1,
        mid: { x: (link.y0 + link.y1) / 2 + link.width / 2, y: (sFlow + tFlow) / 2 }
    };
}

/* ------------------------------------------------------------------ */
/* Columns                                                             */
/* ------------------------------------------------------------------ */

/**
 * Arranges nodes into a stable topological order.
 *
 * @param {SankeyNodeInfo[]} nodes - The nodes whose order is to be resolved.
 * @returns {SankeyNodeInfo[]} The topologically sorted nodes.
 *
 * @private
 */
function topologicalOrder(nodes: SankeyNodeInfo[]): SankeyNodeInfo[] {
    const indegree: Map<SankeyNodeInfo, number> = new Map<SankeyNodeInfo, number>();
    for (const node of nodes) {indegree.set(node, node.targetLinks.length); }
    const queue: SankeyNodeInfo[] = nodes.filter((node: SankeyNodeInfo) => node.targetLinks.length === 0);
    const order: SankeyNodeInfo[] = [];
    while (queue.length) {
        const node: SankeyNodeInfo = queue.shift() as SankeyNodeInfo;
        order.push(node);
        for (const link of node.sourceLinks) {
            const remainingIndegree: number = (indegree.get(link.target) as number) - 1;
            indegree.set(link.target, remainingIndegree);
            if (remainingIndegree === 0) {queue.push(link.target); }
        }
    }
    // Graph is acyclic after normalization; guard anyway.
    if (order.length !== nodes.length) {for (const node of nodes) {if (!order.includes(node)) {order.push(node); }}}
    return order;
}

/**
 * Assigns a column index to each Sankey node according
 * to the configured node-alignment mode.
 *
 * @param {SankeyNodeInfo[]} nodes - The nodes whose
 * column positions are to be assigned.
 * @param {SankeyNodeAlignment} alignment - The node
 * alignment mode.
 * @returns {number} The total number of assigned
 * columns.
 *
 * @private
 */
export function assignColumns(nodes: SankeyNodeInfo[], alignment: SankeyNodeAlignment): number {
    if (!nodes.length) {return 0; }
    const order: SankeyNodeInfo[] = topologicalOrder(nodes);
    const depth: Map<SankeyNodeInfo, number> = new Map<SankeyNodeInfo, number>();
    const height: Map<SankeyNodeInfo, number> = new Map<SankeyNodeInfo, number>();
    for (const node of order) {
        const nodeDepth: number = depth.get(node) ?? 0;
        depth.set(node, nodeDepth);
        for (const link of node.sourceLinks) {depth.set(link.target, Math.max(depth.get(link.target) ?? 0, nodeDepth + 1)); }
    }
    for (let index: number = order.length - 1; index >= 0; index--) {
        const node: SankeyNodeInfo | null = order.slice(index, index + 1)[0] ?? null;
        if (!node) {continue; }
        let nodeHeight: number = 0;
        for (const link of node.sourceLinks) {nodeHeight = Math.max(nodeHeight, (height.get(link.target) ?? 0) + 1); }
        height.set(node, nodeHeight);
    }
    let maxDepth: number = 0;
    for (const nodeDepth of depth.values()) {maxDepth = Math.max(maxDepth, nodeDepth); }

    for (const node of nodes) {
        const nodeDepth: number = depth.get(node) ?? 0;
        switch (alignment) {
        case 'Left':
            node.column = nodeDepth;
            break;
        case 'Right':
            node.column = maxDepth - (height.get(node) ?? 0);
            break;
        case 'Center':
            node.column = node.targetLinks.length
                ? nodeDepth
                : node.sourceLinks.length
                    ? Math.min(...node.sourceLinks.map((link: SankeyLinkInfo) => depth.get(link.target) ?? 0)) - 1
                    : 0;
            break;
        default:
            node.column = maxDepth - (height.get(node) ?? 0);
            break;
        }
        node.column = Math.max(0, node.column);
    }
    return Math.max(...nodes.map((node: SankeyNodeInfo) => node.column)) + 1;
}

/**
 * Creates the comparator used to sort nodes within a column.
 *
 * @param {SankeyNodeSort} sort - The node sorting mode.
 * @returns {Function} The comparator for the requested sort mode.
 * @private
 */
function compareForSort(sort: SankeyNodeSort): (a: SankeyNodeInfo, b: SankeyNodeInfo) => number {
    const collator: Intl.Collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    switch (sort) {
    case 'Ascending':
        return (a: SankeyNodeInfo, b: SankeyNodeInfo) => collator.compare(a.label, b.label) || a.index - b.index;
    case 'Descending':
        return (a: SankeyNodeInfo, b: SankeyNodeInfo) => collator.compare(b.label, a.label) || a.index - b.index;
    case 'Data':
    case 'Auto':
    default:
        return (a: SankeyNodeInfo, b: SankeyNodeInfo) => a.firstDataIndex - b.firstDataIndex || a.index - b.index;
    }
}

/**
 * Groups Sankey nodes by their assigned column and sorts
 * the nodes within each column.
 *
 * @param {Array<SankeyNodeInfo>} nodes - The nodes to group.
 * @param {number} columnCount - The number of columns in the layout.
 * @param {SankeyNodeSort} sort - The node sorting mode.
 * @returns {Array<Array<SankeyNodeInfo>>} The grouped and sorted node columns.
 * @private
 */
export function groupColumns(nodes: SankeyNodeInfo[], columnCount: number, sort: SankeyNodeSort): SankeyNodeInfo[][] {
    const columns: SankeyNodeInfo[][] = Array.from({ length: columnCount }, () => []);
    for (const node of nodes) {
        const column: SankeyNodeInfo[] | null = columns.slice(node.column, node.column + 1)[0] ?? null;
        if (column) {column.push(node); }
    }
    const comparator: (a: SankeyNodeInfo, b: SankeyNodeInfo) => number = compareForSort(sort);
    for (const column of columns) {column.sort(comparator); }
    return columns;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

const byY0: (a: SankeyNodeInfo, b: SankeyNodeInfo) => number = (
    a: SankeyNodeInfo,
    b: SankeyNodeInfo
) => a.y0 - b.y0 || a.index - b.index;
const byTargetY: (a: SankeyLinkInfo, b: SankeyLinkInfo) => number = (
    a: SankeyLinkInfo,
    b: SankeyLinkInfo
) => a.target.y0 - b.target.y0 || a.index - b.index;
const bySourceY: (a: SankeyLinkInfo, b: SankeyLinkInfo) => number = (
    a: SankeyLinkInfo,
    b: SankeyLinkInfo
) => a.source.y0 - b.source.y0 || a.index - b.index;

/**
 * Computes the complete Sankey layout for a normalized
 * graph.
 *
 * The calculation assigns node columns, positions nodes,
 * resolves collisions, determines link offsets and
 * widths, applies orientation and RTL transformations,
 * and generates link ribbon paths.
 *
 * @param {SankeyGraph} graph - The normalized Sankey
 * graph containing nodes and links.
 * @param {SankeyRect} plot - The available plot region
 * for the diagram.
 * @param {SankeyLayoutOptions} options - The layout
 * configuration.
 * @returns {SankeyLayoutModel | null} The computed
 * Sankey layout, or `null` when the graph or plot region
 * cannot be laid out.
 *
 * @private
 */
export function computeLayout(graph: SankeyGraph, plot: SankeyRect, options: SankeyLayoutOptions): SankeyLayoutModel | null {
    if (!graph.links.length || plot.width <= 0 || plot.height <= 0) {return null; }

    const vertical: boolean = options.orientation === 'Vertical';
    const orientation: SankeyOrientation = vertical ? 'Vertical' : 'Horizontal';
    // RTL mirrors the flow axis in Horizontal mode and the breadth axis in Vertical mode.
    const flipFlow: boolean = options.rtl && !vertical;

    // Work in logical space: x = flow axis, y = breadth axis.
    const logical: SankeyRect = vertical ? { x: plot.y, y: plot.x, width: plot.height, height: plot.width } : plot;

    const { nodes, links } = cloneGraph(graph);
    const reserve: { before: number; after: number; } = options.labelReserve ?? { before: 0, after: 0 };
    const left: number = flipFlow ? reserve.after : reserve.before;
    const right: number = flipFlow ? reserve.before : reserve.after;
    const rect: SankeyRect = {
        x: logical.x + left,
        y: logical.y,
        width: Math.max(1, logical.width - left - right),
        height: logical.height
    };

    const nodeWidth: number = Math.min(Math.max(1, options.nodeWidth), rect.width);
    const columnCount: number = assignColumns(nodes, options.alignment);
    const columns: SankeyNodeInfo[][] = groupColumns(nodes, columnCount, options.sort);
    const autoSort: boolean = options.sort === 'Auto';
    const y0: number = rect.y;
    const y1: number = rect.y + rect.height;

    // 9. Effective padding: never let padding consume more than half of the breadth.
    const maxCount: number = Math.max(...columns.map((column: SankeyNodeInfo[]) => column.length));
    const py: number = maxCount > 1
        ? Math.min(Math.max(0, options.nodePadding), (rect.height * 0.5) / (maxCount - 1))
        : Math.max(0, options.nodePadding);

    // 10. Global scale – smallest valid column scale.
    let scale: number = Infinity;
    for (const column of columns) {
        const total: number = column.reduce((sum: number, node: SankeyNodeInfo) => sum + node.value, 0);
        if (total > 0) {scale = Math.min(scale, (rect.height - (column.length - 1) * py) / total); }
    }
    if (!Number.isFinite(scale) || scale <= 0) {scale = 0; }

    for (const link of links) {link.width = link.value * scale; }

    // 11. Node rectangles along the flow axis.
    const step: number = columnCount > 1 ? (rect.width - nodeWidth) / (columnCount - 1) : 0;
    for (const node of nodes) {
        node.x0 = columnCount > 1 ? rect.x + node.column * step : rect.x + (rect.width - nodeWidth) / 2;
        node.x1 = node.x0 + nodeWidth;
    }

    const nodeHeight: (node: SankeyNodeInfo) => number = (node: SankeyNodeInfo) => (
        Math.max(node.value * scale, SankeyInternals.minNodeHeight)
    );

    // 12. Initial alignment per column.
    for (const column of columns) {
        let y: number = y0;
        for (const node of column) {
            node.y0 = y;
            node.y1 = y + nodeHeight(node);
            y = node.y1 + py;
        }
        alignColumn(column, rect, options.verticalAlignment);
    }

    // 13–14. Relaxation (crossing reduction) with collision resolution – Auto sort only.
    if (autoSort && columnCount > 1) {
        for (const node of nodes) {
            node.sourceLinks.sort(byTargetY);
            node.targetLinks.sort(bySourceY);
        }
        const iterations: number = options.iterations ?? SankeyInternals.relaxIterations;
        for (let iteration: number = 0; iteration < iterations; ++iteration) {
            const alpha: number = Math.pow(0.99, iteration);
            const beta: number = Math.max(1 - alpha, (iteration + 1) / iterations);
            relaxRightToLeft(columns, alpha, beta, py, y0, y1);
            relaxLeftToRight(columns, alpha, beta, py, y0, y1);
        }
    }

    // Final strict collision passes (push down, correct overflow up, re-run top-down) + alignment.
    for (const column of columns) {
        if (autoSort) {column.sort(byY0); }
        pushDown(column, y0, 0, 1, py);
        pushUp(column, y1, column.length - 1, 1, py);
        pushDown(column, y0, 0, 1, py);
        alignColumn(column, rect, options.verticalAlignment);
        column.forEach((node: SankeyNodeInfo, orderIndex: number) => (node.order = orderIndex));
    }

    // Manual node offsets (breadth axis), kept inside the plot.
    if (options.nodeOffsets?.size) {
        for (const node of nodes) {
            const nodeOffset: number | undefined = options.nodeOffsets.get(node.id);
            if (!nodeOffset || !Number.isFinite(nodeOffset)) {continue; }
            const nodeSpan: number = node.y1 - node.y0;
            node.y0 = Math.min(Math.max(node.y0 + nodeOffset, y0), Math.max(y0, y1 - nodeSpan));
            node.y1 = node.y0 + nodeSpan;
        }
    }

    // 15–17. Link ordering, offsets and widths.
    for (const node of nodes) {
        node.sourceLinks.sort(byTargetY);
        node.targetLinks.sort(bySourceY);
    }
    for (const node of nodes) {
        let sourceY: number = node.y0;
        for (const link of node.sourceLinks) {
            link.y0 = sourceY;
            link.sourceOffset = sourceY - node.y0;
            sourceY += link.value * scale;
        }
        let targetY: number = node.y0;
        for (const link of node.targetLinks) {
            link.y1 = targetY;
            link.targetOffset = targetY - node.y0;
            targetY += link.value * scale;
        }
    }
    for (const link of links) {link.width = Math.max(link.value * scale, SankeyInternals.minLinkWidth); }

    // Logical → physical.
    if (!vertical) {
        if (flipFlow) {
            for (const node of nodes) {
                const x0: number = rect.x + rect.x + rect.width - node.x1;
                node.x1 = x0 + (node.x1 - node.x0);
                node.x0 = x0;
            }
        }
    } else {
        for (const node of nodes) {
            const [fx0, fx1, by0, by1] = [node.x0, node.x1, node.y0, node.y1];
            node.x0 = by0;
            node.x1 = by1;
            node.y0 = fx0;
            node.y1 = fx1;
        }
        if (options.rtl) {
            const mirrorAxis: number = plot.x + plot.x + plot.width;
            for (const node of nodes) {
                const x0: number = mirrorAxis - node.x1;
                node.x1 = x0 + (node.x1 - node.x0);
                node.x0 = x0;
            }
            for (const link of links) {
                link.y0 = mirrorAxis - (link.y0 + link.value * scale);
                link.y1 = mirrorAxis - (link.y1 + link.value * scale);
                link.sourceOffset = link.y0 - link.source.x0;
                link.targetOffset = link.y1 - link.target.x0;
            }
        }
    }

    // 19. Paths.
    for (const link of links) {
        const geometry: SankeyLinkGeometry = linkGeometry(link, vertical, options.rtl);
        link.path = linkRibbonPath(
            geometry.sFlow, geometry.sBreadth, geometry.tFlow, geometry.tBreadth, link.width, options.curvature, vertical
        );
    }

    const bounds: SankeyRect = vertical ? { x: rect.y, y: rect.x, width: rect.height, height: rect.width } : rect;
    return { nodes, links, columns, scale, bounds, orientation, rtl: options.rtl };
}

/**
 * Aligns all nodes in a column to the configured vertical alignment.
 *
 * @param {SankeyNodeInfo[]} column - The nodes to align within the column.
 * @param {SankeyRect} rect - The plot rectangle that defines the available layout space.
 * @param {SankeyVerticalAlignment} align - The vertical alignment mode to apply.
 * @returns {void} Nothing is returned.
 * @private
 */
function alignColumn(column: SankeyNodeInfo[], rect: SankeyRect, align: SankeyVerticalAlignment): void {
    if (!column.length) {return; }
    let min: number = Infinity;
    let max: number = -Infinity;
    for (const node of column) {
        min = Math.min(min, node.y0);
        max = Math.max(max, node.y1);
    }
    const span: number = max - min;
    const target: number = align === 'Top' ? rect.y : align === 'Bottom' ? rect.y + rect.height - span : rect.y + (rect.height - span) / 2;
    const dy: number = target - min;
    if (Math.abs(dy) < 1e-6) {return; }
    for (const node of column) {
        node.y0 += dy;
        node.y1 += dy;
    }
}

/* ---- d3-style relaxation, ported to plain functions ---- */

/**
 * Calculates the top edge of a target node relative to a source node.
 *
 * @param {SankeyNodeInfo} source - The source node whose edges are being laid out.
 * @param {SankeyNodeInfo} target - The target node to position relative to the source.
 * @param {number} py - The node spacing applied between sibling links.
 * @returns {number} The top coordinate for the target node.
 * @private
 */
function targetTop(source: SankeyNodeInfo, target: SankeyNodeInfo, py: number): number {
    let y: number = source.y0 - ((source.sourceLinks.length - 1) * py) / 2;
    for (const link of source.sourceLinks) {
        if (link.target === target) {break; }
        y += link.width + py;
    }
    for (const link of target.targetLinks) {
        if (link.source === source) {break; }
        y -= link.width;
    }
    return y;
}

/**
 * Calculates the top edge of a source node relative to a target node.
 *
 * @param {SankeyNodeInfo} source - The source node being measured.
 * @param {SankeyNodeInfo} target - The target node being used as the reference.
 * @param {number} py - The node spacing applied between sibling links.
 * @returns {number} The top coordinate for the source node.
 * @private
 */
function sourceTop(source: SankeyNodeInfo, target: SankeyNodeInfo, py: number): number {
    let y: number = target.y0 - ((target.targetLinks.length - 1) * py) / 2;
    for (const link of target.targetLinks) {
        if (link.source === source) {break; }
        y += link.width + py;
    }
    for (const link of source.sourceLinks) {
        if (link.target === target) {break; }
        y -= link.width;
    }
    return y;
}

/**
 * Re-sorts the incoming and outgoing links of a node after an offset change.
 *
 * @param {SankeyNodeInfo} node - The node whose neighboring links need reordering.
 * @returns {void} Nothing is returned.
 * @private
 */
function reorderNodeLinks(node: SankeyNodeInfo): void {
    for (const link of node.targetLinks) {link.source.sourceLinks.sort(byTargetY); }
    for (const link of node.sourceLinks) {link.target.targetLinks.sort(bySourceY); }
}

/**
 * Applies the left-to-right relaxation pass across all columns.
 *
 * @param {Array<Array<SankeyNodeInfo>>} columns - The node columns in layout order.
 * @param {number} alpha - The relaxation coefficient for the pass.
 * @param {number} beta - The collision resolution coefficient for the pass.
 * @param {number} py - The global padding between nodes.
 * @param {number} y0 - The top bound for the plot area.
 * @param {number} y1 - The bottom bound for the plot area.
 * @returns {void} Nothing is returned.
 * @private
 */
function relaxLeftToRight(columns: SankeyNodeInfo[][], alpha: number, beta: number, py: number, y0: number, y1: number): void {
    for (let columnIndex: number = 1; columnIndex < columns.length; ++columnIndex) {
        const column: SankeyNodeInfo[] | undefined = columns.slice(columnIndex, columnIndex + 1)[0];
        if (!column) {continue; }
        for (const target of column) {
            let y: number = 0;
            let totalWeight: number = 0;
            for (const link of target.targetLinks) {
                const weight: number = link.value * (target.column - link.source.column);
                y += targetTop(link.source, target, py) * weight;
                totalWeight += weight;
            }
            if (!(totalWeight > 0)) {continue; }
            const dy: number = (y / totalWeight - target.y0) * alpha;
            target.y0 += dy;
            target.y1 += dy;
            reorderNodeLinks(target);
        }
        column.sort(byY0);
        resolveCollisions(column, beta, py, y0, y1);
    }
}

/**
 * Applies the right-to-left relaxation pass across all columns.
 *
 * @param {Array<Array<SankeyNodeInfo>>} columns - The node columns in layout order.
 * @param {number} alpha - The relaxation coefficient for the pass.
 * @param {number} beta - The collision resolution coefficient for the pass.
 * @param {number} py - The global padding between nodes.
 * @param {number} y0 - The top bound for the plot area.
 * @param {number} y1 - The bottom bound for the plot area.
 * @returns {void} Nothing is returned.
 * @private
 */
function relaxRightToLeft(columns: SankeyNodeInfo[][], alpha: number, beta: number, py: number, y0: number, y1: number): void {
    for (let columnIndex: number = columns.length - 2; columnIndex >= 0; --columnIndex) {
        const column: SankeyNodeInfo[] | undefined = columns.slice(columnIndex, columnIndex + 1)[0];
        if (!column) {continue; }
        for (const source of column) {
            let y: number = 0;
            let totalWeight: number = 0;
            for (const link of source.sourceLinks) {
                const weight: number = link.value * (link.target.column - source.column);
                y += sourceTop(source, link.target, py) * weight;
                totalWeight += weight;
            }
            if (!(totalWeight > 0)) {continue; }
            const dy: number = (y / totalWeight - source.y0) * alpha;
            source.y0 += dy;
            source.y1 += dy;
            reorderNodeLinks(source);
        }
        column.sort(byY0);
        resolveCollisions(column, beta, py, y0, y1);
    }
}

/**
 * Resolves collisions among nodes within a single column.
 *
 * @param {SankeyNodeInfo[]} nodes - The nodes to check for overlaps.
 * @param {number} alpha - The relaxation coefficient used to nudge nodes apart.
 * @param {number} py - The desired padding between vertically stacked nodes.
 * @param {number} y0 - The top bound for the column.
 * @param {number} y1 - The bottom bound for the column.
 * @returns {void} Nothing is returned.
 * @private
 */
function resolveCollisions(nodes: SankeyNodeInfo[], alpha: number, py: number, y0: number, y1: number): void {
    if (!nodes.length) {return; }
    const middleIndex: number = nodes.length >> 1;
    const subject: SankeyNodeInfo | null = nodes.slice(middleIndex, middleIndex + 1)[0] ?? null;
    if (!subject) {return; }
    pushUp(nodes, subject.y0 - py, middleIndex - 1, alpha, py);
    pushDown(nodes, subject.y1 + py, middleIndex + 1, alpha, py);
    pushUp(nodes, y1, nodes.length - 1, alpha, py);
    pushDown(nodes, y0, 0, alpha, py);
}

/**
 * Pushes a node column downward until the nodes satisfy the minimum spacing.
 *
 * @param {SankeyNodeInfo[]} nodes - The nodes within the column.
 * @param {number} y - The current vertical target position.
 * @param {number} startIndex - The starting index for the push operation.
 * @param {number} alpha - The relaxation factor for the push.
 * @param {number} py - The minimum spacing between nodes.
 * @returns {void} Nothing is returned.
 * @private
 */
function pushDown(nodes: SankeyNodeInfo[], y: number, startIndex: number, alpha: number, py: number): void {
    let nextY: number = y;
    for (const node of nodes.slice(Math.max(0, startIndex))) {
        const dy: number = (nextY - node.y0) * alpha;
        if (dy > 1e-6) {
            node.y0 += dy;
            node.y1 += dy;
        }
        nextY = node.y1 + py;
    }
}

/**
 * Pushes a node column upward until the nodes satisfy the minimum spacing.
 *
 * @param {SankeyNodeInfo[]} nodes - The nodes within the column.
 * @param {number} y - The current vertical target position.
 * @param {number} startIndex - The ending index for the push operation.
 * @param {number} alpha - The relaxation factor for the push.
 * @param {number} py - The minimum spacing between nodes.
 * @returns {void} Nothing is returned.
 * @private
 */
function pushUp(nodes: SankeyNodeInfo[], y: number, startIndex: number, alpha: number, py: number): void {
    let nextY: number = y;
    for (const node of [...nodes].slice(0, startIndex + 1).reverse()) {
        const dy: number = (node.y1 - nextY) * alpha;
        if (dy > 1e-6) {
            node.y0 -= dy;
            node.y1 -= dy;
        }
        nextY = node.y0 - py;
    }
}

/* ------------------------------------------------------------------ */
/* Labels                                                              */
/* ------------------------------------------------------------------ */

/** @private */
export interface SankeyLabelLayoutOptions {
    placement: SankeyLabelPlacement;
    edgePlacement: SankeyEdgeLabelPlacement;
    edgePlacementSpecified?: boolean;
    rtl: boolean;
    font: SankeyFontSpec;
    orientation?: SankeyOrientation;
    /** Text for a node (format applied). Defaults to the node label. */
    textOf?: (node: SankeyNodeInfo) => string;
    /** Measured size of an HTML/React template for a node, when one is used. */
    templateSizeOf?: (node: SankeyNodeInfo) => { width: number; height: number } | null;
    /** Gap between nodes in a column (used for vertical trimming). */
    nodePadding?: number;
    /** Node thickness along the flow axis (used to reserve space for centered edge labels). */
    nodeWidth?: number;
}

/** @private */
export interface SankeyLabelModel {
    node: SankeyNodeInfo;
    text: string;
    fullText: string;
    trimmed: boolean;
    x: number;
    y: number;
    anchor: 'start' | 'middle' | 'end';
    baseline: 'central' | 'auto' | 'hanging';
    /** Present when a template is rendered instead of text. */
    templateSize?: { width: number; height: number };
}

/** @private */
type Side = 'before' | 'after';

/**
 * Resolves the logical side of a label relative to a node column.
 *
 * @param {number} column - The zero-based node column index.
 * @param {number} columnCount - The total number of columns in the layout.
 * @param {Object} labelOptions - The label placement options.
 * @returns {string} The resolved label side.
 * @private
 */
function logicalSide(column: number, columnCount: number, labelOptions: Pick<SankeyLabelLayoutOptions, 'placement' | 'edgePlacement'>): Side {
    const last: number = columnCount - 1;
    if (column === 0) {return labelOptions.edgePlacement === 'Outside' ? 'before' : 'after'; }
    if (column === last) {return labelOptions.edgePlacement === 'Outside' ? 'after' : 'before'; }
    if (labelOptions.placement === 'Left') {return 'before'; }
    if (labelOptions.placement === 'Right') {return 'after'; }
    return column > last / 2 ? 'before' : 'after';
}

/**
 * Computes the space required before and after the Sankey flow axis for node labels.
 *
 * Outside labels reserve space at the first and last node columns. Centered labels
 * reserve only the portion of the label that extends beyond the plot boundary.
 *
 * The calculated reserve is limited by the configured maximum edge-label ratio.
 *
 * @param {SankeyGraph} graph - The normalized Sankey graph containing the nodes and links.
 * @param {SankeyNodeAlignment} alignment - The node alignment used to determine the first and last columns.
 * @param {SankeyRect} plot - The available plot region.
 * @param {Object} labelOptions - The node-label layout options and visibility state.
 * @returns {{ before: number, after: number }} The space reserved before and after the Sankey flow axis.
 * @private
 */
export function computeLabelReserve(
    graph: SankeyGraph,
    alignment: SankeyNodeAlignment,
    plot: SankeyRect,
    labelOptions: SankeyLabelLayoutOptions & { visible: boolean }
): { before: number; after: number } {
    if (!labelOptions.visible || !graph.nodes.length) {return { before: 0, after: 0 }; }
    const vertical: boolean = labelOptions.orientation === 'Vertical';
    if (labelOptions.placement === 'Center' && !labelOptions.edgePlacementSpecified) {
        return centeredLabelReserve(graph, alignment, plot, labelOptions, vertical);
    }
    if (labelOptions.edgePlacement !== 'Outside') {return { before: 0, after: 0 }; }
    const { nodes } = cloneGraph(graph);
    const count: number = assignColumns(nodes, alignment);
    const flowLength: number = vertical ? plot.height : plot.width;
    const cap: number = flowLength * SankeyInternals.edgeLabelMaxRatio;
    const gap: 6 = SankeyInternals.labelGap;
    const lineHeight: number = toPx(labelOptions.font.fontSize, 12) * 1.3;
    let before: number = 0;
    let after: number = 0;
    for (const node of nodes) {
        const original: SankeyNodeInfo = graph.nodes[node.index] as SankeyNodeInfo;
        const templateSize: { width: number; height: number; } | null = labelOptions.templateSizeOf?.(original) ?? null;
        const extent: number = vertical
            ? (templateSize ? templateSize.height : lineHeight) + gap * 2
            : (templateSize ? templateSize.width : measureText(
                labelOptions.textOf ? labelOptions.textOf(original) : node.label, labelOptions.font
            ).width) + gap * 2;
        if (node.column === 0) {before = Math.max(before, extent); }
        else if (node.column === count - 1) {after = Math.max(after, extent); }
    }
    return { before: Math.min(before, cap), after: Math.min(after, cap) };
}

/**
 * Centered labels sit on the node, so edge-column labels only overhang the plot by
 * half their extent minus half the node thickness. Reserve exactly that overhang.
 *
 * @param {SankeyGraph} graph - The normalized Sankey graph whose labels are being measured.
 * @param {SankeyNodeAlignment} alignment - The node-alignment mode used to determine edge columns.
 * @param {SankeyRect} plot - The drawable plot area for the layout.
 * @param {SankeyLabelLayoutOptions} labelOptions - The label-layout options, including template sizes and font info.
 * @param {boolean} vertical - True when the layout runs in vertical orientation.
 * @returns {{ before: number, after: number }} The reserved overhang on the before and after sides.
 * @private
 */
function centeredLabelReserve(
    graph: SankeyGraph,
    alignment: SankeyNodeAlignment,
    plot: SankeyRect,
    labelOptions: SankeyLabelLayoutOptions,
    vertical: boolean
): { before: number; after: number } {
    const { nodes } = cloneGraph(graph);
    const count: number = assignColumns(nodes, alignment);
    const cap: number = (vertical ? plot.height : plot.width) * SankeyInternals.edgeLabelMaxRatio;
    const half: number = (labelOptions.nodeWidth ?? 0) / 2;
    const lineHeight: number = toPx(labelOptions.font.fontSize, 12) * 1.3;
    let before: number = 0;
    let after: number = 0;
    for (const node of nodes) {
        if (node.column !== 0 && node.column !== count - 1) {continue; }
        const original: SankeyNodeInfo = graph.nodes[node.index] as SankeyNodeInfo;
        const templateSize: { width: number; height: number; } | null = labelOptions.templateSizeOf?.(original) ?? null;
        const extent: number = vertical
            ? templateSize
                ? templateSize.height
                : lineHeight
            : templateSize
                ? templateSize.width
                : measureText(labelOptions.textOf ? labelOptions.textOf(original) : node.label, labelOptions.font).width;
        const overhang: number = Math.max(0, extent / 2 - half + 2);
        if (node.column === 0) {before = Math.max(before, overhang); }
        if (node.column === count - 1) {after = Math.max(after, overhang); }
    }
    return { before: Math.min(before, cap), after: Math.min(after, cap) };
}

/**
 * Computes the position and visual alignment of every
 * Sankey node label.
 *
 * Label placement is resolved using the diagram
 * orientation, RTL state, node column, placement mode,
 * edge-placement mode, and available plot space.
 *
 * Text labels are trimmed when the available space is
 * insufficient. Template labels preserve their measured
 * dimensions and are positioned using the same logical
 * placement rules.
 *
 * @param {SankeyLayoutModel} layout - The computed Sankey layout containing positioned nodes and columns.
 * @param {SankeyRect} plot - The available plot region used to constrain label placement.
 * @param {SankeyLabelLayoutOptions} labelOptions - The node-label placement, formatting, font, orientation, and template measurement options.
 * @returns {Array<SankeyLabelModel>} The positioned node-label models.
 * @private
 */
export function positionLabels(layout: SankeyLayoutModel, plot: SankeyRect, labelOptions: SankeyLabelLayoutOptions): SankeyLabelModel[] {
    const vertical: boolean = layout.orientation === 'Vertical';
    const gap: 6 = SankeyInternals.labelGap;
    const columnCount: number = layout.columns.length;
    const bounds: SankeyRect = layout.bounds;
    const sample: SankeyNodeInfo | undefined = layout.nodes[0];
    const nodeThickness: number = sample ? (vertical ? sample.y1 - sample.y0 : sample.x1 - sample.x0) : 0;
    const flowLength: number = vertical ? bounds.height : bounds.width;
    const step: number = columnCount > 1 ? (flowLength - nodeThickness) / (columnCount - 1) : flowLength;

    return layout.nodes.map((node: SankeyNodeInfo) => {
        const fullText: string = labelOptions.textOf ? labelOptions.textOf(node) : node.label;
        const templateSize: { width: number; height: number; } | null = labelOptions.templateSizeOf?.(node) ?? null;

        const isEdge: boolean = node.column === 0 || node.column === columnCount - 1;
        if (labelOptions.placement === 'Center' && (!labelOptions.edgePlacementSpecified || !isEdge)) {
            // Center placement: intermediate labels sit on the node itself in both orientations.
            const cx: number = (node.x0 + node.x1) / 2;
            const cy: number = (node.y0 + node.y1) / 2;
            let available: number;
            if (vertical) {
                available = node.x1 - node.x0 + (labelOptions.nodePadding ?? 0) - 2;
            } else {
                const toEdge: number = 2 * Math.min(cx - plot.x, plot.x + plot.width - cx);
                available = columnCount > 1 ? Math.min(step - gap, toEdge) : toEdge;
            }
            const text: string = templateSize ? fullText : trimText(fullText, Math.max(0, available), labelOptions.font);
            return {
                node,
                text,
                fullText,
                trimmed: !templateSize && text !== fullText,
                x: cx,
                y: cy,
                anchor: 'middle',
                baseline: 'central',
                templateSize: templateSize ?? undefined
            };
        }

        const side: Side = logicalSide(node.column, columnCount, labelOptions);

        if (vertical) {
            // Flow runs top → bottom: "before" is above the node, "after" below. Text is centered on the node.
            const above: boolean = side === 'before';
            const available: number = Math.max(0, node.x1 - node.x0 + (labelOptions.nodePadding ?? 0) - 2);
            const text: string = templateSize ? fullText : trimText(fullText, available, labelOptions.font);
            return {
                node,
                text,
                fullText,
                trimmed: !templateSize && text !== fullText,
                x: (node.x0 + node.x1) / 2,
                y: above ? node.y0 - gap : node.y1 + gap,
                anchor: 'middle',
                baseline: above ? 'auto' : 'hanging',
                templateSize: templateSize ?? undefined
            };
        }

        const visualRight: boolean = labelOptions.rtl ? side === 'before' : side === 'after';
        const outward: boolean = (node.column === 0 && side === 'before') || (node.column === columnCount - 1 && side === 'after');
        // When the neighboring column's labels face this one, the gap is shared.
        const neighbour: number = side === 'after' ? node.column + 1 : node.column - 1;
        const facing: boolean = neighbour >= 0 && neighbour < columnCount && logicalSide(neighbour, columnCount, labelOptions) !== side;
        const gapWidth: number = facing ? (step - nodeThickness) / 2 - gap * 1.5 : step - nodeThickness - gap * 2;
        const plotLeft: number = plot.x;
        const plotRight: number = plot.x + plot.width;
        let available: number = visualRight ? plotRight - node.x1 - gap : node.x0 - gap - plotLeft;
        if (!outward && columnCount > 1) {available = Math.min(available, gapWidth); }
        const text: string = templateSize ? fullText : trimText(fullText, Math.max(0, available), labelOptions.font);
        return {
            node,
            text,
            fullText,
            trimmed: !templateSize && text !== fullText,
            x: visualRight ? node.x1 + gap : node.x0 - gap,
            y: (node.y0 + node.y1) / 2,
            anchor: visualRight ? 'start' : 'end',
            baseline: 'central',
            templateSize: templateSize ?? undefined
        };
    });
}

/**
 * Resolves the top-left coordinate of a label-template box from its anchor point and baseline.
 *
 * @param {number} x - The horizontal anchor coordinate.
 * @param {number} y - The vertical anchor coordinate.
 * @param {Object} size - The measured template dimensions.
 * @param {number} size.width - The measured template width.
 * @param {number} size.height - The measured template height.
 * @param {'start'|'middle'|'end'} anchor - The horizontal text-anchor mode.
 * @param {'central'|'auto'|'hanging'} baseline - The vertical baseline mode.
 * @returns {Object} The top-left coordinate of the template box.
 * @private
 */
export function templateBox(
    x: number,
    y: number,
    size: { width: number; height: number },
    anchor: 'start' | 'middle' | 'end',
    baseline: 'central' | 'auto' | 'hanging'
): { x: number; y: number } {
    const bx: number = anchor === 'start' ? x : anchor === 'end' ? x - size.width : x - size.width / 2;
    const by: number = baseline === 'central' ? y - size.height / 2 : baseline === 'auto' ? y - size.height : y;
    return { x: bx, y: by };
}
