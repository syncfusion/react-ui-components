import type * as React from 'react';
import { useCallback, useMemo } from 'react';
import type { SankeyActiveItem, SankeyLinkInfo, SankeyNodeInfo } from '../base/interfaces';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey, useSankeyInteraction } from '../layout/SankeyProvider';
import {
    describeLink,
    describeNode,
    isArrowKey,
    keyFrame,
    linkSibling,
    nodeLinks,
    findNodeNeighbor
} from '../utils/accessibility';
import { formatValue, toSafeId } from '../utils/helper';
import { useSankeyItemHandlers } from './sankey-highlight';

/** @private */
type SankeyNavigationItem = SankeyNodeInfo | SankeyLinkInfo | null | undefined;

/**
 * Constructs a unique key for a node used in roving tab index management.
 *
 * @param {SankeyNodeInfo} node - The node.
 * @returns {string} Key string in format 'n:id'.
 *
 * @private
 */
export const nodeKey: (node: SankeyNodeInfo) => string = (node: SankeyNodeInfo) => `n:${node.id}`;

/**
 * Constructs a unique key for a link used in roving tab index management.
 *
 * @param {SankeyLinkInfo} link - The link.
 * @returns {string} Key string in format 'l:id'.
 *
 * @private
 */
export const linkKey: (link: SankeyLinkInfo) => string = (link: SankeyLinkInfo) => `l:${link.id}`;

/**
 * Constructs the DOM element ID for a node, combining prefix and index.
 *
 * @param {string} prefix - The sanitized Sankey diagram ID prefix.
 * @param {SankeyNodeInfo} node - The node.
 * @returns {string} Element ID string.
 *
 * @private
 */
export const nodeElementId: (prefix: string, node: SankeyNodeInfo) => string = (prefix: string, node: SankeyNodeInfo) => `${prefix}_node_${node.index}`;

/**
 * Constructs the DOM element ID for a link, combining prefix and index.
 *
 * @param {string} prefix - The sanitized Sankey diagram ID prefix.
 * @param {SankeyLinkInfo} link - The link.
 * @returns {string} Element ID string.
 *
 * @private
 */
export const linkElementId: (prefix: string, link: SankeyLinkInfo) => string = (prefix: string, link: SankeyLinkInfo) => `${prefix}_link_${link.index}`;

/**
 * Hook providing keyboard accessibility for Sankey series elements.
 *
 * Manages roving tab indices, keyboard navigation, accessibility descriptions,
 * and focus/keyboard highlight state for diagram events.
 *
 * @returns {Object} Configuration and handlers for keyboard interaction.
 * @private
 */
