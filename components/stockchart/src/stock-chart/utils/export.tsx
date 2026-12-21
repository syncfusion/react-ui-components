/**
 * Composition-level export and print of the Stock Chart. The visible SVG layers (Chart, Drawing overlay, Range
 * Navigator) are read from the public DOM of the rendered components, cloned with unique ids and stacked into one
 * SVG that is downloaded as SVG or rasterized to PNG / JPEG / PDF.
 *
 * @private
 */
import {
    PdfBitmap, PdfColor, PdfDocument, PdfFontFamily, PdfPageOrientation, PdfPageTemplateElement, PdfPen,
    PdfSolidBrush, PdfStandardFont, PdfStringFormat, SizeF
} from '@syncfusion/pdf-export';
import { isHeadlessChrome, resolveFileName, triggerBrowserDownload } from './download';
import type { PdfDocumentTemplate, PdfPage } from '@syncfusion/pdf-export';
import type { StockChartExportType } from '../base/enum';
import type { IPdfTextArgs } from '../base/internal-interfaces';

/**
 * One SVG layer of the composition, positioned in composition pixels.
 *
 * @private
 */
export interface ExportLayer {
    svg: SVGSVGElement;
    x: number;
    y: number;
    width: number;
    height: number;
}

const SVG_NS: string = 'http://www.w3.org/2000/svg';

/** Computed font and colour properties copied onto each legend text node, so it keeps its look outside the page's style sheets. */
const TEXT_FONT_PROPERTIES: string[] = ['color', 'font-family', 'font-size', 'font-weight', 'font-style'];

/**
 * Builds an SVG layer for a legend. Each visible text node is drawn as SVG `text` at its on-screen position, with its computed
 * colour and font. No `foreignObject` is used: it would taint the canvas and block PNG, JPEG and PDF output. Interactive
 * controls and screen-reader text are left out.
 *
 * @param {HTMLElement} element - Live legend element.
 * @param {number} x - Left position in composition pixels.
 * @param {number} y - Top position in composition pixels.
 * @param {number} width - Width in composition pixels.
 * @param {number} height - Height in composition pixels.
 * @returns {ExportLayer} The layer.
 * @private
 */
export function legendLayer(element: HTMLElement, x: number, y: number, width: number, height: number): ExportLayer {
    const origin: DOMRect = element.getBoundingClientRect();
    const svg: SVGSVGElement = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
    svg.setAttribute('width', String(Math.round(width)));
    svg.setAttribute('height', String(Math.round(height)));
    const walker: TreeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node: Node | null = walker.nextNode(); node; node = walker.nextNode()) {
        const parent: Element | null = node.parentElement;
        const content: string = (node.textContent ?? '').trim();
        if (!parent || !content || parent.closest('button, .sf-sr-only')) { continue; }
        const computed: CSSStyleDeclaration = window.getComputedStyle(parent);
        // Visually hidden text (screen-reader copies) is clipped on screen and must not be drawn twice.
        if (computed.clip.startsWith('rect(')) { continue; }
        const range: Range = document.createRange();
        range.selectNodeContents(node);
        const bounds: DOMRect = range.getBoundingClientRect();
        const text: SVGTextElement = document.createElementNS(SVG_NS, 'text') as SVGTextElement;
        text.setAttribute('x', String(bounds.left - origin.left));
        text.setAttribute('y', String(bounds.top - origin.top));
        text.setAttribute('dominant-baseline', 'hanging');
        for (const property of TEXT_FONT_PROPERTIES) { text.style.setProperty(property, computed.getPropertyValue(property)); }
        // SVG text is painted with `fill`, not CSS `color`: without it the text falls back to black, invisible on dark backgrounds.
        text.style.setProperty('fill', computed.color);
        text.textContent = content;
        svg.appendChild(text);
    }
    return { svg, x, y, width, height };
}

/**
 * Prefixes every id of a cloned SVG tree and rewrites the `url(#id)` / `#id` references, so several layers can be
 * combined without duplicate ids.
 *
 * @param {Element} root - Cloned tree.
 * @param {string} prefix - Unique prefix.
 * @returns {void}
 */
