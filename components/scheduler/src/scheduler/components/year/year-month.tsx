import { FC, JSX, KeyboardEvent, MouseEvent, memo, ReactNode } from 'react';
import { CSS_CLASSES } from '../../common/constants';
import { SchedulerCellProps, SchedulerMonthHeaderProps } from '../../types/scheduler-types';
import { YearCellEvents, YearCellModel, YearMonthModel, YearWeekModel, YearWeekdayModel } from '../../types/internal-interface';
import { YearCell } from './year-cell';

/**
 * Props of a Year Month Grid.
 *
 * @private
 */
interface YearMonthProps {
    /**
     * The month to draw.
     */
    model: YearMonthModel;

    /**
     * Weekday headers in column order: the single letter drawn and the full name that is its accessible name.
     */
    weekdays: YearWeekdayModel[];

    /**
     * Accessible name of the week-number column header.
     */
    weekLabel: string;

    /**
     * Whether a week-number column is drawn.
     */
    showWeekNumber: boolean;

    /**
     * Time value of today when today is in this month, otherwise -1. Other months get a constant, so they do not re-render.
     */
    todayTime: number;

    /**
     * Time value of the one tab stop when it is in this month, otherwise -1.
     */
    tabStopTime: number;

    /**
     * Time value of the selected date when it is in this month, otherwise -1.
     */
    selectedTime: number;

    /**
     * Focus entered an in-month cell (stable across renders).
     */
    onFocusCell: (date: Date) => void;

    /**
     * Event state of the 42 cells by cell key. Keeps its identity while its content is unchanged.
     */
    events: Map<string, YearCellEvents>;

    /**
     * Cell activation handler (stable across renders).
     */
    onActivate: (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date) => void;

    /**
     * Cell double-click handler (stable across renders).
     */
    onDoubleClick: (e: MouseEvent<HTMLElement>, date: Date) => void;

    /**
     * Optional cell template.
     */
    template?: (props: SchedulerCellProps) => ReactNode;

    /**
     * Optional month title template. Falls back to the standard title.
     */
    monthHeader?: (props: SchedulerMonthHeaderProps) => ReactNode;
}

/**
 * One Month Grid of the Year view: a title, a weekday header row and six week rows of seven cells.
 * Memoised, so a change in another month does not re-render this one.
 *
 * @private
 * @param {YearMonthProps} props - The month model and the states that depend on the date.
 * @returns {JSX.Element} The Month Grid.
 */
const NO_EVENTS: YearCellEvents = { count: 0, disabled: false, label: '' };

export const YearMonth: FC<YearMonthProps> = memo(
    (
        {
            model, weekdays, weekLabel, showWeekNumber, todayTime, tabStopTime, selectedTime, events, onFocusCell, onActivate,
            onDoubleClick, template, monthHeader
        }: YearMonthProps
    ): JSX.Element => {
        return (
            <section className={`${CSS_CLASSES.YEAR_MONTH}${showWeekNumber ? ` ${CSS_CLASSES.SHOW_WEEK_NUMBER}` : ''}`}>
                <h3 className={CSS_CLASSES.YEAR_MONTH_TITLE}>
                    {monthHeader
                        ? monthHeader({ date: model.month, endDate: new Date(model.month.getFullYear(), model.month.getMonth() + 1, 1) })
                        : model.title}
                </h3>
                <div role="grid" aria-label={model.title}>
                    <div className={CSS_CLASSES.YEAR_WEEK} role="row">
                        {showWeekNumber && <div role="columnheader" className={CSS_CLASSES.YEAR_WEEK_NUMBER} aria-label={weekLabel} />}
                        {weekdays.map((weekday: YearWeekdayModel, index: number): ReactNode => (
                            <div key={index} className={CSS_CLASSES.YEAR_WEEKDAY} role="columnheader" aria-label={weekday.label} title={weekday.label}>{weekday.name}</div>
                        ))}
                    </div>
                    {model.weeks.map((week: YearWeekModel): ReactNode => (
                        <div key={week.key} className={CSS_CLASSES.YEAR_WEEK} role="row">
                            {showWeekNumber && <div className={CSS_CLASSES.YEAR_WEEK_NUMBER} role="rowheader">{week.weekNumber}</div>}
                            {week.cells.map((cell: YearCellModel): ReactNode => (
                                <YearCell
                                    key={cell.key}
                                    cell={cell}
                                    events={events.get(cell.key) ?? NO_EVENTS}
                                    isTabStop={cell.inMonth && cell.time === tabStopTime}
                                    isToday={cell.inMonth && cell.time === todayTime}
                                    isSelected={cell.inMonth && cell.time === selectedTime}
                                    onFocusCell={onFocusCell}
                                    onActivate={onActivate}
                                    onDoubleClick={onDoubleClick}
                                    template={template}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </section>
        );
    });

YearMonth.displayName = 'YearMonth';

export default YearMonth;
