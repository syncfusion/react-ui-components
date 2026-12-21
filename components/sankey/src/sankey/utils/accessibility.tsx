import type { SankeyLayoutModel, SankeyLinkInfo, SankeyNodeInfo } from '../base/interfaces';
import { applyTokens } from './helper';
import { linkTokens, nodeTokens } from './template';

/** @private */
export const DEFAULT_NODE_DESCRIPTION: string =
  '${node.label}, total ${node.value}, incoming ${node.incomingValue}, outgoing ${node.outgoingValue}';

/** @private */
export const DEFAULT_LINK_DESCRIPTION: string = '${link.source.label} to ${link.target.label}, value: ${link.value}';

/** @private */
export const KEYBOARD_INSTRUCTIONS: string =
  'Use the arrow keys to move between nodes. Hold Shift with an arrow key along the flow to move to the links of a node; ' +
  'on a link, arrow keys along the flow move to its source or target node and across the flow to neighboring links. ' +
  'Home and End jump to the first and last node. Press Enter or Space to select, and Escape to clear the highlight. ' +
  'Press Alt+J to focus the entire Sankey container.';

/**
 * Generates an accessible name/description for a node.
 *
 * Uses the supplied format template or DEFAULT_NODE_DESCRIPTION, substituting node values.
 * The description includes position in the navigation order and total node count.
 *
 * @param {SankeyNodeInfo} node - The node to describe.
 * @param {string|undefined} format - Custom description template, or undefined for the default.
 * @param {Function} fmt - Function to format numeric values.
 * @param {number} index - Position of this node in the navigation order (1-based).
 * @param {number} count - Total number of nodes in the diagram.
 * @returns {string} Accessible description string.
 * @private
 */
export function describeNode(
    node: SankeyNodeInfo,
    format: string | undefined,
    fmt: (value: number) => string,
    index: number,
    count: number
): string {
    return applyTokens(format || DEFAULT_NODE_DESCRIPTION, {
        ...nodeTokens(node, fmt),
        index: String(index),
        count: String(count)
    });
}

/**
 * Generates an accessible name/description for a link.
 *
 * Uses the supplied format template or DEFAULT_LINK_DESCRIPTION, substituting link and node values.
 * The description includes position in the navigation order and total link count.
 *
 * @param {SankeyLinkInfo} link - The link to describe.
 * @param {string|undefined} format - Custom description template, or undefined for the default.
 * @param {Function} fmt - Function to format numeric values.
 * @param {number} index - Position of this link in the navigation order (1-based).
 * @param {number} count - Total number of links in the diagram.
 * @returns {string} Accessible description string.
 * @private
 */
export function describeLink(
    link: SankeyLinkInfo,
    format: string | undefined,
    fmt: (value: number) => string,
    index: number,
    count: number
): string {
    return applyTokens(format || DEFAULT_LINK_DESCRIPTION, {
        ...linkTokens(link, fmt),
        index: String(index),
        count: String(count)
    });
}

/* ===================================================================== */
/* Spatial keyboard navigation (orientation- and RTL-aware)              */
/* ===================================================================== */

/**
 * Arrow key type for keyboard navigation.
 *
 * @private
 */
export type SankeyArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

/** Direction vectors for arrow keys in screen space. */
const VECTORS: Record<SankeyArrowKey, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0]
};

/**
 * Returns the screen-space vector for an arrow key.
 *
 * @param {SankeyArrowKey} key - The arrow key to convert.
 * @returns {Array<number>} [dx, dy] movement vector for the key.
 * @private
 */
function directionVector(key: SankeyArrowKey): [number, number] {
    switch (key) {
    case 'ArrowUp':
        return VECTORS.ArrowUp;
    case 'ArrowDown':
        return VECTORS.ArrowDown;
    case 'ArrowLeft':
        return VECTORS.ArrowLeft;
    case 'ArrowRight':
        return VECTORS.ArrowRight;
    default:
        return [0, 0];
    }
}

/**
 * Type guard to check if a key is an arrow key.
 *
 * @param {string} key - The key to check.
 * @returns {boolean} True if key is one of the four arrow keys.
 * @private
 */
export function isArrowKey(key: string): key is SankeyArrowKey {
    return key in VECTORS;
}

/**
 * Represents the interpretation of an arrow key relative to the diagram's flow and breadth axes.
 * Accounts for diagram orientation (Horizontal/Vertical) and RTL.
 *
 * @private
 */
interface Frame {
    /** True if the diagram uses vertical orientation (flow along Y axis). */
    vertical: boolean;
    /**
     * Component of arrow key direction along the flow axis.
     * +1 indicates movement downstream, -1 upstream, 0 indicates movement is across the flow.
     */
    along: number;
    /**
     * Component of arrow key direction along the breadth axis (perpendicular to flow).
     * +1/-1 indicate movement right/down or left/up (depending on orientation), 0 when movement is along the flow.
     */
    across: number;
}

/**
 * Interprets an arrow key as movement relative to the diagram's flow and breadth axes.
 *
 * Handles diagram orientation and RTL mode so navigation keys have consistent meaning
 * regardless of layout direction.
 *
 * @param {SankeyLayoutModel} layout - The diagram layout containing orientation and RTL flags.
 * @param {SankeyArrowKey} key - The arrow key to interpret.
 * @returns {Object} Frame describing movement components.
 * @private
 */
