import * as React from 'react';
import { templateStyle, useSankeyLayout } from '../layout/LayoutContext';
import { useSankey } from '../layout/SankeyProvider';
import { SvgTemplate } from '../layout/TemplateMeasurer';
import { nodeHighlightState, useSankeyHighlightSets } from '../user-interaction/sankey-highlight';
import { ANIMATION_WINDOWS, windowProgress } from '../utils/animation';
import { templateBox } from '../utils/layout';

/**
 * Renders node labels using either plain text (from format option) or HTML/React templates.
 *
 * Labels are rendered in SVG text elements or foreignObject elements depending on
 * whether templates are configured.
 *
 * @param {Object} props - The component props.
 * @param {number} props.progress - The animation progress (0-1).
 * @returns {React.ReactElement | null} The SVG group containing all labels or null if labels are not visible.
 * @private
 */
export function SankeyLabelRenderer({ progress }: { progress: number }): React.ReactElement | null {
    const { visuals, options, nodeLabelContent } = useSankeyLayout();
    const { theme } = useSankey();
    const highlightSets: import('../user-interaction/sankey-highlight').SankeyHighlightSets | null = useSankeyHighlightSets();
    if (!visuals || !options.label.visible) {return null; }
    const labelProgress: number = windowProgress(progress, ANIMATION_WINDOWS.labels);
    const { labelFont } = options;
    return (
        <g aria-hidden="true" style={{ pointerEvents: 'none' }}>
            {visuals.labels.map((labelVisual: import('../utils/color').SankeyLabelVisual) => {
                if (!labelVisual.visible) {return null; }
                const highlightState: import('../user-interaction/sankey-highlight').SankeyHighlightState =
                    nodeHighlightState(labelVisual.node, highlightSets);
                const highlightOpacity: number = highlightState === 'inactive' ? options.node.inactiveOpacity : 1;
                const opacity: number = options.label.opacity * labelProgress * highlightOpacity;
                if (labelVisual.templateSize) {
                    const content: import('../utils/template').SankeyTemplateContent = nodeLabelContent(labelVisual.node);
                    if (content) {
                        const templatePosition: { x: number; y: number; } = templateBox(
                            labelVisual.x,
                            labelVisual.y,
                            labelVisual.templateSize,
                            labelVisual.anchor,
                            labelVisual.baseline
                        );
                        return (
                            <SvgTemplate
                                key={labelVisual.node.id}
                                x={templatePosition.x}
                                y={templatePosition.y}
                                size={labelVisual.templateSize}
                                content={content}
                                opacity={opacity}
                                style={templateStyle(labelFont, labelVisual.color || options.label.color || theme.labelFont.color)}
                            />
                        );
                    }
                }
                return (
                    <text
                        key={labelVisual.node.id}
                        x={labelVisual.x}
                        y={labelVisual.y}
                        dominantBaseline={labelVisual.baseline}
                        textAnchor={labelVisual.anchor}
                        fill={labelVisual.color}
                        opacity={opacity}
                        fontFamily={labelFont.fontFamily}
                        fontSize={labelFont.fontSize}
                        fontWeight={labelFont.fontWeight}
                        fontStyle={labelFont.fontStyle.toLowerCase()}
                        style={{ transition: 'opacity 0.2s ease' }}
                    >
                        {labelVisual.text}
                        {labelVisual.trimmed && <title>{labelVisual.fullText}</title>}
                    </text>
                );
            })}
        </g>
    );
}
