import { FC, RefObject, useEffect, useMemo, useRef } from 'react';
import { initializeTelemetryFeature } from '@syncfusion/react-base';
import { MonthViewProps } from '../types/scheduler-types';
import { WeekDayHeader } from '../components/week-day-header';
import { MonthRow } from '../components/month-row';
import { CSS_CLASSES } from '../common/constants';
import { VirtualScrollbars } from '../virtualization/VirtualScrollbars';
import { useOnScroll } from '../hooks/useOnScroll';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useVerticalViewVirtualizer } from '../hooks/useVerticalViewVirtualizer';
import { useLazyViewportEvents, getVisibleLeafViewport, VirtualViewportRange } from '../virtualization/useLazyViewportEvents';
import { normalizeOverscan } from '../virtualization/virtualizer-core';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { VerticalVirtualProvider, VerticalVirtualState } from '../context/vertical-virtual-context';
import { useWeekDayHeader } from '../hooks/useWeekDayHeader';
import { CellData } from '../types/internal-interface';

export const MonthView: FC<MonthViewProps> = () => {
    const { onScroll } = useOnScroll();
    const { viewType, enableLazyLoading, lazyLoadingPageSize, overscanCount, resources } = useSchedulerPropsContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const { requestEventsForViewport } = useSchedulerEventsContext();
    const { isGroupingEnabled, isCompact, leafResources } = useResourceGroupingContext();
    const { monthColumnLevels } = useWeekDayHeader();
    const scrollRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const lastLevel: CellData[] = useMemo(
        () => (isGroupingEnabled && monthColumnLevels?.length > 0 ? monthColumnLevels[monthColumnLevels.length - 1] : []),
        [isGroupingEnabled, monthColumnLevels]);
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
    useEffect(() => {
        initializeTelemetryFeature('MonthView', 'Scheduler');
    }, []);

    return (
        <VerticalVirtualProvider value={virtualizer}>
            <div className={`${CSS_CLASSES.VERTICAL_VIEW} ${CSS_CLASSES.MONTH_VIEW}`}>
                <div ref={scrollRef} className={CSS_CLASSES.MAIN_SCROLL_CONTAINER} tabIndex={0} onScroll={onScroll}>
                    <div className={CSS_CLASSES.STICKY_HEADER}>
                        <WeekDayHeader />
                    </div>
                    <div className={CSS_CLASSES.CONTENT_SECTION}>
                        <div className={CSS_CLASSES.WORK_CELLS_CONTAINER}>
                            <MonthRow />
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

MonthView.displayName = 'MonthView';
