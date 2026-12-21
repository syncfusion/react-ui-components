/**
 * Scroll runway of the virtualized Agenda: a fixed track of `RUNWAY_VIEWPORTS` viewports made of the rendered date groups plus a
 * leading and a trailing spacer. The spacers absorb every change of the content height, so a page swap neither changes the
 * scrollbar nor moves what the user is looking at.
 *
 * @private
 */

/** Nominal track height in viewport heights. */
export const RUNWAY_VIEWPORTS: number = 6;

/** Distance to the content edge at which a page is requested when no spacing separates the content from the edge. */
const EDGE_THRESHOLD_PX: number = 4;

const ANCHOR_SELECTOR: string = '[data-anchor-key]';

/** @private */
export interface RunwaySpacers {
    leading: HTMLElement | null;
    trailing: HTMLElement | null;
}

/**
 * Directions in which the window can still grow (date bounds, and the empty page guard of local data).
 *
 * @private
 */
export interface RunwaySides {
    canGrowBackward: boolean;
    canGrowForward: boolean;
}

/**
 * A rendered date group and where it sat in the viewport when the anchor was captured.
 *
 * @private
 */
export interface ScrollAnchor {
    key: string | null;
    edge: 'top' | 'bottom';
    viewportOffset: number;
    scrollTop: number;
    maxScroll: number;
}

interface SpacerHeights {
    leading: number;
    trailing: number;
}

const readHeights: (spacers: RunwaySpacers) => SpacerHeights = (spacers: RunwaySpacers): SpacerHeights => ({
    leading: parseFloat(spacers.leading?.style.height ?? '') || 0,
    trailing: parseFloat(spacers.trailing?.style.height ?? '') || 0
});

const writeHeights: (spacers: RunwaySpacers, heights: SpacerHeights) => void = (spacers: RunwaySpacers, heights: SpacerHeights): void => {
    if (spacers.leading) { spacers.leading.style.height = `${heights.leading}px`; }
    if (spacers.trailing) { spacers.trailing.style.height = `${heights.trailing}px`; }
};

const measureContent: (node: HTMLElement, heights: SpacerHeights) => number = (node: HTMLElement, heights: SpacerHeights): number =>
    node.scrollHeight - heights.leading - heights.trailing;

const clamp: (value: number, min: number, max: number) => number = (value: number, min: number, max: number): number =>
    Math.max(min, Math.min(max, value));

/**
 * Splits the free part of the track between the two spacers. A direction that cannot grow gets no spacer, so the content
 * reaches that edge and the whole runway is on the side that can still grow. Dense content (taller than the track) gets none.
 *
 * @param {number} contentHeight Natural height of the rendered content.
 * @param {number} trackHeight Nominal track height.
 * @param {RunwaySides} sides Directions in which the window can grow.
 * @param {number} preferredLeading Leading spacer to keep when both directions can grow.
 * @returns {SpacerHeights} The spacer heights.
 */
function splitRunway(contentHeight: number, trackHeight: number, sides: RunwaySides, preferredLeading: number): SpacerHeights {
    const free: number = Math.max(0, trackHeight - contentHeight);
    if (free === 0 || (!sides.canGrowBackward && !sides.canGrowForward)) { return { leading: 0, trailing: 0 }; }
    if (!sides.canGrowBackward) { return { leading: 0, trailing: free }; }
    if (!sides.canGrowForward) { return { leading: free, trailing: 0 }; }
    const leading: number = clamp(preferredLeading, 0, free);
    return { leading, trailing: free - leading };
}

/**
 * Finds the rendered group row with the given anchor key.
 *
 * @param {HTMLElement} node Scroll container.
 * @param {string | null} key Anchor key of the row.
 * @returns {Element | undefined} The row, or undefined when the key is null or not rendered.
 */
function findRow(node: HTMLElement, key: string | null): Element | undefined {
    return key === null ? undefined : Array.from(node.querySelectorAll(ANCHOR_SELECTOR))
        .find((row: Element): boolean => row.getAttribute('data-anchor-key') === key);
}

const edgeOf: (row: Element, edge: ScrollAnchor['edge']) => number = (row: Element, edge: ScrollAnchor['edge']): number =>
    edge === 'top' ? row.getBoundingClientRect().top : row.getBoundingClientRect().bottom;

