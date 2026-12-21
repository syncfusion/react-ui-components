import { createElement, print as printWindow } from '@syncfusion/react-base';
import type { SankeyTheme } from '../base/enum';
import type { ISankey } from '../Sankey';

/**
 * Opens the provided Sankey diagram in a new browser window and triggers the browser's print dialog.
 *
 * @param {ISankey} sankey - The Sankey instance to print. This must be a fully initialized Sankey object containing a valid `element` property that represents the diagram's root DOM node.
 * @returns {void}
 *
 * @public
 */
export function print(sankey: ISankey): void {
    const element: HTMLDivElement | null = sankey.element;
    if (!element) {return; }

    const printWindows: Window | null = window.open(
        '',
        'print',
        'height=' + window.outerHeight + ',width=' + window.outerWidth + ',tabbar=no'
    );
    if (!printWindows) {return; }

    printWindows.moveTo?.(0, 0);
    printWindows.resizeTo?.(screen.availWidth, screen.availHeight);

    const htmlContent: HTMLElement = getHTMLContent(element, sankey.theme || 'Material');
    removeTransientElements(htmlContent);
    printWindow(htmlContent, printWindows);
}

/**
 * Prepares the Sankey element using the same document and sizing
 * approach as the chart print implementation.
 *
 * @param {HTMLElement} element - The rendered Sankey element.
 * @param {SankeyTheme} theme - The active Sankey theme.
 * @returns {HTMLElement} The content to send to the print window.
 *
 * @private
 */
function getHTMLContent(element: HTMLElement, theme: SankeyTheme): HTMLElement {
    const container: HTMLElement = createElement('div');
    const printStyle: HTMLStyleElement = createElement('style') as HTMLStyleElement;
    const clonedElement: HTMLElement = element.cloneNode(true) as HTMLElement;
    const computedStyle: CSSStyleDeclaration = window.getComputedStyle(element);

    clonedElement.style.width = computedStyle.width;
    clonedElement.style.height = computedStyle.height;
    clonedElement.style.display = computedStyle.display;
    clonedElement.style.position = 'relative';
    clonedElement.style.overflow = 'visible';

    printStyle.textContent = '@page { margin: 0; } html, body { margin: 0; padding: 0; } ' +
        'html, body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }';
    container.appendChild(printStyle);
    container.appendChild(clonedElement);

    container.style.width = 'fit-content';
    container.style.maxWidth = '100%';
    container.style.height = 'fit-content';
    container.style.overflow = 'visible';

    const backgroundColor: string = theme.indexOf('Dark') > -1
        ? 'rgba(0, 0, 0, 1)'
        : 'rgba(255, 255, 255, 1)';

    container.querySelectorAll<HTMLElement>('[id*="_svg"]').forEach((svgContainer: HTMLElement): void => {
        const svgRoot: SVGElement | null = svgContainer.children[0] as SVGElement | undefined ?? null;
        if (!svgRoot) {return; }

        const fill: string | null = svgRoot.getAttribute('fill');
        if (!fill || fill === 'transparent') {
            svgRoot.setAttribute('fill', backgroundColor);
        }
    });

    container.style.backgroundColor = backgroundColor;
    container.querySelectorAll<SVGRectElement>('rect.e-sankey-background').forEach((rect: SVGRectElement): void => {
        const fill: string | null = rect.getAttribute('fill');
        if (!fill || fill === 'transparent') {
            rect.setAttribute('fill', backgroundColor);
        }
    });

    return container;
}

/**
 * Removes transient interaction and measurement elements
 * from the printable Sankey clone.
 *
 * @param {HTMLElement} element - The cloned print content.
 * @returns {void}
 *
 * @private
 */
function removeTransientElements(element: HTMLElement): void {
    element.querySelectorAll<HTMLElement>(
        '.e-tooltip, [data-sankey-focus="true"], [data-measure-key]'
    ).forEach((item: HTMLElement): void => item.remove());
}
