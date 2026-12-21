import { FC, JSX, MouseEvent, ReactNode } from 'react';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { AllDayRow } from './all-day-row';
import { useDateHeader, DateHeaderCell, useNavigate } from '../hooks/useDateHeader';
import { ChevronDownIcon } from '@syncfusion/react-icons';
import { useSchedulerLocalization } from '../common/locale';
import { useProviderContext } from '@syncfusion/react-base';
import { CSS_CLASSES } from '../common/constants';
import useCellInteraction from '../hooks/useCellInteraction';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useVerticalViewVirtualizer, VerticalVirtualState } from '../context/vertical-virtual-context';
import { getVisibleColumnLevels } from '../virtualization/vertical-column-levels';
import { VisibleColumnCell } from '../types/internal-interface';
import { ColumnSpacer } from './column-spacer';
import { VerticalLoadingStripe } from './vertical-loading-stripe';

export const DateHeader: FC = () => {

    const {
        timeScale,
        dateHeader,
        headerIndent,
        resourceHeader,
        group,
        enableLazyLoading
    } = useSchedulerPropsContext();
    const showNativeTitle: boolean = !group?.headerTooltipTemplate;

    const { handleDateClick } = useNavigate();

    const { locale } = useProviderContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');

    const {
        headerCells,
        isAllDayCollapsed,
        showAllDayToggle,
        weekNumber,
        toggleAllDayCollapse,
        handleMoreEventsChange
    } = useDateHeader();

    const { handleCellClick, handleCellDoubleClick } = useCellInteraction();
    const { isGroupingEnabled, columnLevels } = useResourceGroupingContext();
    const virtualizer: VerticalVirtualState = useVerticalViewVirtualizer();
    const showLoadingStripe: boolean = !!enableLazyLoading && virtualizer.enabled;

    const renderDateCell: (headerCell: DateHeaderCell, groupIndex?: number, widthPx?: number, isSticky?: boolean) => JSX.Element =
        (headerCell: DateHeaderCell, groupIndex?: number, widthPx?: number, isSticky?: boolean): JSX.Element => {
            const content: ReactNode = dateHeader ? dateHeader({ date: headerCell.date })
                : (
                    <>
                        <div className={CSS_CLASSES.HEADER_DAY}>{headerCell.dayName}</div>
                        <div
                            className={`${CSS_CLASSES.HEADER_DATE} ${headerCell.isToday ? CSS_CLASSES.TODAY : ''}`}
                            onClick={(e: MouseEvent<HTMLElement>) => handleDateClick(e, headerCell.date)}>
                            {headerCell.dateNumber}
                        </div>
                    </>
                );
            return (
                <div
                    key={`${headerCell.key}-${groupIndex ?? 'base'}`}
                    className={headerCell.className}
                    style={widthPx ? { flex: `0 0 ${widthPx}px`, width: widthPx } : undefined}
                    data-date={headerCell.date ? headerCell.date.getTime() : undefined}
                    data-group-index={groupIndex ?? undefined}
                    aria-disabled={headerCell.isDisabled ? true : undefined}
                    onClick={(e: React.MouseEvent<HTMLDivElement>) => handleCellClick(e, headerCell.date, true)}
                    onDoubleClick={(e: React.MouseEvent<HTMLDivElement>) => handleCellDoubleClick(e, headerCell.date, true)}
                >
                    {isSticky ? <div className={CSS_CLASSES.HEADER_STICKY}>{content}</div> : content}
                </div>
            );
        };

    const renderAllDayToggle: () => JSX.Element = (): JSX.Element => {
        return (
            <div
                className={CSS_CLASSES.ALL_DAY_APPOINTMENT_SECTION}
                onClick={toggleAllDayCollapse}
                role="button"
                tabIndex={0}
                aria-label={isAllDayCollapsed ? getString('expandAllDaySection') : getString('collapseAllDaySection')}
                onKeyDown={(e: React.KeyboardEvent<HTMLDivElement>): void => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        toggleAllDayCollapse();
                    }
                }}
            >
                <ChevronDownIcon
                    className={isAllDayCollapsed ? CSS_CLASSES.APPOINTMENT_EXPAND : CSS_CLASSES.APPOINTMENT_COLLAPSE}
                />
            </div>
        );
    };


    const renderResourceHeader: () => JSX.Element = (): JSX.Element | null => {
        const lastLevelIndex: number = columnLevels.length - 1;
        const visibleLevels: VisibleColumnCell[][] = getVisibleColumnLevels(
            columnLevels,
            virtualizer.enabled ? virtualizer.startIndex : 0, virtualizer.enabled ? virtualizer.endIndex : Infinity);
        return (
            <>
                {visibleLevels.map((level: VisibleColumnCell[], levelIndex: number) => {
                    const isLastLevel: boolean = levelIndex === lastLevelIndex;
                    return (
                        <div
                            key={`${CSS_CLASSES.RESOURCE_HEADER}-${levelIndex}`}
                            className={`${CSS_CLASSES.RESOURCE_HEADER} ${isLastLevel ? `${CSS_CLASSES.RESOURCE_HEADER_LAST_LEVEL}` : ''}`}
                        >
                            {virtualizer.enabled && <ColumnSpacer width={virtualizer.paddingStart} />}
                            {level.map(({ cell: header, cellIndex, colSpan, clipped }: VisibleColumnCell) => {
                                const resource: Record<string, any> = header.resourceData;
                                const resourceNameField: string = header.resource?.textField || '';
                                const resourceName: string = resource?.[`${resourceNameField}`] || '';

                                if (header.type === 'resourceHeader') {
                                    const cellStyle: React.CSSProperties = {
                                        '--sf-scheduler-col-span': colSpan
                                    } as React.CSSProperties;

                                    return (
                                        <div
                                            key={`${levelIndex}-${cellIndex}`}
                                            className={`${CSS_CLASSES.RESOURCE_HEADER_CELL} ${header.cssClass || ''}`}
                                            style={cellStyle}
                                            data-resource-key={header.groupOrder?.join('|')}
                                            {...(showNativeTitle ? { title: resourceName } : {})}
                                        >
                                            {resourceHeader
                                                ? resourceHeader({ resourceData: header.resourceData, resource: header.resource })
                                                : (<div className={CSS_CLASSES.ELLIPSIS}>{resourceName}</div>)
                                            }
                                        </div>
                                    );
                                } else if (header.type === 'dateHeader') {
                                    const matchingCell: DateHeaderCell = headerCells.find(
                                        (cell: DateHeaderCell) =>
                                            cell.date && header.date &&
                                            cell.date.getTime() === header.date.getTime()
                                    );

                                    const isRangeHeader: boolean = virtualizer.enabled && levelIndex < lastLevelIndex;
                                    const clippedWidth: number | undefined = clipped && isRangeHeader
                                        ? colSpan * virtualizer.columnSize : undefined;
                                    return (
                                        matchingCell ? renderDateCell(matchingCell, header.groupIndex, clippedWidth, isRangeHeader) : null
                                    );
                                }
                                return null;
                            })}
                            {virtualizer.enabled && <ColumnSpacer width={virtualizer.paddingEnd} />}
                        </div>
                    );
                })}
            </>
        );
    };

    return (
        <div className={`${CSS_CLASSES.HEADER_SECTION} ${isGroupingEnabled ? CSS_CLASSES.RESOURCE_GROUP_HEADER : ''}`}>
            {timeScale.enable && (
                <div className={CSS_CLASSES.LEFT_INDENT}>
                    {headerIndent ? (
                        headerIndent({ weekNumber })
                    ) : (
                        <>
                            {weekNumber && (
                                <div className={CSS_CLASSES.WEEK_NUMBER}>
                                    <div title={`Week ${weekNumber}`}>{weekNumber}</div>
                                </div>
                            )}
                        </>
                    )}
                    {showAllDayToggle && renderAllDayToggle()}
                </div>
            )}
            <div className={CSS_CLASSES.RIGHT_SECTION}>
                <div className={CSS_CLASSES.DATE_HEADER_CONTAINER}>
                    {showLoadingStripe && <VerticalLoadingStripe />}
                    {isGroupingEnabled ? (
                        renderResourceHeader()
                    ) : (
                        <div className={CSS_CLASSES.DATE_HEADER}>
                            <div className={CSS_CLASSES.HEADER_ROW}>
                                {headerCells.map((cell: DateHeaderCell) => renderDateCell(cell))}
                            </div>
                        </div>
                    )}
                    <div className={CSS_CLASSES.DAY_CLONE_CONTAINER}></div>
                    <AllDayRow
                        isCollapsed={isAllDayCollapsed}
                        onCollapseChange={toggleAllDayCollapse}
                        onMoreEventsChange={handleMoreEventsChange}
                    />
                </div>
            </div>
        </div>
    );
};

DateHeader.displayName = 'DateHeader';
export default DateHeader;

