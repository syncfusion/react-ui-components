import { FC, JSX, KeyboardEvent, MouseEvent } from 'react';
import { CSS_CLASSES } from '../../common/constants';
import { SchedulerCellProps } from '../../types/scheduler-types';
import { YearCellEvents, YearCellModel } from '../../types/internal-interface';

/**
 * Props of a Year cell.
 *
 * @private
 */
interface YearCellProps {
    /**
     * The cell to draw.
     */
    cell: YearCellModel;

    /**
     * Event count and accessible name of the date.
     */
    events: YearCellEvents;

    /**
     * `true` when this cell is the one tab stop of the view.
     */
    isTabStop: boolean;

    /**
     * `true` when this is the In-Month Cell of today.
     */
    isToday: boolean;

    /**
     * `true` when this is the In-Month Cell of the selected date.
     */
    isSelected: boolean;

    /**
     * Focus entered the cell: it becomes the roving tab stop.
     */
    onFocusCell: (date: Date) => void;

    /**
     * Click or Enter / Space: select the date and open the More Events popup.
     */
    onActivate: (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date) => void;

    /**
     * Double-click: open the editor in Add mode.
     */
    onDoubleClick: (e: MouseEvent<HTMLElement>, date: Date) => void;

    /**
     * Optional cell template, called with type `yearCell`.
     */
    template?: (props: SchedulerCellProps) => React.ReactNode;
}

/**
 * One date of a Month Grid. Leading and trailing dates are drawn as Other-Month Cells; they carry the same `data-date`.
 * A date with at least one non-block event shows a plain marker; the count is only in the accessible name.
 *
 * @private
 * @param {YearCellProps} props - The cell model and its states.
 * @returns {JSX.Element} The date cell.
 */
export const YearCell: FC<YearCellProps> = (
    { cell, events, isTabStop, isToday, isSelected, onFocusCell, onActivate, onDoubleClick, template }: YearCellProps
): JSX.Element => {
    let className: string = CSS_CLASSES.WORK_CELLS;
    if (cell.isWorkDay) { className += ` ${CSS_CLASSES.WORK_DAYS}`; }
    if (!cell.inMonth) { className += ` ${CSS_CLASSES.OTHER_MONTH}`; }
    if (isToday) { className += ` ${CSS_CLASSES.CURRENT_DATE_CELL}`; }
    if (events.disabled) { className += ` ${CSS_CLASSES.DISABLED}`; }
    if (isSelected) { className += ` ${CSS_CLASSES.SELECTED_CELL}`; }
    return (
        <div
            className={className}
            role="gridcell"
            data-date={cell.time}
            tabIndex={isTabStop ? 0 : -1}
            aria-label={events.label}
            aria-current={isToday ? 'date' : undefined}
            aria-disabled={events.disabled ? true : undefined}
            aria-selected={isSelected ? true : undefined}
            onFocus={(): void => { if (cell.inMonth) { onFocusCell(cell.date); } }}
            onClick={(e: MouseEvent<HTMLElement>): void => onActivate(e, cell.date)}
            onDoubleClick={(e: MouseEvent<HTMLElement>): void => onDoubleClick(e, cell.date)}
            onKeyDown={(e: KeyboardEvent<HTMLElement>): void => {
                // Keys typed inside a control of the cell template (a button, an input) belong to that control.
                if (e.target !== e.currentTarget) { return; }
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onActivate(e, cell.date);
                }
            }}
        >
            <span className={CSS_CLASSES.DAY}>{cell.text}</span>
            {events.count > 0 && <span className={CSS_CLASSES.YEAR_EVENT_INDICATOR} aria-hidden="true" />}
            {template && template({ date: cell.date, type: 'yearCell' })}
        </div>
    );
};

export default YearCell;