function prefixIds(root: Element, prefix: string): void {
    const ids: Map<string, string> = new Map();
    const all: Element[] = [root, ...Array.from(root.querySelectorAll('*'))];
    const used: Set<string> = new Set();
    for (const el of all) {
        const id: string | null = el.getAttribute('id');
        if (id) {
            let next: string = prefix + id;
            // Ids repeated inside one source (the packaged Chart renders some ids twice) are made unique;
            // references keep resolving to the first element, as they did in the source document.
            let n: number = 1;
            while (used.has(next)) { next = prefix + id + '_' + (n++); }
            used.add(next);
            if (!ids.has(id)) { ids.set(id, next); }
            el.setAttribute('id', next);
        }
    }
    if (!ids.size) { return; }
    const urlPattern: RegExp = /url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/g;
    for (const el of all) {
        for (const attr of Array.from(el.attributes)) {
            if (attr.name === 'id') { continue; }
            if (attr.value.indexOf('url(') > -1) {
                el.setAttribute(attr.name, attr.value.replace(urlPattern, (match: string, ref: string) => {
                    const mapped: string | undefined = ids.get(ref);
                    return mapped ? 'url(#' + mapped + ')' : match;
                }));
            } else if ((attr.name === 'href' || attr.name === 'xlink:href') && attr.value.charAt(0) === '#') {
                const mapped: string | undefined = ids.get(attr.value.substring(1));
                if (mapped) { el.setAttribute(attr.name, '#' + mapped); }
            }
        }
    }
}

/** Computed font and paint properties copied onto SVG text nodes. */
const SVG_TEXT_PROPERTIES: string[] = ['fill', 'font-family', 'font-size', 'font-weight', 'font-style'];

/**
 * Copies the computed colours of a live SVG tree onto its clone, which is walked in the same order. Text nodes keep their
 * fill and font, and classed nodes keep their fill and stroke, so colours that come from a style sheet (the theme's text,
 * axis and grid colours) survive when the SVG is used as an image.
 *
 * @param {Element} source - Live SVG element.
 * @param {Element} target - Clone of the live element.
 * @returns {void}
 */
function inlineSvgPaint(source: Element, target: Element): void {
    if (source.namespaceURI !== SVG_NS) { return; }
    const isText: boolean = source.tagName === 'text' || source.tagName === 'tspan';
    if (isText || source.hasAttribute('class')) {
        const computed: CSSStyleDeclaration = window.getComputedStyle(source);
        const style: CSSStyleDeclaration = (target as SVGElement).style;
        for (const property of isText ? SVG_TEXT_PROPERTIES : ['fill', 'stroke']) {
            const value: string = computed.getPropertyValue(property);
            if (value) { style.setProperty(property, value); }
        }
    }
    let targetChild: Element | null = target.firstElementChild;
    for (const child of Array.from(source.children)) {
        if (targetChild) { inlineSvgPaint(child, targetChild); }
        targetChild = targetChild?.nextElementSibling ?? null;
    }
}

/**
 * Builds the combined SVG of the layers.
 *
 * @param {ExportLayer[]} layers - Layers in paint order.
 * @param {number} width - Composition width.
 * @param {number} height - Composition height.
 * @param {string} background - Background color.
 * @param {string} fontFamily - Fallback font family.
 * @returns {SVGSVGElement} The combined SVG.
 * @private
 */
export function composeSvg(layers: ExportLayer[], width: number, height: number, background: string, fontFamily: string): SVGSVGElement {
    const combined: SVGSVGElement = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
    combined.setAttribute('xmlns', SVG_NS);
    combined.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    combined.setAttribute('width', String(Math.round(width)));
    combined.setAttribute('height', String(Math.round(height)));
    combined.setAttribute('viewBox', '0 0 ' + Math.round(width) + ' ' + Math.round(height));
    combined.setAttribute('font-family', fontFamily);
    const bg: SVGRectElement = document.createElementNS(SVG_NS, 'rect') as SVGRectElement;
    bg.setAttribute('x', '0');
    bg.setAttribute('y', '0');
    bg.setAttribute('width', '100%');
    bg.setAttribute('height', '100%');
    bg.setAttribute('fill', background);
    combined.appendChild(bg);
    layers.forEach((layer: ExportLayer, index: number) => {
        const clone: SVGSVGElement = layer.svg.cloneNode(true) as SVGSVGElement;
        inlineSvgPaint(layer.svg, clone);
        prefixIds(clone, 'sc' + index + '_');
        clone.setAttribute('x', String(Math.round(layer.x)));
        clone.setAttribute('y', String(Math.round(layer.y)));
        clone.setAttribute('width', String(Math.round(layer.width)));
        clone.setAttribute('height', String(Math.round(layer.height)));
        clone.removeAttribute('style');
        clone.setAttribute('overflow', 'hidden');
        // Interactive-only parts are not exported: the drawing capture layer and handles, the packaged zoom toolkit
        // and the crosshair / tooltip that follow the pointer.
        clone.querySelectorAll('[data-export="false"], [id$="_Zooming_KitCollection"], [id*="_Crosshair"], [id*="_tooltip"]')
            .forEach((el: Element) => el.parentNode?.removeChild(el));
        combined.appendChild(clone);
    });
    return combined;
}

