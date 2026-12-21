import * as React from 'react';
import { useEffect, useRef } from 'react';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey, useSankeyInteraction } from '../layout/SankeyProvider';
import type { SankeyGraph } from '../utils/data';
import { sankeyWarn, toSafeId } from '../utils/helper';
import { KEYBOARD_INSTRUCTIONS } from '../utils/accessibility';
import { NoDataTemplateRenderer } from './NoDataTemplateRenderer';
import { SankeyFocusRenderer } from './SankeyFocusRenderer';
import { SankeyLegendRenderer } from './SankeyLegendRenderer';
import { SankeySeriesRenderer } from './SankeySeriesRenderer';
import { SankeySubtitleRenderer } from './SankeySubtitleRenderer';
import { SankeyTitleRenderer } from './SankeyTitleRenderer';
import { SankeyTooltipRenderer } from './SankeyTooltipRenderer';


/**
 * Renders the host SVG element containing title, subtitle, series, legend, focus, and tooltip components.
 *
 * This is the main rendering component that coordinates all visual output and manages
 * user interactions like blur events for focus management.
 *
 * @returns {React.ReactElement | null} The SVG element or null during the measuring phase.
 * @private
 */
export function SankeyRenderer(): React.ReactElement | null {
    const { root, theme, config, graph, hostSize, sankeyId, hostRef }: {
        root: ReturnType<typeof useSankey>['root'];
        theme: ReturnType<typeof useSankey>['theme'];
        config: ReturnType<typeof useSankey>['config'];
        graph: SankeyGraph;
        hostSize: ReturnType<typeof useSankey>['hostSize'];
        sankeyId: string;
        hostRef: ReturnType<typeof useSankey>['hostRef'];
    } = useSankey();
    const { phase, layout }: { phase: ReturnType<typeof useSankeyLayout>['phase']; layout: ReturnType<typeof useSankeyLayout>['layout'] } = useSankeyLayout();
    const { activeSource, setActiveItem, setFocusedItem, keyboardNavigationRef }: {
        activeSource: ReturnType<typeof useSankeyInteraction>['activeSource'];
        setActiveItem: ReturnType<typeof useSankeyInteraction>['setActiveItem'];
        setFocusedItem: ReturnType<typeof useSankeyInteraction>['setFocusedItem'];
        keyboardNavigationRef: ReturnType<typeof useSankeyInteraction>['keyboardNavigationRef'];
    } = useSankeyInteraction();
    const idPrefix: string = toSafeId(sankeyId);

    useEffect(() => {
        const handleDocumentKeyDown: (event: KeyboardEvent) => void = (event: KeyboardEvent): void => {
            keyboardNavigationRef.current = true;
            if (!event.altKey || event.key.toLowerCase() !== 'j' || root.accessibility.focusable === false) {return; }
            const host: HTMLDivElement | null = hostRef.current;
            if (!host) {return; }
            host.focus();
            const outlineWidth: number = root.focusOutline.width || 1;
            const outlineColor: string = root.focusOutline.color || theme.focusColor;
            host.style.outline = `${outlineWidth}px solid ${outlineColor}`;
            host.style.margin = `${root.focusOutline.offset || 0}px`;
        };
        window.addEventListener('keydown', handleDocumentKeyDown, true);
        return () => window.removeEventListener('keydown', handleDocumentKeyDown, true);
    }, [
        hostRef,
        root.accessibility.focusable,
        root.focusOutline.color,
        root.focusOutline.offset,
        root.focusOutline.width,
        theme.focusColor
    ]);

    // Missing-series diagnostics (after children had a chance to register).
    const seriesRef: React.MutableRefObject<typeof config.series> = useRef(config.series);
    seriesRef.current = config.series;
    useEffect(() => {
        const missingSeriesTimeout: ReturnType<typeof setTimeout> = setTimeout(() => {
            if (!seriesRef.current) {sankeyWarn('Missing SankeySeries.'); }
        }, 100);
        return () => clearTimeout(missingSeriesTimeout);
    }, []);

    if (phase === 'measuring') {return null; }

    const hasData: boolean = !!config.series && graph.links.length > 0 && !!layout;

    // Focus leaving the chart clears keyboard focus state and keyboard-driven highlight.
    const onBlur: (event: React.FocusEvent<SVGSVGElement>) => void =
        (event: React.FocusEvent<SVGSVGElement>): void => {
            const relatedTarget: Node | null = event.relatedTarget as Node | null;
            if (relatedTarget && event.currentTarget.contains(relatedTarget)) {return; }
            setFocusedItem(null);
            if (activeSource === 'keyboard') {setActiveItem(null); }
        };

    const accessibility: typeof root.accessibility = root.accessibility;
    const ariaLabel: string =
    accessibility.ariaLabel ||
    [config.title?.text, `Sankey diagram with ${graph.nodes.length} nodes and ${graph.links.length} links`].filter(Boolean).join('. ');
    const describedBy: string = [
        accessibility.description ? `${idPrefix}_desc` : '',
        hasData && accessibility.focusable !== false ? `${idPrefix}_instructions` : ''
    ].filter(Boolean).join(' ');
    const borderWidth: number = root.border.width;

    return (
        <>
            <svg
                id={`${idPrefix}_svg`}
                width={hostSize.width}
                height={hostSize.height}
                role={accessibility.role || 'region'}
                aria-label={ariaLabel}
                aria-roledescription="Sankey diagram"
                aria-describedby={describedBy || undefined}
                // Geometry and text anchors are mirrored explicitly for RTL, so SVG text keeps an LTR base direction.
                style={{ position: 'absolute', left: 0, top: 0, display: 'block', outline: 'none', overflow: 'hidden', direction: 'ltr' }}
                onBlur={onBlur}
                onPointerDown={() => {
                    keyboardNavigationRef.current = false;
                    setFocusedItem(null);
                }}
            >
                {accessibility.description && <desc id={`${idPrefix}_desc`}>{accessibility.description}</desc>}
                {hasData && accessibility.focusable !== false && (
                    <desc id={`${idPrefix}_instructions`}>{KEYBOARD_INSTRUCTIONS}</desc>
                )}
                <rect
                    className="e-sankey-background"
                    x={0}
                    y={0}
                    width={hostSize.width}
                    height={hostSize.height}
                    fill={root.background || theme.background}
                />
                {root.backgroundImage && (
                    <image
                        className="e-sankey-background-image"
                        href={root.backgroundImage}
                        x={borderWidth}
                        y={borderWidth}
                        width={Math.max(0, hostSize.width - borderWidth * 2)}
                        height={Math.max(0, hostSize.height - borderWidth * 2)}
                        preserveAspectRatio="xMidYMid slice"
                    />
                )}
                {borderWidth > 0 && (
                    <rect
                        className="e-sankey-border"
                        x={borderWidth / 2}
                        y={borderWidth / 2}
                        width={Math.max(0, hostSize.width - borderWidth)}
                        height={Math.max(0, hostSize.height - borderWidth)}
                        fill="none"
                        stroke={root.border.color || theme.chartBorder}
                        strokeWidth={borderWidth}
                        strokeOpacity={root.border.opacity}
                        strokeDasharray={root.border.dashArray || undefined}
                    />
                )}
                <SankeyTitleRenderer idPrefix={idPrefix} />
                <SankeySubtitleRenderer idPrefix={idPrefix} />
                {hasData && <SankeySeriesRenderer idPrefix={idPrefix} />}
                {hasData && <SankeyLegendRenderer idPrefix={idPrefix} />}
                {hasData && <SankeyFocusRenderer />}
                {hasData && <SankeyTooltipRenderer />}
            </svg>
            {/* Tooltip renderer must be outside SVG because templates render as HTML divs, not SVG elements */}
            {!hasData && <NoDataTemplateRenderer />}
        </>
    );
}