export function keyFrame(layout: SankeyLayoutModel, key: SankeyArrowKey): Frame {
    const vertical: boolean = layout.orientation === 'Vertical';
    const flow: [number, number] = vertical ? [0, 1] : [layout.rtl ? -1 : 1, 0];
    const [dx, dy] = directionVector(key);
    const along: number = dx * flow[0] + dy * flow[1];
    const across: number = along !== 0 ? 0 : vertical ? dx : dy;
    return { vertical, along, across };
}

/**
 * Calculates the center point of a node.
 *
 * @param {SankeyNodeInfo} node - The node.
 * @returns {{ x: number, y: number }} Object with x and y coordinates of the center.
 * @private
 */
const centre: (node: SankeyNodeInfo) => { x: number; y: number } = (node: SankeyNodeInfo) => ({
    x: (node.x0 + node.x1) / 2,
    y: (node.y0 + node.y1) / 2
});

/**
 * Finds the neighboring node reachable from the given node via an arrow key.
 *
 * Navigation along the flow axis moves to the next column, selecting the node
 * closest to the current position on the breadth axis. Navigation across the
 * breadth axis moves up or down within the same column.
 *
 * @param {SankeyLayoutModel} layout - The diagram layout.
 * @param {SankeyNodeInfo} node - The starting node.
 * @param {SankeyArrowKey} key - The arrow key indicating direction.
 * @returns {Object|null} The neighbor node, or null if at the edge.
 * @private
 */
export function findNodeNeighbor(
    layout: SankeyLayoutModel,
    node: SankeyNodeInfo,
    key: SankeyArrowKey
): SankeyNodeInfo | null {
    const frame: Frame = keyFrame(layout, key);
    const cross: (node: SankeyNodeInfo) => number = (node: SankeyNodeInfo) => (frame.vertical ? centre(node).x : centre(node).y);

    if (frame.along !== 0) {
    // Navigation along the flow axis: move to the next column
        const maxColumn: number = layout.columns.length - 1;
        for (
            let columnIndex: number = node.column + frame.along;
            columnIndex >= 0 && columnIndex <= maxColumn;
            columnIndex += frame.along
        ) {
            const candidates: SankeyNodeInfo[] = layout.nodes.filter((node: SankeyNodeInfo) => node.column === columnIndex);
            if (!candidates.length) {continue; }

            const target: number = cross(node);
            return candidates.reduce((best: SankeyNodeInfo, node: SankeyNodeInfo) =>
                Math.abs(cross(node) - target) < Math.abs(cross(best) - target) ? node : best
            );
        }

        return null;
    }

    // Navigation across the flow axis: move within the same column
    const column: SankeyNodeInfo[] = layout.nodes
        .filter((candidate: SankeyNodeInfo) => candidate.column === node.column)
        .sort((a: SankeyNodeInfo, b: SankeyNodeInfo) => cross(a) - cross(b));
    const currentIndex: number = column.findIndex((candidate: SankeyNodeInfo) => candidate.id === node.id);
    return column[currentIndex + frame.across] ?? null;
}

/**
 * Gets the links emanating from or arriving at a node, in visual order.
 *
 * @param {SankeyNodeInfo} node - The node.
 * @param {boolean} downstream - If true, returns outgoing links (sourceLinks); if false, incoming links (targetLinks).
 * @returns {SankeyLinkInfo[]} Array of links in visual order (sorted by breadth-axis position).
 *
 * @private
 */
export function nodeLinks(node: SankeyNodeInfo, downstream: boolean): SankeyLinkInfo[] {
    return downstream
        ? [...node.sourceLinks].sort((a: SankeyLinkInfo, b: SankeyLinkInfo) => a.y0 - b.y0)
        : [...node.targetLinks].sort((a: SankeyLinkInfo, b: SankeyLinkInfo) => a.y1 - b.y1);
}

/**
 * Describes a group of links (all emanating from or arriving at a specific node).
 * Used to navigate among sibling links when moving across the flow axis.
 *
 * @private
 */
export interface SankeyLinkGroup {
    /** ID of the node that owns the link group. */
    nodeId: string;
    /** True if the group contains outgoing (downstream) links; false for incoming. */
    downstream: boolean;
}

/**
 * Finds a sibling link within a link group, moving across the flow axis.
 *
 * When navigating with the breadth-axis arrow keys while on a link, this function
 * finds the next or previous link in the same group (e.g., other flows from the
 * same source node).
 *
 * @param {SankeyLayoutModel} layout - The diagram layout.
 * @param {SankeyLinkInfo} link - The current link.
 * @param {SankeyLinkGroup | null} group - The link group context (which node owns the links), or null to infer from the link.
 * @param {number} across - Direction multiplier: +1 for next, -1 for previous, 0 for no movement.
 * @returns {SankeyLinkInfo | null} The sibling link, or null if at the edge of the group.
 *
 * @private
 */
export function linkSibling(
    layout: SankeyLayoutModel,
    link: SankeyLinkInfo,
    group: SankeyLinkGroup | null,
    across: number
): SankeyLinkInfo | null {
    const groupState: SankeyLinkGroup = group ?? { nodeId: link.source.id, downstream: true };
    const owner: SankeyNodeInfo | undefined = layout.nodes.find((node: SankeyNodeInfo) => node.id === groupState.nodeId);
    if (!owner) {return null; }

    const list: SankeyLinkInfo[] = nodeLinks(owner, groupState.downstream);
    const currentIndex: number = list.findIndex((siblingLink: SankeyLinkInfo) => siblingLink.id === link.id);
    return currentIndex === -1 ? null : list[currentIndex + across] ?? null;
}