/**
 * Captures the anchor of a window swap: the last rendered group (bottom edge) for a forward swap, the first one (top edge) for a backward swap.
 *
 * @param {HTMLElement} node Scroll container.
 * @param {1 | -1} direction Direction of the swap.
 * @returns {ScrollAnchor} The anchor, with no key when nothing is rendered.
 *
 * @private
 */
export function captureSwapAnchor(node: HTMLElement, direction: 1 | -1): ScrollAnchor {
    const rows: Element[] = Array.from(node.querySelectorAll(ANCHOR_SELECTOR));
    const row: Element | undefined = direction === 1 ? rows[rows.length - 1] : rows[0];
    const edge: ScrollAnchor['edge'] = direction === 1 ? 'bottom' : 'top';
    return {
        key: row?.getAttribute('data-anchor-key') ?? null,
        edge,
        viewportOffset: row ? edgeOf(row, edge) - node.getBoundingClientRect().top : 0,
        scrollTop: node.scrollTop,
        maxScroll: node.scrollHeight - node.clientHeight
    };
}

/**
 * Captures the first group that is visible in the viewport, to keep it in place while the geometry changes without a swap.
 *
 * @param {HTMLElement} node Scroll container.
 * @returns {ScrollAnchor} The anchor, with no key when nothing is rendered.
 *
 * @private
 */
export function captureViewportAnchor(node: HTMLElement): ScrollAnchor {
    const top: number = node.getBoundingClientRect().top;
    const row: Element | undefined = Array.from(node.querySelectorAll(ANCHOR_SELECTOR))
        .find((candidate: Element): boolean => candidate.getBoundingClientRect().bottom > top);
    return {
        key: row?.getAttribute('data-anchor-key') ?? null,
        edge: 'top',
        viewportOffset: row ? edgeOf(row, 'top') - top : 0,
        scrollTop: node.scrollTop,
        maxScroll: node.scrollHeight - node.clientHeight
    };
}

/**
 * Re-splits the runway after the content changed and puts the anchor back exactly where it was in the viewport.
 *
 * @param {HTMLElement} node Scroll container.
 * @param {RunwaySpacers} spacers The leading and the trailing spacer.
 * @param {ScrollAnchor} captured Anchor captured before the change.
 * @param {RunwaySides} sides Directions in which the window can grow.
 * @param {boolean} followScrollbar True while the scrollbar thumb is held: the thumb owns the scroll position, so when the anchor cannot stay in
 * place the new content is shown where the viewport is, and the position is not moved (moving it would fight the thumb and flicker).
 * @returns {void}
 *
 * @private
 */
export function restoreAnchor(
    node: HTMLElement, spacers: RunwaySpacers, captured: ScrollAnchor, sides: RunwaySides, followScrollbar: boolean = false
): void {
    // A thumb jump can leave the anchor far outside the viewport; keep it at the nearest viewport edge so the new page is what shows.
    const anchor: ScrollAnchor = !followScrollbar ? captured : { ...captured, viewportOffset: captured.edge === 'top'
        ? Math.min(captured.viewportOffset, node.clientHeight) : Math.max(captured.viewportOffset, 0) };
    const heights: SpacerHeights = readHeights(spacers);
    const contentHeight: number = measureContent(node, heights);
    const row: Element | undefined = findRow(node, anchor.key);
    // Offset of the anchor edge inside the content, with the spacers as they are now.
    const edgeOffset: number = row
        ? edgeOf(row, anchor.edge) - node.getBoundingClientRect().top + node.scrollTop - heights.leading
        : anchor.scrollTop + anchor.viewportOffset - heights.leading;
    const next: SpacerHeights = splitRunway(
        contentHeight, RUNWAY_VIEWPORTS * node.clientHeight, sides, anchor.scrollTop + anchor.viewportOffset - edgeOffset
    );
    writeHeights(spacers, next);
    const target: number = clamp(next.leading + edgeOffset - anchor.viewportOffset, 0, node.scrollHeight - node.clientHeight);
    if (followScrollbar) {
        // The held thumb stays where the pointer is: the same share of the new track, which is what the browser maps it to on the next move.
        const share: number = anchor.maxScroll > 0 ? clamp(anchor.scrollTop / anchor.maxScroll, 0, 1) : 0;
        node.scrollTop = share * Math.max(0, node.scrollHeight - node.clientHeight);
    } else {
        node.scrollTop = target;
    }
}

