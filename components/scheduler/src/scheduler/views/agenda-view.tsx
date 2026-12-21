import { FC, ReactNode, RefObject, useEffect, useRef } from 'react';
import { initializeTelemetryFeature } from '@syncfusion/react-base';
import { CSS_CLASSES } from '../common/constants';
import { AgendaViewProps } from '../types/scheduler-types';
import { useAgendaView, AgendaDateGroupData } from '../hooks/useAgendaView';
import { useAgendaVirtualScroll } from '../hooks/useAgendaVirtualScroll';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { useSchedulerRenderDatesContext } from '../context/scheduler-render-dates-context';
import { AgendaEmptyState } from '../components/agenda-empty-state';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { ResourceLevel } from '../services/ResourceGroupingService';
import { AgendaDateGroup } from '../components/agenda-date-group';
import { AgendaResourceRow } from '../components/agenda-resource-row';
import { AgendaResourceRowByDate } from '../components/agenda-resource-row-by-date';
import { AgendaDateHeader } from '../components/agenda-date-header';
import { useOnScroll } from '../hooks/useOnScroll';
import { LoadingOverlay } from '../components/loading-overlay';

/**
 * AgendaView component displays events in a chronological, date-grouped list format.
 * Events are sorted by date and then by start time within each date.
 * Drag-drop and resize interactions are not applicable to this list-based view.
 *
 * @example
 * ```tsx
 * <Scheduler>
 *   <AgendaView agendaDaysCount={7} />
 * </Scheduler>
 * ```
 *
 * @returns {ReactNode} The rendered Agenda View component
 */
export const AgendaView: FC<AgendaViewProps> = (): ReactNode => {
    const { allowVirtualScrolling: allowLocalVirtualScrolling, enableLazyLoading } = useSchedulerPropsContext();
    const allowVirtualScrolling: boolean = !!(allowLocalVirtualScrolling || enableLazyLoading);
    const { eventsData = [] } = useSchedulerEventsContext();
    const { setRenderDates } = useSchedulerRenderDatesContext();
    const { isGroupingEnabled, resourceTree, groupConfig, isCompact, selectedLeaf } = useResourceGroupingContext();
    const { onScroll } = useOnScroll();
    const { containerRef, leadingSpacerRef, trailingSpacerRef, onVirtualScroll, isLoading } = useAgendaVirtualScroll();
    const { dateGroups, leafAgendaMap, dateResourceMap } = useAgendaView();
    const byDate: boolean = groupConfig?.byDate;

    // Restore the standard render dates when the agenda (or the virtual
    // scrolling mode) unmounts so the next view computes its own dates
    // instead of receiving the agenda's sliding window.
    const initialMountRef: RefObject<boolean> = useRef<boolean>(true);
    useEffect((): (() => void) | void => {
        if (initialMountRef.current) {
            initialMountRef.current = false;
            return undefined;
        }
        if (allowVirtualScrolling && setRenderDates) {
            return (): void => setRenderDates([]);
        }
        return undefined;
    }, [allowVirtualScrolling, setRenderDates]);

    useEffect(() => {
        initializeTelemetryFeature('AgendaView', 'Scheduler');
    }, []);

    return (
        <div className={CSS_CLASSES.AGENDA_VIEW}>
            <div
                ref={allowVirtualScrolling ? containerRef : undefined}
                onScroll={allowVirtualScrolling ? onVirtualScroll : onScroll}
                className={CSS_CLASSES.MAIN_SCROLL_CONTAINER}
                style={allowVirtualScrolling ? { overflowAnchor: 'none' } : undefined}
                tabIndex={allowVirtualScrolling ? 0 : undefined}
                aria-busy={isLoading || undefined}
            >
                <div className={CSS_CLASSES.CONTENT_SECTION}>
                    {allowVirtualScrolling && <div ref={leadingSpacerRef} className={CSS_CLASSES.AGENDA_VIRTUAL_SPACER} aria-hidden="true" />}
                    {eventsData.length === 0 || !dateGroups?.length ? (
                        <AgendaEmptyState />
                    ) : isGroupingEnabled && !isCompact ? (
                        byDate ? (
                            dateGroups.map((group: AgendaDateGroupData) => (
                                <div
                                    className={CSS_CLASSES.AGENDA_DATE_GROUP}
                                    data-date-key={group.dateKey}
                                    data-anchor-key={`${group.dateKey}|`}
                                    key={group.dateKey}
                                >
                                    <AgendaDateHeader date={group.date} />
                                    <div className={CSS_CLASSES.AGENDA_RESOURCE_ROWS}>
                                        {resourceTree.map((resourceLevel: ResourceLevel) => (
                                            <AgendaResourceRowByDate
                                                key={resourceLevel.groupOrder.join('-')}
                                                resourceLevel={resourceLevel}
                                                dateKey={group.dateKey}
                                                dateResourceMap={dateResourceMap}
                                            />
                                        ))}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className={CSS_CLASSES.AGENDA_RESOURCE_ROWS}>
                                {resourceTree.map((resourceLevel: ResourceLevel) => (
                                    <AgendaResourceRow
                                        key={resourceLevel.groupOrder.join('-')}
                                        resourceLevel={resourceLevel}
                                        leafAgendaMap={leafAgendaMap}
                                    />
                                ))}
                            </div>
                        )
                    ) : (
                        dateGroups.map((group: AgendaDateGroupData) => (
                            <AgendaDateGroup
                                key={group.dateKey}
                                date={group.date}
                                events={group.events}
                                groupIndex={selectedLeaf?.groupIndex}
                                groupOrder={selectedLeaf?.groupOrder}
                            />
                        ))
                    )}
                    {allowVirtualScrolling && <div ref={trailingSpacerRef} className={CSS_CLASSES.AGENDA_VIRTUAL_SPACER} aria-hidden="true" />}
                </div>
            </div>
            <LoadingOverlay isVisible={isLoading} />
        </div>
    );
};

AgendaView.displayName = 'AgendaView';
