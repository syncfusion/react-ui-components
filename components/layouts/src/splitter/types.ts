import type { HTMLAttributes, RefObject, SyntheticEvent } from 'react';
import { Orientation } from '@syncfusion/react-base';
import { ButtonPosition, ReducerState } from './internal-types';

export { Orientation };

/**
 * Specifies the event fired when pane sizes change via drag or keyboard interaction.
 *
 * Fired on every pixel movement during drag, and once per keyboard command (arrow, Home, End).
 */
export interface SplitterResizeEvent {
    /**
     * Specifies the new sizes of all panels after the resize (in pixels).
     */
    sizes: number[];

    /**
     * Specifies the index of the gutter that was interacted with (0-based, derived from DOM order).
     */
    gutterIndex: number;

    /**
     * Specifies the underlying pointer or keyboard event.
     */
    event?: PointerEvent | KeyboardEvent;
}

/**
 * Specifies the event fired when a panel is collapsed or expanded via button click, Enter key, or double-click.
 */
export interface SplitterCollapseEvent {
    /**
     * Specifies the index of the panel that changed collapse state (0-based, derived from DOM order).
     */
    panelIndex: number;

    /**
     * Specifies whether the panel is now collapsed (true) or expanded (false).
     */
    collapsed: boolean;

    /**
     * Specifies the new sizes of all panels after the change (in pixels).
     */
    sizes: number[];

    /**
     * Specifies the underlying event that triggered the change.
     */
    event?: SyntheticEvent;
}

/**
 * Specifies the options of the useSplitter hook.
 *
 * @private
 */
export interface UseSplitterOptions {
    /**
     * Specifies the layout direction.
     *
     * @default Orientation.Horizontal
     */
    orientation?: Orientation;

    /**
     * Specifies the controlled pane sizes (in pixels or percentages).
     * When provided, the component is controlled and `defaultSizes` is ignored.
     * Internal state never updates on drag; the consumer must handle `onResize`.
     *
     * @default -
     */
    sizes?: (string | number)[];

    /**
     * Specifies the initial pane sizes for uncontrolled mode (in pixels or percentages).
     * Ignored if `sizes` is provided. Changes after mount are ignored.
     *
     * @default -
     */
    defaultSizes?: (string | number)[];

    /**
     * Specifies the callback fired when a handle is dragged or keyboard-resized and sizes change.
     *
     * @event onResize
     */
    onResize?: (event: SplitterResizeEvent) => void;

    /**
     * Specifies the callback fired when a panel is collapsed or expanded.
     *
     * @event onCollapse
     */
    onCollapse?: (event: SplitterCollapseEvent) => void;
}

/**
 * Specifies the properties of the Splitter component.
 */
export interface SplitterProps extends UseSplitterOptions {
    /**
     * Specifies whether built-in theme classes are suppressed.
     *
     * When true, no `sf-` classes are emitted; only functional inline styles are applied.
     *
     * @private
     * @default false
     */
    unstyled?: boolean;
}

/**
 * Specifies the interface of useSplitter return.
 *
 * @private
 */
export interface UseReturnType {
    /**
     * Specifies the reducer state.
     */
    state: ReducerState;

    /**
     * Specifies the effective pixel sizes in DOM order.
     */
    sizes: number[];

    /**
     * Specifies the HTML attributes for the root element.
     */
    rootProps: HTMLAttributes<HTMLDivElement>;

    /**
     * Specifies a live ref to the root DOM node.
     */
    rootRef: RefObject<HTMLDivElement | null>;

    /**
     * Specifies a getter for the spreadable HTML attributes of a panel; registers the panel.
     */
    getPanelProps: (panelId: string, minSize?: string | number, maxSize?: string | number,
        collapsedSize?: number) => HTMLAttributes<HTMLDivElement>;

    /**
     * Specifies a getter for the spreadable HTML attributes of a gutter.
     */
    getGutterProps: (gutterId: string) => HTMLAttributes<HTMLDivElement>;

    /**
     * Specifies a getter for the spreadable HTML attributes of a handle.
     */
    getHandleProps: (gutterIndex: number, resizable?: boolean) => HTMLAttributes<HTMLDivElement>;

    /**
     * Specifies a getter for the spreadable HTML attributes of a collapse button.
     */
    getButtonProps: (gutterIndex: number, position: ButtonPosition) => Omit<HTMLAttributes<HTMLButtonElement>, 'color'>;

    /**
     * Specifies the DOM-order index of a gutter id.
     */
    getGutterIndex: (gutterId: string) => number;

    /**
     * Specifies whether the gutter is locked because a panel was collapsed through it.
     */
    isGutterLocked: (gutterIndex: number) => boolean;

    /**
     * Specifies whether the panel at the index is collapsed.
     */
    isPanelCollapsed: (panelIndex: number) => boolean;

    /**
     * Specifies the action that toggles the panel next to a gutter and returns the resulting events.
     */
    toggleCollapse: (gutterIndex: number, position: ButtonPosition, event?: SyntheticEvent) => SplitterCollapseEvent[];
}
