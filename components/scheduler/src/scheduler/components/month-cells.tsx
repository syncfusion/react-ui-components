import { FC, ReactNode, MouseEvent, useLayoutEffect } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { MonthCellsProps, ProcessedEventsData } from '../types/internal-interface';
import { useMonthCells, MonthCell } from '../hooks/useMonthCells';
import { useMonthEvents } from '../hooks/useMonthEvents';
import { useNavigate } from '../hooks/useDateHeader';
import { DayEvent } from './day-event';
import { DateService } from '../services/DateService';
import { ViewService } from '../services/ViewService';
import { ErrorTreeviewIcon } from '@syncfusion/react-icons';
import { CSS_CLASSES } from '../common/constants';
import { MoreIndicator } from './more-indicator';
import useCellInteraction from '../hooks/useCellInteraction';
import { ResourceLevel } from '../services/ResourceGroupingService';
import { MAX_EVENTS_STACK_MONTH } from '../utils/default-props';
import { InlineCellAppointment } from './inline-cell-appointment';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';
import { ColumnSpacer } from './column-spacer';

export const MonthCells: FC<MonthCellsProps> = (props: MonthCellsProps) => {
    const { weekRenderDates, hideOtherMonths, rowIndex, onHeightCalculated, resourceWorkCells } = props;

    const {
        maxEventsStack = MAX_EVENTS_STACK_MONTH,
        cellHeader,
        cell,
        rowAutoHeight,
        getAvailableViews,
        inlineEditing
    } = useSchedulerPropsContext();

    const {
        workCells: defaultCells,
        handleMoreClick
    } = useMonthCells(props);

    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const allWorkCells: MonthCell[] = resourceWorkCells || defaultCells;
    const isVirtualized: boolean = virtualizer.enabled && !!resourceWorkCells;
    const workCells: MonthCell[] = isVirtualized
        ? allWorkCells.slice(virtualizer.startIndex, virtualizer.endIndex + 1)
        : allWorkCells;
    const { handleCellClick, handleCellDoubleClick, handleKeyDown } = useCellInteraction();
    const { handleDateClick } = useNavigate();
    const {
        getVisibleEvents,
        getAlldayBlockEvent,
        getHiddenEventCount,
        hasMoreIndicator,
        hasBlockIndicator,
        hasAllDayBlock,
        calculatedRowHeight
    } = useMonthEvents(weekRenderDates, maxEventsStack);

    const renderMoreIndicator: (date: Date, resourceLeaf: ResourceLevel) => ReactNode =
        (date: Date, resourceLeaf: ResourceLevel): ReactNode => {
            return (
                <MoreIndicator
                    startDate={date}
                    count={getHiddenEventCount(DateService.generateDateKey(date), resourceLeaf)}
                    onMoreClick={handleMoreClick}
                    resource={resourceLeaf}
                />
            );
        };

    const renderEvents: (date: Date, resourceLeaf?: ResourceLevel, groupIndex?: number) => ReactNode =
        (date: Date, resourceLeaf?: ResourceLevel, groupIndex?: number): ReactNode => {
            const dateKey: string = DateService.generateDateKey(date);
            const visibleEvents: ProcessedEventsData[] = getVisibleEvents(dateKey, resourceLeaf);

            const isFirstOrOnlySegment: (eventInfo: ProcessedEventsData) => boolean =
                (eventInfo: ProcessedEventsData): boolean => {
                    const { totalSegments, isFirstSegmentInRenderRange } = eventInfo;
                    if (!totalSegments || totalSegments <= 1) { return true; }
                    return isFirstSegmentInRenderRange;
                };

            if (hasAllDayBlock(dateKey, resourceLeaf)) {
                const event: ProcessedEventsData = getAlldayBlockEvent(dateKey, resourceLeaf);
                if (event && isFirstOrOnlySegment(event)) {
                    return (
                        <DayEvent
                            key={event.eventKey || event.event.guid}
                            {...event}
                            weekRenderDates={weekRenderDates}
                            isBlockedEvent={true}
                            groupIndex={groupIndex}
                        />
                    );
                }
            }

            return visibleEvents
                .filter((eventInfo: ProcessedEventsData): boolean => !eventInfo.event.isBlock && isFirstOrOnlySegment(eventInfo))
                .map((eventInfo: ProcessedEventsData): ReactNode => (
                    <DayEvent
                        key={eventInfo.eventKey || eventInfo.event.guid}
                        {...eventInfo}
                        weekRenderDates={weekRenderDates}
                        groupIndex={groupIndex}
                    />
                ));
        };

    const renderBlockIndicator: () => ReactNode = (): ReactNode => {
        return (
            <div className={`${CSS_CLASSES.ICONS} ${CSS_CLASSES.BLOCK_INDICATOR}`}>
                <ErrorTreeviewIcon />
            </div>
        );
    };

    useLayoutEffect(() => {
        onHeightCalculated(rowIndex, calculatedRowHeight);
    }, [calculatedRowHeight]);

    return (
        <div
            className={CSS_CLASSES.WORK_CELLS_ROW}
            role={isVirtualized ? 'row' : undefined}
            style={{ height: (rowAutoHeight || maxEventsStack >= 3) ? calculatedRowHeight : '' }}
        >
            {isVirtualized && <ColumnSpacer width={virtualizer.paddingStart} />}
            {workCells.map((monthCell: MonthCell, cellIndex: number): ReactNode => {
                const ariaProps: { role?: string; 'aria-colindex'?: number } = isVirtualized
                    ? { role: 'gridcell', 'aria-colindex': virtualizer.startIndex + cellIndex + 1 }
                    : {};
                if (hideOtherMonths && monthCell.className.includes('sf-other-month')) {
                    return (
                        <div key={monthCell.key} className={monthCell.className} {...ariaProps} />
                    );
                }
                const dateKey: string = DateService.generateDateKey(monthCell.date);
                const resourceLeaf: ResourceLevel | undefined = monthCell?.resource;
                const isDayViewAvailable: boolean = ViewService.isDayViewAvailable(getAvailableViews);
                return (
                    <div
                        key={monthCell.key}
                        className={monthCell.className}
                        data-date={monthCell.dateTimestamp}
                        data-group-index={monthCell.groupIndex}
                        aria-disabled={monthCell.className.includes(CSS_CLASSES.DISABLED) ? true : undefined}
                        {...ariaProps}
                        onClick={(e: MouseEvent<HTMLElement>) => handleCellClick(e, monthCell.date, true)}
                        onDoubleClick={(e: MouseEvent<HTMLElement>) => handleCellDoubleClick(e, monthCell.date, true)}
                        onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => { handleKeyDown(e, monthCell.date, true); }}
                    >
                        <div className={CSS_CLASSES.DATE_HEADER_CONTAINER}>
                            <div className={CSS_CLASSES.DATE_HEADER}>
                                {cellHeader ? (
                                    cellHeader({ date: monthCell.date })
                                ) : (
                                    <span
                                        className={isDayViewAvailable ? CSS_CLASSES.LINK : ''}
                                        onClick={(e: MouseEvent<HTMLElement>) => handleDateClick(e, monthCell.date)}
                                    >
                                        {monthCell.displayText}
                                    </span>
                                )}
                            </div>
                            {hasBlockIndicator(dateKey, resourceLeaf) && renderBlockIndicator()}
                        </div>
                        <div className={CSS_CLASSES.APPOINTMENT_WRAPPER}>
                            {renderEvents(monthCell.date, resourceLeaf, monthCell.groupIndex)}
                            {!rowAutoHeight && hasMoreIndicator(dateKey, resourceLeaf) && renderMoreIndicator(monthCell.date, resourceLeaf)}
                            <InlineCellAppointment
                                surface='work'
                                date={monthCell.date}
                                groupIndex={monthCell.groupIndex}
                                className={CSS_CLASSES.INLINE_APPOINTMENT}
                                enabled={inlineEditing}
                            />
                        </div>
                        {cell && cell({ date: monthCell.date, type: 'monthCell' })}
                    </div>
                );
            })}
            {isVirtualized && <ColumnSpacer width={virtualizer.paddingEnd} />}
        </div>
    );
};

export default MonthCells;
