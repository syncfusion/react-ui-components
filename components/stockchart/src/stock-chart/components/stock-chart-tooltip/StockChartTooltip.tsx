/**
 * Renderer of the Stock Chart tooltip. Like the Chart component (`TooltipRenderer.tsx`) it draws the tooltip with the
 * `Tooltip` of `@syncfusion/react-svg-tooltip`: in an SVG overlay, or in a `div` overlay when a `template` is set.
 * The content model is resolved by `resolveTooltip` (hit testing, shared / non-shared content, tokens, events); this
 * file only positions and draws it:
 * * `Fixed` - pinned to the top-left corner of the plot area (or to `location`), no arrow.
 * * `Nearest` - follows the pointer (the same settings the Chart uses for `followPointer`).
 * It also implements the fade-out of touch / pen interaction (`fadeOutMode`, `fadeOutDuration`).
 */
import {
    Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore,
    type ComponentProps, type JSX, type ReactNode, type RefObject
} from 'react';
import { Tooltip, type TooltipRefHandle } from '@syncfusion/react-svg-tooltip';
import type { StockChartTheme, StockChartTooltipPhase } from '../../base/enum';
import type { StockChartFontProps, StockChartTooltipItem } from '../../base/interfaces';
import type { StockChartThemeStyle } from '../../utils/theme';
import type { ResolvedTooltipSettings, TooltipModel } from './StockChartTooltipModel';
import type { TooltipState, TooltipStore } from './StockChartTooltipStore';

type SvgTooltipProps = ComponentProps<typeof Tooltip>;

/** @private */
export interface StockChartTooltipRendererProps {
    id: string;
    store: TooltipStore;
    settings: ResolvedTooltipSettings;
    themeStyle: StockChartThemeStyle;
    theme?: StockChartTheme;
    enableRtl: boolean;
    /** Plot area relative to the chart container. */
    plot: { x: number; y: number; width: number; height: number } | null;
    /** Size of the chart container. */
    size: { width: number; height: number } | null;
    /** The chart container; used for press / drag tracking. */
    container: HTMLElement | null;
    /** Hides the tooltip (drawing tools active, interaction in progress). */
    suspended: boolean;
}

const EDGE: number = 4;
const FIXED_OFFSET: number = 5;
/** Time the SVG tooltip needs to fade out before it is removed. */
const FADE_MS: number = 320;

/**
 * Renders the markup subset of tooltip texts (`<b>`, `<i>`, `<br/>`) as React nodes; any other markup is shown as text.
 * Used by templates that want to show the model texts.
 *
 * @param {string} text - Tooltip text.
 * @returns {ReactNode} Nodes.
 * @private
 */
export function renderMarkup(text: string): ReactNode {
    const parts: string[] = text.split(/(<br\s*\/?>|<\/?b>|<\/?i>)/i);
    const out: ReactNode[] = [];
    let bold: boolean = false;
    let italic: boolean = false;
    parts.forEach((part: string, i: number) => {
        const tag: string = part.toLowerCase();
        if (/^<br\s*\/?>$/.test(tag)) { out.push(<br key={i} />); return; }
        if (tag === '<b>') { bold = true; return; }
        if (tag === '</b>') { bold = false; return; }
        if (tag === '<i>') { italic = true; return; }
        if (tag === '</i>') { italic = false; return; }
        if (!part) { return; }
        let node: ReactNode = part;
        if (italic) { node = <i>{node}</i>; }
        if (bold) { node = <b>{node}</b>; }
        out.push(<Fragment key={i}>{node}</Fragment>);
    });
    return out;
}

/**
 * Constrains a tooltip coordinate to the available chart bounds.
 *
 * @param {number} value - Coordinate to constrain.
 * @param {number} min - Minimum coordinate.
 * @param {number} max - Maximum coordinate.
 * @returns {number} Constrained coordinate.
 * @private
 */
function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, Math.max(min, max)));
}

/**
 * Maps the Stock Chart font settings to the text style of the SVG tooltip.
 *
 * @param {ResolvedTooltipSettings} settings - Tooltip settings.
 * @param {StockChartThemeStyle} themeStyle - Theme colors / font.
 * @returns {Object} Text style.
 * @private
 */
