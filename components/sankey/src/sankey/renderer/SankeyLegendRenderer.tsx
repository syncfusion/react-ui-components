import * as React from 'react';
import { useState } from 'react';
import type { SankeyNodeInfo } from '../base/interfaces';
import { templateStyle, useSankeyLayout } from '../layout/LayoutContext';
import { SvgTemplate } from '../layout/TemplateMeasurer';
import { useSankey, useSankeyInteraction } from '../layout/SankeyProvider';
import {
    nodeHighlightState,
    type SankeyHighlightSets,
    useSankeyHighlightSets,
    useSankeyItemHandlers
} from '../user-interaction/sankey-highlight';
import type { SankeyNodeVisual } from '../utils/color';

/** @private */
interface SankeyLegendShapeProps {
    shape: string;
    x: number;
    y: number;
    size: number;
    fill: string;
    stroke: string;
}

/**
 * Renders a legend shape marker (circle, diamond, or square).
 *
 * @param {Object} props - The component props.
 * @param {string} props.shape - The shape type ('Circle', 'Diamond', or default square).
 * @param {number} props.x - The x-coordinate of the shape.
 * @param {number} props.y - The y-coordinate of the shape.
 * @param {number} props.size - The size of the shape.
 * @param {string} props.fill - The fill color of the shape.
 * @param {string} props.stroke - The stroke color of the shape.
 * @returns {React.ReactElement} The SVG shape element.
 * @private
 */
function Shape({ shape, x, y, size, fill, stroke }: SankeyLegendShapeProps): React.ReactElement {
    const centerX: number = x + size / 2;
    const centerY: number = y + size / 2;
    if (shape === 'Circle') {return <circle cx={centerX} cy={centerY} r={size / 2} fill={fill} stroke={stroke} strokeWidth={0.5} />; }
    if (shape === 'Diamond') {
        const halfSize: number = size / 2;
        return <path d={`M${centerX},${centerY - halfSize} L${centerX + halfSize},${centerY} L${centerX},${centerY + halfSize} L${centerX - halfSize},${centerY} Z`} fill={fill} stroke={stroke} strokeWidth={0.5} />;
    }
    return <rect x={x} y={y} width={size} height={size} fill={fill} stroke={stroke} strokeWidth={0.5} />;
}

/**
 * Renders the legend showing nodes and their associated colors/shapes.
 *
 * Includes interactive features like keyboard navigation, focus management,
 * and highlighting on hover or selection.
 *
 * @param {Object} props - The component props.
 * @param {string} props.idPrefix - The prefix for generating element IDs.
 * @returns {React.ReactElement | null} The legend element or null if no legend is configured.
 * @private
 */
