/**
 * Export (PNG, JPEG, SVG, PDF) and print of the composition: chart, drawing overlay and Range Navigator.
 */
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { IRangeNavigator } from '@syncfusion/react-rangenavigator';
import type { PdfPageOrientation } from '@syncfusion/pdf-export';
import type { DrawingToolRef } from '../../drawing-tool';
import type { StockChartExportType } from '../base/enum';
import {
    composeSvg, exportSvg, legendLayer, printElement, type ExportLayer, type PdfExportOptions
} from '../utils/export';
import type { IPdfTextArgs } from '../base/internal-interfaces';
import { buildDataTable, exportDataTable, type DataExportSeries } from '../utils/data-export';
import type { NumericRange } from '../base/internal-interfaces';

/**
 * Elements of the composition.
 *
 * @private
 */
export interface CompositionRefs {
    root: RefObject<HTMLDivElement | null>;
    container: RefObject<HTMLDivElement | null>;
    navigator: RefObject<IRangeNavigator | null>;
    drawing: RefObject<DrawingToolRef | null>;
}

/**
 * Export and print actions.
 *
 * @private
 */
export interface ExportPrint {
    exportComposition: (
        type: StockChartExportType,
        fileName: string,
        orientation?: PdfPageOrientation,
        header?: IPdfTextArgs,
        footer?: IPdfTextArgs
    ) => void;
    printComposition: () => void;
}

interface StockChartActionElement extends HTMLDivElement {
    stockChartActions?: ExportPrint;
}

/**
 * Layers of the composition relative to the chart container.
 *
 * @param {CompositionRefs} refs - Elements.
 * @param {string} chartId - Chart id.
 * @returns {ExportLayer[] | null} The layers, or `null` when the chart is not rendered.
 * @private
 */
export function compositionLayers(refs: CompositionRefs, chartId: string): ExportLayer[] | null {
    const container: HTMLDivElement | null = refs.container.current;
    const chartSvg: SVGSVGElement | null | undefined = container?.querySelector<SVGSVGElement>('[id="' + chartId + '_svg"]') ??
        container?.querySelector<SVGSVGElement>('.sf-stock-chart-chart-host svg');
    if (!refs.root.current || !container || !chartSvg) {
        return null;
    }
    const origin: DOMRect = container.getBoundingClientRect();
    const layer: (svg: SVGSVGElement) => ExportLayer = (svg: SVGSVGElement): ExportLayer => {
        const r: DOMRect = svg.getBoundingClientRect();
        return { svg, x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height };
    };
    const overlay: SVGSVGElement | null = refs.drawing.current?.getExportSource() ?? null;
    const legends: ExportLayer[] = Array.from(container.querySelectorAll<HTMLElement>('.sf-stock-chart-legend')).flatMap(
        (legend: HTMLElement): ExportLayer[] => {
            const r: DOMRect = legend.getBoundingClientRect();
            return r.width && r.height ? [legendLayer(legend, r.left - origin.left, r.top - origin.top, r.width, r.height)] : [];
        });
    // The Range Navigator element is its wrapper div; the drawn SVG is the wrapper's direct child. Its tooltip SVGs come
    // earlier in the DOM and must not be taken instead.
    const navigatorRoot: Element | null = refs.navigator.current?.element ?? null;
    const navigator: SVGSVGElement | null = navigatorRoot?.tagName.toLowerCase() === 'svg' ? navigatorRoot as SVGSVGElement :
        navigatorRoot?.querySelector<SVGSVGElement>(':scope > svg') ?? null;
    const layers: ExportLayer[] = [
        layer(chartSvg), ...(overlay ? [layer(overlay)] : []), ...legends, ...(navigator ? [layer(navigator)] : [])
    ];
    // The drawing toolbar can sit left of the chart and push the navigator to a negative x: start the composition at the top-left.
    const minX: number = Math.min(...layers.map((l: ExportLayer): number => l.x));
    const minY: number = Math.min(...layers.map((l: ExportLayer): number => l.y));
    return layers.map((l: ExportLayer): ExportLayer => ({ ...l, x: l.x - minX, y: l.y - minY }));
}

/**
 * Whether a button's box crosses an edge of an ancestor that clips its content on screen. The root counts as a clip,
 * because the print clone lifts its overflow. Such a button is only partly visible on screen, so it must not show in print.
 *
 * @param {HTMLElement} button - Live button.
 * @param {HTMLElement} root - Live Stock Chart root.
 * @returns {boolean} True when the button is cut by a clipping ancestor.
 */
