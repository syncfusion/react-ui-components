/**
 * Stock Chart print utilities: cloning the chart for printing, handling print windows / fallback to iframes,
 * dark / light theme background detection.
 */
import { print as reactBasePrint } from '@syncfusion/react-base';

/**
 * Detects if a theme is dark or high contrast.
 *
 * @param {string} theme - Theme name.
 * @returns {boolean} `true` if the theme is dark or high contrast.
 * @private
 */
export function isDarkTheme(theme: string): boolean {
    return theme.indexOf('Dark') > -1 || theme.indexOf('HighContrast') > -1;
}

/**
 * Clones the chart root element, removes interactive parts (tooltip, drawing tool, menus),
 * prefixes all IDs with 'print_', sets the background color and adds print styles.
 *
 * @param {HTMLElement | null} root - Chart root element.
 * @param {string} theme - Theme name (used to determine background).
 * @param {string} [background] - Custom background color (overrides theme-based background).
 * @returns {HTMLElement} Cloned element ready for printing.
 * @private
 */
export function getPrintContent(root: HTMLElement | null, theme: string, background?: string): HTMLElement {
    if (!root) {
        const div: HTMLDivElement = document.createElement('div');
        return div;
    }

    // Clone the root
    const clone: HTMLElement = root.cloneNode(true) as HTMLElement;

    // Remove interactive parts
    clone.querySelectorAll('.sf-stock-chart-menu, .sf-stock-chart-tooltip-layer, .sf-drawing-text-editor, .sf-stock-chart-drawing-capture, [data-export="false"]')
        .forEach((el: Element): void => el.remove());

    // Prefix all IDs with 'print_'
    clone.querySelectorAll('[id]').forEach((el: Element): void => {
        const id: string = el.id;
        if (id) {
            el.id = 'print_' + id;
        }
    });

    // Remove the root ID
    clone.removeAttribute('id');

    // Set size and background
    const { width, height } = root.getBoundingClientRect();
    clone.style.width = Math.round(width) + 'px';
    clone.style.height = Math.round(height) + 'px';
    clone.style.position = 'relative';

    // Determine background color
    const bgColor: string = background || (isDarkTheme(theme) ? 'rgba(0, 0, 0, 1)' : 'rgba(255, 255, 255, 1)');
    clone.style.background = bgColor;

    // Fix SVG fill if it's transparent
    clone.querySelectorAll('svg').forEach((svg: Element): void => {
        const fill: string | null = svg.getAttribute('fill');
        if (fill === 'transparent' || !fill) {
            svg.setAttribute('fill', bgColor);
        }
    });

    // Add print styles (landscape page)
    const style: HTMLStyleElement = document.createElement('style');
    style.textContent = '@page { size: landscape; }';

    const wrapper: HTMLDivElement = document.createElement('div');
    wrapper.appendChild(style);
    wrapper.appendChild(clone);

    return wrapper;
}

/**
 * Opens a print window or creates a hidden iframe fallback, moves/resizes it, and invokes printing.
 * Returns a cleanup function to close/remove the print window or iframe.
 *
 * @param {HTMLElement} content - Content element to print.
 * @param {string} background - Background color to apply in the print iframe style.
 * @returns {Function} Cleanup function.
 * @private
 */
export function printContent(content: HTMLElement, background: string): () => void {
    // Try to use window.open for printing
    try {
        const printWindow: Window | null = window.open(
            '',
            'print',
            'height=400,width=600,tabbar=no,toolbar=no,location=no,status=no,menubar=no,scrollbars=no,resizable=no'
        );
        if (printWindow) {
            printWindow.moveTo(0, 0);
            printWindow.resizeTo(window.screen.width, window.screen.height);
            try {
                reactBasePrint(content, printWindow);
                return () => {
                    try {
                        printWindow.close();
                    } catch {
                        // Ignore errors
                    }
                };
            } catch {
                // If print fails, fall back to iframe
                printWindow.close();
            }
        }
    } catch {
        // If window.open throws, fall back to iframe
    }

    // Fallback: use iframe
    return printElement(content, background);
}

/**
 * Creates a hidden iframe, writes content and stylesheets into it, and prints it.
 * Returns a cleanup function to remove the iframe.
 *
 * @param {HTMLElement} content - Content element to print.
 * @param {string} background - Background color to apply in the print styles.
 * @returns {Function} Cleanup function.
 * @private
 */
export function printElement(content: HTMLElement, background: string): () => void {
    // Create hidden iframe
    const iframe: HTMLIFrameElement = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.top = '-9999px';
    iframe.style.left = '-9999px';
    document.body.appendChild(iframe);

    const doc: Document | null = iframe.contentDocument;
    if (!doc) {
        document.body.removeChild(iframe);
        return () => {
            // No-op cleanup
        };
    }

    // Collect stylesheets
    const links: Element[] = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'));
    const head: string = links.map((link: Element): string => link.outerHTML).join('');

    // Build the complete HTML including content
    const html: string = '<!DOCTYPE html><html><head>' + head +
        '<style>body { background: ' + background + '; }</style></head><body>' +
        content.outerHTML + '</body></html>';

    // Write the complete HTML
    doc.open();
    doc.write(html);
    doc.close();

    // Print after a delay to ensure content is loaded
    const printTimer: ReturnType<typeof setTimeout> = setTimeout((): void => {
        try {
            iframe.contentWindow?.focus?.();
            iframe.contentWindow?.print?.();
        } catch {
            // Ignore errors
        }
    }, 400);

    // Remove iframe after printing
    const removeTimer: ReturnType<typeof setTimeout> = setTimeout((): void => {
        if (iframe.parentNode) {
            document.body.removeChild(iframe);
        }
    }, 1500);

    // Return cleanup function
    return () => {
        clearTimeout(printTimer);
        clearTimeout(removeTimer);
        if (iframe.parentNode) {
            document.body.removeChild(iframe);
        }
    };
}
