/**
 * Download utilities: file name generation, browser download detection, and blob download triggering.
 */

/**
 * Default file name for exported Stock Chart files.
 *
 * @private
 */
export const DEFAULT_FILE_NAME: string = 'StockChart';

/**
 * Maps export format to file extension.
 *
 * @param {string} format - Export format (e.g., 'PNG', 'JPEG', 'SVG', 'PDF', 'XLSX').
 * @returns {string} File extension in lowercase.
 * @private
 */
export function getExportExtension(format: string): string {
    const upper: string = format.toUpperCase();
    if (upper === 'JPG') { return 'jpg'; }
    if (upper === 'JPEG') { return 'jpeg'; }
    if (upper === 'PNG') { return 'png'; }
    if (upper === 'SVG') { return 'svg'; }
    if (upper === 'PDF') { return 'pdf'; }
    return format.toLowerCase();
}

/**
 * Removes unsafe leading characters that some spreadsheet programs interpret as formulas.
 * Characters: =, +, @, -
 *
 * @param {string} name - File name.
 * @returns {string} Sanitized file name.
 * @private
 */
export function sanitizeFileBaseName(name: string): string {
    if (!name) { return name; }
    // Remove leading =, +, @, -
    return name.replace(/^[=+@-]+/, '');
}

/**
 * Resolves a file base name: trims, strips a matching extension, sanitizes, and falls back to default.
 *
 * @param {string | undefined} name - File base name (may include extension).
 * @param {string} format - Export format (to strip matching extension).
 * @returns {string} Resolved file base name.
 * @private
 */
export function resolveFileBaseName(name: string | undefined, format: string): string {
    if (!name) { return DEFAULT_FILE_NAME; }

    // Trim
    name = name.trim();

    // Strip matching extension
    const ext: string = getExportExtension(format);
    if (name.toLowerCase().endsWith('.' + ext)) {
        name = name.slice(0, -(ext.length + 1));
    }

    // Sanitize
    name = sanitizeFileBaseName(name);

    // Fall back if empty or only dots
    if (!name || /^\.+$/.test(name)) { return DEFAULT_FILE_NAME; }

    return name;
}

/**
 * Builds the complete file name: base name + extension.
 *
 * @param {string | undefined} name - File base name (may include extension).
 * @param {string} format - Export format.
 * @returns {string} Complete file name.
 * @private
 */
export function resolveFileName(name: string | undefined, format: string): string {
    const baseName: string = resolveFileBaseName(name, format);
    const ext: string = getExportExtension(format);
    // If the resolved name already has the extension (from the original name), don't add it again
    if (baseName.toLowerCase().endsWith('.' + ext)) {
        return baseName;
    }
    return baseName + '.' + ext;
}

/**
 * Detects if the browser is Headless Chrome (used to skip downloads in automated tests).
 *
 * @param {string} [userAgent] - User agent string (default: navigator.userAgent).
 * @returns {boolean} `true` if running in Headless Chrome.
 * @private
 */
export function isHeadlessChrome(userAgent?: string): boolean {
    const ua: string = userAgent || (typeof navigator !== 'undefined' ? navigator.userAgent : '');
    return ua.indexOf('HeadlessChrome') > -1;
}

/**
 * Checks if the browser environment supports downloading files via Blob URLs.
 *
 * @returns {boolean} `true` if downloads are supported.
 * @private
 */
export function isBrowserDownloadSafe(): boolean {
    if (typeof URL === 'undefined' || !URL.createObjectURL) {
        return false;
    }
    return true;
}

/**
 * Triggers a browser download of a blob by creating a temporary anchor element and clicking it.
 *
 * @param {Blob} blob - Blob to download.
 * @param {string} fileName - File name.
 * @param {boolean} download - Whether to actually trigger the download (false for testing/automation).
 * @returns {boolean} `true` if the download was triggered.
 * @private
 */
export function triggerBrowserDownload(blob: Blob, fileName: string, download: boolean): boolean {
    if (!download || !isBrowserDownloadSafe()) {
        return false;
    }

    const url: string = URL.createObjectURL(blob);
    const anchor: HTMLAnchorElement = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    // Revoke the URL after a short delay
    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);

    return true;
}