function isCutByClip(button: HTMLElement, root: HTMLElement): boolean {
    const box: DOMRect = button.getBoundingClientRect();
    for (let node: HTMLElement | null = button.parentElement; node; node = node.parentElement) {
        const style: CSSStyleDeclaration = getComputedStyle(node);
        if (node === root || /hidden|auto|scroll|clip/.test(style.overflowX + ' ' + style.overflowY)) {
            const clip: DOMRect = node.getBoundingClientRect();
            const outside: boolean = box.left < clip.left - 1 || box.right > clip.right + 1 ||
                box.top < clip.top - 1 || box.bottom > clip.bottom + 1;
            if (box.width && outside) {
                return true;
            }
        }
        if (node === root) { break; }
    }
    return false;
}

/**
 * Export and print of the Stock Chart.
 *
 * @param {CompositionRefs} refs - Elements.
 * @param {string} chartId - Chart id.
 * @param {string} background - Background.
 * @param {string} fontFamily - Font family.
 * @param {DataExportSeries[]} series - Series to export.
 * @param {NumericRange | null} visibleRange - Visible data range.
 * @param {string} timeZone - Display time zone.
 * @returns {ExportPrint} The actions.
 * @private
 */
export function useExportPrint(refs: CompositionRefs, chartId: string, background: string,
                               fontFamily: string, series: DataExportSeries[], visibleRange: NumericRange | null,
                               timeZone: string): ExportPrint {
    const exportComposition: ExportPrint['exportComposition'] = useCallback((type: StockChartExportType, fileName: string,
                                                                             orientation?: PdfPageOrientation,
                                                                             header?: IPdfTextArgs,
                                                                             footer?: IPdfTextArgs): void => {
        if (type === 'CSV' || type === 'XLSX') {
            const name: string = fileName || 'StockChart';
            const table: ReturnType<typeof buildDataTable> = buildDataTable(series, visibleRange);
            void exportDataTable(table, type, name, timeZone).catch((): void => undefined);
            return;
        }
        const layers: ExportLayer[] | null = compositionLayers(refs, chartId);
        if (!layers) { return; }
        const name: string = fileName || 'StockChart';
        const width: number = Math.max(...layers.map((l: ExportLayer): number => l.x + l.width));
        const height: number = Math.max(...layers.map((l: ExportLayer): number => l.y + l.height));
        const pdfOptions: PdfExportOptions | undefined = type === 'PDF' && (orientation || header || footer) ?
            { orientation, header, footer } : undefined;
        void exportSvg(composeSvg(layers, width, height, background, fontFamily), type, name, background, pdfOptions)
            .catch((): void => undefined);
    }, [refs, chartId, background, fontFamily, series, visibleRange, timeZone]);
    const printCleanup: RefObject<(() => void) | null> = useRef<(() => void) | null>(null);
    useEffect((): (() => void) => (): void => printCleanup.current?.(), []);
    const printComposition: () => void = useCallback((): void => {
        const root: HTMLDivElement | null = refs.root.current;
        if (!root) { return; }
        const rect: DOMRect = root.getBoundingClientRect();
        const cut: HTMLElement[] = Array.from(root.querySelectorAll<HTMLElement>('button'))
            .filter((b: HTMLElement): boolean => isCutByClip(b, root));
        cut.forEach((b: HTMLElement): void => b.setAttribute('data-print-cut', ''));
        const clone: HTMLElement = root.cloneNode(true) as HTMLElement;
        cut.forEach((b: HTMLElement): void => b.removeAttribute('data-print-cut'));
        clone.querySelectorAll('[data-print-cut]').forEach((el: Element): void => { el.parentNode?.removeChild(el); });
        clone.removeAttribute('id');
        clone.querySelectorAll('[id]').forEach((el: Element): void => el.setAttribute('id', 'print_' + el.getAttribute('id')));
        clone.querySelectorAll('.sf-stock-chart-menu, .sf-drawing-text-editor, .sf-stock-chart-drawing-capture, .sc-dialog-backdrop, .sf-drawing-dialog-backdrop, .sf-stock-chart-toolbar-nav-button, .sf-drawing-palette-more')
            .forEach((el: Element): void => { el.parentNode?.removeChild(el); });
        clone.style.width = Math.round(rect.width) + 'px';
        clone.style.height = Math.round(rect.height) + 'px';
        clone.style.position = 'relative';
        clone.style.overflow = 'visible';
        printCleanup.current?.();
        printCleanup.current = printElement(clone, background);
    }, [refs, background]);
    useEffect((): (() => void) | undefined => {
        const root: HTMLDivElement | null = refs.root.current;
        if (!root) { return undefined; }
        const actionRoot: StockChartActionElement = root as StockChartActionElement;
        const actions: ExportPrint = { exportComposition, printComposition };
        actionRoot.stockChartActions = actions;
        return (): void => {
            if (actionRoot.stockChartActions === actions) { delete actionRoot.stockChartActions; }
        };
    }, [refs, exportComposition, printComposition]);
    return { exportComposition, printComposition };
}
