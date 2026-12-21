import { MouseEvent, useCallback } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { buildInlineCellKey, InlineCellSurface, useSchedulerInlineEditController } from '../context/scheduler-inline-edit-context';
import type { UseInlineEditControllerResult } from './useInlineEdit';
import { SchedulerCellClickEvent } from '../types/scheduler-types';
import { clearAndSelect, getGroupIndexFromElement } from '../utils/actions';
import { DateService, MS_PER_MINUTE } from '../services/DateService';
import { CSS_CLASSES } from '../common/constants';
import { isNullOrUndefined } from '@syncfusion/react-base';

/** @private */
export interface CellInteraction {
    /**
     * Handle cell click for event creation
     */
    handleCellClick: (e: MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
        startDate: Date, isAllDay?: boolean, endDate?: Date) => void;

    /**
     * Handle header cell double click for event creation
     */
    handleCellDoubleClick: (e: MouseEvent<HTMLElement>, startDate: Date, isAllDay?: boolean, endDate?: Date, groupIndex?: number) => void;

    /**
     * Handle key down event for accessibility
     */
    handleKeyDown: (e: React.KeyboardEvent<HTMLElement>, startDate: Date, isAllDay?: boolean, endDate?: Date) => void;
}

export const useCellInteraction: () => CellInteraction = (): CellInteraction => {

    const { timeScale, onCellClick, onCellDoubleClick, readOnly, quickPopupRef, inlineEditing, dateRange } =
        useSchedulerPropsContext();
    const inlineEdit: UseInlineEditControllerResult = useSchedulerInlineEditController();

    const createEventArgs: (e: MouseEvent<HTMLElement>, date: Date, isAllDay?: boolean, endDate?: Date,
        resourceGroupIndex?: number) => SchedulerCellClickEvent =
        useCallback((e: MouseEvent<HTMLElement>, date: Date, isAllDay?: boolean, endDate?: Date,
                     resourceGroupIndex?: number): SchedulerCellClickEvent => {
            const startTime: Date = new Date(date);
            let endTime: Date = new Date(date);
            if (endDate) {
                startTime.setHours(0, 0, 0, 0);
                // A cell range ends exclusively (Timeline year month cell: 1st of next month); an all-day
                // endTime is inclusive, so it is the last day of the range.
                endTime = new Date(endDate);
                endTime.setDate(endTime.getDate() - 1);
                isAllDay = true;
            } else if (!timeScale.enable || isAllDay) {
                startTime.setHours(0, 0, 0, 0);
                endTime.setHours(0, 0, 0, 0);
                isAllDay = true;
            } else {
                endTime.setTime(startTime.getTime() + (timeScale.interval / timeScale.slotCount) * MS_PER_MINUTE);
            }
            const args: SchedulerCellClickEvent = {
                cancel: false,
                nativeEvent: e.nativeEvent,
                startTime,
                endTime,
                isAllDay: !!isAllDay,
                element: e.currentTarget
            };
            const groupIndex: number = resourceGroupIndex ?? getGroupIndexFromElement(e.currentTarget as HTMLElement);
            if (!isNullOrUndefined(groupIndex)) {
                args.groupIndex = groupIndex;
            }
            return args;
        }, [timeScale]);

    const handleCellClick: (e: MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
        startDate: Date, isAllDay?: boolean, endDate?: Date) => void = useCallback(
        (e: MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
         startDate: Date,
         isAllDay?: boolean,
         endDate?: Date
        ): void => {
            if ((e.target as HTMLElement)?.classList.contains(CSS_CLASSES.DATE_HEADER) ||
                (e.target as HTMLElement)?.classList.contains(CSS_CLASSES.HEADER_DATE) || readOnly ||
                !DateService.isDateWithinRange(startDate, dateRange)) {
                return;
            }
            clearAndSelect(e.currentTarget as HTMLElement);
            const cellArgs: SchedulerCellClickEvent = createEventArgs(e as MouseEvent<HTMLElement>, startDate, isAllDay, endDate);
            if (onCellClick) {
                onCellClick(cellArgs);
                if (cellArgs.cancel) { return; }
            }
            const target: HTMLElement = e.currentTarget as HTMLElement;
            if (inlineEditing) {
                const surface: InlineCellSurface =
                    target.classList.contains(CSS_CLASSES.ALL_DAY_CELL) ||
                    (timeScale.enable && target.classList.contains(CSS_CLASSES.HEADER_CELLS))
                        ? 'allDay' : 'work';
                inlineEdit.start({
                    kind: 'cell',
                    key: buildInlineCellKey(surface, startDate, cellArgs.groupIndex),
                    groupIndex: cellArgs.groupIndex,
                    startTime: cellArgs.startTime,
                    endTime: cellArgs.endTime,
                    isAllDay: cellArgs.isAllDay
                });
            }
        }, [onCellClick, createEventArgs, inlineEditing, inlineEdit, readOnly, dateRange]);

    const handleCellDoubleClick: (e: MouseEvent<HTMLElement>, startDate: Date, isAllDay?: boolean, endDate?: Date,
        groupIndex?: number) => void =
        useCallback((e: MouseEvent<HTMLElement>, startDate: Date, isAllDay?: boolean, endDate?: Date, groupIndex?: number): void => {
            if (readOnly || !DateService.isDateWithinRange(startDate, dateRange)) { return; }
            inlineEdit.cancel();
            clearAndSelect(e.currentTarget as HTMLElement);
            if (onCellDoubleClick) {
                quickPopupRef?.current?.hide();
                const args: SchedulerCellClickEvent = createEventArgs(e, startDate, isAllDay, endDate, groupIndex);
                onCellDoubleClick(args);
                if (args.cancel) { return; }
            }
        }, [onCellDoubleClick, createEventArgs, inlineEdit, readOnly, dateRange]);

    const handleKeyDown: (e: React.KeyboardEvent<HTMLElement>, startDate: Date, isAllDay?: boolean, endDate?: Date) => void =
        useCallback((e: React.KeyboardEvent<HTMLElement>, startDate: Date, isAllDay?: boolean, endDate?: Date): void => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCellClick(e, startDate, isAllDay, endDate);
            }
        }, [handleCellClick]);

    return {
        handleCellClick,
        handleCellDoubleClick,
        handleKeyDown
    };
};

export default useCellInteraction;
