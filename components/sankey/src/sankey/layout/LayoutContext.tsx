import * as React from 'react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type {
    SankeyLayoutModel,
    SankeyLinkInfo,
    SankeyLinkProps,
    SankeyNodeInfo,
    SankeyNodeSettingsProps,
    SankeyOrientation,
    SankeyRect,
    SankeySeriesProps,
    SankeySize,
    SankeyNodeLabelTemplateProps,
    SankeyLinkLabelTemplateProps,
    SankeyLegendTemplateProps,
    SankeyNodeRenderEvent
} from '../base/interfaces';
import type { SankeyRenderPhase as Phase } from '../base/enum';
import { SankeyDefaults, type ResolvedLabelOptions, type ResolvedLinkLabelOptions } from '../base/default-properties';
import { cleanPalette, resolveVisuals, type SankeyVisuals } from '../utils/color';
import {
    applyTokens,
    clamp,
    clampOpacity,
    formatValue,
    mergeDefaults,
    nonNegative,
    sankeyWarn,
    stableKey,
    type SankeyFontSpec
} from '../utils/helper';
import { computeLabelReserve, computeLayout, linkGeometry, positionLabels } from '../utils/layout';
import { linkTokens, nodeTokens, resolveTemplate, type SankeyTemplateContent } from '../utils/template';
import type { SankeyThemeFont } from '../utils/theme';
import { TemplateMeasurer, type SankeyMeasureItem } from './TemplateMeasurer';
import { layoutLegend, layoutTitles, shrinkRect, type SankeyLegendLayout, type SankeyTextBlockLayout } from './Layout-helper';
import { useSankey } from './SankeyProvider';

/** @private */
export interface ResolvedSeriesOptions {
    node: Required<SankeyNodeSettingsProps>;
    link: Required<SankeyLinkProps>;
    label: ResolvedLabelOptions;
    labelFont: SankeyFontSpec;
    linkLabel: ResolvedLinkLabelOptions;
    linkLabelFont: SankeyFontSpec;
    animation: { enable: boolean; duration: number; delay: number };
}

/** @private */
export interface SankeyLayoutContextValue {
    phase: Phase;
    area: SankeyRect;
    plotRect: SankeyRect;
    titles: SankeyTextBlockLayout[];
    legend: SankeyLegendLayout | null;
    layout: SankeyLayoutModel | null;
    visuals: SankeyVisuals | null;
    options: ResolvedSeriesOptions;
    orientation: SankeyOrientation;
    /** Resolves the node-label template for a node (null → plain text). */
    nodeLabelContent: (node: SankeyNodeInfo) => SankeyTemplateContent;
    /** Resolves the link-label template for a link (null → plain text). */
    linkLabelContent: (link: SankeyLinkInfo) => SankeyTemplateContent;
    /** Resolves the legend template for a node (null → plain text). */
    legendContent: (node: SankeyNodeInfo, fill: string) => SankeyTemplateContent;
    /** Order used for keyboard navigation (column, then vertical order). */
    navigationOrder: string[];
    renderCycle: number;
    remeasure: () => void;
}

/**
 * Provides the computed Sankey layout, resolved visuals,
 * measured title and legend regions, template content,
 * navigation order, and remeasurement callback to
 * descendant renderer components.
 *
 * The context value is `null` when accessed outside the
 * Sankey layout provider.
 *
 * @private
 */
export const LayoutContext: React.Context<SankeyLayoutContextValue | null> = createContext<SankeyLayoutContextValue | null>(null);

/**
 * Hook to access the Sankey layout context.
 *
 * @returns {SankeyLayoutContextValue} The layout context value containing layout state and measurements.
 * @throws {Error} If the hook is used outside a layout provider.
 * @private
 */
export function useSankeyLayout(): SankeyLayoutContextValue {
    const layoutContext: SankeyLayoutContextValue | null = useContext(LayoutContext);
    if (!layoutContext) {throw new Error('Sankey layout context missing.'); }
    return layoutContext;
}

