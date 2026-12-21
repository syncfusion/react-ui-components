import { FC, MouseEvent, ReactNode, memo, CSSProperties, useMemo, useEffect } from 'react';
import { useProviderContext } from '@syncfusion/react-base';
import { ErrorTreeviewIcon } from '@syncfusion/react-icons';
import { CSS_CLASSES } from '../../common/constants';
import { useSchedulerPropsContext } from '../../context/scheduler-context';
import { useSchedulerRenderDatesContext } from '../../context/scheduler-render-dates-context';
import { useTimelineEvents, UseTimelineEventsResult } from '../../hooks/useTimelineEvents';
import { useMoreIndicator } from '../../hooks/useMoreIndicator';
import { TimelineProcessedEvent, TimelineSlot } from '../../types/internal-interface';
import { ResourceLevel, TimelineResourceRowMeta } from '../../services/ResourceGroupingService';
import { DateService, MS_PER_MINUTE } from '../../services/DateService';
import { BASE_COLUMN_WIDTH, BLOCKINDICATOR_WIDTH, EventService } from '../../services/EventService';
import { EventModel } from '../../types/scheduler-types';
import Appointment from '../appointment';
import { TimelineInlineAppointment } from './timeline-inline-appointment';
import { useSchedulerInlineEditSelector } from '../../context/scheduler-inline-edit-context';
import type { InlineEditTarget } from '../../context/scheduler-inline-edit-context';
import MoreIndicator from '../more-indicator';
import { useResourceGroupingContext } from '../../context/resource-grouping-context';
import { getResourceRowHeightStyle } from '../../utils/dimension-util';
import { VirtualRow } from '../../virtualization/virtualizer-types';
import { useVirtualizerRowMetadataContext } from '../../context/virtualizer-context';
import {
    getTimelineEventSignature, getTimelineResourceKey, getTimelineRowCacheKey, TimelineRowCache,
    TimelineResourceRowCacheEntry
} from '../../virtualization/timeline-row-cache';

/**
 * Per-date hidden-event payload used by the more-indicator renderer.
 *
 * @private
 */
interface HiddenEventsByDateEntry {
    date: Date;
    hiddenEventsInfo?: { count: number };
    hiddenEventsInfoBySlot?: Map<number, { count: number }>;
}

/**
 * Renders more indicators for every date that has hidden events.
 *
 * @private
 * @param {Map<string, HiddenEventsByDateEntry>} hiddenEventsInfoByDate - Per-date info about hidden events
 * @param {number} dateColumnWidthPx - Width of a single slot column in pixels
 * @param {Function} onMoreClick - Click handler for the more indicator
 * @param {TimelineSlot[]} timeSlots - Timeline slot metadata for start/end calculation
 * @param {number} intervalMinutes - Slot duration in minutes
 * @param {number} schedulerStartMinutes - View start in minutes from midnight
 * @param {number} totalTimelineWidthPx - Holds total number of scheduler slot width
 * @param {boolean} isRtl - Indicates RTL mode or not.
 * @returns {ReactNode} All more indicator elements for the full view
 */
