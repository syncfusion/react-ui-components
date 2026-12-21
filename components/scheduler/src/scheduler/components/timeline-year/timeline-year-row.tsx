import { CSSProperties, FC, JSX, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { formatDate, useProviderContext } from '@syncfusion/react-base';
import { ErrorTreeviewIcon } from '@syncfusion/react-icons';
import { useSchedulerPropsContext } from '../../context/scheduler-context';
import { CSS_CLASSES, TIMELINE_YEAR_LANES_PROPERTY, TIMELINE_YEAR_MONTH_KEY_ATTRIBUTE } from '../../common/constants';
import { TimelineYearCell, TimelineYearCellEvents, TimelineYearRow as TimelineYearRowModel,
    ProcessedEventsData } from '../../types/internal-interface';
import { useNavigate } from '../../hooks/useDateHeader';
import { ViewService } from '../../services/ViewService';
import { useTimelineYearEvents, UseTimelineYearEventsResult } from '../../hooks/useTimelineYearEvents';
import useCellInteraction from '../../hooks/useCellInteraction';
import { clearAndSelect } from '../../utils/actions';
import { DayEvent } from '../day-event';
import { MoreIndicator } from '../more-indicator';

/**
 * Props of a Timeline year month row.
 *
 * @private
 */
interface TimelineYearRowProps {
    /**
     * The month row to draw.
     */
    row: TimelineYearRowModel;
}

/**
 * Whether a cell event came from the day number or the "+N more" button, which handle their own input.
 *
 * @param {MouseEvent<HTMLElement>} e - The cell click or double click.
 * @returns {boolean} `true` when the cell must ignore it.
 * @private
 */
function isOwnTarget(e: MouseEvent<HTMLElement>): boolean {
    return !!(e.target as HTMLElement).closest(`.${CSS_CLASSES.DATE_HEADER}, .${CSS_CLASSES.MORE_INDICATOR}`);
}

/**
 * One month of the not-grouped Timeline year layout: the month header, then a day cell or a filler per column.
 * Fillers keep the weekday alignment; they have no date, no content, no template call and are hidden from assistive technology.
 * A day cell shows its day number, the event segments that start in it, "+N more" when `maxEventsStack` hides some, and takes
 * clicks: select, then `onCellClick` and the quick popup; a double click opens the editor. A read-only Scheduler, `allowAdding: false`
 * and a day outside `minDate` / `maxDate` only select. The day number is a keyboard link when TimelineDay or Day is offered; a custom
 * `cellHeader` replaces it and owns its own activation.
 *
 * @private
 * @param {TimelineYearRowProps} props - The row model and the row above it.
 * @returns {JSX.Element} The month row.
 */
export const TimelineYearRow: FC<TimelineYearRowProps> = ({ row }: TimelineYearRowProps): JSX.Element => {
    const { monthHeader, cellHeader, cell, rowAutoHeight, readOnly, eventSettings, getAvailableViews } = useSchedulerPropsContext();
    const { rowDates, lanes, getCellEvents, handleMoreClick }: UseTimelineYearEventsResult = useTimelineYearEvents(row);
    const { handleCellClick, handleCellDoubleClick, handleKeyDown } = useCellInteraction();
    const { handleDateClick } = useNavigate();
    const { locale } = useProviderContext();
    const isDateLink: boolean = ViewService.getDateActivationTarget(getAvailableViews) !== null;
    const canAdd: boolean = !readOnly && eventSettings?.allowAdding !== false;
    const rowAttributes: Record<string, string> = { [TIMELINE_YEAR_MONTH_KEY_ATTRIBUTE]: row.key };
    const rowStyle: CSSProperties | undefined = lanes > 0 ? { [TIMELINE_YEAR_LANES_PROPERTY]: lanes } as CSSProperties : undefined;

    const renderEvents: (events: TimelineYearCellEvents) => ReactNode = (events: TimelineYearCellEvents): ReactNode => {
        if (events.blockSegment) {
            const block: ProcessedEventsData = events.blockSegment;
            return (
                <DayEvent key={block.eventKey || block.event.guid} {...block} weekRenderDates={rowDates}
                    isBlockedEvent={true} isTimelineYearCell />
            );
        }
        return events.segments.map((segment: ProcessedEventsData): ReactNode => (
            <DayEvent key={segment.eventKey || segment.event.guid} {...segment} weekRenderDates={rowDates} isTimelineYearCell />
        ));
    };

    const renderDayCell: (dayCell: TimelineYearCell) => ReactNode = (dayCell: TimelineYearCell): ReactNode => {
        const date: Date = dayCell.date as Date;
        const events: TimelineYearCellEvents = getCellEvents(date);
        const isAddable: boolean = canAdd && !dayCell.disabled;
        return (
            <div
                key={dayCell.key}
                className={dayCell.className}
                role="gridcell"
                data-date={date.getTime()}
                aria-disabled={dayCell.disabled ? true : undefined}
                onClick={(e: MouseEvent<HTMLElement>): void => {
                    // The day number belongs to date activation, not to the cell.
                    if (isOwnTarget(e)) { return; }
                    if (isAddable) { handleCellClick(e, date, true); } else { clearAndSelect(e.currentTarget); }
                }}
                onDoubleClick={(e: MouseEvent<HTMLElement>): void => {
                    if (isAddable && !isOwnTarget(e)) { handleCellDoubleClick(e, date, true); }
                }}
                onKeyDown={(e: KeyboardEvent<HTMLElement>): void => {
                    // Keys on the day number or an event belong to them; Enter on the cell opens the quick popup (9.10).
                    if (e.target !== e.currentTarget || e.key !== 'Enter') { return; }
                    if (isAddable) { handleKeyDown(e, date, true); } else { e.preventDefault(); clearAndSelect(e.currentTarget); }
                }}
            >
                <div className={CSS_CLASSES.DATE_HEADER_CONTAINER}>
                    <div className={CSS_CLASSES.DATE_HEADER}>
                        {cellHeader ? cellHeader({ date }) : isDateLink ? (
                            <span
                                className={CSS_CLASSES.LINK}
                                role="link"
                                tabIndex={0}
                                aria-label={formatDate(date, { type: 'date', skeleton: 'full', locale })}
                                onClick={(e: MouseEvent<HTMLElement>): void => handleDateClick(e, date, false, true)}
                                onKeyDown={(e: KeyboardEvent<HTMLElement>): void => {
                                    if (e.key === 'Enter' || e.key === ' ') { handleDateClick(e, date, false, true); }
                                }}
                            >{dayCell.displayText}</span>
                        ) : <span>{dayCell.displayText}</span>}
                    </div>
                    {events.hasBlockIndicator && (
                        <div className={`${CSS_CLASSES.ICONS} ${CSS_CLASSES.BLOCK_INDICATOR}`}>
                            <ErrorTreeviewIcon />
                        </div>
                    )}
                </div>
                <div className={CSS_CLASSES.APPOINTMENT_WRAPPER}>
                    {renderEvents(events)}
                    {!rowAutoHeight && events.hiddenCount > 0 && (
                        <MoreIndicator startDate={date} count={events.hiddenCount} onMoreClick={handleMoreClick} />
                    )}
                </div>
                {cell && cell({ date, type: 'timelineYearDayCell' })}
            </div>
        );
    };

    return (
        <div className={CSS_CLASSES.WORK_CELLS_ROW} role="row" style={rowStyle} {...rowAttributes}>
            <div className={row.headerClassName} role="rowheader">
                {monthHeader ? monthHeader({ date: row.month, endDate: row.endDate }) : row.title}
            </div>
            {row.cells.map((dayCell: TimelineYearCell): ReactNode => dayCell.date
                ? renderDayCell(dayCell)
                : <div key={dayCell.key} className={dayCell.className} role="presentation" />)}
        </div>
    );
};

export default TimelineYearRow;