/**
 * Resolves and validates series options with defaults and constraints applied.
 *
 * @param {SankeySeriesProps | null} series - The series properties to resolve.
 * @param {SankeyThemeFont} themeFont - The theme font
 * used as the fallback for node and link labels.
 * @returns {ResolvedSeriesOptions} The resolved and validated series options.
 * @private
 */
function resolveSeriesOptions(series: SankeySeriesProps | null, themeFont: SankeyThemeFont): ResolvedSeriesOptions {
    const node: Required<SankeyNodeSettingsProps> = mergeDefaults(
        SankeyDefaults.node,
        series?.nodeSettings
    ) as Required<SankeyNodeSettingsProps>;
    const link: Required<SankeyLinkProps> = mergeDefaults(SankeyDefaults.link, series?.linkSettings) as Required<SankeyLinkProps>;
    const label: ResolvedLabelOptions = mergeDefaults(SankeyDefaults.label, series?.labelSettings) as ResolvedLabelOptions;
    const linkLabel: ResolvedLinkLabelOptions = mergeDefaults(
        SankeyDefaults.linkLabel,
        series?.linkLabelSettings
    ) as ResolvedLinkLabelOptions;
    const animation: Required<import('../base/interfaces').SankeyAnimationProps> = mergeDefaults(
        SankeyDefaults.animation,
        series?.animation
    );

    if (series) {
        if (!(node.width > 0)) {sankeyWarn(`Invalid node width "${node.width}". Using ${SankeyDefaults.node.width}.`); }
        if (node.padding < 0 || !Number.isFinite(node.padding)) {sankeyWarn(`Invalid node padding "${node.padding}". Clamped to 0.`); }
        if (!(link.curvature >= 0 && link.curvature <= 1)) {sankeyWarn(`Invalid curvature "${link.curvature}". Clamped to 0..1.`); }
        if (series.palettes?.some((palette: string) => !palette)) {sankeyWarn('Empty palette entries are ignored.'); }
    }

    node.width = node.width > 0 && Number.isFinite(node.width) ? node.width : SankeyDefaults.node.width;
    node.padding = nonNegative(node.padding, SankeyDefaults.node.padding);
    node.opacity = clampOpacity(node.opacity, 1, 'node.opacity');
    node.highlightOpacity = clampOpacity(node.highlightOpacity, 1, 'node.highlightOpacity');
    node.inactiveOpacity = clampOpacity(node.inactiveOpacity, 0.3, 'node.inactiveOpacity');
    link.opacity = clampOpacity(link.opacity, 0.35, 'link.opacity');
    link.highlightOpacity = clampOpacity(link.highlightOpacity, 1, 'link.highlightOpacity');
    link.inactiveOpacity = clampOpacity(link.inactiveOpacity, 0.3, 'link.inactiveOpacity');
    link.curvature = clamp(Number.isFinite(link.curvature) ? link.curvature : 0.55, 0, 1);
    label.opacity = clampOpacity(label.opacity, 1, 'label.opacity');
    linkLabel.opacity = clampOpacity(linkLabel.opacity, 1, 'linkLabel.opacity');

    return {
        node,
        link,
        label,
        labelFont: {
            fontFamily: label.fontFamily || themeFont.fontFamily,
            fontSize: label.fontSize || themeFont.fontSize,
            fontWeight: label.fontWeight || themeFont.fontWeight,
            fontStyle: label.fontStyle || themeFont.fontStyle
        },
        linkLabel,
        linkLabelFont: {
            fontFamily: linkLabel.fontFamily || themeFont.fontFamily,
            fontSize: linkLabel.fontSize || themeFont.fontSize,
            fontWeight: linkLabel.fontWeight || themeFont.fontWeight,
            fontStyle: linkLabel.fontStyle || themeFont.fontStyle
        },
        animation: {
            enable: animation.enable !== false,
            duration: nonNegative(animation.duration, 1000),
            delay: nonNegative(animation.delay, 0)
        }
    };
}

