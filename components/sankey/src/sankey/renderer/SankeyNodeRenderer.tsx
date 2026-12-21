import * as React from 'react';
import type { ResolvedSeriesOptions } from '../layout/LayoutContext';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey } from '../layout/SankeyProvider';
import type { SankeyOrientation } from '../base/interfaces';
import type { SankeyNodeVisual, SankeyVisuals } from '../utils/color';
import { nodeHighlightState, useSankeyHighlightSets, useSankeyItemHandlers } from '../user-interaction/sankey-highlight';
import { nodeElementId, nodeKey, useSankeySeriesA11y } from '../user-interaction/sankey-keyboard';
import { ANIMATION_WINDOWS, windowProgress } from '../utils/animation';

/**
 * Generates a default accessible name for a node.
 *
 * @param {string} label - The node label.
 * @param {string} value - The formatted node value.
 * @param {string} incoming - The formatted incoming links value.
 * @param {string} outgoing - The formatted outgoing links value.
 * @returns {string} The description string for screen readers.
 * @private
 */
export function nodeDescription(label: string, value: string, incoming: string, outgoing: string): string {
    return `${label}, total ${value}, incoming ${incoming}, outgoing ${outgoing}`;
}

/**
 * Renders all nodes in the Sankey diagram with animation support.
 *
 * @param {Object} props - The component props.
 * @param {number} props.progress - The animation progress (0-1).
 * @param {string} props.idPrefix - The prefix for generating element IDs.
 * @returns {React.ReactElement | null} The SVG group containing all nodes or null if no visuals.
 * @private
 */
export function SankeyNodeRenderer({ progress, idPrefix }: { progress: number; idPrefix: string }): React.ReactElement | null {
    const { visuals, options, orientation }: {
        visuals: SankeyVisuals | null;
        options: ResolvedSeriesOptions;
        orientation: SankeyOrientation;
    } = useSankeyLayout();
    const isVertical: boolean = orientation === 'Vertical';
    useSankey();
    const accessibility: ReturnType<typeof useSankeySeriesA11y> = useSankeySeriesA11y();
    const highlightSets: ReturnType<typeof useSankeyHighlightSets> = useSankeyHighlightSets();
    const itemHandlers: ReturnType<typeof useSankeyItemHandlers> = useSankeyItemHandlers();
    if (!visuals) {return null; }
    const nodeAnimationProgress: number = windowProgress(progress, ANIMATION_WINDOWS.nodes);

    return (
        <g role="group" aria-label="Nodes">
            {visuals.nodes.map((nodeVisual: SankeyNodeVisual): React.ReactNode => {
                if (!nodeVisual.visible) {return null; }
                const { node } = nodeVisual;
                const highlightState: 'normal' | 'highlight' | 'inactive' = nodeHighlightState(node, highlightSets);
                const opacity: number =
          highlightState === 'highlight' ? options.node.highlightOpacity : highlightState === 'inactive' ? options.node.inactiveOpacity : nodeVisual.opacity;
                // Nodes grow from their centre along the value (breadth) axis.
                const fullWidth: number = node.x1 - node.x0;
                const fullHeight: number = node.y1 - node.y0;
                const animatedWidth: number = isVertical ? fullWidth * nodeAnimationProgress : fullWidth;
                const animatedHeight: number = isVertical ? fullHeight : fullHeight * nodeAnimationProgress;
                const centerX: number = (node.x0 + node.x1) / 2;
                const centerY: number = (node.y0 + node.y1) / 2;
                return (
                    <rect
                        key={node.id}
                        id={nodeElementId(idPrefix, node)}
                        data-node-id={node.id}
                        x={centerX - animatedWidth / 2}
                        y={centerY - animatedHeight / 2}
                        width={Math.max(0, animatedWidth)}
                        height={Math.max(0, animatedHeight)}
                        fill={nodeVisual.fill}
                        stroke={nodeVisual.border.width > 0 ? nodeVisual.border.color : 'none'}
                        strokeWidth={nodeVisual.border.width}
                        strokeOpacity={nodeVisual.border.opacity}
                        strokeDasharray={nodeVisual.border.dashArray || undefined}
                        opacity={opacity}
                        style={{ transition: 'opacity 0.2s ease', cursor: 'pointer', outline: 'none' }}
                        role={accessibility.nodeRole}
                        aria-roledescription="node"
                        aria-label={accessibility.describe.node(node)}
                        tabIndex={accessibility.tabIndexFor(nodeKey(node))}
                        onFocus={(): void => accessibility.onItemFocus({ type: 'Node', node })}
                        onPointerEnter={(event: React.PointerEvent<SVGRectElement>): void => {
                            event.stopPropagation();
                            itemHandlers.onNodeEnter(node, event);
                        }}
                        onPointerLeave={(event: React.PointerEvent<SVGRectElement>): void => itemHandlers.onNodeLeave(node, event)}
                        onClick={(event: React.MouseEvent<SVGRectElement>): void => itemHandlers.onNodeClick(node, event)}
                    />
                );
            })}
        </g>
    );
}
