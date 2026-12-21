/**
 * Undo / redo stacks of snapshots. Each committed change (one creation, one complete drag, one settings change) is
 * one entry.
 */
export interface History<T> {
    past: T[];
    future: T[];
}

/**
 * Creates an empty history.
 *
 * @template T
 * @returns {History<T>} The history.
 */
export function createHistory<T>(): History<T> {
    return { past: [], future: [] };
}

/**
 * Records the state before a change.
 *
 * @template T
 * @param {History<T>} history - History.
 * @param {T} previous - State before the change.
 * @param {number} limit - Maximum number of undo entries.
 * @returns {History<T>} The new history (redo stack cleared).
 */
export function pushHistory<T>(history: History<T>, previous: T, limit: number): History<T> {
    const past: T[] = [...history.past, previous];
    return { past: past.slice(Math.max(0, past.length - Math.max(1, limit))), future: [] };
}

/**
 * Steps back.
 *
 * @template T
 * @param {*} history - History.
 * @param {*} current - Current state.
 * @returns {*} | null} The new history and the restored state, or `null` when empty.
 */
export function undoHistory<T>(history: History<T>, current: T): { history: History<T>; value: T } | null {
    if (!history.past.length) {
        return null;
    }
    const value: T = history.past[history.past.length - 1] as T;
    return { history: { past: history.past.slice(0, -1), future: [current, ...history.future] }, value };
}

/**
 * Steps forward.
 *
 * @template T
 * @param {*} history - History.
 * @param {*} current - Current state.
 * @returns {*} | null} The new history and the restored state, or `null` when empty.
 */
export function redoHistory<T>(history: History<T>, current: T): { history: History<T>; value: T } | null {
    if (!history.future.length) {
        return null;
    }
    return { history: { past: [...history.past, current], future: history.future.slice(1) }, value: history.future[0] as T };
}
