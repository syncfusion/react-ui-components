import * as React from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Tooltip } from '@syncfusion/react-svg-tooltip';
import type { TooltipRefHandle } from '@syncfusion/react-svg-tooltip';
import type {
    SankeyActiveItem,
    SankeyLinkInfo,
    SankeyLocation,
    SankeyNodeInfo,
    SankeyProps,
    SankeyTooltipProps,
    SankeyTooltipRenderEvent
} from '../base/interfaces';
import { useSankeyLayout } from '../layout/LayoutContext';
import { useSankey, useSankeyInteraction } from '../layout/SankeyProvider';
import { applyTokens, formatValue, nonNegative, prefersReducedMotion } from '../utils/helper';
import { linkGeometry } from '../utils/layout';
import { linkTokens, nodeTokens } from '../utils/template';
import { createPortal } from 'react-dom';

/** @private */
export interface SankeyTooltipContent {
    header?: string;
    lines: string[];
    template?: React.ReactNode;
    templateHtml?: string;
}

export { nodeTokens, linkTokens };

/**
 * Splits text into lines by HTML break tags or newlines.
 *
 * @param {string} text - The text to split.
 * @returns {string[]} Array of non-empty lines.
 * @private
 */
function splitLines(text: string): string[] {
    return text.split(/<br\s*\/?>|\n/i).filter((line: string) => line.length > 0);
}

/**
 * Resolves tooltip content with precedence: template → format → default.
 *
 * This is a pure function that never mutates models. It builds the tooltip content
 * based on the active item and tooltip configuration.
 *
 * @param {SankeyActiveItem} item - The active node or link item.
 * @param {SankeyTooltipProps} tooltip - The tooltip configuration.
 * @param {string} locale - The locale for value formatting.
 * @returns {SankeyTooltipContent | null} The resolved tooltip content or null if item is invalid.
 * @private
 */
export function buildTooltipContent(
    item: SankeyActiveItem,
    tooltip: SankeyTooltipProps,
    locale: string
): SankeyTooltipContent | null {
    const formatTooltipValue: (value: number) => string =
        (value: number) => formatValue(value, tooltip.valueFormat, locale);
    if (item.type === 'Node' && item.node) {
        const node: SankeyNodeInfo = item.node;
        const templateTokens: ReturnType<typeof nodeTokens> = nodeTokens(node, formatTooltipValue);
        if (typeof tooltip.nodeTemplate === 'function') {
            const templateResult: React.ReactNode = tooltip.nodeTemplate({
                node,
                formattedValue: formatTooltipValue(node.value)
            });
            if (templateResult !== null && templateResult !== undefined) {return { lines: [], template: templateResult }; }
        } else if (typeof tooltip.nodeTemplate === 'string' && tooltip.nodeTemplate) {
            return { lines: [], templateHtml: applyTokens(tooltip.nodeTemplate, templateTokens, true) };
        }
        if (tooltip.nodeFormat) {return { lines: splitLines(applyTokens(tooltip.nodeFormat, templateTokens)) }; }
        return { header: node.label, lines: [`Value: <b>${formatTooltipValue(node.value)}</b>`] };
    }
    if (item.type === 'Link' && item.link) {
        const link: SankeyLinkInfo = item.link;
        const templateTokens: ReturnType<typeof linkTokens> = linkTokens(link, formatTooltipValue);
        if (typeof tooltip.linkTemplate === 'function') {
            const templateResult: React.ReactNode = tooltip.linkTemplate({
                link,
                formattedValue: formatTooltipValue(link.value)
            });
            if (templateResult !== null && templateResult !== undefined) {return { lines: [], template: templateResult }; }
        } else if (typeof tooltip.linkTemplate === 'string' && tooltip.linkTemplate) {
            return { lines: [], templateHtml: applyTokens(tooltip.linkTemplate, templateTokens, true) };
        }
        if (tooltip.linkFormat) {return { lines: splitLines(applyTokens(tooltip.linkFormat, templateTokens)) }; }
        return { header: `${link.source.label} → ${link.target.label}`, lines: [`Value: <b>${formatTooltipValue(link.value)}</b>`] };
    }
    return null;
}

