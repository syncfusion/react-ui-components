/** Public types for Range Navigator export options. */

import type { PdfPageOrientation } from '../base/enum';
import { getPrintContent, printContent } from './helper';
import { exportRangeNavigator } from './export-renderer';
/** Supported export formats */
/** @private */
export type ExportFormat = 'PNG' | 'JPEG' | 'SVG' | 'PDF';

/** Interface for export options */
/** @private */
export interface ExportOptions {
    /** Array of SVG elements to export */
    sources: SVGSVGElement[];
    /** Export format */
    type: ExportFormat;
    /** Output file name (without extension) */
    fileName: string;
    /** PDF page orientation */
    orientation: PdfPageOrientation;
    /** Optional custom export width in pixels */
    width?: number;
    /** Optional custom export height in pixels */
    height?: number;
    /** Stack sources vertically (true) or horizontally (false) */
    isVertical: boolean;
    /** Active theme name, used to resolve the export background */
    theme?: string;
}

/**
 * Opens the provided Range Navigator element in a new browser window and triggers the browser's print dialog.
 *
 * @param {HTMLDivElement | null | undefined} element - The Range Navigator element to print.
 *   This must be a fully initialized component root DOM node.
 * @param {string[] | string | Element} elements - Optional elements to print instead of the full component.
 *   Accepts a single element ID, an array of element IDs, or a DOM element reference.
 * @returns {void} Opens a new browser window and invokes the print dialog.
 *
 * @example
 * ```tsx
 * import { print } from '@syncfusion/react-rangenavigator';
 *
 * const rangeRef = useRef<RangeNavigatorRef>(null);
 * <button onClick={() => print(rangeRef.current?.element)}>Print</button>
 * ```
 *
 */
export function print(element: HTMLDivElement | null | undefined, elements?: string[] | string | Element): void {
    if (!element) { return; }

    const printWindow: Window | null = window.open(
        '', 'print', 'height=' + window.outerHeight + ',width=' + window.outerWidth + ',tabbar=no'
    );
    if (!printWindow) { return; }
    printWindow.moveTo(0, 0);
    printWindow.resizeTo(screen.availWidth, screen.availHeight);

    // Extract theme from the element's data attribute or default to 'Material'
    const themeAttr: string = element.getAttribute('data-theme') || 'Material';
    const htmlContent: Element = getPrintContent(element, themeAttr, elements);
    printContent(htmlContent, printWindow);
}

/**
 * Exports the given Range Navigator in the specified format.
 *
 * Supported formats:
 * - `'PNG'`: Portable Network Graphics
 * - `'JPEG'`: JPEG image
 * - `'SVG'`: Scalable Vector Graphics
 * - `'PDF'`: Portable Document Format
 *
 * @param {HTMLDivElement | null | undefined} element - The Range Navigator root element to export.
 *   The component must be initialized and contain its rendered SVG. If not, the export is skipped.
 * @param {ExportFormat} type - The desired export format.
 * @param {string} fileName - The name of the exported file, without an extension.
 * @param {PdfPageOrientation} orientation - Optional page orientation for the exported PDF document.
 *   Applicable only when `type` is `'PDF'`. Defaults to `'Landscape'`.
 * @param {number} width - Optional custom export width in pixels. Defaults to the element width.
 * @param {number} height - Optional custom export height in pixels. Defaults to the element height.
 * @param {boolean} isVertical - Whether multiple export sources are stacked vertically (`true`) or horizontally (`false`).
 *   Defaults to `true`.
 * @returns {void} Triggers a browser download.
 *
 * @example
 * ```tsx
 * import { export as rangeExport } from '@syncfusion/react-rangenavigator';
 *
 * const rangeRef = useRef<RangeNavigatorRef>(null);
 * <button onClick={() => rangeExport(rangeRef.current?.element, 'PDF', 'range-navigator')}>
 *   Export as PDF
 * </button>
 * ```
 * @private
 */
export function exportRangeNavigatorElement(
    element: HTMLDivElement | null | undefined,
    type: ExportFormat,
    fileName: string,
    orientation?: PdfPageOrientation,
    width?: number,
    height?: number,
    isVertical?: boolean
): void {
    if (!element) { return; }


    // Tooltips render their own SVG before the navigator SVG. Select the
    // root navigator SVG explicitly instead of querySelector('svg'), which
    // can accidentally export only a tooltip.
    const expectedSvgId: string = element.id ? element.id + '_svg' : '';
    const svgElements: SVGSVGElement[] = Array.from(element.querySelectorAll('svg'));
    const svgElement: SVGSVGElement | undefined =
        svgElements.find((svg: SVGSVGElement) => expectedSvgId && svg.id === expectedSvgId) ||
        svgElements.find((svg: SVGSVGElement) => !svg.closest('.ejSVGTooltip'));

    if (!svgElement) {
        console.warn('No Range Navigator SVG element found in the supplied element');
        return;
    }

    // Tooltip SVGs live in absolutely positioned sibling containers. Merge
    // their visible contents into the navigator SVG at their on-screen position
    // so all image/PDF formats use the same complete export source.
    const exportSvg: SVGSVGElement = composeNavigatorExportSvg(element, svgElement);
    exportRangeNavigator({
        sources: [exportSvg],
        type,
        fileName,
        orientation: orientation || 'Landscape',
        width,
        height,
        isVertical: isVertical === undefined ? true : isVertical,
        theme: element.getAttribute('data-theme') || 'Material'
    });
}

