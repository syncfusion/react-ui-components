import type * as React from 'react';
import { useMemo } from 'react';
import type {
    SankeyActiveItem,
    SankeyLayoutModel,
    SankeyLinkInfo,
    SankeyNodeInfo,
    SankeyNodePointerEventArgs,
    SankeyLinkPointerEventArgs
} from '../base/interfaces';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey, useSankeyInteraction } from '../layout/SankeyProvider';

/**
 * Defines the visual state of a Sankey node or link
 * during pointer or keyboard interaction.
 *
 * @private
 */
export type SankeyHighlightState = 'normal' | 'highlight' | 'inactive';

/**
 * Defines the node and link identifiers associated with
 * the currently active Sankey item.
 *
 * For an active node, the sets contain the node, its
 * directly connected nodes, and its incident links. For
 * an active link, the sets contain the link and its
 * source and target nodes.
 *
 * @private
 */
export interface SankeyHighlightSets {
    /** Set of node IDs in the active item's immediate neighborhood. */
    nodes: Set<string>;
    /** Set of link IDs incident to the active node or matching the active link. */
    links: Set<string>;
}

/** @private */
interface SankeyItemHandlers {
    onNodeEnter: (node: SankeyNodeInfo, event: React.PointerEvent) => void;
    onLinkEnter: (link: SankeyLinkInfo, event: React.PointerEvent) => void;
    onNodeLeave: (node: SankeyNodeInfo, event: React.PointerEvent) => void;
    onLinkLeave: (link: SankeyLinkInfo, event: React.PointerEvent) => void;
    onNodeClick: (node: SankeyNodeInfo, event: React.MouseEvent | React.KeyboardEvent) => void | undefined;
    onLinkClick: (link: SankeyLinkInfo, event: React.MouseEvent | React.KeyboardEvent) => void | undefined;
}

/**
 * Resolves the nodes and links associated with the
 * active Sankey item.
 *
 * When a node is active, the result includes its directly
 * connected nodes and incident links. When a link is
 * active, the result includes the link and its source and
 * target nodes.
 *
 * Identifiers are stored instead of model references so
 * that the result remains valid after layout
 * recalculation.
 *
 * @param {SankeyActiveItem | null} active - The active
 * node or link, or `null` when no item is active.
 * @param {SankeyLayoutModel | null} layout - The current
 * Sankey layout.
 * @returns {SankeyHighlightSets | null} The associated
 * node and link identifiers, or `null` when the active
 * item or layout is unavailable.
 *
 * @private
 */
export function getHighlightSets(
    active: SankeyActiveItem | null,
    layout: SankeyLayoutModel | null
): SankeyHighlightSets | null {
    if (!active || !layout) {return null; }

    const highlightedNodeIds: Set<string> = new Set<string>();
    const highlightedLinkIds: Set<string> = new Set<string>();

    if (active.type === 'Node' && active.node) {
        const activeNodeId: string = active.node.id;
        const activeNode: SankeyNodeInfo | undefined = layout.nodes.find(
            (layoutNode: SankeyNodeInfo) => layoutNode.id === activeNodeId
        );
        if (!activeNode) {return null; }

        highlightedNodeIds.add(activeNode.id);
        for (const outgoingLink of activeNode.sourceLinks) {
            highlightedLinkIds.add(outgoingLink.id);
            highlightedNodeIds.add(outgoingLink.target.id);
        }
        for (const incomingLink of activeNode.targetLinks) {
            highlightedLinkIds.add(incomingLink.id);
            highlightedNodeIds.add(incomingLink.source.id);
        }
    } else if (active.type === 'Link' && active.link) {
        const activeLinkId: string = active.link.id;
        const activeLink: SankeyLinkInfo | undefined = layout.links.find(
            (layoutLink: SankeyLinkInfo) => layoutLink.id === activeLinkId
        );
        if (!activeLink) {return null; }

        highlightedLinkIds.add(activeLink.id);
        highlightedNodeIds.add(activeLink.source.id);
        highlightedNodeIds.add(activeLink.target.id);
    }

    return { nodes: highlightedNodeIds, links: highlightedLinkIds };
}

/**
 * Resolves the visual highlight state of a Sankey node.
 *
 * @param {SankeyNodeInfo} node - The node to evaluate.
 * @param {SankeyHighlightSets | null} sets - The active
 * highlight sets, or `null` when no item is active.
 * @returns {SankeyHighlightState} `normal` when no item
 * is active, `highlight` when the node belongs to the
 * active sets, or `inactive` otherwise.
 *
 * @private
 */
