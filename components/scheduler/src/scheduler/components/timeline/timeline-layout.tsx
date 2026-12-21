import * as React from 'react';
import { FC, memo, useEffect, useRef, useState } from 'react';
import { WorkCells } from '../work-cells';
import { CSS_CLASSES } from '../../common/constants';
import { useSchedulerPropsContext } from '../../context/scheduler-context';
import { TimelineResourceRowMeta } from '../../services/ResourceGroupingService';
import TimelineEvent from './timeline-events';
import { useResourceGroupingContext } from '../../context/resource-grouping-context';
import { useSchedulerEventsContext } from '../../context/scheduler-events-context';
import { getTimelineEventHeight } from '../../utils/dimension-util';
import { useVirtualizerContext, useEffectiveResourceRows } from '../../context/virtualizer-context';
import { useDeferredValue } from '../../hooks/useDeferredValue';

/**
 * TimelineEventsLayer renders event rows for the currently active resource window.
 *
 * @private
 * @param {{ eventHeight: number }} props Event height used for timeline row layout.
 * @returns {React.ReactElement} Grid of date rows × hour columns with events
 */
const TimelineEventsLayer: FC<{ eventHeight: number }> = ({ eventHeight }: { eventHeight: number }) => {
    const { isGroupingEnabled } = useResourceGroupingContext();
    const { eventsData } = useSchedulerEventsContext();
    const virtualizer: ReturnType<typeof useVirtualizerContext> = useVirtualizerContext();
    const { enableLazyLoading } = useSchedulerPropsContext();
    const resourceRows: TimelineResourceRowMeta[] = useEffectiveResourceRows();
    const deferredEventRows: {
        resourceRows: TimelineResourceRowMeta[];
        virtualRows: typeof virtualizer.rows;
        getResourceEvents: typeof virtualizer.getResourceEvents;
    } = useDeferredValue(React.useMemo(() => ({
        resourceRows,
        virtualRows: virtualizer.rows,
        getResourceEvents: virtualizer.getResourceEvents
    }), [resourceRows, virtualizer.getResourceEvents, virtualizer.rows]));
    const shouldDeferEventsData: boolean = !isGroupingEnabled || !virtualizer.enabled;
    const deferredEventsData: typeof eventsData | undefined = useDeferredValue(
        shouldDeferEventsData ? eventsData : undefined
    );
    const [committedResourceRows, setCommittedResourceRows] = useState<TimelineResourceRowMeta[]>(resourceRows);
    const [committedVirtualRows, setCommittedVirtualRows] = useState(virtualizer.rows);
    const [committedEventsData, setCommittedEventsData] = useState(eventsData);
    const [committedGetResourceEvents, setCommittedGetResourceEvents] = useState(() => virtualizer.getResourceEvents);

    useEffect(() => {
        if (enableLazyLoading && !virtualizer.isScrolling) {
            setCommittedResourceRows(resourceRows);
            setCommittedVirtualRows(virtualizer.rows);
            setCommittedEventsData(eventsData);
            setCommittedGetResourceEvents(() => virtualizer.getResourceEvents);
        }
    }, [enableLazyLoading, eventsData, resourceRows, virtualizer.getResourceEvents, virtualizer.isScrolling, virtualizer.rows]);

    const eventResourceRows: TimelineResourceRowMeta[] = enableLazyLoading
        ? committedResourceRows : deferredEventRows.resourceRows;
    const eventVirtualRows: typeof virtualizer.rows = enableLazyLoading
        ? committedVirtualRows : deferredEventRows.virtualRows;
    const eventData: typeof eventsData = enableLazyLoading
        ? committedEventsData : deferredEventsData ?? eventsData;
    if (!isGroupingEnabled) {
        return <TimelineEvent eventHeight={eventHeight} eventsData={eventData} />;
    }

    return (
        <>
            {eventResourceRows?.map((resourceRow: TimelineResourceRowMeta, rowIndex: number) => {
                return (
                    <TimelineEvent
                        key={resourceRow.groupIndex}
                        eventHeight={eventHeight}
                        eventsData={virtualizer.enabled ? undefined : eventData}
                        getResourceEvents={virtualizer.enabled
                            ? enableLazyLoading ? committedGetResourceEvents : deferredEventRows.getResourceEvents
                            : undefined}
                        resourceRow={resourceRow}
                        virtualRow={virtualizer.enabled ? eventVirtualRows[rowIndex as number] : undefined}
                    />
                );
            })}
        </>
    );
};

const MemoizedTimelineEventsLayer: FC<{ eventHeight: number }> = memo(TimelineEventsLayer);

/**
 * TimelineLayout renders the timeline grid, work cells, event rows, and drag/resize clone container.
 *
 * @private
 * @param {{ timelineWidth?: number }} props Optional measured timeline width.
 * @returns {React.ReactElement} Timeline grid layout.
 */
export const TimelineLayout: FC<{ timelineWidth?: number }> = memo(({ timelineWidth }: { timelineWidth?: number }) => {
    const gridWrapperRef: React.RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const eventHeight: number = getTimelineEventHeight(gridWrapperRef.current);
    const virtualizer: ReturnType<typeof useVirtualizerContext> = useVirtualizerContext();

    return (
        <div
            ref={gridWrapperRef}
            className={CSS_CLASSES.TIMELINE_GRID}
            style={{
                ...(virtualizer.enabled ? {
                    height: virtualizer.totalHeight,
                    width: timelineWidth ? `${timelineWidth}px` : undefined
                } : {})
            }}
        >
            <WorkCells eventHeight={eventHeight} />
            <div className={CSS_CLASSES.TIMELINE_EVENTS_CONTAINER}>
                <MemoizedTimelineEventsLayer eventHeight={eventHeight} />
            </div>
            <div className={CSS_CLASSES.TIME_SLOT_CLONE_CONTAINER} />
        </div>
    );
});

TimelineLayout.displayName = 'TimelineLayout';

export default TimelineLayout;
