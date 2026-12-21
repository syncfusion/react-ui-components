import * as React from 'react';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey, useSankeyInteraction } from '../layout/SankeyProvider';
import type { SankeyNodeInfo, SankeyLinkInfo } from '../base/interfaces';

/**
 * Renders a visible keyboard focus indicator outline for the focused node or link.
 *
 * Displays a focus outline (rect for nodes, path stroke for links) to indicate
 * which element currently has keyboard focus.
 *
 * @returns {React.ReactElement | null} The focus outline element or null if nothing is focused.
 * @private
 */
export function SankeyFocusRenderer(): React.ReactElement | null {
    const { focusedItem } = useSankeyInteraction();
    const { layout } = useSankeyLayout();
    const { root, theme } = useSankey();
    if (!focusedItem || !layout) {return null; }
    const { color, width, offset } = root.focusOutline;
    const focusStroke: string = color || theme.focusColor;

    if (focusedItem.type === 'Link' && focusedItem.link) {
        const focusedLinkId: string = focusedItem.link.id;
        const focusedLink: SankeyLinkInfo | undefined = layout.links.find(
            (layoutLink: SankeyLinkInfo) => layoutLink.id === focusedLinkId
        );
        if (!focusedLink) {return null; }
        return (
            <path d={focusedLink.path} fill="none" stroke={focusStroke} strokeWidth={width} strokeLinejoin="round" pointerEvents="none" />
        );
    }
    if (!focusedItem.node) {return null; }
    const focusedNodeId: string = focusedItem.node.id;
    const focusedNode: SankeyNodeInfo | undefined = layout.nodes.find(
        (layoutNode: SankeyNodeInfo) => layoutNode.id === focusedNodeId
    );
    if (!focusedNode) {return null; }
    return (
        <rect
            x={focusedNode.x0 - offset}
            y={focusedNode.y0 - offset}
            width={focusedNode.x1 - focusedNode.x0 + offset * 2}
            height={focusedNode.y1 - focusedNode.y0 + offset * 2}
            fill="none"
            stroke={focusStroke}
            strokeWidth={width}
            pointerEvents="none"
        />
    );
}