export function useSankeySeriesA11y(): {
    prefix: string;
    focusable: boolean;
    describe: { node: (node: SankeyNodeInfo) => string; link: (link: SankeyLinkInfo) => string };
    tabIndexFor: (key: string) => number | undefined;
    onItemFocus: (item: SankeyActiveItem) => void;
    onKeyDown: (event: React.KeyboardEvent<SVGGElement>) => void;
    nodeRole: string;
    linkRole: string;
} {
    const { root, config, sankeyId, hostRef } = useSankey();
    const { layout, navigationOrder } = useSankeyLayout();
    const { rovingKey, setRovingKey, setFocusedItem, setActiveItem, keyboardNavigationRef, linkGroupRef } =
    useSankeyInteraction();
    const itemHandlers: ReturnType<typeof useSankeyItemHandlers> = useSankeyItemHandlers();
    const idPrefix: string = toSafeId(sankeyId);
    const seriesConfig: import('../base/interfaces').SankeySeriesProps | null = config.series;
    const seriesAccessibility: import('../base/interfaces').SankeySeriesAccessibilityProps | undefined =
        seriesConfig?.accessibility;
    const focusable: boolean = root.accessibility.focusable !== false && seriesAccessibility?.focusable !== false;
    const tabIndexValue: number = root.accessibility.tabIndex ?? 0;

    const formatAccessibleValue: (value: number) => string =
        useCallback((value: number) => formatValue(value, '', root.locale), [root.locale]);

    /**
     * Memoized accessor functions for generating accessible descriptions of nodes and links.
     * Descriptions include position in navigation order and total count.
     */
    const describe: { node: (node: SankeyNodeInfo) => string; link: (link: SankeyLinkInfo) => string; } = useMemo(() => {
        const nodeCount: number = layout?.nodes.length ?? 0;
        const linkCount: number = layout?.links.length ?? 0;
        const navigationPositionByNodeId: Map<string, number> = new Map(
            navigationOrder.map((nodeId: string, position: number) => [nodeId, position + 1])
        );

        return {
            node: (node: SankeyNodeInfo) =>
                describeNode(
                    node,
                    seriesAccessibility?.nodeDescriptionFormat,
                    formatAccessibleValue,
                    navigationPositionByNodeId.get(node.id) ?? node.index + 1,
                    nodeCount
                ),
            link: (link: SankeyLinkInfo) =>
                describeLink(
                    link,
                    seriesAccessibility?.linkDescriptionFormat,
                    formatAccessibleValue,
                    link.index + 1,
                    linkCount
                )
        };
    }, [
        seriesAccessibility?.nodeDescriptionFormat,
        seriesAccessibility?.linkDescriptionFormat,
        formatAccessibleValue,
        layout,
        navigationOrder
    ]);

    /**
     * Checks if a roving key still exists in the current layout.
     * Used to validate that a stored tab stop is still applicable.
     *
     * @param {string | null} navigationKey - The tab-stop key to validate against the active layout.
     * @returns {boolean} True when the key still points to a valid node or link.
     */
    const isNavigationKeyValid: (navigationKey: string | null) => boolean = (navigationKey: string | null) =>
        !!navigationKey &&
    !!layout &&
    (navigationKey.startsWith('n:')
        ? layout.nodes.some((node: SankeyNodeInfo) => `n:${node.id}` === navigationKey)
        : layout.links.some((link: SankeyLinkInfo) => `l:${link.id}` === navigationKey));

    // Determine which element should receive the roving tab stop
    const tabStopKey: string | null = isNavigationKeyValid(rovingKey)
        ? rovingKey
        : navigationOrder.length ? `n:${navigationOrder[0]}` : null;

    /**
     * Computes tabIndex for an element based on whether it should be in the tab order.
     * Only one element (tabStopKey) should have tabIndex 0; all others get -1.
     *
     * @param {string} navigationKey - The element key to evaluate for roving tabindex assignment.
     * @returns {number | undefined} The tabindex value, or undefined when focusable is disabled.
     */
    const tabIndexFor: (navigationKey: string) => number | undefined = (navigationKey: string) =>
        !focusable ? undefined : navigationKey === tabStopKey ? tabIndexValue : -1;

    /**
     * Handles focus changes on diagram items.
     * If focused via pointer (click), updates roving tab stop without keyboard highlight.
     * If focused via keyboard, sets both keyboard highlight and active item.
     *
     * @param {SankeyActiveItem} item - The focused node or link item.
     * @returns {void} Nothing is returned.
     */
    const onItemFocus: (item: SankeyActiveItem) => void = (item: SankeyActiveItem) => {
        if (!keyboardNavigationRef.current) {
            // Focus caused by a click: move the roving tab stop, but no focus ring / keyboard highlight.
            const focusedNode: SankeyNodeInfo | undefined = item.type === 'Node' ? item.node : undefined;
            const focusedLink: SankeyLinkInfo | undefined = item.type === 'Link' ? item.link : undefined;
            setRovingKey(focusedNode ? `n:${focusedNode.id}` : focusedLink ? `l:${focusedLink.id}` : null);
            return;
        }

        setFocusedItem(item);
        setActiveItem(item, 'keyboard');
    };

    /**
     * Focuses a diagram element by its DOM ID, preventing default scroll-to-view behavior.
     *
     * @param {string} elementId - The SVG element ID to focus.
     * @returns {void} Nothing is returned.
     */
    const focusElement: (elementId: string) => void = (elementId: string) => {
        const element: SVGElement | null | undefined = hostRef.current?.querySelector<SVGElement>(`[id="${elementId}"]`);
        element?.focus({ preventScroll: true });
    };

    /**
     * Keyboard event handler for nodes and links.
     * Supports arrow key navigation, Home/End, Enter/Space selection, and Escape to clear.
     *
     * @param {React.KeyboardEvent<SVGGElement>} event - The keyboard event to process.
     * @returns {void} Nothing is returned.
     */
    const onKeyDown: (event: React.KeyboardEvent<SVGGElement>) => void = (event: React.KeyboardEvent<SVGGElement>) => {
        if (!layout || !focusable) {return; }

        const focusedElement: Element = event.target as Element;
        const focusedNodeId: string | null = focusedElement.getAttribute('data-node-id');
        const focusedLinkId: string | null = focusedElement.getAttribute('data-link-id');
        const node: SankeyNodeInfo | undefined = focusedNodeId !== null
            ? layout.nodes.find((layoutNode: SankeyNodeInfo) => layoutNode.id === focusedNodeId)
            : undefined;
        const link: SankeyLinkInfo | undefined = focusedLinkId !== null
            ? layout.links.find((layoutLink: SankeyLinkInfo) => layoutLink.id === focusedLinkId)
            : undefined;

        if (!node && !link) {return; }

        /**
         * Navigates to the next element and focuses it.
         *
         * @param {(SankeyNodeInfo | SankeyLinkInfo | null | undefined)} navigationTarget - The element to focus.
         * @param {boolean} targetIsLink - Whether the target is a link (vs. a node).
         * @returns {void} Nothing is returned.
         */
        const focusNavigationTarget: (navigationTarget: SankeyNavigationItem, targetIsLink: boolean) => void = (
            navigationTarget: SankeyNavigationItem,
            targetIsLink: boolean
        ) => {
            event.preventDefault();
            if (!navigationTarget) {return; }

            if (targetIsLink) {
                focusElement(linkElementId(idPrefix, navigationTarget as SankeyLinkInfo));
                return;
            }

            focusElement(nodeElementId(idPrefix, navigationTarget as SankeyNodeInfo));
        };

        if (isArrowKey(event.key)) {
            const navigationFrame: ReturnType<typeof keyFrame> = keyFrame(layout, event.key);

            if (node) {
                if (event.shiftKey && navigationFrame.along !== 0) {
                    // Shift + arrow along flow: navigate to links
                    const isDownstream: boolean = navigationFrame.along > 0;
                    linkGroupRef.current = { nodeId: node.id, downstream: isDownstream };
                    focusNavigationTarget(nodeLinks(node, isDownstream)[0], true);
                } else {
                    // Arrow across/along: navigate to neighboring node
                    focusNavigationTarget(findNodeNeighbor(layout, node, event.key), false);
                }
            } else if (link) {
                if (navigationFrame.along !== 0) {
                    // Arrow along flow: navigate to source or target node
                    focusNavigationTarget(navigationFrame.along > 0 ? link.target : link.source, false);
                } else {
                    // Arrow across flow: navigate to sibling link
                    focusNavigationTarget(linkSibling(layout, link, linkGroupRef.current, navigationFrame.across), true);
                }
            }

            return;
        }

        switch (event.key) {
        case 'Home':
        case 'End': {
        // Home/End: jump to first or last node
            const boundaryNodeId: string | undefined = event.key === 'Home'
                ? navigationOrder[0]
                : navigationOrder[navigationOrder.length - 1];
            if (boundaryNodeId !== undefined) {
                focusNavigationTarget(
                    layout.nodes.find((layoutNode: SankeyNodeInfo) => layoutNode.id === boundaryNodeId),
                    false
                );
            }
            break;
        }

        case 'Enter':
        case ' ':
        case 'Spacebar': {
        // Enter or Space: select the active item and announce
            event.preventDefault();

            if (node) {
                setActiveItem({ type: 'Node', node }, 'keyboard');
                itemHandlers.onNodeClick(node, event);
            } else if (link) {
                setActiveItem({ type: 'Link', link }, 'keyboard');
                itemHandlers.onLinkClick(link, event);
            }

            break;
        }

        case 'Escape':
        // Escape: clear the highlight
            setActiveItem(null);
            break;
        }
    };

    return {
        prefix: idPrefix,
        focusable,
        describe,
        tabIndexFor,
        onItemFocus,
        onKeyDown,
        nodeRole: seriesAccessibility?.nodeRole || 'img',
        linkRole: seriesAccessibility?.linkRole || 'img'
    };
}
