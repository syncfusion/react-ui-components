import { EventDragProps } from '../types/scheduler-types';

/**
 * Which parts of an event a user move is allowed to change.
 *
 * @private
 */
export interface MovementPermission {
    timeMovable: boolean;
    resourceMovable: boolean;
}

/**
 * The values of an event that a user move can change.
 *
 * @private
 */
export interface MoveValues {
    startTime: Date;
    endTime: Date;
    isAllDay: boolean;
    groupIndex?: number;
}

/**
 * Reads the movement permission from the (normalised) `eventDrag` options.
 * A missing flag means the movement is allowed.
 *
 * @param {EventDragProps} eventDrag - The normalised eventDrag options
 * @returns {MovementPermission} The permission for the next gesture
 * @private
 */
export function getMovementPermission(eventDrag: EventDragProps | undefined): MovementPermission {
    return {
        timeMovable: eventDrag?.timeMovable ?? true,
        resourceMovable: eventDrag?.resourceMovable ?? true
    };
}

/**
 * Tells whether events can be dragged at all: dragging is enabled and at least one of time or resource may move.
 *
 * @param {EventDragProps} eventDrag - The normalised eventDrag options
 * @returns {boolean} True when a drag can start
 * @private
 */
export function isEventMovable(eventDrag: EventDragProps | undefined): boolean {
    if (!eventDrag?.enable) { return false; }
    const { timeMovable, resourceMovable }: MovementPermission = getMovementPermission(eventDrag);
    return timeMovable || resourceMovable;
}

/**
 * Replaces the values a user move may not change with those of the original event.
 * Used by both the drag preview and the drop so that the two always agree.
 *
 * @param {MovementPermission} permission - What the move may change
 * @param {MoveValues} original - The event as it was before the gesture
 * @param {Partial<MoveValues>} proposed - The values the pointer position resolved to
 * @returns {Partial<MoveValues>} The proposed values with the locked ones restored
 * @private
 */
export function applyMovementLock(
    permission: MovementPermission,
    original: MoveValues,
    proposed: Partial<MoveValues>
): Partial<MoveValues> {
    const resolved: Partial<MoveValues> = { ...proposed };
    if (!permission.timeMovable) {
        resolved.startTime = new Date(original.startTime);
        resolved.endTime = new Date(original.endTime);
        resolved.isAllDay = original.isAllDay;
    }
    if (!permission.resourceMovable) {
        resolved.groupIndex = original.groupIndex;
    }
    return resolved;
}

/**
 * Tells whether a resolved move leaves the event exactly where it was: same start, end, all-day flag and resource.
 *
 * @param {MoveValues} original - The event as it was before the gesture
 * @param {MoveValues} resolved - The values the drop resolved to
 * @returns {boolean} True when dropping would change nothing
 * @private
 */
export function isMoveUnchanged(original: MoveValues, resolved: MoveValues): boolean {
    const sameGroup: boolean = resolved.groupIndex === undefined || resolved.groupIndex === original.groupIndex;
    return new Date(resolved.startTime).getTime() === new Date(original.startTime).getTime() &&
        new Date(resolved.endTime).getTime() === new Date(original.endTime).getTime() &&
        !!resolved.isAllDay === !!original.isAllDay &&
        sameGroup;
}
