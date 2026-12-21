import { ForwardRefExoticComponent, RefAttributes, forwardRef, useRef, useImperativeHandle, useEffect,
    useCallback, useState, Ref, RefObject, ReactNode, CSSProperties } from 'react';
import { AllDayRowProps, IAllDayRow, ProcessedEventsData, CellData } from '../types/internal-interface';
import { DateService } from '../services/DateService';
import { ALL_DAY_EVENT_HEIGHT, EVENTS_GAP } from '../services/EventService';
import { useAllDayEvents } from '../hooks/useAllDayEvents';
import { AllDayRowCell } from './all-day-row-cell';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { CSS_CLASSES } from '../common/constants';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { ResourceLevel } from '../services/ResourceGroupingService';
import { MAX_EVENTS_STACK_TIMESLOT } from '../utils/default-props';
import { useSchedulerLocalization } from '../common/locale';
import {
    buildInlineCellKey, InlineEditTarget, useSchedulerInlineEditSelector
} from '../context/scheduler-inline-edit-context';
import { useProviderContext } from '@syncfusion/react-base';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';
import { ColumnSpacer } from './column-spacer';

const ALL_DAY_MAX_HEIGHT_RATIO: number = 0.4;

export const AllDayRow: ForwardRefExoticComponent<AllDayRowProps & RefAttributes<IAllDayRow>> =
forwardRef<IAllDayRow, AllDayRowProps>((props: AllDayRowProps, ref: Ref<IAllDayRow>): ReactNode => {
    const {
        isCollapsed,
        onCollapseChange,
        onMoreEventsChange
    } = props;

    const { renderDates } = useSchedulerRenderDatesContext();
    const { timeScale, inlineEditing } = useSchedulerPropsContext();
    const { locale } = useProviderContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');
    const allDayRowRef: RefObject<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const prevAllDayHeightRef: RefObject<number> = useRef<number>(0);
    const maxEventsStack: number = MAX_EVENTS_STACK_TIMESLOT;
    const [allDayRowHeight, setAllDayRowHeight] = useState<string>('auto');
    const [containerHeight, setContainerHeight] = useState<number>(0);
    const [isHeightCapped, setIsHeightCapped] = useState<boolean>(false);
    const [contentHeight, setContentHeight] = useState<number>(0);
    const { isGroupingEnabled, columnLevels, allLeafResources } = useResourceGroupingContext();
    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const {
        eventsByDate,
        hasEventsExceedingMaxCount,
        calculateHeight,
        getVisibleEvents,
        getHiddenEventCount
    } = useAllDayEvents(isCollapsed, maxEventsStack);

    const columnLastLevelData: CellData[] = isGroupingEnabled && columnLevels?.length > 0
        ? columnLevels[columnLevels.length - 1]
        : [];

    const hasActiveAllDayEdit: boolean = useSchedulerInlineEditSelector((active: InlineEditTarget): boolean => {
        if (active?.kind !== 'cell') { return false; }
        return columnLastLevelData.length > 0
            ? columnLastLevelData.some((cell: CellData): boolean =>
                active.key === buildInlineCellKey('allDay', cell.date, cell.groupIndex))
            : renderDates.some((date: Date): boolean =>
                active.key === buildInlineCellKey('allDay', date));
    }, inlineEditing);

    const handleCollapseToggle: () => void = useCallback((): void => {
        if (onCollapseChange) {
            onCollapseChange();
        }
    }, [onCollapseChange]);

    useImperativeHandle(ref, () => ({
        hasMoreEvents: hasEventsExceedingMaxCount
    }));

    useEffect(() => {
        if (onMoreEventsChange) {
            onMoreEventsChange(hasEventsExceedingMaxCount);
        }
    }, [hasEventsExceedingMaxCount, onMoreEventsChange]);

    useEffect(() => {
        const scrollElement: HTMLElement = allDayRowRef.current?.closest(`.${CSS_CLASSES.MAIN_SCROLL_CONTAINER}`);
        if (!scrollElement) { return undefined; }
        setContainerHeight(scrollElement.clientHeight);
        if (typeof ResizeObserver === 'undefined') { return undefined; }
        const observer: ResizeObserver = new ResizeObserver((): void => {
            setContainerHeight(scrollElement.clientHeight);
        });
        observer.observe(scrollElement);
        return (): void => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!allDayRowRef.current) { return; }
        if (!timeScale.enable) {
            setAllDayRowHeight('auto');
            setIsHeightCapped(false);
            setContentHeight(0);
            prevAllDayHeightRef.current = 0;
        } else {
            const emptyReservedHeight: number = hasActiveAllDayEdit
                ? ALL_DAY_EVENT_HEIGHT + EVENTS_GAP : 0;
            let height: number = Math.max(calculateHeight(), emptyReservedHeight);
            const fullHeight: number = height;
            // Cap the expanded row so the sticky header never consumes the whole scheduler height
            // and leaves no room for the time cells (content area).
            const maxHeight: number = containerHeight * ALL_DAY_MAX_HEIGHT_RATIO;
            const isCapped: boolean = maxHeight > 0 && height > maxHeight;
            if (isCapped) {
                height = maxHeight;
            }
            setIsHeightCapped(isCapped);
            setContentHeight(isCapped ? fullHeight : 0);
            if (!isCapped && allDayRowRef.current.scrollTop !== 0) {
                allDayRowRef.current.scrollTop = 0;
            }
            const prevHeight: number = prevAllDayHeightRef.current || 0;
            const scrollOffset: number = height - prevHeight;
            setAllDayRowHeight(`${height}px`);
            const scrollElement: HTMLElement = allDayRowRef.current?.closest(`.${CSS_CLASSES.MAIN_SCROLL_CONTAINER}`);
            if (scrollElement && scrollOffset !== 0) {
                scrollElement.scrollTop = scrollElement.scrollTop - scrollOffset;
            }
            prevAllDayHeightRef.current = height;
        }
    }, [isCollapsed, eventsByDate, calculateHeight, containerHeight, timeScale.enable, inlineEditing, hasActiveAllDayEdit]);

    const rowClassName: string = [
        'sf-all-day-row',
        isCollapsed ? 'sf-all-day-collapsed' : '',
        hasEventsExceedingMaxCount ? 'sf-has-more-events' : '',
        isHeightCapped ? 'sf-all-day-capped' : ''
    ].filter(Boolean).join(' ');

    const renderCell: (cellData: CellData) => ReactNode = (cellData: CellData): ReactNode => {
        const dateKey: string = DateService.generateDateKey(cellData.date);
        const resourceLeaf: ResourceLevel = cellData.groupIndex !== undefined && allLeafResources
            ? allLeafResources[cellData.groupIndex]
            : undefined;
        const visibleEvents: ProcessedEventsData[] = getVisibleEvents(dateKey, resourceLeaf);
        const hiddenEventCount: number = getHiddenEventCount(dateKey, resourceLeaf);

        return (
            <AllDayRowCell
                key={`${cellData.groupIndex}-${dateKey}`}
                date={cellData.date}
                groupIndex={cellData.groupIndex}
                visibleEvents={visibleEvents}
                hiddenEventCount={hiddenEventCount}
                onMoreIndicatorClick={handleCollapseToggle}
            />
        );
    };

    return (
        <div
            ref={allDayRowRef}
            className={rowClassName}
            style={{
                height: allDayRowHeight,
                ...(isHeightCapped ? { '--sf-all-day-content-height': `${contentHeight}px` } : {})
            } as CSSProperties}
            {...(isHeightCapped ? {
                role: 'group',
                tabIndex: 0,
                'aria-label': getString('allDayEventsScrollable')
            } : {})}
        >
            {isGroupingEnabled && columnLastLevelData.length > 0
                ? (
                    <>
                        {virtualizer.enabled && <ColumnSpacer width={virtualizer.paddingStart} />}
                        {(virtualizer.enabled
                            ? columnLastLevelData.slice(virtualizer.startIndex, virtualizer.endIndex + 1)
                            : columnLastLevelData
                        ).map(renderCell)}
                        {virtualizer.enabled && <ColumnSpacer width={virtualizer.paddingEnd} />}
                    </>
                )
                : renderDates.map((date: Date) => renderCell({ date } as CellData))
            }
        </div>
    );
});

AllDayRow.displayName = 'AllDayRow';
export default AllDayRow;
