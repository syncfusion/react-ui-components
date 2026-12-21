import { FC, useMemo, useRef, RefObject } from 'react';
import { VerticalViewProps } from '../types/internal-interface';
import { CurrentTimeIndicator } from '../components/current-time-indicator';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { DateHeader } from '../components/date-header';
import { TimeCells } from '../components/time-cells';
import { WorkCells } from '../components/work-cells';
import { TimeSlotEvent } from '../components/time-slot-event';
import { useVerticalView } from '../hooks/useVerticalView';
import { CSS_CLASSES } from '../common/constants';
import { VirtualScrollbars } from '../virtualization/VirtualScrollbars';
import { useOnScroll } from '../hooks/useOnScroll';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useVerticalViewVirtualizer } from '../hooks/useVerticalViewVirtualizer';
import { useLazyViewportEvents, getVisibleLeafViewport, VirtualViewportRange } from '../virtualization/useLazyViewportEvents';
import { normalizeOverscan } from '../virtualization/virtualizer-core';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { VerticalVirtualProvider, VerticalVirtualState } from '../context/vertical-virtual-context';
import { CellData } from '../types/internal-interface';

export const VerticalView: FC<VerticalViewProps> = (props: VerticalViewProps) => {
    const { viewType } = props;
    const {
        timeScale,
        showTimeIndicator,
        enableLazyLoading,
        lazyLoadingPageSize,
        overscanCount,
        resources
    } = useSchedulerPropsContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const { requestEventsForViewport } = useSchedulerEventsContext();
    const {
        currentTime,
        currentTimePosition,
        isTimeWithinBounds,
        viewClassName,
        contentSectionClassName,
        handleTimePositionUpdate
    } = useVerticalView(viewType);
    const { onScroll } = useOnScroll();
    const { isGroupingEnabled, isCompact, leafResources, columnLevels } = useResourceGroupingContext();
    const scrollRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const lastLevel: CellData[] = useMemo(
        () => (isGroupingEnabled && columnLevels?.length > 0 ? columnLevels[columnLevels.length - 1] : []),
        [isGroupingEnabled, columnLevels]);
    const columnLeafIndexes: number[] = useMemo(
        () => lastLevel.map((cell: CellData): number => cell.groupIndex ?? 0), [lastLevel]);
    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer(scrollRef, lastLevel.length, columnLeafIndexes);
    const leafViewport: VirtualViewportRange = useMemo(
        () => getVisibleLeafViewport(virtualizer, columnLeafIndexes, normalizeOverscan(overscanCount)),
        [virtualizer, columnLeafIndexes, overscanCount]);
    useLazyViewportEvents({
        enabled: !!enableLazyLoading && !isCompact,
        batchSize: lazyLoadingPageSize,
        singleWindowRequest: true,
        viewport: leafViewport,
        viewType,
        renderDates,
        resourceRows: leafResources,
        resources,
        requestEventsForViewport
    });

    return (
        <VerticalVirtualProvider value={virtualizer}>
            <div className={`${CSS_CLASSES.VERTICAL_VIEW} ${viewClassName}`}>
                <div ref={scrollRef} className={CSS_CLASSES.MAIN_SCROLL_CONTAINER} tabIndex={0} onScroll={onScroll}>
                    <div className={CSS_CLASSES.STICKY_HEADER}>
                        <DateHeader />
                    </div>
                    <div className={`${CSS_CLASSES.CONTENT_SECTION} ${contentSectionClassName}` }>
                        {timeScale.enable && (
                            <TimeCells
                                currentTime={currentTime}
                                currentTimePosition={currentTimePosition}
                                isTimeWithinBounds={isTimeWithinBounds}
                            />
                        )}
                        <div className={CSS_CLASSES.WORK_CELLS_CONTAINER}>
                            <div className={CSS_CLASSES.TIME_SLOT_CLONE_CONTAINER}></div>
                            <div className={CSS_CLASSES.CONTENT_WRAP}>
                                <TimeSlotEvent />
                                <div
                                    className={CSS_CLASSES.CONTENT_TABLE}
                                    role={virtualizer.enabled ? 'grid' : undefined}
                                    aria-colcount={virtualizer.enabled ? virtualizer.columnCount : undefined}
                                    aria-rowcount={virtualizer.rows ? virtualizer.rowCount : undefined}
                                >
                                    <WorkCells />
                                </div>
                            </div>

                            {showTimeIndicator && timeScale.enable && (
                                <CurrentTimeIndicator
                                    onPositionUpdate={handleTimePositionUpdate}
                                />
                            )}
                        </div>
                    </div>
                </div>
                {virtualizer.enabled && (
                    <VirtualScrollbars
                        scrollElementRef={scrollRef}
                        minimumTrackWidth={virtualizer.totalWidth}
                        revalidationKeys={[virtualizer.columnCount, virtualizer.columnSize]}
                    />
                )}
            </div>
        </VerticalVirtualProvider>
    );
};

VerticalView.displayName = 'VerticalView';

export default VerticalView;