/**
 * Exports the given Range Navigator in the specified format.
 *
 * Supported formats:
 * - `'PNG'`: Portable Network Graphics
 * - `'JPEG'`: JPEG image
 * - `'SVG'`: Scalable Vector Graphics
 * - `'PDF'`: Portable Document Format
 *
 * @param {HTMLDivElement | null | undefined} element - The Range Navigator root element to export.
 *   The component must be initialized and contain its rendered SVG. If not, the export is skipped.
 * @param {ExportFormat} type - The desired export format.
 * @param {string} fileName - The name of the exported file, without an extension.
 * @param {PdfPageOrientation} orientation - Optional page orientation for the exported PDF document.
 *   Applicable only when `type` is `'PDF'`. Defaults to `'Landscape'`.
 * @param {number} width - Optional custom export width in pixels. Defaults to the element width.
 * @param {number} height - Optional custom export height in pixels. Defaults to the element height.
 * @param {boolean} isVertical - Whether multiple export sources are stacked vertically (`true`) or horizontally (`false`).
 *   Defaults to `true`.
 * @returns {void} Triggers a browser download.
 *
 *
 */
export function rangeNavigatorExport(
    element: HTMLDivElement | null | undefined,
    type: ExportFormat,
    fileName: string,
    orientation?: PdfPageOrientation,
    width?: number,
    height?: number,
    isVertical?: boolean

): void {
    exportRangeNavigatorElement(element, type, fileName, orientation, width, height, isVertical);
}
/**
 * Creates a combined SVG containing the Range Navigator and its visible tooltips.
 *
 * Clones the main Range Navigator SVG and appends visible tooltip SVG elements
 * while preserving their positions, dimensions, coordinate system, and opacity.
 * The original DOM elements are not modified.
 *
 * @param {HTMLDivElement} element - The Range Navigator root DOM element.
 * @param {SVGSVGElement} navigatorSvg - The main Range Navigator SVG element.
 * @returns {SVGSVGElement} The combined SVG element containing the navigator and tooltips.
 * @private
 */
export function composeNavigatorExportSvg(
    element: HTMLDivElement,
    navigatorSvg: SVGSVGElement
): SVGSVGElement {
    const clone: SVGSVGElement =
        navigatorSvg.cloneNode(true) as SVGSVGElement;

    const svgNamespace: string =
        'http://www.w3.org/2000/svg';

    const navigatorBounds: DOMRect =
        navigatorSvg.getBoundingClientRect();

    const navigatorWidth: number =
        Number.parseFloat(navigatorSvg.getAttribute('width') || '') ||
        navigatorSvg.viewBox?.baseVal?.width ||
        navigatorBounds.width;

    const navigatorHeight: number =
        Number.parseFloat(navigatorSvg.getAttribute('height') || '') ||
        navigatorSvg.viewBox?.baseVal?.height ||
        navigatorBounds.height;

    if (!navigatorWidth || !navigatorHeight) {
        return clone;
    }

    // Preserve the original SVG coordinate system.
    const viewBox: SVGRect | undefined =
        navigatorSvg.viewBox?.baseVal;

    const originX: number = viewBox?.x || 0;
    const originY: number = viewBox?.y || 0;

    const scaleX: number =
        navigatorBounds.width > 0
            ? navigatorWidth / navigatorBounds.width
            : 1;

    const scaleY: number =
        navigatorBounds.height > 0
            ? navigatorHeight / navigatorBounds.height
            : 1;

    // Find tooltip containers.
    const tooltips: NodeListOf<HTMLElement> =
        element.querySelectorAll<HTMLElement>('.ejSVGTooltip');

    tooltips.forEach((tooltip: HTMLElement): void => {
        const tooltipSvg: SVGSVGElement | null =
            tooltip.querySelector('svg');

        if (
            !tooltipSvg ||
            tooltip.style.display === 'none' ||
            tooltip.style.visibility === 'hidden' ||
            tooltip.style.opacity === '0' ||
            tooltipSvg.style.opacity === '0'
        ) {
            return;
        }

        // Calculate tooltip position relative to the navigator.
        const bounds: DOMRect =
            tooltip.getBoundingClientRect();

        const left: number =
            bounds.width || bounds.height
                ? (bounds.left - navigatorBounds.left) * scaleX
                : Number.parseFloat(tooltip.style.left || '0') * scaleX;

        const top: number =
            bounds.width || bounds.height
                ? (bounds.top - navigatorBounds.top) * scaleY
                : Number.parseFloat(tooltip.style.top || '0') * scaleY;

        const overlay: SVGGElement = document.createElementNS(
            svgNamespace,
            'g'
        ) as SVGGElement;

        overlay.setAttribute(
            'transform',
            `translate(${originX + left} ${originY + top})`
        );

        // Preserve tooltip opacity.
        const opacity: number = Number.parseFloat(
            window.getComputedStyle(tooltip).opacity
        );

        if (Number.isFinite(opacity) && opacity < 1) {
            overlay.setAttribute(
                'opacity',
                String(opacity)
            );
        }

        // Clone tooltip SVG to avoid modifying the original DOM.
        const tooltipClone: SVGSVGElement =
            tooltipSvg.cloneNode(true) as SVGSVGElement;

        tooltipClone.removeAttribute('id');

        overlay.appendChild(tooltipClone);
        clone.appendChild(overlay);
    });

    return clone;
}
