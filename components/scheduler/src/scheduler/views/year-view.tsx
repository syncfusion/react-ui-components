import { CSSProperties, FC, KeyboardEvent, MouseEvent, useEffect, useRef, RefObject } from 'react';
import { initializeTelemetryFeature } from '@syncfusion/react-base';
import { YearViewProps } from '../types/scheduler-types';
import { CSS_CLASSES, YEAR_COLUMNS_PROPERTY } from '../common/constants';
import { useOnScroll } from '../hooks/useOnScroll';
import { useYearView } from '../hooks/useYearView';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { YearMonth } from '../components/year/year-month';
import { YearMonthModel } from '../types/internal-interface';

/**
 * YearView - displays one month grid per month of the range, 12 months by default, and marks every date that has events.
 * Clicking a date opens the More Events popup for that date.
 *
 * @example
 * ```tsx
 * <Scheduler defaultView="Year">
 *   <YearView />
 * </Scheduler>
 * ```
 *
 * @returns {JSX.Element} The rendered component.
 */
export const YearView: FC<YearViewProps> = () => {
    const { onScroll } = useOnScroll();
    const { cell, monthHeader } = useSchedulerPropsContext();
    const { grid, tabStopTime, selectedTime, todayTime, showWeekNumber, getMonthEvents, handleActivate, handleDoubleClick,
        handleFocusCell } = useYearView();
    // The handlers close over the current events; the memoised months receive these stable wrappers so they do not re-render with them.
    const activateRef: RefObject<typeof handleActivate> = useRef(handleActivate);
    const doubleClickRef: RefObject<typeof handleDoubleClick> = useRef(handleDoubleClick);
    activateRef.current = handleActivate;
    doubleClickRef.current = handleDoubleClick;
    const focusRef: RefObject<typeof handleFocusCell> = useRef(handleFocusCell);
    focusRef.current = handleFocusCell;
    const onFocusCell: (date: Date) => void = useRef((date: Date): void => focusRef.current(date)).current;
    const onActivate: (e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date) => void =
        useRef((e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, date: Date): void => activateRef.current(e, date)).current;
    const onDoubleClick: (e: MouseEvent<HTMLElement>, date: Date) => void =
        useRef((e: MouseEvent<HTMLElement>, date: Date): void => doubleClickRef.current(e, date)).current;
    useEffect(() => {
        initializeTelemetryFeature('YearView', 'Scheduler');
    }, []);

    // The number of weekday columns is a runtime value (1 to 7), so the theme reads it from a custom property.
    const viewStyle: CSSProperties = { [YEAR_COLUMNS_PROPERTY]: grid.columns } as CSSProperties;

    return (
        <div className={CSS_CLASSES.YEAR_VIEW} style={viewStyle}>
            <div className={CSS_CLASSES.MAIN_SCROLL_CONTAINER} onScroll={onScroll}>
                <div className={CSS_CLASSES.YEAR_MONTHS}>
                    {grid.months.map((model: YearMonthModel) => {
                        const next: number = new Date(model.month.getFullYear(), model.month.getMonth() + 1, 1).getTime();
                        const inThisMonth: (time: number) => number = (time: number): number =>
                            time >= model.month.getTime() && time < next ? time : -1;
                        return (
                            <YearMonth
                                key={model.key}
                                model={model}
                                weekdays={grid.weekdays}
                                showWeekNumber={showWeekNumber}
                                todayTime={inThisMonth(todayTime)}
                                tabStopTime={inThisMonth(tabStopTime)}
                                selectedTime={inThisMonth(selectedTime)}
                                onFocusCell={onFocusCell}
                                weekLabel={grid.weekLabel}
                                events={getMonthEvents(model.key)}
                                onActivate={onActivate}
                                onDoubleClick={onDoubleClick}
                                template={cell}
                                monthHeader={monthHeader}
                            />
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

YearView.displayName = 'YearView';

export default YearView;