/**
 * Generates CSS styles for HTML templates to ensure consistent font rendering between measuring and rendering phases.
 *
 * @param {SankeyFontSpec} font - The font specification to apply.
 * @param {string} color - The text color to apply.
 * @returns {React.CSSProperties} CSS properties for template styling.
 * @private
 */
export function templateStyle(font: SankeyFontSpec, color: string): React.CSSProperties {
    return {
        fontFamily: font.fontFamily,
        fontSize: font.fontSize,
        fontWeight: font.fontWeight as React.CSSProperties['fontWeight'],
        fontStyle: font.fontStyle.toLowerCase(),
        color,
        lineHeight: 1.25
    };
}

/**
 * Manages the measuring and rendering phases of the Sankey layout.
 *
 * This component measures title, subtitle, legend, and HTML/React templates, derives the plot rectangle,
 * and runs the memoized graph layout. Pointer and hover state do not reach this component.
 *
 * @param {Object} props - The component props.
 * @param {React.ReactNode} [props.children] - The child components.
 * @returns {React.ReactElement} The layout provider wrapper.
 * @private
 */
export function LayoutProvider<TChildren extends React.ReactNode>(
    { children }: { children?: TChildren }
): React.ReactElement {
    const { root, theme, config, graph, hostSize, sankeyId } = useSankey();
    const [renderCycle, setRenderCycle] = useState(0);
    const remeasure: () => void = useCallback(() => setRenderCycle((cycle: number) => cycle + 1), []);
    const [templateSizes, setTemplateSizes] = useState<Map<string, SankeySize>>(() => new Map());

    const phase: Phase = hostSize.width > 0 && hostSize.height > 0 ? 'rendering' : 'measuring';
    const rtl: boolean = root.enableRtl;
    const orientation: SankeyOrientation = root.orientation === 'Vertical' ? 'Vertical' : 'Horizontal';
    const vertical: boolean = orientation === 'Vertical';
    const { margin, border } = root;
    const series: SankeySeriesProps | null = config.series;

    const options: ResolvedSeriesOptions = useMemo(
        () => resolveSeriesOptions(series, theme.labelFont),
        // Options only depend on serializable configuration.
        [
            stableKey([
                series?.nodeSettings,
                series?.linkSettings,
                series?.labelSettings,
                series?.linkLabelSettings,
                series?.animation,
                series?.palettes
            ]),
            !!series,
            theme.labelFont
        ]
    );

    /* ---- template resolution (functions read live from config, never from memoized options) ---- */
    const fmt: (value: number) => string = useCallback((value: number) => formatValue(value, '', root.locale), [root.locale]);
    const labelTemplate: string | ((props: SankeyNodeLabelTemplateProps) => React.ReactNode) | undefined =
        series?.labelSettings?.template;
    const linkLabelTemplate: string | ((props: SankeyLinkLabelTemplateProps) => React.ReactNode) | undefined =
        series?.linkLabelSettings?.template;
    const legendTemplate: string | ((props: SankeyLegendTemplateProps) => React.ReactNode) | undefined =
        config.legend.template;

    const nodeLabelContent: (node: SankeyNodeInfo) => SankeyTemplateContent = useCallback(
        (node: SankeyNodeInfo) =>
            resolveTemplate(
                labelTemplate,
                {
                    node,
                    formattedValue: fmt(node.value)
                },
                nodeTokens(node, fmt)
            ),
        [labelTemplate, fmt]
    );
    const linkLabelContent: (link: SankeyLinkInfo) => SankeyTemplateContent = useCallback(
        (link: SankeyLinkInfo) =>
            resolveTemplate(
                linkLabelTemplate,
                {
                    link,
                    formattedValue: fmt(link.value)
                },
                linkTokens(link, fmt)
            ),
        [linkLabelTemplate, fmt]
    );
    const legendContent: (node: SankeyNodeInfo, fill: string) => SankeyTemplateContent = useCallback(
        (node: SankeyNodeInfo, fill: string) =>
            resolveTemplate(
                legendTemplate,
                {
                    node,
                    fill,
                    formattedValue: fmt(node.value)
                },
                nodeTokens(node, fmt)
            ),
        [legendTemplate, fmt]
    );

    const labelColor: string = options.label.color || theme.labelFont.color;
    const linkLabelColor: string = options.linkLabel.color || theme.labelFont.color;
    const legendFontSpec: SankeyFontSpec = {
        fontFamily: config.legend.textStyle?.fontFamily || theme.legendLabelFont.fontFamily,
        fontSize: config.legend.textStyle?.fontSize || theme.legendLabelFont.fontSize,
        fontWeight: config.legend.textStyle?.fontWeight || theme.legendLabelFont.fontWeight,
        fontStyle: config.legend.textStyle?.fontStyle || theme.legendLabelFont.fontStyle
    };
    const legendColor: string = config.legend.textStyle?.color || theme.legendLabelFont.color;

    const measureItems: SankeyMeasureItem[] = useMemo<SankeyMeasureItem[]>(() => {
        if (!series) {return []; }
        const items: SankeyMeasureItem[] = [];
        if (labelTemplate && options.label.visible) {
            const style: React.CSSProperties = templateStyle(options.labelFont, labelColor);
            for (const node of graph.nodes) {
                items.push({ key: `n:${node.id}`, content: nodeLabelContent(node), style });
            }
        }
        if (linkLabelTemplate && options.linkLabel.visible) {
            const style: React.CSSProperties = templateStyle(options.linkLabelFont, linkLabelColor);
            for (const link of graph.links) {
                items.push({ key: `l:${link.id}`, content: linkLabelContent(link), style });
            }
        }
        if (legendTemplate && config.legend.visible) {
            const style: React.CSSProperties = templateStyle(legendFontSpec, legendColor);
            graph.nodes.forEach((node: SankeyNodeInfo) => {
                items.push({ key: `g:${node.id}`, content: legendContent(node, node.fill), style });
            });
        }
        return items;
    }, [
        series,
        graph,
        labelTemplate,
        linkLabelTemplate,
        legendTemplate,
        options,
        config.legend,
        nodeLabelContent,
        linkLabelContent,
        legendContent,
        labelColor,
        linkLabelColor,
        legendColor
    ]);

    const sizeOf: (prefix: string, id: string) => SankeySize | null = useCallback(
        (prefix: string, id: string): SankeySize | null => {
            if (!measureItems.some(
                (measureItem: SankeyMeasureItem) => measureItem.key === `${prefix}:${id}` && measureItem.content
            )) {return null; }
            return templateSizes.get(`${prefix}:${id}`) ?? { width: 0, height: 0 };
        },
        [measureItems, templateSizes]
    );
    const templateKey: string = stableKey([...templateSizes]);

    /* ---- measuring: title, subtitle, legend ---- */
    const area: SankeyRect = useMemo<SankeyRect>(() => {
        const bw: number = border.width;
        return {
            x: margin.left + bw,
            y: margin.top + bw,
            width: Math.max(0, hostSize.width - margin.left - margin.right - bw * 2),
            height: Math.max(0, hostSize.height - margin.top - margin.bottom - bw * 2)
        };
    }, [hostSize.width, hostSize.height, margin.left, margin.right, margin.top, margin.bottom, border.width]);

    const titleResult: { layouts: SankeyTextBlockLayout[]; bands: import('./Layout-helper').SankeyBands; } = useMemo(
        () =>
            layoutTitles(
                [
                    { kind: 'title', props: config.title },
                    { kind: 'subtitle', props: config.subtitle }
                ],
                area,
                theme,
                rtl
            ),
        [config.title, config.subtitle, area, theme, rtl]
    );
    const afterTitles: SankeyRect = useMemo(() => shrinkRect(area, titleResult.bands), [area, titleResult]);

    const legendResult: { layout: SankeyLegendLayout | null; bands: import('./Layout-helper').SankeyBands; } = useMemo(
        () => layoutLegend(config.legend, graph.nodes, afterTitles, theme, rtl, (node: SankeyNodeInfo) => sizeOf('g', node.id)),
        [config.legend, graph, afterTitles, theme, rtl, templateKey, sizeOf]
    );
    const plotRect: SankeyRect = useMemo(() => shrinkRect(afterTitles, legendResult.bands), [afterTitles, legendResult]);

    /* ---- layout ---- */
    const labelFormat: string = options.label.format;
    const textOf: (node: SankeyNodeInfo) => string = useCallback(
        (node: SankeyNodeInfo) => (labelFormat ? applyTokens(labelFormat, nodeTokens(node, fmt)) : node.label),
        [labelFormat, fmt]
    );
    const nodeRenderArgs: Map<string, SankeyNodeRenderEvent> = useMemo(() => {
        const palette: string[] = cleanPalette(series?.palettes) ?? theme.palette;
        const borderPalette: string[] | null = cleanPalette(series?.borderPalettes);
        return new Map(graph.nodes.map((node: SankeyNodeInfo) => {
            const args: SankeyNodeRenderEvent = {
                node,
                fill: options.node.fill || palette[node.index % palette.length] as string,
                opacity: clampOpacity(options.node.opacity, 1),
                border: {
                    color: options.node.border.color ||
                        (borderPalette
                            ? borderPalette[node.index % borderPalette.length]
                            : theme.nodeBorder),
                    width: nonNegative(options.node.border.width, 1),
                    opacity: clampOpacity(options.node.border.opacity, 1),
                    dashArray: options.node.border.dashArray ?? ''
                },
                offset: node.offset ?? 0
            };
            root.nodeRender?.(args);
            return [node.id, args];
        }));
    }, [graph, series?.palettes, series?.borderPalettes, theme, options.node, root.nodeRender, renderCycle]);
    const nodeOffsets: Map<string, number> = useMemo(
        () => new Map<string, number>(
            [...nodeRenderArgs].map(
                ([id, args]: [string, SankeyNodeRenderEvent]): [string, number] => [id, args.offset]
            )
        ),
        [nodeRenderArgs]
    );

    const edgePlacementSpecified: boolean = series?.labelSettings?.edgePlacement !== undefined;
    const layoutKey: string = stableKey([
        plotRect,
        orientation,
        options.node.width,
        options.node.padding,
        options.node.alignment,
        options.node.verticalAlignment,
        options.node.sort,
        options.link.curvature,
        options.label.visible,
        options.label.edgePlacement,
        edgePlacementSpecified,
        options.label.placement,
        options.label.format,
        options.labelFont,
        nodeOffsets,
        labelTemplate ? templateKey : '',
        rtl,
        renderCycle
    ]);

    const layout: SankeyLayoutModel | null = useMemo(() => {
        if (phase !== 'rendering' || !series) {return null; }
        const labelOpts: {
            visible: boolean;
            placement: import('../base/enum').SankeyLabelPlacement;
            edgePlacement: import('../base/enum').SankeyEdgeLabelPlacement;
            edgePlacementSpecified: boolean;
            rtl: boolean;
            orientation: SankeyOrientation;
            font: SankeyFontSpec;
            textOf: (node: SankeyNodeInfo) => string;
            templateSizeOf: (node: SankeyNodeInfo) => SankeySize | null;
            nodeWidth: number;
        } = {
            visible: options.label.visible,
            placement: options.label.placement,
            edgePlacement: options.label.edgePlacement,
            edgePlacementSpecified,
            rtl,
            orientation,
            font: options.labelFont,
            textOf,
            templateSizeOf: (node: SankeyNodeInfo) => sizeOf('n', node.id),
            nodeWidth: options.node.width
        };
        const labelReserve: { before: number; after: number; } = computeLabelReserve(graph, options.node.alignment, plotRect, labelOpts);
        return computeLayout(graph, plotRect, {
            nodeWidth: options.node.width,
            nodePadding: options.node.padding,
            alignment: options.node.alignment,
            verticalAlignment: options.node.verticalAlignment,
            sort: options.node.sort,
            curvature: options.link.curvature,
            rtl,
            orientation,
            labelReserve,
            nodeOffsets
        });
    }, [graph, layoutKey, phase, !!series]);

    const visuals: SankeyVisuals | null = useMemo(() => {
        if (!layout || !series) {return null; }
        const labels: import('../utils/layout').SankeyLabelModel[] = options.label.visible
            ? positionLabels(layout, plotRect, {
                placement: options.label.placement,
                edgePlacement: options.label.edgePlacement,
                edgePlacementSpecified,
                rtl,
                orientation,
                font: options.labelFont,
                textOf,
                templateSizeOf: (node: SankeyNodeInfo) => sizeOf('n', node.id),
                nodePadding: options.node.padding
            })
            : [];
        const resolved: SankeyVisuals = resolveVisuals({
            layout,
            labels,
            series,
            node: options.node,
            link: options.link,
            label: options.label,
            theme,
            sankeyId,
            rtl,
            nodeRenderArgs,
            linkRender: root.linkRender,
            labelRender: root.labelRender
        });
        if (options.linkLabel.visible) {
            const format: string = options.linkLabel.format || '${link.value}';
            resolved.linkLabels = layout.links.map((link: SankeyLinkInfo) => {
                const mid: { x: number; y: number; } = linkGeometry(link, vertical, rtl).mid;
                const size: SankeySize | null = sizeOf('l', link.id);
                return {
                    link,
                    x: mid.x,
                    y: mid.y,
                    text: applyTokens(format, linkTokens(link, fmt)),
                    templateSize: size ?? undefined
                };
            });
        }
        return resolved;
    }, [
        layout,
        series,
        options,
        theme,
        sankeyId,
        rtl,
        plotRect,
        orientation,
        vertical,
        textOf,
        sizeOf,
        fmt,
        nodeRenderArgs,
        root.linkRender,
        root.labelRender
    ]);

    const navigationOrder: string[] = useMemo(
        () =>
            layout
                ? layout.columns.flatMap((column: SankeyNodeInfo[]) =>
                    [...column]
                        .sort((a: SankeyNodeInfo, b: SankeyNodeInfo) => (vertical ? a.x0 - b.x0 : a.y0 - b.y0))
                        .map((node: SankeyNodeInfo) => node.id)
                )
                : [],
        [layout, vertical]
    );

    const onMeasure: (sizes: Map<string, SankeySize>) => void = useCallback(
        (sizes: Map<string, SankeySize>) => setTemplateSizes(sizes),
        []
    );

    const value: SankeyLayoutContextValue = useMemo<SankeyLayoutContextValue>(
        () => ({
            phase,
            area,
            plotRect,
            titles: titleResult.layouts,
            legend: legendResult.layout,
            layout,
            visuals,
            options,
            orientation,
            nodeLabelContent,
            linkLabelContent,
            legendContent,
            navigationOrder,
            renderCycle,
            remeasure
        }),
        [
            phase,
            area,
            plotRect,
            titleResult,
            legendResult,
            layout,
            visuals,
            options,
            orientation,
            nodeLabelContent,
            linkLabelContent,
            legendContent,
            navigationOrder,
            renderCycle,
            remeasure
        ]
    );

    return (
        <LayoutContext.Provider value={value}>
            {children}
            <TemplateMeasurer items={measureItems} onMeasure={onMeasure} />
        </LayoutContext.Provider>
    );
}
