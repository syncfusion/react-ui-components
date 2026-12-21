import { FC, JSX, ReactNode } from 'react';
import { useSchedulerPropsContext } from '../../context/scheduler-context';
import { CSS_CLASSES } from '../../common/constants';
import { TimelineYearWeekday } from '../../types/internal-interface';

/**
 * Props of the Timeline year weekday header.
 *
 * @private
 */
interface TimelineYearHeaderProps {
    /**
     * Weekday header cells, one per rendered column.
     */
    weekdays: TimelineYearWeekday[];
}

/**
 * Weekday header row of the not-grouped Timeline year layout: an empty corner above the month headers, then one cell per column.
 *
 * @private
 * @param {TimelineYearHeaderProps} props - The weekday cells.
 * @returns {JSX.Element} The header row.
 */
export const TimelineYearHeader: FC<TimelineYearHeaderProps> = ({ weekdays }: TimelineYearHeaderProps): JSX.Element => {
    const { weekDay } = useSchedulerPropsContext();
    return (
        <div className={CSS_CLASSES.HEADER_ROW} role="row">
            <div className={CSS_CLASSES.TIMELINE_YEAR_CORNER} role="presentation" />
            {weekdays.map((weekday: TimelineYearWeekday): ReactNode => (
                <div key={weekday.key} className={weekday.className} role="columnheader">
                    {weekDay
                        ? weekDay({ day: weekday.name, dayIndex: weekday.dayIndex })
                        : <div className={CSS_CLASSES.HEADER_DAY}>{weekday.name}</div>}
                </div>
            ))}
        </div>
    );
};

export default TimelineYearHeader;
