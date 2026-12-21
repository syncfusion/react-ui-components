import type {
    SankeyExportType,
    SankeyTheme
} from '../base/enum';
import type { ISankey } from '../Sankey';

const SVG_NAMESPACE: string =
    'http://www.w3.org/2000/svg';
const DEFAULT_FILE_NAME: string = 'Sankey';
const JPEG_QUALITY: number = 0.95;

/**
 * Exports the given Sankey diagram in the specified format.
 *
 * @param {ISankey} sankey - The Sankey instance to export. The Sankey diagram must be initialized and contain a valid `element`. If not, the export operation is skipped.
 * @param {SankeyExportType} type - The desired export format.
 * @param {string} fileName - The name of the exported file without an extension. Defaults to `Sankey` when omitted, empty, whitespace-only, or composed only of periods.
 * @returns {void}
 *
 * @public
 */
export function exportSankey(
    sankey: ISankey,
    type: SankeyExportType,
    fileName: string = DEFAULT_FILE_NAME
): void {
    const root: HTMLDivElement | null = sankey.element;

    if (!root) {
        return;
    }

    const sourceSvg: SVGSVGElement | null =
        root.querySelector<SVGSVGElement>('svg');

    if (!sourceSvg) {
        return;
    }

    const bounds: DOMRect = sourceSvg.getBoundingClientRect();
    const width: number = Math.max(
        1,
        Math.ceil(
            bounds.width || sourceSvg.width.baseVal.value
        )
    );
    const height: number = Math.max(
        1,
        Math.ceil(
            bounds.height || sourceSvg.height.baseVal.value
        )
    );
    const theme: SankeyTheme = sankey.theme || 'Material';
    const backgroundColor: string =
        theme.indexOf('Dark') > -1
            ? 'rgba(0, 0, 0, 1)'
            : 'rgba(255, 255, 255, 1)';
    const svg: SVGSVGElement = prepareSvg(
        sourceSvg,
        width,
        height,
        backgroundColor
    );
    const safeFileName: string = sanitizeFileName(fileName);

    if (type === 'SVG') {
        downloadSvg(svg, safeFileName);
        return;
    }

    void downloadRaster(svg, width, height, type, safeFileName, backgroundColor).catch((error: unknown) => {
        console.error('Sankey export failed.', error);
    });
}

/**
 * Creates an export-safe clone of the Sankey SVG.
 *
 * @param {SVGSVGElement} source - The rendered SVG.
 * @param {number} width - The export width.
 * @param {number} height - The export height.
 * @param {string} backgroundColor - The theme-based export background color.
 * @returns {SVGSVGElement} The cloned SVG.
 *
 * @private
 */
function prepareSvg(
    source: SVGSVGElement,
    width: number,
    height: number,
    backgroundColor: string
): SVGSVGElement {
    const clone: SVGSVGElement =
        source.cloneNode(true) as SVGSVGElement;

    clone.setAttribute('xmlns', SVG_NAMESPACE);
    clone.setAttribute('width', String(width));
    clone.setAttribute('height', String(height));
    clone.setAttribute(
        'viewBox',
        `0 0 ${width} ${height}`
    );
    clone.removeAttribute('style');

    const backgroundRect: Element = document.createElementNS(SVG_NAMESPACE, 'rect');

    backgroundRect.setAttribute('x', '0');
    backgroundRect.setAttribute('y', '0');
    backgroundRect.setAttribute('width', '100%');
    backgroundRect.setAttribute('height', '100%');
    backgroundRect.setAttribute('fill', backgroundColor);
    clone.insertBefore(backgroundRect, clone.firstChild);

    clone
        .querySelectorAll(
            '.e-tooltip, ' +
            '[data-sankey-focus="true"]'
        )
        .forEach(
            (element: Element): void => {
                element.remove();
            }
        );

    return clone;
}

/**
 * Downloads the cloned SVG.
 *
 * @param {SVGSVGElement} svg - The cloned Sankey SVG.
 * @param {string} fileName - The sanitized file name.
 * @returns {void}
 *
 * @private
 */
function downloadSvg(
    svg: SVGSVGElement,
    fileName: string
): void {
    const markup: string = serializeSvg(svg);
    const blob: Blob = new Blob(
        [markup],
        {
            type: 'image/svg+xml;charset=utf-8'
        }
    );

    downloadBlob(
        blob,
        `${fileName}.svg`
    );
}

