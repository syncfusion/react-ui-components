import { Context, createContext, FC, ReactNode, useContext } from 'react';
import { DEFAULT_VERTICAL_COLUMN_SIZE, VerticalRange } from '../virtualization/vertical-range';
import { normalizeOverscan } from '../virtualization/virtualizer-core';

/**
 * Mounted resource-column and time-slot row window shared by the header, work cells, all-day row and event layers of a vertical view.
 *
 * @private
 */
export interface VerticalVirtualState extends VerticalRange {
    /**
     * `true` when resource-column virtualization is active. When `false` every column is rendered.
     */
    enabled: boolean;

    /**
     * Width in pixels of one last-level column.
     */
    columnSize: number;

    /**
     * Total number of logical last-level columns.
     */
    columnCount: number;

    /**
     * Mounted time-slot row window, or `null` when every row is mounted (Month, no time scale, or nothing to window).
     * It reuses the column range shape for the row axis: the `*Width` fields hold heights in pixels.
     */
    rows: VerticalRange | null;

    /**
     * Height in pixels of one time-slot row.
     */
    rowHeight: number;

    /**
     * Total number of logical time-slot rows.
     */
    rowCount: number;

    /**
     * `true` from a horizontal scroll until the scroll-stop delay passes; lazy loading requests data only when it is `false`.
     */
    isScrolling: boolean;
}

/**
 * State used when virtualization is off or no provider is mounted.
 *
 * @private
 */
export const DISABLED_VERTICAL_VIRTUAL_STATE: VerticalVirtualState = {
    enabled: false,
    startIndex: -1,
    endIndex: -1,
    totalWidth: 0,
    paddingStart: 0,
    paddingEnd: 0,
    scrollOffset: 0,
    viewportWidth: 0,
    overscan: normalizeOverscan(),
    columnSize: DEFAULT_VERTICAL_COLUMN_SIZE,
    columnCount: 0,
    rows: null,
    rowHeight: 0,
    rowCount: 0,
    isScrolling: false
};

const VerticalVirtualContext: Context<VerticalVirtualState> =
    createContext<VerticalVirtualState>(DISABLED_VERTICAL_VIRTUAL_STATE);

VerticalVirtualContext.displayName = 'VerticalVirtualContext';

/**
 * Carries only the `enabled` flag. The window state changes on every scroll step and re-renders each consumer of its context,
 * while this boolean stays equal, so consumers that need only the flag (drag, resize) are not re-rendered by a window step.
 */
const VerticalVirtualEnabledContext: Context<boolean> = createContext<boolean>(DISABLED_VERTICAL_VIRTUAL_STATE.enabled);

VerticalVirtualEnabledContext.displayName = 'VerticalVirtualEnabledContext';

/**
 * Props of the vertical column window provider.
 *
 * @private
 */
interface VerticalVirtualProviderProps {
    value: VerticalVirtualState;
    children: ReactNode;
}

/**
 * Provides the mounted column window to the layers of a vertical view.
 *
 * @private
 * @param {VerticalVirtualProviderProps} props The window state and children.
 * @returns {JSX.Element} The provider element.
 */
export const VerticalVirtualProvider: FC<VerticalVirtualProviderProps> = (
    { value, children }: VerticalVirtualProviderProps
) => (
    <VerticalVirtualContext.Provider value={value}>
        <VerticalVirtualEnabledContext.Provider value={value.enabled}>{children}</VerticalVirtualEnabledContext.Provider>
    </VerticalVirtualContext.Provider>
);

/**
 * Reads the mounted column window. Returns a disabled state outside a provider.
 *
 * @private
 * @returns {VerticalVirtualState} The current column window.
 */
export const useVerticalViewVirtualizer: () => VerticalVirtualState =
    (): VerticalVirtualState => useContext(VerticalVirtualContext);

/**
 * Reads whether resource-column virtualization is active, without subscribing to the changing window.
 * Returns `false` outside a provider.
 *
 * @private
 * @returns {boolean} `true` when the vertical view windows its columns.
 */
export const useVerticalViewVirtualEnabled: () => boolean = (): boolean => useContext(VerticalVirtualEnabledContext);