const renderAllMoreIndicators: (
    hiddenEventsInfoByDate: Map<string, HiddenEventsByDateEntry>, dateColumnWidthPx: number,
    onMoreClick: (
        e: MouseEvent<HTMLElement>, startDate: Date, resource?: ResourceLevel, endDate?: Date
    ) => void,
    timeSlots: TimelineSlot[], intervalMinutes: number, schedulerStartMinutes: number, totalTimelineWidthPx?: number, isRtl?: boolean
) => ReactNode = (
    hiddenEventsInfoByDate: Map<string, HiddenEventsByDateEntry>, dateColumnWidthPx: number,
    onMoreClick: (
        e: MouseEvent<HTMLElement>, startDate: Date, resource?: ResourceLevel, endDate?: Date
    ) => void,
    timeSlots: TimelineSlot[], intervalMinutes: number, schedulerStartMinutes: number, totalTimelineWidthPx: number = 0, isRtl: boolean
): ReactNode => {
    const indicators: ReactNode[] = [];
    let dateIndex: number = 0;

    for (const [dateKey, dateInfo] of hiddenEventsInfoByDate.entries()) {
        const { date, hiddenEventsInfoBySlot, hiddenEventsInfo } = dateInfo;
        const currentDateIndex: number = dateIndex++;
        if (hiddenEventsInfoBySlot && hiddenEventsInfoBySlot.size > 0) {
            const dayStartMs: number = DateService.normalizeDate(date).getTime();
            for (const [slotIdx, hiddenInfo] of hiddenEventsInfoBySlot.entries()) {
                if (hiddenInfo.count > 0) {
                    const rawLeftPx: number = currentDateIndex * dateColumnWidthPx + slotIdx * BASE_COLUMN_WIDTH;
                    const leftPx: number = Math.floor(rawLeftPx / BASE_COLUMN_WIDTH) * BASE_COLUMN_WIDTH;
                    const positionStyle: CSSProperties =
                        EventService.createEventStyle(leftPx, BASE_COLUMN_WIDTH, undefined, isRtl, totalTimelineWidthPx);
                    const slotStartRelative: number = timeSlots[slotIdx as number]?.minutesFromStart
                            ?? (slotIdx * intervalMinutes);
                    const slotEndRelative: number = timeSlots[slotIdx + 1]?.minutesFromStart
                            ?? (slotStartRelative + intervalMinutes);
                    const startDate: Date = new Date(dayStartMs + ((schedulerStartMinutes + slotStartRelative) * MS_PER_MINUTE));
                    const endDate: Date = new Date(dayStartMs + ((schedulerStartMinutes + slotEndRelative) * MS_PER_MINUTE));

                    indicators.push(
                        <MoreIndicator
                            key={`more-${dateKey}-slot-${slotIdx}`}
                            startDate={startDate}
                            count={hiddenInfo.count}
                            endDate={endDate}
                            onMoreClick={onMoreClick}
                            style={positionStyle}
                        />
                    );
                }
            }
        } else if (hiddenEventsInfo && hiddenEventsInfo.count > 0) {
            const rawLeftPx: number = currentDateIndex * BASE_COLUMN_WIDTH;
            const leftPx: number = Math.floor(rawLeftPx / BASE_COLUMN_WIDTH) * BASE_COLUMN_WIDTH;
            const positionStyle: CSSProperties =
                EventService.createEventStyle(leftPx, BASE_COLUMN_WIDTH, undefined, isRtl, totalTimelineWidthPx);

            indicators.push(
                <MoreIndicator
                    key={`more-${dateKey}`}
                    startDate={date}
                    count={hiddenEventsInfo.count}
                    onMoreClick={onMoreClick}
                    style={positionStyle}
                />
            );
        }
    }

    return indicators;
};

/**
 * Props for TimelineEvent component.
 *
 * @private
 */
interface TimelineEventProps {
    /**
     * Measured event height for stacking calculations.
     */
    eventHeight: number;

    /**
     * Deferred event data used by the virtualized event layer.
     */
    eventsData?: EventModel[];

    /**
     * Resource event lookup from the event snapshot committed by the timeline layer.
     */
    getResourceEvents?: (resourceRow: TimelineResourceRowMeta) => EventModel[];

    /**
     * Optional resource row metadata. When provided, only events matching this
     * resource are rendered. When omitted, all events in the timeline are rendered.
     */
    resourceRow?: TimelineResourceRowMeta;

    /**
     * Logical geometry for the row when timeline virtualization is enabled.
     */
    virtualRow?: VirtualRow;
}

/**
 * Stable identity for rows with no events, so the render cache's stamp check sees the
 * same reference across remounts instead of a new `[]` allocation.
 *
 * @private
 */
const EMPTY_ROW_EVENTS: EventModel[] = [];

/**
 * Builds a stable event-content signature so cached results survive scheduler array rebuilds/remounts and invalidate only when events are added, removed, or their id/start/end values change.
 *
 * @private
 * @param {EventModel[]} events - Row events used to build the signature.
 * @returns {string} Stable signature of the event content.
 */
/**
 * Row-level cache reuses computed timeline-event results across virtualized row remounts, invalidating automatically on event-content changes while avoiding recomputation for scroll-only remounts.
 *
 * @private
 */
const timelineEventCache: TimelineRowCache<UseTimelineEventsResult & { eventSignature: string }> =
    new TimelineRowCache<UseTimelineEventsResult & { eventSignature: string }>();

