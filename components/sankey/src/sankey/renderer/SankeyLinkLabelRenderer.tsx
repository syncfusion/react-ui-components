import * as React from 'react';
import { templateStyle, useSankeyLayout } from '../layout/LayoutContext';
import { useSankey } from '../layout/SankeyProvider';
import { SvgTemplate } from '../layout/TemplateMeasurer';
import { linkHighlightState, useSankeyHighlightSets } from '../user-interaction/sankey-highlight';
import { ANIMATION_WINDOWS, windowProgress } from '../utils/animation';
import type { SankeyLinkLabelVisual } from '../utils/color';
import { templateBox } from '../utils/layout';
import type { SankeyTemplateContent } from '../utils/template';

/**
 * Renders labels centered on each link ribbon using either format text or templates.
 *
 * Labels are positioned at the midpoint of each link and include a halo effect
 * for improved readability against the background.
 *
 * @param {Object} props - The component props.
 * @param {number} props.progress - The animation progress (0-1).
 * @returns {React.ReactElement | null} The SVG group containing all link labels or null if not visible.
 * @private
 */
export function SankeyLinkLabelRenderer({ progress }: { progress: number }): React.ReactElement | null {
    const { visuals, options, linkLabelContent } = useSankeyLayout();
    const { theme, root } = useSankey();
    const highlightSets: ReturnType<typeof useSankeyHighlightSets> = useSankeyHighlightSets();
    if (!visuals || !options.linkLabel.visible || !visuals.linkLabels.length) {return null; }
    const labelProgress: number = windowProgress(progress, ANIMATION_WINDOWS.labels);
    const linkLabelFont: typeof options.linkLabelFont = options.linkLabelFont;
    const linkLabelColor: string = options.linkLabel.color || theme.labelFont.color;
    const haloColor: string = root.background || theme.background;
    return (
        <g aria-hidden="true" style={{ pointerEvents: 'none' }}>
            {visuals.linkLabels.map((linkLabelVisual: SankeyLinkLabelVisual): React.ReactNode => {
                const highlightState: 'normal' | 'highlight' | 'inactive' = linkHighlightState(linkLabelVisual.link, highlightSets);
                const highlightOpacity: number = highlightState === 'inactive' ? options.link.inactiveOpacity : 1;
                const opacity: number = options.linkLabel.opacity * labelProgress * highlightOpacity;
                if (linkLabelVisual.templateSize) {
                    const content: SankeyTemplateContent = linkLabelContent(linkLabelVisual.link);
                    if (content) {
                        const templatePosition: ReturnType<typeof templateBox> = templateBox(
                            linkLabelVisual.x,
                            linkLabelVisual.y,
                            linkLabelVisual.templateSize,
                            'middle',
                            'central'
                        );
                        return (
                            <SvgTemplate
                                key={linkLabelVisual.link.id}
                                x={templatePosition.x}
                                y={templatePosition.y}
                                size={linkLabelVisual.templateSize}
                                content={content}
                                opacity={opacity}
                                style={templateStyle(linkLabelFont, linkLabelColor)}
                            />
                        );
                    }
                }
                if (!linkLabelVisual.text) {return null; }
                return (
                    <text
                        key={linkLabelVisual.link.id}
                        x={linkLabelVisual.x}
                        y={linkLabelVisual.y}
                        dominantBaseline="central"
                        textAnchor="middle"
                        fill={linkLabelColor}
                        opacity={opacity}
                        stroke={haloColor}
                        strokeWidth={3}
                        strokeOpacity={0.7}
                        paintOrder="stroke"
                        fontFamily={linkLabelFont.fontFamily}
                        fontSize={linkLabelFont.fontSize}
                        fontWeight={linkLabelFont.fontWeight}
                        fontStyle={linkLabelFont.fontStyle.toLowerCase()}
                    >
                        {linkLabelVisual.text}
                    </text>
                );
            })}
        </g>
    );
}