export function toTextStyle(settings: ResolvedTooltipSettings, themeStyle: StockChartThemeStyle): SvgTooltipProps['textStyle'] {
    const font: StockChartFontProps = settings.textStyle || {};
    return {
        size: font.fontSize || '12px',
        color: font.color,
        fontFamily: font.fontFamily || themeStyle.fontFamily,
        fontStyle: font.fontStyle,
        fontWeight: font.fontWeight,
        opacity: font.opacity
    };
}

/**
 * Computes the location handed to the SVG tooltip and whether it is pinned.
 *
 * @param {ResolvedTooltipSettings} settings - Tooltip settings.
 * @param {object} plot - Plot area.
 * @param {number} plot.x - Plot area's left coordinate.
 * @param {number} plot.y - Plot area's top coordinate.
 * @param {number} plot.width - Plot area width.
 * @param {number} plot.height - Plot area height.
 * @param {object} anchor - Pointer position.
 * @param {number} anchor.x - Pointer's horizontal coordinate.
 * @param {number} anchor.y - Pointer's vertical coordinate.
 * @param {object} box - Measured tooltip box.
 * @param {number} box.width - Tooltip box width.
 * @param {number} box.height - Tooltip box height.
 * @param {object} size - Chart size.
 * @param {number} size.width - Chart width.
 * @param {number} size.height - Chart height.
 * @param {boolean} enableRtl - RTL flag.
 * @returns {Object} Location.
 * @private
 */
export function resolveTooltipLocation(settings: ResolvedTooltipSettings, plot: { x: number; y: number; width: number; height: number },
                                       anchor: { x: number; y: number }, box: { width: number; height: number },
                                       size: { width: number; height: number }, enableRtl: boolean): { x: number; y: number } {
    if (settings.position === 'Nearest') { return { x: anchor.x, y: anchor.y }; }
    const left: number = settings.location?.x ?? (enableRtl ? plot.x + plot.width - FIXED_OFFSET - box.width : plot.x + FIXED_OFFSET);
    const top: number = settings.location?.y ?? plot.y + FIXED_OFFSET;
    return {
        x: clamp(left, EDGE, size.width - box.width - EDGE),
        y: clamp(top, EDGE, size.height - box.height - EDGE)
    };
}

/**
 * Renders the chart tooltip from the current tooltip store state.
 *
 * @param {StockChartTooltipRendererProps} props - Tooltip renderer settings and chart state.
 * @returns {JSX.Element | null} Rendered tooltip, or `null` when it is hidden.
 * @private
 */
