/**
 * Arrow-key navigation of toolbar buttons (WAI-ARIA toolbar pattern).
 */
import type { KeyboardEvent } from 'react';

/** Containers whose own keyboard handling takes precedence over the toolbar's. */
const OWN_KEYBOARD: string = '.sf-stock-chart-period-host, [role="menu"], [role="dialog"], [role="listbox"]';

/**
 * Moves the focus between the buttons of a toolbar with ArrowLeft / ArrowRight (mirrored in right-to-left layouts),
 * Home and End. Only buttons that are tab stops take part, so a roving group inside the toolbar (the period selector)
 * counts once. Keys pressed in text inputs, selects, menus and the period selector keep their own behavior.
 *
 * @param {KeyboardEvent<HTMLElement>} event - Key event on the toolbar.
 * @returns {boolean} `true` when the focus was moved.
 * @private
 */
export function moveToolbarFocus(event: KeyboardEvent<HTMLElement>): boolean {
    const keys: string[] = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (keys.indexOf(event.key) < 0 || event.altKey || event.ctrlKey || event.metaKey) { return false; }
    const target: HTMLElement | null = event.target instanceof HTMLElement ? event.target : null;
    if (!target || target.tagName !== 'BUTTON' || target.closest(OWN_KEYBOARD)) { return false; }
    const toolbar: HTMLElement = event.currentTarget;
    const buttons: HTMLButtonElement[] = Array.from(toolbar.querySelectorAll<HTMLButtonElement>('button:not([disabled])'))
        .filter((b: HTMLButtonElement): boolean => b.tabIndex >= 0 && !b.closest(OWN_KEYBOARD) && b.getAttribute('aria-hidden') !== 'true');
    const index: number = buttons.indexOf(target as HTMLButtonElement);
    if (index < 0 || !buttons.length) { return false; }
    const rtl: boolean = getComputedStyle(toolbar).direction === 'rtl';
    const forward: string = rtl ? 'ArrowLeft' : 'ArrowRight';
    const next: number = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
        (index + (event.key === forward ? 1 : -1) + buttons.length) % buttons.length;
    event.preventDefault();
    buttons.slice(next, next + 1)[0]?.focus();
    return true;
}