export function SankeyLegendRenderer({ idPrefix }: { idPrefix: string }): React.ReactElement | null {
    const { legend, visuals, layout, options, legendContent } = useSankeyLayout();
    const { config, root, rootRef, sankeyId, theme, hostRef } = useSankey();
    const { setActiveItem, setFocusedItem, keyboardNavigationRef } = useSankeyInteraction();
    const itemHandlers: ReturnType<typeof useSankeyItemHandlers> = useSankeyItemHandlers();
    const highlightSets: SankeyHighlightSets | null = useSankeyHighlightSets();
    const [rovingTabIndex, setRovingTabIndex] = useState(0);
    const [focusedItemIndex, setFocusedItemIndex] = useState<number | null>(null);
    if (!legend || !visuals || !layout) {return null; }
    const legendConfig: typeof config.legend = config.legend;
    const accessibility: NonNullable<typeof legendConfig.accessibility> = legendConfig.accessibility ?? {};
    const focusable: boolean = root.accessibility.focusable !== false && accessibility.focusable !== false;
    const tabIndexValue: number = accessibility.tabIndex ?? root.accessibility.tabIndex ?? 0;
    const itemCount: number = legend.items.length;
    const tabStop: number = Math.min(rovingTabIndex, itemCount - 1);
    const legendItemId: (itemIndex: number) => string = (itemIndex: number) => `${idPrefix}_legend_item_${itemIndex}`;
    const getNodeForLegendItem: (itemIndex: number) => SankeyNodeInfo | null = (itemIndex: number) => {
        const item: (typeof legend.items)[number] | null = legend.items.slice(itemIndex, itemIndex + 1)[0] ?? null;
        return layout.nodes.find((layoutNode: SankeyNodeInfo) => layoutNode.id === item?.node.id) ?? item?.node ?? null;
    };

    const focusLegendItem: (itemIndex: number) => void = (itemIndex: number) => {
        const focusableElement: SVGElement | null | undefined =
            hostRef.current?.querySelector<SVGElement>(`[id="${legendItemId(itemIndex)}"]`);
        focusableElement?.focus({ preventScroll: true });
    };

    const onKeyDown: (event: React.KeyboardEvent<SVGGElement>) => void = (event: React.KeyboardEvent<SVGGElement>) => {
        if (!focusable || focusedItemIndex === null) {return; }
        // Legend keys are handled here so they never reach the series handler.
        event.stopPropagation();
        const isRightToLeft: boolean = !!root.enableRtl;
        let nextFocusedIndex: number | null = null;
        switch (event.key) {
        case 'ArrowUp':
            nextFocusedIndex = focusedItemIndex - 1;
            break;
        case 'ArrowDown':
            nextFocusedIndex = focusedItemIndex + 1;
            break;
        case 'ArrowLeft':
            nextFocusedIndex = isRightToLeft ? focusedItemIndex + 1 : focusedItemIndex - 1;
            break;
        case 'ArrowRight':
            nextFocusedIndex = isRightToLeft ? focusedItemIndex - 1 : focusedItemIndex + 1;
            break;
        case 'Home':
            nextFocusedIndex = 0;
            break;
        case 'End':
            nextFocusedIndex = itemCount - 1;
            break;
        case 'Enter':
        case ' ':
        case 'Spacebar': {
            event.preventDefault();
            const node: SankeyNodeInfo | null = getNodeForLegendItem(focusedItemIndex);
            if (!node) {return; }
            setActiveItem({ type: 'Node', node }, 'keyboard');
            itemHandlers.onNodeClick(node, event);
            rootRef.current.onLegendClick?.({
                id: sankeyId,
                node,
                event
            });
            return;
        }
        case 'Escape':
            setActiveItem(null);
            return;
        default:
            return;
        }
        event.preventDefault();
        if (nextFocusedIndex !== null && nextFocusedIndex >= 0 && nextFocusedIndex < itemCount) {
            focusLegendItem(nextFocusedIndex);
        }
    };
    const nodeFillById: Map<string, string> = new Map(
        visuals.nodes.map((nodeVisual: SankeyNodeVisual) => [nodeVisual.node.id, nodeVisual.fill])
    );
    const { rect: legendBounds, font: legendFont } = legend;

    return (
        <g
            id={`${idPrefix}_legend`}
            transform={`translate(${legendBounds.x},${legendBounds.y})`}
            role={accessibility.role || 'list'}
            aria-label={accessibility.ariaLabel || 'Legend'}
            onKeyDown={onKeyDown}
        >
            {(legendConfig.background || (legendConfig.border?.width ?? 0) > 0) && (
                <rect
                    width={legendBounds.width}
                    height={legendBounds.height}
                    fill={legendConfig.background || 'transparent'}
                    stroke={legendConfig.border?.color || 'transparent'}
                    strokeWidth={legendConfig.border?.width ?? 0}
                    strokeOpacity={legendConfig.border?.opacity ?? 1}
                    strokeDasharray={legendConfig.border?.dashArray || undefined}
                />
            )}
            {legend.items.map((item: (typeof legend.items)[number], index: number) => {
                const node: SankeyNodeInfo = layout.nodes.find(
                    (layoutNode: SankeyNodeInfo) => layoutNode.id === item.node.id
                ) ?? item.node;
                const highlightState: ReturnType<typeof nodeHighlightState> = nodeHighlightState(node, highlightSets);
                const nodeOpacity: number = highlightState === 'inactive' ? options.node.inactiveOpacity : 1;
                const fill: string = nodeFillById.get(node.id) ?? node.fill;
                return (
                    <g
                        key={node.id}
                        transform={`translate(${item.x},${item.y})`}
                        opacity={nodeOpacity}
                        id={legendItemId(index)}
                        role="listitem"
                        aria-label={`${node.label}, legend item`}
                        aria-posinset={index + 1}
                        aria-setsize={itemCount}
                        tabIndex={focusable ? (index === tabStop ? tabIndexValue : -1) : undefined}
                        style={{ cursor: 'pointer', transition: 'opacity 0.2s ease', outline: 'none' }}
                        onClick={(event: React.MouseEvent<SVGGElement>): void => {
                            rootRef.current.onLegendClick?.({
                                id: sankeyId,
                                node,
                                event
                            });
                        }}
                        onFocus={() => {
                            setRovingTabIndex(index);
                            setFocusedItem(null); // the series focus ring moves away with focus
                            if (!keyboardNavigationRef.current) {return; }
                            setFocusedItemIndex(index);
                            setActiveItem({ type: 'Node', node }, 'keyboard', true);
                        }}
                        onBlur={() => setFocusedItemIndex(null)}
                        onPointerDown={() => setFocusedItemIndex(null)}
                        onPointerEnter={() => setActiveItem({ type: 'Node', node }, 'pointer', true)}
                        onPointerLeave={() => setActiveItem(null)}
                    >
                        <rect width={item.width} height={item.height} fill="transparent" />
                        {focusedItemIndex === index && (
                            <rect
                                className="e-sankey-legend-focus"
                                x={-4}
                                y={-4}
                                width={item.width + 10}
                                height={item.height + 4}
                                fill="none"
                                stroke={root.focusOutline.color || theme.focusColor}
                                strokeWidth={root.focusOutline.width}
                                pointerEvents="none"
                            />
                        )}
                        <Shape
                            shape={legendConfig.shape ?? 'Rectangle'}
                            x={item.shapeX}
                            y={(item.height - legend.shapeSize) / 2}
                            size={legend.shapeSize}
                            fill={fill}
                            stroke={fill}
                        />
                        {(() => {
                            const legendItemContent: ReturnType<typeof legendContent> | null =
                                item.templateSize ? legendContent(node, fill) : null;
                            if (legendItemContent && item.templateSize) {
                                const templateX: number = item.anchor === 'end' ? item.textX - item.templateSize.width : item.textX;
                                return (
                                    <SvgTemplate
                                        className="e-sankey-legend-template"
                                        x={templateX}
                                        y={(item.height - item.templateSize.height) / 2}
                                        size={item.templateSize}
                                        content={legendItemContent}
                                        opacity={legend.opacity}
                                        style={templateStyle(legendFont, legend.color)}
                                    />
                                );
                            }
                            return (
                                <text
                                    x={item.textX}
                                    y={item.height / 2}
                                    dominantBaseline="central"
                                    textAnchor={item.anchor}
                                    fill={legend.color}
                                    opacity={legend.opacity}
                                    fontFamily={legendFont.fontFamily}
                                    fontSize={legendFont.fontSize}
                                    fontWeight={legendFont.fontWeight}
                                    fontStyle={legendFont.fontStyle.toLowerCase()}
                                >
                                    {item.text}
                                </text>
                            );
                        })()}
                    </g>
                );
            })}
        </g>
    );
}
