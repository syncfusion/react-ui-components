import type { InlineEditTarget } from '../context/scheduler-inline-edit-context';

/**
 * Selectors that scope an event-match check. Omitted keys skip the check; present keys
 * (including `undefined`) compare strictly.
 *
 * @private
 */
export interface InlineEditMatch {
    /** Popup-scoped (`true`) or grid-scoped (`false`) copy of the event. */
    inPopup?: boolean;
    /** Resource group index the candidate was rendered for. */
    groupIndex?: number;
    /** Visual segment key the candidate was rendered for. */
    eventKey?: string;
}

/**
 * Matches the active inline-edit event target against a candidate event.
 *
 * @param {InlineEditTarget} active - The current active target (may be `null`).
 * @param {string | undefined} guid - Guid of the candidate event.
 * @param {InlineEditMatch} [match] - Optional scope selectors.
 * @returns {boolean} True when the candidate is the active inline-edit target.
 * @private
 */
export const isInlineEditActive: (
    active: InlineEditTarget, guid: string | undefined, match?: InlineEditMatch
) => boolean = (
    active: InlineEditTarget, guid: string | undefined, match?: InlineEditMatch
): boolean => {
    if (!active || active.kind !== 'event' || active.guid !== guid) { return false; }
    if (match && 'inPopup' in match && Boolean(active.inPopup) !== Boolean(match.inPopup)) { return false; }
    if (match && 'groupIndex' in match && active.groupIndex !== match.groupIndex) { return false; }
    if (match && 'eventKey' in match && active.eventKey !== match.eventKey) { return false; }
    return true;
};