/**
 * Places the viewport in the middle of the track and shows the top of the first rendered page there, so the scrollbar thumb starts in
 * the middle of its track. It is the one and only centering.
 *
 * @param {HTMLElement} node Scroll container.
 * @param {RunwaySpacers} spacers The leading and the trailing spacer.
 * @param {RunwaySides} sides Directions in which the window can grow.
 * @returns {void}
 *
 * @private
 */
export function centerRunway(node: HTMLElement, spacers: RunwaySpacers, sides: RunwaySides): void {
    const contentHeight: number = measureContent(node, readHeights(spacers));
    const trackHeight: number = RUNWAY_VIEWPORTS * node.clientHeight;
    const next: SpacerHeights = splitRunway(contentHeight, trackHeight, sides, (trackHeight - node.clientHeight) / 2);
    writeHeights(spacers, next);
    node.scrollTop = clamp(next.leading, 0, node.scrollHeight - node.clientHeight);
}

/**
 * Whether the spacers differ from what the current content and the growable sides require (content height, viewport size or sides changed).
 *
 * @param {HTMLElement} node Scroll container.
 * @param {RunwaySpacers} spacers The leading and the trailing spacer.
 * @param {RunwaySides} sides Directions in which the window can grow.
 * @returns {boolean} True when the runway has to be re-split.
 *
 * @private
 */
export function isRunwayStale(node: HTMLElement, spacers: RunwaySpacers, sides: RunwaySides): boolean {
    const heights: SpacerHeights = readHeights(spacers);
    const next: SpacerHeights = splitRunway(measureContent(node, heights), RUNWAY_VIEWPORTS * node.clientHeight, sides, heights.leading);
    return Math.abs(next.leading - heights.leading) > 1 || Math.abs(next.trailing - heights.trailing) > 1;
}

const getEdgeDistance: (node: HTMLElement, heights: SpacerHeights, direction: 1 | -1) => number = (
    node: HTMLElement, heights: SpacerHeights, direction: 1 | -1
): number => direction === 1
    ? node.scrollHeight - heights.trailing - node.scrollTop - node.clientHeight
    : node.scrollTop - heights.leading;

const dateKeyOf: (row: Element) => string = (row: Element): string => (row.getAttribute('data-anchor-key') ?? '').split('|')[0];

/**
 * Height of the rendered groups of the given dates at one end of the content (the last ones for the tail, the first ones for the head).
 *
 * @param {HTMLElement} node Scroll container.
 * @param {1 | -1} direction 1 for the tail of the content, -1 for the head.
 * @param {string[]} dateKeys Keys of the dates at that end of the window.
 * @returns {number} Distance between the content edge and the far edge of those groups, 0 when none is rendered.
 *
 * @private
 */
export function measureSeam(node: HTMLElement, direction: 1 | -1, dateKeys: string[]): number {
    const rows: Element[] = Array.from(node.querySelectorAll(ANCHOR_SELECTOR));
    const ordered: Element[] = direction === 1 ? rows.reverse() : rows;
    const seam: Element[] = [];
    for (const row of ordered) {
        if (!dateKeys.includes(dateKeyOf(row))) { break; }
        seam.push(row);
    }
    if (seam.length === 0) { return 0; }
    const near: DOMRect = seam[0].getBoundingClientRect();
    const far: DOMRect = seam[seam.length - 1].getBoundingClientRect();
    return direction === 1 ? near.bottom - far.top : far.bottom - near.top;
}

/**
 * Whether the viewport is close enough to the content edge in the scroll direction for the adjacent page to be requested.
 * With a spacer behind that edge the page is requested as early as the retained seam allows: while the seam still covers the viewport
 * once the window moved, at most one viewport before the edge and at least `EDGE_THRESHOLD_PX`. Without a spacer only the threshold applies.
 *
 * @param {HTMLElement} node Scroll container.
 * @param {RunwaySpacers} spacers The leading and the trailing spacer.
 * @param {1 | -1} direction Scroll direction; the other edge is not evaluated.
 * @param {number} seamHeight Height of the seam dates at that edge.
 * @returns {boolean} True when the page should be requested.
 *
 * @private
 */
export function isNearEdge(node: HTMLElement, spacers: RunwaySpacers, direction: 1 | -1, seamHeight: number): boolean {
    const heights: SpacerHeights = readHeights(spacers);
    const hasSpacer: boolean = (direction === 1 ? heights.trailing : heights.leading) > 0;
    const lead: number = hasSpacer
        ? clamp(seamHeight - node.clientHeight, EDGE_THRESHOLD_PX, Math.max(EDGE_THRESHOLD_PX, node.clientHeight))
        : EDGE_THRESHOLD_PX;
    return getEdgeDistance(node, heights, direction) <= lead;
}

