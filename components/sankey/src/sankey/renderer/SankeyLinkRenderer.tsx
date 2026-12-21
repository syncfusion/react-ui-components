import * as React from 'react';
import type { ResolvedSeriesOptions } from '../layout/LayoutContext';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey } from '../layout/SankeyProvider';
import type { SankeyLinkVisual, SankeyVisuals } from '../utils/color';
import { linkHighlightState, useSankeyHighlightSets, useSankeyItemHandlers } from '../user-interaction/sankey-highlight';
import { linkElementId, linkKey, useSankeySeriesA11y } from '../user-interaction/sankey-keyboard';

/**
 * Generates an accessible name for a link.
 *
 * @param {string} source - The source node label.
 * @param {string} target - The target node label.
 * @param {string} value - The formatted link value.
 * @returns {string} The description string for screen readers.
 * @private
 */
export function linkDescription(source: string, target: string, value: string): string {
    return `${source} to ${target}, Value: ${value}`;
}

/**
 * Renders all links (flow paths) in the Sankey diagram with gradient support.
 *
 * @param {Object} props - The component props.
 * @param {string} [props.clipId] - Optional clip path ID for clipping links.
 * @returns {React.ReactElement | null} The SVG group containing all links or null if no visuals.
 * @private
 */
export function SankeyLinkRenderer({ clipId }: { clipId?: string }): React.ReactElement | null {
    const { visuals, options }: { visuals: SankeyVisuals | null; options: ResolvedSeriesOptions } = useSankeyLayout();
    useSankey();
    const accessibility: ReturnType<typeof useSankeySeriesA11y> = useSankeySeriesA11y();
    const highlightSets: ReturnType<typeof useSankeyHighlightSets> = useSankeyHighlightSets();
    const itemHandlers: ReturnType<typeof useSankeyItemHandlers> = useSankeyItemHandlers();
    if (!visuals) {return null; }
    const gradientLinks: SankeyLinkVisual[] = visuals.links.filter(
        (linkVisual: SankeyLinkVisual): boolean => linkVisual.visible && !!linkVisual.gradient
    );

    return (
        <g role="group" aria-label="Links" clipPath={clipId ? `url(#${clipId})` : undefined}>
            {gradientLinks.length > 0 && (
                <defs>
                    {gradientLinks.map((linkVisual: SankeyLinkVisual): React.ReactNode => {
                        const linkGradient: NonNullable<SankeyLinkVisual['gradient']> | undefined = linkVisual.gradient;
                        if (!linkGradient) {return null; }
                        return (
                            <linearGradient key={linkGradient.id} id={linkGradient.id} gradientUnits="userSpaceOnUse" x1={linkGradient.x1} x2={linkGradient.x2} y1={linkGradient.y1} y2={linkGradient.y2}>
                                <stop offset="0%" stopColor={linkGradient.from} />
                                <stop offset="100%" stopColor={linkGradient.to} />
                            </linearGradient>
                        );
                    })}
                </defs>
            )}
            {visuals.links.map((linkVisual: SankeyLinkVisual): React.ReactNode => {
                if (!linkVisual.visible) {return null; }
                const { link } = linkVisual;
                const highlightState: 'normal' | 'highlight' | 'inactive' = linkHighlightState(link, highlightSets);
                const fillOpacity: number =
          highlightState === 'highlight' ? options.link.highlightOpacity : highlightState === 'inactive' ? options.link.inactiveOpacity : linkVisual.opacity;
                const strokeOpacity: number = highlightState === 'inactive' ? linkVisual.border.opacity * options.link.inactiveOpacity : linkVisual.border.opacity;
                return (
                    <path
                        key={link.id}
                        id={linkElementId(accessibility.prefix, link)}
                        data-link-id={link.id}
                        d={link.path}
                        fill={linkVisual.fill}
                        fillOpacity={fillOpacity}
                        stroke={linkVisual.border.width > 0 ? linkVisual.border.color : 'none'}
                        strokeWidth={linkVisual.border.width}
                        strokeOpacity={strokeOpacity}
                        strokeDasharray={linkVisual.border.dashArray || undefined}
                        style={{ transition: 'fill-opacity 0.2s ease, stroke-opacity 0.2s ease', cursor: 'pointer', outline: 'none' }}
                        role={accessibility.linkRole}
                        aria-roledescription="link"
                        aria-label={accessibility.describe.link(link)}
                        tabIndex={accessibility.tabIndexFor(linkKey(link))}
                        onFocus={(): void => accessibility.onItemFocus({ type: 'Link', link })}
                        onPointerEnter={(event: React.PointerEvent<SVGPathElement>): void => {
                            event.stopPropagation();
                            itemHandlers.onLinkEnter(link, event);
                        }}
                        onPointerLeave={(event: React.PointerEvent<SVGPathElement>): void => itemHandlers.onLinkLeave(link, event)}
                        onClick={(event: React.MouseEvent<SVGPathElement>): void => itemHandlers.onLinkClick(link, event)}
                    />
                );
            })}
        </g>
    );
}