/**
 * Adapts Sankey interaction state to the shared SVG tooltip component.
 *
 * The tooltip remains visible for the configured fade-out duration
 * after the pointer leaves an item, and then fades out.
 *
 * @returns {React.ReactElement | null} The tooltip element,
 * or `null` when the tooltip is disabled.
 *
 * @private
 */
export function SankeyTooltipRenderer(): React.ReactElement | null {
    const { config, sankeyId, root, rootRef, theme, hostSize, hostRef } = useSankey();
    const { activeItem, activeSource, activeFromLegend } = useSankeyInteraction();
    const { layout } = useSankeyLayout();
    const tooltip: SankeyTooltipProps = config.tooltip;
    const enabled: boolean = !!tooltip.enable && !activeFromLegend;

    const [displayedTooltip, setDisplayedTooltip] = useState<{ item: SankeyActiveItem; location: SankeyLocation } | null>(null);
    const [isTooltipVisible, setIsTooltipVisible] = useState(false);
    const [tooltipRenderResult, setTooltipRenderResult] = useState<{
        target: string;
        content?: React.ReactNode;
    } | null>(null);
    const pointerLocationRef: React.MutableRefObject<SankeyLocation | null> = useRef<SankeyLocation | null>(null);
    const timeoutIds: React.MutableRefObject<number[]> = useRef<number[]>([]);

    // Ref to external Tooltip component for imperative fade control
    // (external component uses ref methods instead of visible prop)
    const tooltipRef: React.MutableRefObject<TooltipRefHandle | null> = useRef<TooltipRefHandle>(null);

    const clearTimers: () => void = (): void => {
        timeoutIds.current.forEach((timeoutId: number) => window.clearTimeout(timeoutId));
        timeoutIds.current = [];
    };
    useEffect(() => clearTimers, []);

    useEffect(() => {
        const hostElement: HTMLDivElement | null = hostRef.current;
        if (!enabled || !tooltip.followPointer || !hostElement) {return; }

        const handlePointerMove: (event: PointerEvent) => void = (event: PointerEvent): void => {
            if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {return; }
            const targetElement: Element | null = event.target instanceof Element ? event.target : null;
            const itemElement: Element | null = targetElement?.closest('[data-node-id], [data-link-id]') ?? null;
            if (!itemElement || !hostElement.contains(itemElement)) {return; }
            const hostBounds: DOMRect = hostElement.getBoundingClientRect();
            const location: SankeyLocation = {
                x: event.clientX - hostBounds.left,
                y: event.clientY - hostBounds.top
            };
            pointerLocationRef.current = location;
            if (event.type === 'pointermove' && activeItem && activeSource === 'pointer') {
                setDisplayedTooltip({ item: activeItem, location });
            }
        };

        hostElement.addEventListener('pointerover', handlePointerMove);
        hostElement.addEventListener('pointermove', handlePointerMove);
        return () => {
            hostElement.removeEventListener('pointerover', handlePointerMove);
            hostElement.removeEventListener('pointermove', handlePointerMove);
        };
    }, [hostRef, enabled, tooltip.followPointer, activeItem, activeSource]);

    // Resolve the anchor location for the active item.
    const anchorLocation: SankeyLocation | null = useMemo<SankeyLocation | null>(() => {
        if (!activeItem || !layout) {return null; }
        if (tooltip.followPointer && activeSource === 'pointer') {
            const pointer: SankeyLocation | null = pointerLocationRef.current;
            if (pointer) {return pointer; }
        }
        if (activeItem.type === 'Node' && activeItem.node) {
            const activeNodeId: string = activeItem.node.id;
            const layoutNode: SankeyNodeInfo | undefined =
                layout.nodes.find((candidateNode: SankeyNodeInfo) => candidateNode.id === activeNodeId);
            return layoutNode ? { x: (layoutNode.x0 + layoutNode.x1) / 2, y: layoutNode.y0 } : null;
        }
        if (activeItem.type === 'Link' && activeItem.link) {
            const activeLinkId: string = activeItem.link.id;
            const layoutLink: SankeyLinkInfo | undefined =
                layout.links.find((candidateLink: SankeyLinkInfo) => candidateLink.id === activeLinkId);
            if (!layoutLink) {return null; }
            return linkGeometry(layoutLink, layout.orientation === 'Vertical', layout.rtl).mid;
        }
        return null;
    }, [activeItem, activeSource, layout, tooltip.followPointer, root.enableRtl]);

    const fadeOutDuration: number = nonNegative(tooltip.fadeOutDuration, 1000);

    useEffect(() => {
        if (!enabled) {
            clearTimers();
            setIsTooltipVisible(false);
            tooltipRef.current?.fadeOut();
            setDisplayedTooltip(null);
            return;
        }
        if (activeItem && anchorLocation) {
            clearTimers();
            setDisplayedTooltip({ item: activeItem, location: anchorLocation });
            setIsTooltipVisible(true);
            return;
        }
        if (!activeItem && isTooltipVisible) {
            clearTimers();

            timeoutIds.current.push(
                window.setTimeout(
                    (): void => {
                        setIsTooltipVisible(false);
                        tooltipRef.current?.fadeOut();

                        timeoutIds.current.push(
                            window.setTimeout(
                                (): void => {
                                    setDisplayedTooltip(null);
                                },
                                50
                            )
                        );
                    },
                    fadeOutDuration
                )
            );
        }
        return clearTimers;
    }, [enabled, activeItem, anchorLocation, fadeOutDuration]);

    const content: SankeyTooltipContent | null = useMemo(
        () => (displayedTooltip
            ? buildTooltipContent(displayedTooltip.item, tooltip, root.locale)
            : null),
        [displayedTooltip, tooltip, root.locale]
    );
    const onTooltipRender: SankeyProps['onTooltipRender'] = rootRef.current.onTooltipRender;
    const activeTooltipItem: SankeyActiveItem | null = displayedTooltip?.item ?? null;
    const tooltipTarget: string | null = activeTooltipItem
        ? activeTooltipItem.type === 'Node'
            ? `Node:${activeTooltipItem.node?.id ?? ''}`
            : `Link:${activeTooltipItem.link?.id ?? ''}`
        : null;

    useLayoutEffect((): void => {
        if (!activeTooltipItem || !tooltipTarget || !onTooltipRender) {
            setTooltipRenderResult(null);
            return;
        }

        const eventArgs: SankeyTooltipRenderEvent = {
            id: sankeyId,
            type: activeTooltipItem.type,
            node: activeTooltipItem.node,
            link: activeTooltipItem.link
        };
        onTooltipRender(eventArgs);
        setTooltipRenderResult({
            target: tooltipTarget,
            content: eventArgs.content
        });
    }, [activeTooltipItem, tooltipTarget, onTooltipRender, sankeyId]);

    useEffect((): void => {
        if (
            !enabled ||
            !displayedTooltip ||
            !content ||
            (onTooltipRender && tooltipRenderResult?.target !== tooltipTarget)
        ) {
            return;
        }
        tooltipRef.current?.fadeIn();
    }, [enabled, displayedTooltip, content, onTooltipRender, tooltipRenderResult, tooltipTarget]);

    if (!enabled || !displayedTooltip || !content) {return null; }
    const currentTooltipRenderResult: typeof tooltipRenderResult =
        tooltipRenderResult?.target === tooltipTarget ? tooltipRenderResult : null;
    const tooltipContent: SankeyTooltipContent = content;

    /**
     * Adapts internal tooltip templates to the external SVG tooltip API.
     *
     * The external tooltip API expects a function-based template callback,
     * while the project's internal content model can either hold React JSX or sanitized HTML.
     *
     * @returns {Function|undefined} The external template callback, when present.
     * @private
     */
    function getUnifiedTemplate(): ((data: object) => React.ReactNode) | undefined {
        // Prefer React template (JSX)
        if (tooltipContent.template) {
            return (data: object): React.ReactNode => {
                void data;
                return tooltipContent.template;
            };
        }

        // Fallback to HTML template (string with dangerouslySetInnerHTML)
        if (tooltipContent.templateHtml) {
            const html: string = tooltipContent.templateHtml;
            return (data: object): React.ReactNode => {
                void data;
                return (
                    <div style={{ display: 'inline-block' }}>
                        <div dangerouslySetInnerHTML={{ __html: html }} />
                    </div>
                );
            };
        }

        // No template provided
        return undefined;
    }

    const customContent: boolean =
        currentTooltipRenderResult !== null && currentTooltipRenderResult.content !== undefined;
    const unifiedTemplate: ((data: object) => React.ReactNode) | undefined = customContent
        ? (): React.ReactNode => currentTooltipRenderResult?.content
        : getUnifiedTemplate();

    const textStyle: NonNullable<SankeyTooltipProps['textStyle']> = tooltip.textStyle ?? {};

    // Map internal SankeyFontProps to external TextStyle interface
    // External uses: size (not fontSize), and accepts fontWeight as string | null
    const mappedTextStyle: React.ComponentProps<typeof Tooltip>['textStyle'] = {
        color: textStyle.color || theme.tooltipLabelFont.color,
        fontFamily: textStyle.fontFamily || theme.tooltipLabelFont.fontFamily,
        size: textStyle.fontSize || textStyle.fontSize || theme.tooltipLabelFont.fontSize, // Map fontSize → size
        fontWeight: textStyle.fontWeight || theme.tooltipLabelFont.fontWeight,
        fontStyle: textStyle.fontStyle || textStyle.fontStyle || theme.tooltipLabelFont.fontStyle,
        opacity: textStyle.opacity ?? 1
    };

    // The shared tooltip's RTL alignment uses the left text origin, causing overflow.
    // Apply pointer-events: none to Tooltip to prevent tooltip from blocking pointer events to underlying links.
    // This ensures the active item remains highlighted even when the tooltip overlaps other links.
    const tooltipProps: React.ComponentProps<typeof Tooltip> = {
        location: displayedTooltip.location,
        areaBounds: {
            x: 0,
            y: 0,
            width: hostSize.width,
            height: hostSize.height
        },
        offset: 2,
        header: customContent ? '' : content.header ?? '',
        content: unifiedTemplate ? [] : content.lines,
        template: unifiedTemplate,
        data: {} as Record<string, unknown>,
        fill: tooltip.fill || theme.tooltipFill,
        opacity: tooltip.opacity ?? 0.75,
        border: {
            color: tooltip.border?.color || theme.tooltipBorder,
            width: tooltip.border?.width ?? 1
        },
        textStyle: mappedTextStyle,
        enableAnimation: tooltip.enableAnimation !== false && !prefersReducedMotion() && !tooltip.followPointer,
        duration: nonNegative(tooltip.duration, 300),
        enableShadow: true,
        enableRTL: false,
        ref: tooltipRef
    };

    // When using unified template, we create a portal to render outside SVG
    // Otherwise, render Tooltip directly within SVG (which handles pointer-events)
    if (unifiedTemplate) {
        const host: HTMLElement | null = document.getElementById(sankeyId);
        if (!host) {return null; }

        // Wrap in div with pointer-events: none for HTML tooltips to prevent event blocking
        const wrappedTooltip: React.ReactElement = (
            <div style={{ pointerEvents: 'none' }}>
                <Tooltip {...tooltipProps} />
            </div>
        );

        return createPortal(wrappedTooltip, host);
    }

    // For SVG tooltips, wrap in g with pointer-events: none
    return (
        <g style={{ pointerEvents: 'none' }}>
            <Tooltip {...tooltipProps} />
        </g>
    );
}
