import { FC, memo } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { useTimeSlotEvent, DayEventsWrapper } from '../hooks/useTimeSlotEvent';
import { useMonthEvents } from '../hooks/useMonthEvents';
import { useMoreIndicator } from '../hooks/useMoreIndicator';
import { DateService } from '../services/DateService';
import { ProcessedEventsData } from '../types/internal-interface';
import { CSS_CLASSES } from '../common/constants';
import { MoreIndicator } from './more-indicator';
import { PositioningService } from '../services/PositioningService';
import { Appointment } from './appointment';
import { ResourceLevel } from '../services/ResourceGroupingService';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { isNullOrUndefined } from '@syncfusion/react-base';
import { useVerticalViewVirtualizer, VerticalVirtualProvider, VerticalVirtualState } from '../context/vertical-virtual-context';
import { useDeferredValue } from '../hooks/useDeferredValue';
import { ColumnSpacer } from './column-spacer';

const TimeSlotEventLayer: FC = memo(() => {

    const {
        maxEventsStack = 3,
        timeScale,
        startHourTuple,
        endHourTuple
    } = useSchedulerPropsContext();

    const { dayWrappers } = useTimeSlotEvent();
    const { renderDates } = useSchedulerRenderDatesContext();
    const { leafResources } = useResourceGroupingContext();
    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const { getAllEventsForDate, getHiddenEventCount } = useMonthEvents(renderDates, maxEventsStack);
    const { handleMoreClick } = useMoreIndicator(getAllEventsForDate);

    if (!dayWrappers) {
        return <div className={CSS_CLASSES.EVENT_CONTAINER}></div>;
    }

    const isTimeScaleDisabled: boolean = !(timeScale && timeScale.enable);

    return (
        <div className={CSS_CLASSES.EVENT_CONTAINER}>
            {virtualizer.enabled && <ColumnSpacer width={virtualizer.paddingStart} />}
            {dayWrappers.map((dayWrapper: DayEventsWrapper) => {
                const nonBlockEvents: ProcessedEventsData[] = dayWrapper.events.filter((e: ProcessedEventsData) => !e.event.isBlock);
                const blockEvents: ProcessedEventsData[] = dayWrapper.events.filter((e: ProcessedEventsData) => e.event.isBlock);

                const visibleNonBlock: ProcessedEventsData[] = isTimeScaleDisabled
                    ? nonBlockEvents.filter(
                        (eventInfo: ProcessedEventsData): boolean => (eventInfo.positionIndex ?? 0) < maxEventsStack
                    )
                    : nonBlockEvents;
                const date: Date = new Date(dayWrapper.dateTimestamp);
                const resourceLeaf: ResourceLevel = !isNullOrUndefined(dayWrapper.groupIndex) && leafResources
                    ? leafResources[dayWrapper.groupIndex]
                    : undefined;
                const dateKey: string = DateService.generateDateKey(date);
                const hiddenCount: number = isTimeScaleDisabled ? getHiddenEventCount(dateKey, resourceLeaf) : 0;

                // Filter to only first segments in render range
                const firstSegments: ProcessedEventsData[] = visibleNonBlock.filter(
                    (seg: ProcessedEventsData) => (
                        (seg.totalSegments && seg.totalSegments > 1 && seg.isFirstSegmentInRenderRange) ||
                        (!seg.totalSegments || seg.totalSegments <= 1))
                );

                const eventsToRender: ProcessedEventsData[] = isTimeScaleDisabled ? firstSegments : [...blockEvents, ...firstSegments];

                return (
                    <div
                        className={CSS_CLASSES.DAY_WRAPPER}
                        key={dayWrapper.key}
                        data-date={dayWrapper.dateTimestamp}
                        data-group-index={dayWrapper.groupIndex}
                    >
                        {eventsToRender.map((eventInfo: ProcessedEventsData) => {
                            const startHour: [number, number] | undefined = isTimeScaleDisabled ? undefined : startHourTuple;
                            const endHour: [number, number] | undefined = isTimeScaleDisabled ? undefined : endHourTuple;
                            const { isOverflowTop, isOverflowBottom } =
                                PositioningService.getOverflowDirection(eventInfo, renderDates, startHour, endHour);

                            return (
                                <Appointment
                                    key={eventInfo.eventKey}
                                    eventInfo={eventInfo}
                                    isVertical={true}
                                    hasPrevious={isOverflowTop}
                                    hasNext={isOverflowBottom}
                                    groupIndex={dayWrapper.groupIndex}
                                />
                            );
                        })}
                        {isTimeScaleDisabled && hiddenCount > 0 && (
                            <MoreIndicator
                                startDate={new Date(dayWrapper.dateTimestamp)}
                                count={hiddenCount}
                                onMoreClick={handleMoreClick}
                                style={{ top: dayWrapper.moreIndicatorTopPx }}
                                resource={resourceLeaf}
                            />
                        )}
                    </div>
                );
            })}
            {virtualizer.enabled && <ColumnSpacer width={virtualizer.paddingEnd} />}
        </div>
    );
});

TimeSlotEventLayer.displayName = 'TimeSlotEventLayer';

/**
 * A deferred snapshot may only stand in for the live state while both describe the same layout. After a view switch or
 * a change of the column or row model the snapshot belongs to the previous layout, so the live state is used instead.
 *
 * @private
 * @param {VerticalVirtualState} deferred The deferred snapshot.
 * @param {VerticalVirtualState} live The live state.
 * @returns {boolean} `true` when the snapshot describes the live layout.
 */
const isSameLayout: (deferred: VerticalVirtualState, live: VerticalVirtualState) => boolean = (
    deferred: VerticalVirtualState, live: VerticalVirtualState
): boolean => deferred.enabled === live.enabled && deferred.columnCount === live.columnCount &&
    deferred.columnSize === live.columnSize && deferred.rowCount === live.rowCount && deferred.rowHeight === live.rowHeight &&
    deferred.totalWidth === live.totalWidth;

/**
 * Renders the events layer from a deferred snapshot of the vertical virtual state, as Timeline does for its event rows.
 * Cells read the live state, so a window step paints them first and the events catch up in a low-priority pass.
 *
 * @private
 * @returns {JSX.Element} The events layer.
 */
export const TimeSlotEvent: FC = () => {
    const liveVirtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    // Virtualized views start with no snapshot, so the first commit paints the cells and the events follow in a deferred pass.
    const deferredVirtualizer: VerticalVirtualState | null = useDeferredValue<VerticalVirtualState | null>(
        liveVirtualizer, liveVirtualizer.enabled ? null : liveVirtualizer);
    if (!deferredVirtualizer) {
        return <div className={CSS_CLASSES.EVENT_CONTAINER}></div>;
    }
    const virtualizer: VerticalVirtualState = isSameLayout(deferredVirtualizer, liveVirtualizer) ? deferredVirtualizer : liveVirtualizer;
    return (
        <VerticalVirtualProvider value={virtualizer}>
            <TimeSlotEventLayer />
        </VerticalVirtualProvider>
    );
};

TimeSlotEvent.displayName = 'TimeSlotEvent';
export default TimeSlotEvent;
