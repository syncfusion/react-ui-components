import { FC, useRef, useLayoutEffect, useState, useMemo } from 'react';
import { isNullOrUndefined } from '@syncfusion/react-base';
import { EventModel, TimelineViewProps } from '../types/scheduler-types';
import { TimelineHeader } from '../components/timeline/timeline-header';
import { TimelineLayout } from '../components/timeline/timeline-layout';
import { TimelineResourceColumn } from '../components/timeline/timeline-resource-column';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useTimelineEvents } from '../hooks/useTimelineEvents';
import { CSS_CLASSES } from '../common/constants';
import { DEFAULT_TIMELINE_EVENT_HEIGHT, DEFAULT_SCROLLBAR_HEIGHT, EVENTS_GAP, EventService } from '../services/EventService';
import { ViewService } from '../services/ViewService';
import { useSchedulerHeaderRowsContext } from '../context/scheduler-header-rows-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import CurrentTimeIndicator from '../components/current-time-indicator';
import { TimelineResourceRowMeta } from '../services/ResourceGroupingService';
import { useOnScroll } from '../hooks/useOnScroll';
import { MAX_EVENTS_STACK_TIMELINE } from '../utils/default-props';
import { VirtualizerProvider } from '../context/virtualizer-context';
import { useTimelineViewVirtualizer } from '../hooks/useTimelineViewVirtualizer';
import { useLazyViewportEvents } from '../virtualization/useLazyViewportEvents';
import { normalizeOverscan } from '../virtualization/virtualizer-core';
import { useMeasuredVirtualWidth } from '../virtualization/useMeasuredVirtualWidth';
import { useSynchronizedScrollbars } from '../virtualization/useSynchronizedScrollbars';

const EMPTY_EVENTS: EventModel[] = [];

/**
 * TimelineView component - internal layout for all timeline views.
 *
 * @private
 * @returns {JSX.Element} Complete timeline layout
 */