/**
 * TimelineEvent — renders event bars for the timeline view.
 * When `resourceRow` is provided, only events matching that resource are rendered.
 * When `resourceRow` is not provided, all events in the timeline are rendered.
 *
 * @private
 * @param {TimelineEventProps} props - Component props
 * @returns {ReactElement} Single overlay container with event bars
 */
export const TimelineEvent: FC<TimelineEventProps> = memo((props: TimelineEventProps) => {
    const { eventHeight, eventsData: deferredEventsData, getResourceEvents, resourceRow, virtualRow } = props;
    const { rowAutoHeight, timeScale, startHour, endHour, viewType, timeFormat, resources, maxEventsStack,
        timezone, eventSettings, headerRows, inlineEditing } = useSchedulerPropsContext();
    const eventsData: EventModel[] | undefined = deferredEventsData;
    const { resourceRowHeights, updateResourceRowHeight } = useResourceGroupingContext();
    const { renderDates } = useSchedulerRenderDatesContext();
    const virtualizer: ReturnType<typeof useVirtualizerRowMetadataContext> = useVirtualizerRowMetadataContext();
    const { locale, dir } = useProviderContext();
    const isRtl: boolean = dir === 'rtl';
    const { timeSlots } = useMemo(
        () => DateService.getTimelineSlots(viewType, startHour, endHour, timeScale, timeFormat, locale),
        [viewType, startHour, endHour, timeScale, timeFormat, locale]
    );

    const filteredEvents: EventModel[] | undefined = useMemo(() => {
        if (!resourceRow) {
            return undefined;
        }
        if (virtualizer.enabled && getResourceEvents) {
            return getResourceEvents(resourceRow);
        }
        if (virtualizer.enabled && resources?.length) {
            const indexedEvents: EventModel[] = virtualizer.getResourceEvents(resourceRow);
            if (indexedEvents.length > 0 || !eventsData || eventsData.length === 0) {
                return indexedEvents;
            }
        }
        if (!eventsData || eventsData.length === 0) {
            return [];
        }
        return eventsData.filter((event: EventModel) => EventService.matchesResource(event, resourceRow, resources));
    }, [eventsData, getResourceEvents, resourceRow, resources, virtualizer.enabled, virtualizer.getResourceEvents]);

    const cacheContextKey: string | undefined = useMemo(() => {
        if (!resourceRow || !virtualizer.enabled || !filteredEvents) {
            return undefined;
        }
        return getTimelineRowCacheKey(resourceRow, {
            view: viewType,
            renderDatesKey: renderDates.map((date: Date) => date.getTime()).join('|'),
            timeScaleKey: `${timeScale?.enable ?? false}:${timeScale?.interval ?? 60}:${timeScale?.slotCount ?? 1}`,
            startHour: startHour,
            endHour: endHour,
            eventHeight: eventHeight,
            maxEventsStack: maxEventsStack,
            timezone: timezone,
            ignoreWhitespace: eventSettings?.ignoreWhitespace,
            timeFormat: timeFormat,
            locale: locale,
            headerRows: headerRows,
            rowAutoHeight: rowAutoHeight,
            isRtl: isRtl
        });
    }, [resourceRow, virtualizer.enabled, rowAutoHeight, viewType, renderDates, timeScale,
        filteredEvents, startHour, endHour, eventHeight, maxEventsStack, timezone, eventSettings, timeFormat,
        locale, headerRows, isRtl]);

    const eventsSignature: string = useMemo(
        () => getTimelineEventSignature(filteredEvents ?? EMPTY_ROW_EVENTS),
        [filteredEvents]
    );

    const cachedResult: UseTimelineEventsResult | undefined = useMemo(() => {
        if (!cacheContextKey || !filteredEvents) {
            return undefined;
        }
        const cachedEntry: TimelineResourceRowCacheEntry<UseTimelineEventsResult & { eventSignature: string }> | undefined =
            timelineEventCache.get(cacheContextKey);
        if (cachedEntry && cachedEntry.value.eventSignature === eventsSignature) {
            return cachedEntry.value;
        }
        return undefined;
    }, [cacheContextKey, filteredEvents, eventsSignature]);

    const timelineResult: UseTimelineEventsResult = useTimelineEvents(eventHeight, filteredEvents, undefined, cachedResult);
    const { allEvents, globalRowHeight, hiddenEventsInfoByDate, getAllEventsForDate, dateWidthPx, totalTimelineWidthPx } = timelineResult;
    const activeCell: Extract<InlineEditTarget, { kind: 'cell' }> | null = useSchedulerInlineEditSelector(
        (active: InlineEditTarget): Extract<InlineEditTarget, { kind: 'cell' }> | null =>
            active?.kind === 'cell' && active.groupIndex === resourceRow?.groupIndex ? active : null,
        inlineEditing
    );
    useEffect(() => {
        if (!cacheContextKey || cachedResult || filteredEvents === undefined) { return; }
        timelineEventCache.set(cacheContextKey, {
            resourceKey: resourceRow ? getTimelineResourceKey(resourceRow) : '',
            renderContextKey: cacheContextKey,
            value: { ...timelineResult, eventSignature: eventsSignature }
        });
    }, [cacheContextKey, cachedResult, filteredEvents, resourceRow, timelineResult, eventsSignature]);
    useEffect(() => {
        if (rowAutoHeight && resourceRow) {
            updateResourceRowHeight?.(resourceRow.groupIndex, globalRowHeight);
        }
    }, [rowAutoHeight, resourceRow, globalRowHeight, updateResourceRowHeight]);
    const dateColumnWidthPx: number = dateWidthPx > 0 ? dateWidthPx : BASE_COLUMN_WIDTH;
    const intervalMinutes: number = Math.max(1, (timeScale?.interval ?? 60) / (timeScale?.slotCount ?? 1));
    const { schedulerStartMinutes } = DateService.getSchedulerStartAndEndMinutes(startHour, endHour);
    const { handleMoreClick } = useMoreIndicator(getAllEventsForDate);
    const rowHeightStyle: CSSProperties = getResourceRowHeightStyle(
        !!resourceRow, rowAutoHeight, resourceRowHeights, resourceRow?.groupIndex, maxEventsStack, eventHeight
    );
    const eventRowStyle: CSSProperties = virtualRow ? {
        ...rowHeightStyle,
        top: virtualRow.start,
        ...(rowAutoHeight
            ? (resourceRowHeights?.has(resourceRow?.groupIndex ?? -1) ? { height: virtualRow.size } : {})
            : { height: virtualRow.size })
    } : rowHeightStyle;

    return (
        <div
            className={`${CSS_CLASSES.TIMELINE_EVENT_ROW}${virtualRow ? ` ${CSS_CLASSES.TIMELINE_VIRTUAL_ROW}` : ''}`}
            data-group-index={resourceRow?.groupIndex}
            style={eventRowStyle}
        >
            {allEvents.map((event: TimelineProcessedEvent) => event.isBlockIndicator ? (
                <div
                    key={event.eventKey}
                    className={`${CSS_CLASSES.ICONS} ${CSS_CLASSES.BLOCK_INDICATOR}`}
                    style={{ left: `${(event.leftPx + event.widthPx - BLOCKINDICATOR_WIDTH) / totalTimelineWidthPx * 100}%` }}
                >
                    <ErrorTreeviewIcon />
                </div>
            ) : (
                <Appointment
                    key={event.eventKey}
                    eventInfo={event}
                    isVertical={false}
                    hasPrevious={event.isOverflowLeft}
                    hasNext={event.isOverflowRight}
                    groupIndex={resourceRow?.groupIndex}
                />
            ))}
            {!rowAutoHeight && renderAllMoreIndicators(
                hiddenEventsInfoByDate, dateColumnWidthPx, handleMoreClick,
                timeSlots, intervalMinutes, schedulerStartMinutes, totalTimelineWidthPx, isRtl
            )}
            {activeCell && (
                <TimelineInlineAppointment
                    eventHeight={eventHeight}
                    groupIndex={resourceRow?.groupIndex}
                    startTime={activeCell.startTime}
                    endTime={activeCell.endTime}
                    isAllDay={activeCell.isAllDay}
                />
            )}
        </div>
    );
});

TimelineEvent.displayName = 'TimelineEvent';

export default TimelineEvent;