export function nodeHighlightState(
    node: SankeyNodeInfo,
    sets: SankeyHighlightSets | null
): SankeyHighlightState {
    if (!sets) {return 'normal'; }
    return sets.nodes.has(node.id) ? 'highlight' : 'inactive';
}

/**
 * Resolves the visual highlight state of a Sankey link.
 *
 * @param {SankeyLinkInfo} link - The link to evaluate.
 * @param {SankeyHighlightSets | null} sets - The active
 * highlight sets, or `null` when no item is active.
 * @returns {SankeyHighlightState} `normal` when no item
 * is active, `highlight` when the link belongs to the
 * active sets, or `inactive` otherwise.
 *
 * @private
 */
export function linkHighlightState(
    link: SankeyLinkInfo,
    sets: SankeyHighlightSets | null
): SankeyHighlightState {
    if (!sets) {return 'normal'; }
    return sets.links.has(link.id) ? 'highlight' : 'inactive';
}

/**
 * Returns memoized highlight sets for the currently
 * active Sankey item.
 *
 * @returns {SankeyHighlightSets | null} The active
 * highlight sets, or `null` when no item is active.
 *
 * @private
 */
export function useSankeyHighlightSets(): SankeyHighlightSets | null {
    const { activeItem } = useSankeyInteraction();
    const { layout } = useSankeyLayout();

    return useMemo(() => getHighlightSets(activeItem, layout), [activeItem, layout]);
}

/**
 * Creates the shared activation handlers used by Sankey
 * nodes, links, and legend items.
 *
 * The handlers update the active item, clear interaction
 * state on pointer leave, and invoke the public node and
 * link click callbacks.
 *
 * When a tooltip is visible and pointer events occur over overlapping items,
 * the active item is preserved to prevent highlight flicker caused by
 * pointer events bubbling from the tooltip area.
 *
 * @returns {object} The node-enter, link-enter,
 * pointer-leave, node-click, and link-click handlers.
 *
 * @private
 */
export function useSankeyItemHandlers(): SankeyItemHandlers {
    const { rootRef, sankeyId } = useSankey();
    const { activeItem, activeSource, setActiveItem } = useSankeyInteraction();

    return useMemo(
        () => ({
            onNodeEnter: (node: SankeyNodeInfo, event: React.PointerEvent): void => {
                setActiveItem({ type: 'Node', node }, 'pointer');
                const args: SankeyNodePointerEventArgs = { id: sankeyId, node, event };
                rootRef.current.nodeEnter?.(args);
            },
            onLinkEnter: (link: SankeyLinkInfo, event: React.PointerEvent): void => {
                setActiveItem({ type: 'Link', link }, 'pointer');
                const args: SankeyLinkPointerEventArgs = {
                    id: sankeyId,
                    link,
                    originalData: link.originalData,
                    event
                };
                rootRef.current.linkEnter?.(args);
            },
            onNodeLeave: (node: SankeyNodeInfo, event: React.PointerEvent): void => {
                if (
                    activeSource === 'pointer' &&
                    activeItem?.type === 'Node' &&
                    activeItem.node?.id === node.id
                ) {
                    setActiveItem(null);
                }
                const args: SankeyNodePointerEventArgs = { id: sankeyId, node, event };
                rootRef.current.nodeLeave?.(args);
            },
            onLinkLeave: (link: SankeyLinkInfo, event: React.PointerEvent): void => {
                if (
                    activeSource === 'pointer' &&
                    activeItem?.type === 'Link' &&
                    activeItem.link?.id === link.id
                ) {
                    setActiveItem(null);
                }
                const args: SankeyLinkPointerEventArgs = {
                    id: sankeyId,
                    link,
                    originalData: link.originalData,
                    event
                };
                rootRef.current.linkLeave?.(args);
            },
            onNodeClick: (node: SankeyNodeInfo, event: React.MouseEvent | React.KeyboardEvent) =>
                rootRef.current.onNodeClick?.({ id: sankeyId, node, event }),
            onLinkClick: (link: SankeyLinkInfo, event: React.MouseEvent | React.KeyboardEvent) =>
                rootRef.current.onLinkClick?.({
                    id: sankeyId,
                    link,
                    originalData: link.originalData,
                    event
                })
        }),
        [activeItem, activeSource, setActiveItem, rootRef, sankeyId]
    );
}