export const TimelineView: FC<TimelineViewProps> = () => {
    const { schedulerContentHeight, headerLastLevel } = useSchedulerHeaderRowsContext();
    const { maxEventsStack, rowAutoHeight, viewType, headerIndent, showTimeIndicator,
        enableLazyLoading, lazyLoadingPageSize, overscanCount, resources } = useSchedulerPropsContext();
    const { requestEventsForViewport } = useSchedulerEventsContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const { isGroupingEnabled, visibleResourceHeaders, resourceRowHeights, isCompact } = useResourceGroupingContext();
    const gridWrapperRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    // The Timeline year grouped layout renders on this engine, so the engine root carries the grouped marker:
    // the Timeline-year day-grid styles are scoped to the not-grouped layout and would otherwise pin its month
    // columns to a fixed width while the engine header cells grow to fill the row, breaking the column alignment.
    const isTimelineYearGrouped: boolean = viewType === 'TimelineYear' && isGroupingEnabled && !isCompact;
    const viewClassName: string = isTimelineYearGrouped
        ? `${ViewService.getTimelineViewClasses(viewType)} ${CSS_CLASSES.TIMELINE_YEAR_GROUPED_VIEW}`
        : ViewService.getTimelineViewClasses(viewType);
    const schedulerContainerRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const virtualScrollbarRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const virtualScrollbarTrackRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const virtualHorizontalScrollbarRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const virtualHorizontalScrollbarTrackRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const [contentHeight, setContentHeight] = useState<number | undefined>(undefined);
    const virtualizer: ReturnType<typeof useTimelineViewVirtualizer> = useTimelineViewVirtualizer(gridWrapperRef);
    const { globalRowHeight, totalTimelineWidthPx } = useTimelineEvents(
        DEFAULT_TIMELINE_EVENT_HEIGHT, virtualizer.enabled ? EMPTY_EVENTS : undefined
    );

    useLazyViewportEvents({
        enabled: enableLazyLoading,
        batchSize: lazyLoadingPageSize,
        overscan: normalizeOverscan(overscanCount),
        singleWindowRequest: true,
        viewport: virtualizer,
        viewType,
        renderDates,
        resourceRows: visibleResourceHeaders,
        resources,
        requestEventsForViewport
    });
    const timelineWidth: number | undefined = useMeasuredVirtualWidth({
        enabled: virtualizer.enabled,
        containerRef: schedulerContainerRef,
        selector: `.${CSS_CLASSES.DATE_HEADER_CONTAINER}`,
        revalidationKeys: [headerLastLevel, virtualizer.totalHeight]
    });
    useSynchronizedScrollbars({
        enabled: virtualizer.enabled,
        scrollElementRef: gridWrapperRef,
        verticalScrollbarRef: virtualScrollbarRef,
        verticalScrollbarTrackRef: virtualScrollbarTrackRef,
        horizontalScrollbarRef: virtualHorizontalScrollbarRef,
        horizontalScrollbarTrackRef: virtualHorizontalScrollbarTrackRef,
        totalHeight: virtualizer.totalHeight,
        minimumTrackWidth: Math.max(totalTimelineWidthPx, timelineWidth ?? 0),
        revalidationKeys: [contentHeight, totalTimelineWidthPx, timelineWidth]
    });

    const { onScroll } =  useOnScroll();
    const calculatedTimelineHeight: number = useMemo(() => {
        if (rowAutoHeight && isGroupingEnabled && resourceRowHeights.size === visibleResourceHeaders?.length) {
            return visibleResourceHeaders.reduce((total: number, row: TimelineResourceRowMeta) => total +
                (resourceRowHeights.get(row.groupIndex) || globalRowHeight), 0);
        }
        if (isGroupingEnabled && !isNullOrUndefined(maxEventsStack)) {
            return globalRowHeight * Math.max(1, visibleResourceHeaders?.length);
        }
        return rowAutoHeight
            ? globalRowHeight
            : (DEFAULT_TIMELINE_EVENT_HEIGHT + EVENTS_GAP) * (maxEventsStack || MAX_EVENTS_STACK_TIMELINE);
    }, [rowAutoHeight, isGroupingEnabled, visibleResourceHeaders, resourceRowHeights, globalRowHeight, maxEventsStack]);

    useLayoutEffect(() => {
        if (schedulerContainerRef.current) {
            const headerElement: HTMLElement | null = schedulerContainerRef.current.querySelector(`.${CSS_CLASSES.STICKY_HEADER}`);
            const headerHeight: number = headerElement?.getBoundingClientRect().height || 0;
            const contentHeight: number = schedulerContainerRef.current.clientHeight - headerHeight;
            const scrollElement: HTMLElement | null = schedulerContainerRef.current.querySelector(`.${CSS_CLASSES.MAIN_SCROLL_CONTAINER}`);

            const contentHeightValue: number = EventService.calculateTimelineContentHeight(
                contentHeight,
                calculatedTimelineHeight,
                scrollElement,
                DEFAULT_SCROLLBAR_HEIGHT
            );
            schedulerContentHeight.current = contentHeightValue;
            setContentHeight(contentHeightValue);
        }
    }, [maxEventsStack, rowAutoHeight, calculatedTimelineHeight, viewType, totalTimelineWidthPx]);

    return (
        <div className={`${viewClassName}`} ref={schedulerContainerRef}>
            <div ref={gridWrapperRef}
                className={`${CSS_CLASSES.MAIN_SCROLL_CONTAINER} ${isGroupingEnabled && (rowAutoHeight || !isNullOrUndefined(maxEventsStack)) ? CSS_CLASSES.RESOURCE_ROW_AUTO_HEIGHT : ''}`}
                tabIndex={0}
                onScroll={onScroll}
            >
                <VirtualizerProvider value={virtualizer}>
                    <div className={CSS_CLASSES.STICKY_HEADER}>
                        {isGroupingEnabled && !isCompact && (
                            <div className={`${CSS_CLASSES.STICKY_HEADER} ${CSS_CLASSES.RESOURCE_LEFT_INDENT}`}>
                                {headerIndent ? (headerIndent()) : null}
                            </div>
                        )}
                        <TimelineHeader />
                    </div>
                    <div className={CSS_CLASSES.CONTENT_SECTION} style={{ height: `${contentHeight}px` }}>
                        {isGroupingEnabled && !isCompact && (
                            <div className={`${CSS_CLASSES.STICKY_HEADER} ${CSS_CLASSES.TIMELINE_RESOURCE_COLUMN_WRAPPER}`}>
                                <TimelineResourceColumn />
                            </div>
                        )}
                        <div className={`${CSS_CLASSES.TIMELINE_CONTAINER} ${CSS_CLASSES.CONTENT_TABLE}`}>
                            <TimelineLayout
                                timelineWidth={virtualizer.enabled ? Math.max(totalTimelineWidthPx, timelineWidth ?? 0) : undefined}
                            />

                            {showTimeIndicator && headerLastLevel?.[0]?.type === 'hourHeader' && (
                                <CurrentTimeIndicator viewMode='timeline' />
                            )}
                        </div>
                    </div>
                </VirtualizerProvider>
            </div>
            {virtualizer.enabled && (
                <>
                    <div ref={virtualScrollbarRef}
                        className={CSS_CLASSES.VIRTUAL_VERTICAL_SCROLLBAR}
                        tabIndex={-1}
                        aria-hidden='true'>
                        <div ref={virtualScrollbarTrackRef}
                            className={CSS_CLASSES.VIRTUAL_VERTICAL_SCROLLBAR_TRACK} />
                    </div>
                    <div ref={virtualHorizontalScrollbarRef}
                        className={CSS_CLASSES.VIRTUAL_HORIZONTAL_SCROLLBAR}
                        tabIndex={-1}
                        aria-hidden='true'>
                        <div ref={virtualHorizontalScrollbarTrackRef}
                            className={CSS_CLASSES.VIRTUAL_HORIZONTAL_SCROLLBAR_TRACK} />
                    </div>
                </>
            )}
        </div>
    );
};

TimelineView.displayName = 'TimelineView';

export default TimelineView;