/**
 * Creates a temporary download link for the given blob URL, appends the correct file extension based on export
 * type, clicks the link to trigger browser download, and then revokes the URL after a short delay to free memory.
 *
 * @private
 * @param {string} url - Object URL pointing to the blob to download.
 * @param {string} fileName - Base file name (extension will be added if needed).
 * @param {StockChartExportType} type - Export type (SVG, PNG, JPEG, JPG, PDF, XLSX) to determine file extension.
 * @returns {void}
 */
function download(url: string, fileName: string, type: StockChartExportType): void {
    const anchor: HTMLAnchorElement = document.createElement('a');
    const ext: string = type === 'JPEG' ? 'jpeg' : type.toLowerCase();
    anchor.download = fileName.toLowerCase().endsWith('.' + ext) ? fileName : fileName + '.' + ext;
    anchor.href = url;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout((): void => URL.revokeObjectURL(url), 1000);
}

/**
 * Builds a single-page PDF that embeds the canvas as a JPEG image.
 *
 * @param {HTMLCanvasElement} canvas - Rendered composition.
 * @returns {Blob} The PDF.
 */
function canvasToPdf(canvas: HTMLCanvasElement): Blob {
    const jpeg: string = atob(canvas.toDataURL('image/jpeg', 0.95).split(',')[1]);
    const imgW: number = canvas.width;
    const imgH: number = canvas.height;
    const landscape: boolean = imgW >= imgH;
    const pageW: number = landscape ? 841.89 : 595.28;
    const pageH: number = landscape ? 595.28 : 841.89;
    const margin: number = 20;
    const scale: number = Math.min((pageW - 2 * margin) / imgW, (pageH - 2 * margin) / imgH);
    const drawW: number = imgW * scale;
    const drawH: number = imgH * scale;
    const x: number = (pageW - drawW) / 2;
    const y: number = pageH - margin - drawH;
    const content: string = 'q ' + drawW.toFixed(2) + ' 0 0 ' + drawH.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) +
        ' cm /Im0 Do Q';
    const objects: string[] = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageW.toFixed(2) + ' ' + pageH.toFixed(2) +
            '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>',
        '<< /Type /XObject /Subtype /Image /Width ' + imgW + ' /Height ' + imgH +
            ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n' + jpeg +
            '\nendstream',
        '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'
    ];
    let pdf: string = '%PDF-1.4\n';
    const offsets: number[] = [];
    objects.forEach((obj: string, i: number): void => {
        offsets.push(pdf.length);
        pdf += (i + 1) + ' 0 obj\n' + obj + '\nendobj\n';
    });
    const xref: number = pdf.length;
    pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach((o: number): void => { pdf += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    const bytes: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(pdf.length));
    bytes.set(Array.from(pdf, (ch: string): number => ch.charCodeAt(0) & 0xff));
    return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * @private
 */
export interface PdfExportOptions {
    orientation?: PdfPageOrientation;
    header?: IPdfTextArgs;
    footer?: IPdfTextArgs;
}

/**
 * Returns the SVG dimensions in pixels, using the `width`/`height` attributes or the `viewBox` fallback.
 *
 * @param {SVGSVGElement} svg - SVG element.
 * @returns {Object} SVG dimensions.
 * @private
 */
export function getSvgSize(svg: SVGSVGElement): { width: number; height: number } {
    const widthAttr: string | null = svg.getAttribute('width');
    const heightAttr: string | null = svg.getAttribute('height');
    const width: number = widthAttr ? Number.parseFloat(widthAttr) : Number.NaN;
    const height: number = heightAttr ? Number.parseFloat(heightAttr) : Number.NaN;
    if (Number.isFinite(width) && Number.isFinite(height)) {
        return { width, height };
    }
    const box: string | null = svg.getAttribute('viewBox');
    if (!box) {
        return { width: 0, height: 0 };
    }
    const parts: string[] = box.split(/\s+|,/).filter(Boolean);
    if (parts.length >= 4) {
        const boxWidth: number = Number.parseFloat(parts[2]);
        const boxHeight: number = Number.parseFloat(parts[3]);
        if (Number.isFinite(boxWidth) && Number.isFinite(boxHeight)) {
            return { width: boxWidth, height: boxHeight };
        }
    }
    return { width: 0, height: 0 };
}

/**
 * Serializes an SVG element as a Blob.
 *
 * @param {SVGSVGElement} svg - SVG element.
 * @returns {Blob} Serialized SVG.
 * @private
 */
export function svgToBlob(svg: SVGSVGElement): Blob {
    return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' });
}

/**
 * Renders an SVG into a canvas, returning a promise that resolves with the rasterized canvas.
 *
 * @param {SVGSVGElement} svg - SVG element.
 * @param {string} background - Canvas background.
 * @param {number} pixelRatio - Canvas scale factor.
 * @returns {Promise} Rasterized canvas.
 * @private
 */
export function svgToCanvas(svg: SVGSVGElement, background: string, pixelRatio: number = 1): Promise<HTMLCanvasElement> {
    const { width, height } = getSvgSize(svg);
    const ratio: number = Math.max(1, Number.isFinite(pixelRatio) ? pixelRatio : 1);
    return new Promise<HTMLCanvasElement>((resolve: (value: HTMLCanvasElement) => void,
                                           reject: (reason?: Error) => void): void => {
        const url: string = URL.createObjectURL(svgToBlob(svg));
        const image: HTMLImageElement = new Image();
        image.onload = (): void => {
            URL.revokeObjectURL(url);
            const canvas: HTMLCanvasElement = document.createElement('canvas');
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d');
            if (!ctx) {
                reject(new Error('Canvas is not available'));
                return;
            }
            ctx.fillStyle = background;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
            resolve(canvas);
        };
        image.onerror = (): void => {
            URL.revokeObjectURL(url);
            reject(new Error('The composition could not be rasterized'));
        };
        image.src = url;
    });
}

/**
 * Saves the supplied canvas as a PDF document.
 *
 * @param {HTMLCanvasElement} canvas - Canvas to save.
 * @param {string} fileName - Output file name.
 * @param {PdfExportOptions} options - PDF settings.
 * @returns {void} No value is returned.
 * @private
 */
export function savePdf(canvas: HTMLCanvasElement, fileName: string, options: PdfExportOptions = {}): void {
    const doc: PdfDocument = new PdfDocument();
    const pageWidth: number = canvas.width;
    const pageHeight: number = canvas.height;
    const orientation: PdfPageOrientation = options.orientation ??
        (pageWidth >= pageHeight ? PdfPageOrientation.Landscape : PdfPageOrientation.Portrait);
    doc.pageSettings.orientation = orientation;
    doc.pageSettings.size = new SizeF(842, 595);
    const ratio: number = Math.min(760 / pageWidth, 500 / pageHeight);
    const page: PdfPage = doc.pages.add();
    page.graphics.drawImage(new PdfBitmap(canvas.toDataURL('image/jpeg', 0.95)), 0, 0, pageWidth * ratio, pageHeight * ratio);
    if (options.header || options.footer) {
        const template: PdfDocumentTemplate = doc.template;
        if (options.header) {
            const top: PdfPageTemplateElement = new PdfPageTemplateElement(200, 50);
            top.graphics.drawString(
                options.header.content,
                new PdfStandardFont(PdfFontFamily.Helvetica, options.header.fontSize ?? 14),
                new PdfPen(new PdfColor(0, 0, 0)),
                new PdfSolidBrush(new PdfColor(0, 0, 0)),
                options.header.x ?? 10,
                options.header.y ?? 10,
                new PdfStringFormat()
            );
            template.top = top;
        }
        if (options.footer) {
            const bottom: PdfPageTemplateElement = new PdfPageTemplateElement(200, 50);
            bottom.graphics.drawString(
                options.footer.content,
                new PdfStandardFont(PdfFontFamily.Helvetica, options.footer.fontSize ?? 12),
                new PdfPen(new PdfColor(0, 0, 0)),
                new PdfSolidBrush(new PdfColor(0, 0, 0)),
                options.footer.x ?? 10,
                options.footer.y ?? 10,
                new PdfStringFormat()
            );
            template.bottom = bottom;
        }
        doc.template = template;
    }
    const name: string = fileName.toLowerCase().endsWith('.pdf') ? fileName : fileName + '.pdf';
    doc.save(name);
    doc.destroy();
}

/**
 * Serializes, converts and downloads the combined SVG.
 *
 * @param {SVGSVGElement} svg - Combined SVG.
 * @param {StockChartExportType} type - Format.
 * @param {string} fileName - File name without extension.
 * @param {string} background - Background used for formats without transparency.
 * @param {PdfExportOptions} [pdfOptions] - PDF options.
 * @returns {Promise<string>} Resolves with the written file name.
 * @private
 */
export function exportSvg(svg: SVGSVGElement, type: StockChartExportType, fileName: string, background: string,
                          pdfOptions?: PdfExportOptions): Promise<string> {
    const resolvedName: string = resolveFileName(fileName, type);
    if (type === 'SVG') {
        if (!isHeadlessChrome()) {
            triggerBrowserDownload(svgToBlob(svg), resolvedName, true);
        }
        return Promise.resolve(resolvedName);
    }
    if (type === 'PDF') {
        return svgToCanvas(svg, background, Math.min(window.devicePixelRatio || 1, 2)).then((canvas: HTMLCanvasElement): string => {
            if (pdfOptions) {
                savePdf(canvas, resolvedName, pdfOptions);
                return resolvedName;
            }
            const pdfUrl: string = URL.createObjectURL(canvasToPdf(canvas));
            if (!isHeadlessChrome()) {
                download(pdfUrl, resolvedName, type);
            }
            return resolvedName;
        });
    }
    return svgToCanvas(svg, background, Math.min(window.devicePixelRatio || 1, 2)).then((canvas: HTMLCanvasElement): Promise<string> => {
        const mime: string = type === 'PNG' ? 'image/png' : 'image/jpeg';
        return new Promise<string>((resolve: (value: string) => void, reject: (reason?: Error) => void): void => {
            const saveBlob: (blob: Blob) => void = (blob: Blob): void => {
                if (!isHeadlessChrome()) {
                    const blobUrl: string = URL.createObjectURL(blob);
                    download(blobUrl, resolvedName, type);
                }
                resolve(resolvedName);
            };
            const saveFallback: () => void = (): void => {
                let blob: Blob;
                try {
                    const dataUrl: string = canvas.toDataURL(mime, 0.95);
                    const separator: number = dataUrl.indexOf(',');
                    if (separator < 0) {
                        throw new Error('The picture could not be created');
                    }
                    const binary: string = window.atob(dataUrl.slice(separator + 1));
                    const bytes: Uint8Array<ArrayBuffer> = Uint8Array.from(binary, (character: string): number => character.charCodeAt(0));
                    blob = new Blob([bytes], { type: mime });
                } catch (error: Error | unknown) {
                    reject(error instanceof Error ? error : new Error('The picture could not be created'));
                    return;
                }
                saveBlob(blob);
            };
            let completed: boolean = false;
            const finish: (blob: Blob | null) => void = (blob: Blob | null): void => {
                if (completed) { return; }
                completed = true;
                if (!blob) {
                    reject(new Error('The picture could not be created'));
                    return;
                }
                saveBlob(blob);
            };
            const fallbackTimer: number = window.setTimeout((): void => {
                if (completed) { return; }
                completed = true;
                saveFallback();
            }, 0);
            try {
                if (typeof canvas.toBlob === 'function') {
                    canvas.toBlob((blob: Blob | null): void => {
                        window.clearTimeout(fallbackTimer);
                        finish(blob);
                    }, mime, 0.95);
                    return;
                }
            } catch {
                // Some headless/test environments expose a placeholder canvas.toBlob that throws.
                window.clearTimeout(fallbackTimer);
            }
            window.clearTimeout(fallbackTimer);
            saveFallback();
        });
    });
}

/**
 * Prints an element through a hidden iframe that carries the page style sheets.
 *
 * @param {*} content - Content to print.
 * @param {*} background - Page background.
 * @returns {*} Cleanup that removes the iframe.
 * @private
 */
export function printElement(content: HTMLElement, background: string): () => void {
    const frame: HTMLIFrameElement = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('title', 'Stock Chart print');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(frame);
    const doc: Document | null = frame.contentDocument;
    let timer: number | undefined;
    const cleanup: () => void = (): void => {
        window.clearTimeout(timer);
        if (frame.parentNode) { frame.parentNode.removeChild(frame); }
    };
    if (!doc || !frame.contentWindow) { cleanup(); return cleanup; }
    // Only a static skeleton is parsed as HTML. Page styles and the chart are imported as DOM nodes, and the background
    // goes through the CSSOM, which rejects anything that is not a valid colour or background value.
    doc.open();
    doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Stock Chart</title></head><body></body></html>');
    doc.close();
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((node: Element): void => {
        doc.head.appendChild(doc.importNode(node, true));
    });
    const pageStyle: HTMLStyleElement = doc.createElement('style');
    pageStyle.textContent = '@page{size:landscape;margin:10mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}';
    doc.head.appendChild(pageStyle);
    doc.body.style.background = background;
    doc.body.appendChild(doc.importNode(content, true));
    const win: Window = frame.contentWindow;
    timer = window.setTimeout((): void => {
        try {
            win.focus();
            win.print();
        } finally {
            timer = window.setTimeout(cleanup, 1000);
        }
    }, 300);
    return cleanup;
}