export function StockChartTooltipRenderer(props: StockChartTooltipRendererProps): JSX.Element | null {
    const { store, settings, themeStyle, plot, size } = props;
    const state: TooltipState = useSyncExternalStore(store.subscribe, store.get, store.get);
    const lastRef: RefObject<{ model: TooltipModel; x: number; y: number } | null> =
        useRef<{ model: TooltipModel; x: number; y: number } | null>(null);
    const tooltipRef: RefObject<TooltipRefHandle | null> = useRef<TooltipRefHandle>(null);
    const layerRef: RefObject<(SVGSVGElement & HTMLDivElement) | null> = useRef<SVGSVGElement & HTMLDivElement>(null);
    const [phase, setPhase] = useState<StockChartTooltipPhase>('hidden');
    const [pressed, setPressed] = useState<boolean>(false);
    const [box, setBox] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

    if (state.model) { lastRef.current = { model: state.model, x: state.x, y: state.y }; }

    // Visibility: live while there is a model; touch / pen interaction honors `fadeOutMode`.
    useEffect(() => {
        if (state.model) { setPhase('visible'); tooltipRef.current?.fadeIn(); return undefined; }
        if (!lastRef.current) { setPhase('hidden'); return undefined; }
        if (state.pointerType === 'mouse') { setPhase('hidden'); lastRef.current = null; return undefined; }
        if (settings.fadeOutMode === 'Click') { return undefined; }
        let remove: number | undefined;
        const timer: number = window.setTimeout(() => {
            setPhase('fading');
            tooltipRef.current?.fadeOut();
            remove = window.setTimeout(() => { setPhase('hidden'); lastRef.current = null; }, FADE_MS);
        }, settings.fadeOutDuration);
        return () => { window.clearTimeout(timer); window.clearTimeout(remove); };
    }, [state, settings.fadeOutMode, settings.fadeOutDuration]);

    // A press hides the tooltip while the chart is panned / zoomed; `Click` mode dismisses a retained tooltip.
    useEffect(() => {
        const el: HTMLElement | null = props.container;
        if (!el) { return undefined; }
        const down: (e: PointerEvent) => void = (e: PointerEvent): void => {
            if (e.pointerType === 'mouse') { setPressed(true); }
            if (!store.get().model) { setPhase('hidden'); lastRef.current = null; }
        };
        const up: () => void = (): void => setPressed(false);
        el.addEventListener('pointerdown', down);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
        return () => {
            el.removeEventListener('pointerdown', down);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
        };
    }, [props.container, store]);

    const live: TooltipModel | null = props.suspended || pressed ? null :
        (state.model ?? (phase === 'hidden' ? null : lastRef.current?.model ?? null));
    const anchor: { x: number; y: number } = state.model ? state :
        (lastRef.current ? { x: lastRef.current.x, y: lastRef.current.y } : state);

    // Measure the drawn tooltip (needed to clamp a pinned tooltip and to pin it to the right edge in RTL).
    useLayoutEffect(() => {
        const node: Element | null = layerRef.current?.querySelector('[id$="_path"], [id$="parent_template"]') ?? null;
        if (!node) { return; }
        const rect: DOMRect = node.getBoundingClientRect();
        const width: number = Math.round(rect.width);
        const height: number = Math.round(rect.height);
        setBox((prev: { width: number; height: number }) => (prev.width === width && prev.height === height ? prev : { width, height }));
    });

    if (!settings.enable || !live || !plot || !size) { return null; }

    const isNearest: boolean = settings.position === 'Nearest';
    const location: { x: number; y: number } = resolveTooltipLocation(settings, plot, anchor, box, size, props.enableRtl);
    const hasTemplate: boolean = !!settings.template;
    const showMarkers: boolean = settings.showMarker && !hasTemplate;
    const tooltipProps: SvgTooltipProps = {
        ref: tooltipRef,
        header: live.header,
        content: live.items.map((item: StockChartTooltipItem): string => item.text),
        shared: live.shared,
        location,
        areaBounds: { x: 0, y: 0, width: size.width, height: size.height },
        isFixed: !isNearest,
        inverted: isNearest,
        arrowPadding: 0,
        offset: 0,
        shapes: showMarkers ? live.items.map(() => 'Circle' as const) : [],
        palette: live.items.map((item: StockChartTooltipItem): string => item.series.color),
        markerSize: 7,
        fill: settings.fill,
        opacity: settings.opacity,
        border: settings.border,
        textStyle: toTextStyle(settings, themeStyle),
        enableAnimation: settings.enableAnimation && !isNearest,
        duration: settings.duration,
        isTextWrap: settings.enableTextWrap,
        showHeaderLine: settings.showHeaderLine,
        enableShadow: false,
        enableRTL: props.enableRtl,
        controlName: 'Chart',
        theme: props.theme,
        template: hasTemplate ? settings.template : undefined,
        data: hasTemplate ? {
            header: live.header, shared: live.shared, items: live.items, x: live.x, pointIndex: live.pointIndex
        } : undefined
    };

    return (
        <>
            {live.marker && (
                <span
                    className="sf-stock-chart-tooltip-marker"
                    data-export="false"
                    style={{ left: live.marker.x, top: live.marker.y, background: live.marker.color }}
                />
            )}
            {hasTemplate ? (
                <div
                    ref={layerRef}
                    id={props.id + '_tooltip'}
                    className="sf-stock-chart-tooltip-layer sf-stock-chart-tooltip-layer-html"
                    role="tooltip"
                    data-export="false"
                    style={{ width: size.width, height: size.height }}
                >
                    <Tooltip {...tooltipProps} />
                </div>
            ) : (
                <svg
                    ref={layerRef}
                    id={props.id + '_tooltip'}
                    className="sf-stock-chart-tooltip-layer"
                    role="tooltip"
                    data-export="false"
                    width={size.width}
                    height={size.height}
                >
                    <Tooltip {...tooltipProps} />
                </svg>
            )}
        </>
    );
}
