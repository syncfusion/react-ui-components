import { Context, createContext, FC, ReactNode, useContext, useMemo } from 'react';
import { VirtualizerState } from '../hooks/useTimelineViewVirtualizer';
import { TimelineResourceRowMeta } from '../services/ResourceGroupingService';
import { useResourceGroupingContext } from './resource-grouping-context';

const DEFAULT_VIRTUALIZER_STATE: VirtualizerState = {
    enabled: false,
    visibleRows: [],
    rows: [],
    startIndex: -1,
    endIndex: -1,
    totalHeight: 0,
    scrollOffset: 0,
    viewportHeight: 0,
    overscan: 3,
    isScrolling: false,
    horizontalScrollOffset: 0,
    horizontalViewportWidth: 0,
    horizontalOverscan: 3,
    getResourceEvents: () => []
};

const VirtualizerContext: Context<VirtualizerState> = createContext<VirtualizerState>(DEFAULT_VIRTUALIZER_STATE);

/**
 * Metadata exposed to timeline event rows by the virtualizer context.
 */
export interface VirtualizerRowMetadata {
    enabled: boolean;
    totalRowCount: number;
    getResourceEvents: VirtualizerState['getResourceEvents'];
}

const DEFAULT_VIRTUALIZER_ROW_METADATA: VirtualizerRowMetadata = {
    enabled: false,
    totalRowCount: 0,
    getResourceEvents: DEFAULT_VIRTUALIZER_STATE.getResourceEvents
};
const VirtualizerRowMetadataContext: Context<VirtualizerRowMetadata> =
    createContext<VirtualizerRowMetadata>(DEFAULT_VIRTUALIZER_ROW_METADATA);

export interface VirtualizerProviderProps {
    value: VirtualizerState;
    children: ReactNode;
}

export const VirtualizerProvider: FC<VirtualizerProviderProps> = ({ value, children }: VirtualizerProviderProps) => {
    const { visibleResourceHeaders } = useResourceGroupingContext();
    const totalRowCount: number = visibleResourceHeaders?.length ?? 0;
    const rowMetadata: VirtualizerRowMetadata = useMemo(() => ({
        enabled: value.enabled,
        totalRowCount,
        getResourceEvents: value.getResourceEvents
    }), [value.enabled, totalRowCount, value.getResourceEvents]);

    return (
        <VirtualizerContext.Provider value={value}>
            <VirtualizerRowMetadataContext.Provider value={rowMetadata}>
                {children}
            </VirtualizerRowMetadataContext.Provider>
        </VirtualizerContext.Provider>
    );
};

export const useVirtualizerContext: () => VirtualizerState = (): VirtualizerState => useContext(VirtualizerContext);
/**
 * Gets the virtualizer metadata used by timeline event rows.
 *
 * @returns {VirtualizerRowMetadata} The current virtualizer row metadata.
 */
export const useVirtualizerRowMetadataContext: () => VirtualizerRowMetadata =
    (): VirtualizerRowMetadata => useContext(VirtualizerRowMetadataContext);

/**
 * Hook to get the effective resource rows based on virtualization state.
 * When virtualization is enabled, returns visible rows from the virtualizer.
 * When disabled, returns all visible resource headers.
 *
 * @private
 * @returns {TimelineResourceRowMeta[]} The effective resource rows for rendering
 */
export const useEffectiveResourceRows: () => TimelineResourceRowMeta[] = (): TimelineResourceRowMeta[] => {
    const virtualizer: VirtualizerState = useVirtualizerContext();
    const { visibleResourceHeaders } = useResourceGroupingContext();
    return virtualizer.enabled ? virtualizer.visibleRows : visibleResourceHeaders ?? [];
};

VirtualizerContext.displayName = 'TimelineVirtualizerContext';