/**
 * How many dates of the window have to stay when it moves, so that everything the viewport shows now is still rendered afterwards.
 * It is measured, not fixed: the fewest dates at that end (at least one, which is the anchor) whose height covers the viewport plus the
 * distance to the edge.
 *
 * @param {HTMLElement} node Scroll container.
 * @param {RunwaySpacers} spacers The leading and the trailing spacer.
 * @param {1 | -1} direction Direction of the swap.
 * @param {string[]} windowKeys Date keys of the window, in order.
 * @returns {number} Number of dates to keep at the end of the window the swap starts from.
 *
 * @private
 */
export function getRetainedDateCount(
    node: HTMLElement, spacers: RunwaySpacers, direction: 1 | -1, windowKeys: string[]
): number {
    const fixed: number = Math.min(1, windowKeys.length);
    if (!hasRenderedContent(node)) { return fixed; }
    const required: number = node.clientHeight + Math.max(0, getEdgeDistance(node, readHeights(spacers), direction));
    let count: number = fixed;
    while (count < windowKeys.length && measureSeam(node, direction, edgeKeys(windowKeys, direction, count)) < required) {
        count++;
    }
    return count;
}

/**
 * The date keys at one end of the window.
 *
 * @param {string[]} windowKeys Date keys of the window, in order.
 * @param {1 | -1} direction 1 for the tail, -1 for the head.
 * @param {number} count Number of keys.
 * @returns {string[]} The last (tail) or first (head) keys.
 *
 * @private
 */
export function edgeKeys(windowKeys: string[], direction: 1 | -1, count: number): string[] {
    return direction === 1 ? windowKeys.slice(windowKeys.length - count) : windowKeys.slice(0, count);
}

/**
 * Whether the content has been rendered, which is when the runway can be measured.
 *
 * @param {HTMLElement} node Scroll container.
 * @returns {boolean} True when at least one date group is rendered.
 *
 * @private
 */
export function hasRenderedContent(node: HTMLElement): boolean {
    return node.querySelector(ANCHOR_SELECTOR) !== null;
}

/**
 * The focused event of the container, so focus can follow it when a swap replaces the rendered groups.
 *
 * @private
 */
export interface FocusSnapshot {
    eventId: string | null;
}

/**
 * Remembers what has focus inside the container.
 *
 * @param {HTMLElement} node Scroll container.
 * @returns {FocusSnapshot | null} The focused event, or null when focus is not inside the container.
 *
 * @private
 */
export function captureFocus(node: HTMLElement): FocusSnapshot | null {
    const active: Element | null = document.activeElement;
    if (!active || !node.contains(active)) { return null; }
    return { eventId: active.closest('[data-id]')?.getAttribute('data-id') ?? null };
}

/**
 * Gives focus back after a swap that removed the focused element: to the same event when it is still rendered, else to the container.
 *
 * @param {HTMLElement} node Scroll container.
 * @param {FocusSnapshot | null} snapshot What had focus before the swap.
 * @returns {void}
 *
 * @private
 */
export function restoreFocus(node: HTMLElement, snapshot: FocusSnapshot | null): void {
    if (!snapshot || node.contains(document.activeElement)) { return; }
    const sameEvent: HTMLElement | undefined = snapshot.eventId === null ? undefined
        : Array.from(node.querySelectorAll<HTMLElement>('[data-id]')).find((item: HTMLElement): boolean =>
            item.getAttribute('data-id') === snapshot.eventId);
    (sameEvent ?? node).focus({ preventScroll: true });
}

/**
 * Whether the rendered groups reach past the viewport edge in a direction, so no blank space shows on that side.
 *
 * @param {HTMLElement} node Scroll container.
 * @param {1 | -1} direction 1 for the bottom edge of the viewport, -1 for the top edge.
 * @returns {boolean} True when content fills the viewport up to that edge.
 *
 * @private
 */
export function isEdgeCovered(node: HTMLElement, direction: 1 | -1): boolean {
    const rows: Element[] = Array.from(node.querySelectorAll(ANCHOR_SELECTOR));
    if (rows.length === 0) { return false; }
    const view: DOMRect = node.getBoundingClientRect();
    return direction === -1 ? rows[0].getBoundingClientRect().top <= view.top + 1
        : rows[rows.length - 1].getBoundingClientRect().bottom >= view.bottom - 1;
}
