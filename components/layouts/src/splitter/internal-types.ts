import type { Dispatch, RefObject } from 'react';
import type { Orientation } from '@syncfusion/react-base';
import type { SplitterCollapseEvent, UseReturnType } from './types';

/**
 * Specifies the position of a collapse button inside a gutter.
 *
 * @private
 */
export type ButtonPosition = 'first' | 'second';

/**
 * Specifies the pixel constraints of a single panel.
 *
 * @private
 */
export interface PanelConstraints {
    /**
     * Specifies the minimum size in pixels.
     */
    min: number;

    /**
     * Specifies the maximum size in pixels.
     */
    max: number;

    /**
     * Specifies the size in pixels the panel takes when collapsed.
     */
    collapsedSize: number;
}

/**
 * Specifies the per-panel entry recorded in the hook's registry.
 *
 * @private
 */
export interface RegisteredPanel {
    /**
     * Specifies the panel identity.
     */
    panelId: string;

    /**
     * Specifies the authored minimum size.
     */
    minSize?: string | number;

    /**
     * Specifies the authored maximum size.
     */
    maxSize?: string | number;

    /**
     * Specifies the authored collapsed size in pixels.
     */
    collapsedSize: number;
}

/**
 * Specifies the reducer state shape.
 *
 * @private
 */
export interface ReducerState {
    /**
     * Specifies the pixel sizes in DOM order (used in uncontrolled mode).
     */
    sizes: number[];

    /**
     * Specifies the size of the flex area (container size minus gutters).
     */
    area: number;

    /**
     * Specifies the panel ids in DOM order.
     */
    order: string[];

    /**
     * Specifies the gutter ids in DOM order.
     */
    gutters: string[];

    /**
     * Specifies the collapsed flag per panel id.
     */
    collapsed: Map<string, boolean>;

    /**
     * Specifies, per collapsed panel id, the index of the gutter whose button collapsed it. That gutter is locked.
     */
    collapsedBy: Map<string, number>;

    /**
     * Specifies the size stored before collapse per panel id, used to restore on expand.
     */
    stored: Map<string, number>;

    /**
     * Specifies the index of the gutter being dragged, or null.
     */
    dragging: number | null;
}

/**
 * Specifies the reducer action discriminated union.
 *
 * @private
 */
export type ReducerAction =
    | { type: 'SYNC'; order: string[]; gutters: string[]; area: number; defaultSizes?: (string | number)[] }
    | { type: 'APPLY'; sizes?: number[]; collapsed?: Map<string, boolean>; stored?: Map<string, number>; collapsedBy?: Map<string, number> }
    | { type: 'SET_DRAGGING'; gutter: number | null };

/**
 * Specifies the dispatch surface exposed to the sub-hooks.
 *
 * @private
 */
export type SplitterDispatch = Dispatch<ReducerAction>;

/**
 * Specifies the internals shared between the splitter sub-hooks.
 *
 * @private
 */
export interface SplitterCore {
    /**
     * Specifies the live ref to the root element.
     */
    rootRef: RefObject<HTMLDivElement | null>;

    /**
     * Specifies the current reducer state.
     */
    state: ReducerState;

    /**
     * Specifies the current effective pixel sizes (controlled or uncontrolled).
     */
    sizes: number[];

    /**
     * Specifies the layout direction.
     */
    orientation: Orientation;

    /**
     * Specifies whether the layout is right-to-left.
     */
    Rtl: boolean;

    /**
     * Specifies the pixel constraints of every panel in DOM order.
     */
    getConstraints: () => PanelConstraints[];

    /**
     * Specifies the dispatcher of the reducer.
     */
    dispatch: SplitterDispatch;

    /**
     * Specifies the writer that applies new sizes (uncontrolled) and notifies the consumer.
     */
    emitResize: (sizes: number[], gutterIndex: number, event?: PointerEvent | KeyboardEvent) => void;

    /**
     * Specifies the notifier of collapse events.
     */
    emitCollapse: (event: SplitterCollapseEvent) => void;
}

/**
 * Specifies the payload exposed via `SplitterContext`.
 *
 * @private
 */
export interface SplitterContextValue {
    /**
     * Specifies the hook return to read getters from.
     */
    hook: UseReturnType;

    /**
     * Specifies the layout direction.
     */
    orientation: Orientation;

    /**
     * Specifies whether the styled component should omit its default classes.
     *
     * @default false
     */
    unstyled: boolean;
}

/**
 * Specifies the value emitted on `SplitterGutterContext`.
 *
 * @private
 */
export interface SplitterGutterContextValue {
    /**
     * Specifies the DOM-order index of the gutter.
     */
    gutterIndex: number;

    /**
     * Specifies whether the gutter allows resizing.
     */
    resizable: boolean;
}
