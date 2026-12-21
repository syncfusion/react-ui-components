import { FC, ReactNode, KeyboardEvent } from 'react';
import { ProcessedEventsData } from '../types/internal-interface';
import { DayEvent } from './day-event';
import { CSS_CLASSES } from '../common/constants';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerLocalization } from '../common/locale';
import { Browser, useProviderContext } from '@syncfusion/react-base';
import { DateService } from '../services/DateService';
import { useCellInteraction } from '../hooks/useCellInteraction';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { InlineCellAppointment } from './inline-cell-appointment';

interface AllDayRowCellProps {
    /**
     * Date for the cell
     */
    date: Date;

    /**
     * Unique index identifying the resource group.
     */
    groupIndex?: number;

    /**
     * Visible events for this cell
     */
    visibleEvents: ProcessedEventsData[];

    /**
     * Number of hidden events in this cell
     */
    hiddenEventCount: number;

    /**
     * Handler for the more indicator click
     */
    onMoreIndicatorClick: () => void;
}

export const AllDayRowCell: FC<AllDayRowCellProps> = (props: AllDayRowCellProps): ReactNode => {
    const {
        date,
        groupIndex,
        visibleEvents,
        hiddenEventCount,
        onMoreIndicatorClick
    } = props;

    const { timeScale, inlineEditing, dateRange } = useSchedulerPropsContext();
    const isDisabled: boolean = !DateService.isDateWithinRange(date, dateRange);
    const { locale } = useProviderContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');
    const { handleCellClick, handleCellDoubleClick } = useCellInteraction();
    const { groupConfig } = useResourceGroupingContext();

    const renderMoreIndicator: () => ReactNode = (): ReactNode => {
        if (hiddenEventCount <= 0) {
            return null;
        }

        return (
            <div
                className={`${CSS_CLASSES.MORE_INDICATOR} ${CSS_CLASSES.LINK}`}
                onClick={(e: React.MouseEvent<HTMLDivElement>) => {
                    e?.stopPropagation();
                    e?.preventDefault();
                    onMoreIndicatorClick();
                }}
                role="button"
                tabIndex={0}
                aria-label={`${hiddenEventCount} more events`}
                onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e?.stopPropagation();
                        e?.preventDefault();
                        onMoreIndicatorClick();
                    }
                }}
            >
                <div className={CSS_CLASSES.ELLIPSIS}>
                    {!Browser.isDevice ? `+${hiddenEventCount} ${getString('more')}` : `+${hiddenEventCount}`}
                </div>
            </div>
        );
    };

    const renderEvents: (groupIndex?: number) => ReactNode = (groupIndex?: number): ReactNode => {
        return visibleEvents.map((eventInfo: ProcessedEventsData) => {
            const { totalSegments, isFirstSegmentInRenderRange, event, eventKey } = eventInfo;

            if ((totalSegments && totalSegments > 1 && isFirstSegmentInRenderRange) || groupConfig?.byDate ||
                ((!totalSegments || totalSegments <= 1) && event.isAllDay && !event.isBlock)) {
                return (
                    <DayEvent
                        key={eventKey}
                        {...eventInfo}
                        groupIndex={groupIndex}
                    />
                );
            }
            return null;
        });
    };

    return (
        <div
            className={isDisabled ? `${CSS_CLASSES.ALL_DAY_CELL} ${CSS_CLASSES.DISABLED}` : CSS_CLASSES.ALL_DAY_CELL}
            aria-disabled={isDisabled ? true : undefined}
            key={DateService.generateDateKey(date)}
            data-date={date.getTime()}
            data-group-index={groupIndex}
            onClick={(e: React.MouseEvent<HTMLDivElement>) => handleCellClick(e, date, true)}
            onDoubleClick={(e: React.MouseEvent<HTMLDivElement>) => handleCellDoubleClick(e, date, true)}
            onKeyDown={(e: React.KeyboardEvent<HTMLDivElement>) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCellClick(e as unknown as React.MouseEvent<HTMLDivElement>, date, true);
                }
            }}
        >
            {timeScale.enable && (
                <>
                    {renderEvents(groupIndex)}
                    {renderMoreIndicator()}
                </>
            )}
            <InlineCellAppointment
                surface='allDay'
                date={date}
                groupIndex={groupIndex}
                className={`${CSS_CLASSES.ALL_DAY_APPOINTMENT} ${CSS_CLASSES.INLINE_APPOINTMENT}`}
                enabled={inlineEditing}
            />
        </div>
    );
};

AllDayRowCell.displayName = 'AllDayRowCell';
export default AllDayRowCell;