/**
 * Downloads a raster image generated from the Sankey SVG.
 *
 * @param {SVGSVGElement} svg - The cloned Sankey SVG.
 * @param {number} width - The image width.
 * @param {number} height - The image height.
 * @param {'PNG' | 'JPEG'} type - The raster format.
 * @param {string} fileName - The sanitized file name.
 * @param {string} backgroundColor - The theme-based export background color.
 * @returns {Promise<void>} A promise resolved after download.
 *
 * @private
 */
async function downloadRaster(
    svg: SVGSVGElement,
    width: number,
    height: number,
    type: Exclude<SankeyExportType, 'SVG'>,
    fileName: string,
    backgroundColor: string
): Promise<void> {
    const svgBlob: Blob = new Blob(
        [serializeSvg(svg)],
        {
            type: 'image/svg+xml;charset=utf-8'
        }
    );
    const svgUrl: string = URL.createObjectURL(svgBlob);

    try {
        const image: HTMLImageElement = await loadImage(svgUrl);
        const canvas: HTMLCanvasElement = document.createElement('canvas');
        const context: CanvasRenderingContext2D | null = canvas.getContext('2d');

        canvas.width = width;
        canvas.height = height;

        if (!context) {
            return;
        }

        context.fillStyle = backgroundColor;
        context.fillRect(0, 0, width, height);

        context.drawImage(
            image,
            0,
            0,
            width,
            height
        );

        const mimeType: 'image/png' | 'image/jpeg' =
            type === 'PNG'
                ? 'image/png'
                : 'image/jpeg';
        const extension: 'png' | 'jpeg' =
            type === 'PNG'
                ? 'png'
                : 'jpeg';
        const blob: Blob | null = await canvasToBlob(
            canvas,
            mimeType,
            type === 'JPEG'
                ? JPEG_QUALITY
                : undefined
        );

        if (blob) {
            downloadBlob(
                blob,
                `${fileName}.${extension}`
            );
        }
    } finally {
        URL.revokeObjectURL(svgUrl);
    }
}

/**
 * Serializes an SVG element.
 *
 * @param {SVGSVGElement} svg - The SVG to serialize.
 * @returns {string} The serialized SVG markup.
 *
 * @private
 */
function serializeSvg(
    svg: SVGSVGElement
): string {
    return new XMLSerializer()
        .serializeToString(svg);
}

/**
 * Loads an image from an object URL.
 *
 * @param {string} source - The image source URL.
 * @returns {Promise<HTMLImageElement>} The loaded image.
 *
 * @private
 */
function loadImage(
    source: string
): Promise<HTMLImageElement> {
    return new Promise(
        (
            resolve: (value: HTMLImageElement | PromiseLike<HTMLImageElement>) => void,
            reject: (reason?: unknown) => void
        ): void => {
            const image: HTMLImageElement = new Image();

            image.onload = (): void => {
                resolve(image);
            };
            image.onerror = (): void => {
                reject(
                    new Error(
                        'Unable to load the Sankey SVG for export.'
                    )
                );
            };
            image.src = source;
        }
    );
}

/**
 * Converts a canvas to a Blob.
 *
 * @param {HTMLCanvasElement} canvas - The export canvas.
 * @param {string} type - The image MIME type.
 * @param {number} [quality] - The JPEG quality.
 * @returns {Promise<Blob | null>} The generated Blob.
 *
 * @private
 */
function canvasToBlob(
    canvas: HTMLCanvasElement,
    type: string,
    quality?: number
): Promise<Blob | null> {
    return new Promise(
        (resolve: (value: Blob | PromiseLike<Blob | null> | null) => void): void => {
            canvas.toBlob(
                resolve,
                type,
                quality
            );
        }
    );
}

/**
 * Downloads a Blob using a temporary anchor.
 *
 * @param {Blob} blob - The file data.
 * @param {string} fileName - The file name with extension.
 * @returns {void}
 *
 * @private
 */
function downloadBlob(
    blob: Blob,
    fileName: string
): void {
    const url: string = URL.createObjectURL(blob);
    const anchor: HTMLAnchorElement = document.createElement('a');

    try {
        anchor.href = url;
        anchor.download = fileName;
        anchor.style.display = 'none';
        document.body.appendChild(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        URL.revokeObjectURL(url);
    }
}

/**
 * Sanitizes a download file name.
 *
 * @param {string} fileName - The requested file name.
 * @returns {string} The sanitized file name.
 *
 * @private
 */
function sanitizeFileName(
    fileName: string
): string {
    const value: string = (fileName ?? '')
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, ' ')
        .replace(/^\.+$/, '');

    return value || DEFAULT_FILE_NAME;
}
