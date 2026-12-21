import { KeyboardEvent as ReactKeyboardEvent, useCallback, useRef } from 'react';
import { ActiveViewProps } from '../types/internal-interface';
import {
    EventModel, EventFields, SchedulerCellDetails,
    ClipboardProps,
    SchedulerClipboardCopyEvent, SchedulerClipboardCutEvent, SchedulerClipboardPasteEvent
} from '../types/scheduler-types';
import { EventService } from '../services/EventService';
import { DateService, MS_PER_DAY } from '../services/DateService';
import { CSS_CLASSES } from '../common/constants';
import { useResourceGroupingContext } from '../context/resource-grouping-context';
import { useSetResourceValues } from './useResourceGrouping';
import {
    getGroupIndexFromElement, getSelectedEvents, applyClassToElements, removeClassFromElements
} from '../utils/actions';
import { buildGroupEditResourceFields } from '../utils/event-base';
import { DEFAULT_FIELDS } from '../utils/default-props';
import { makeInternalRecord } from '../utils/record-mapper';
import { isNullOrUndefined, removeClass, useProviderContext } from '@syncfusion/react-base';
import { useSchedulerLocalization } from '../common/locale';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';

interface LocalCut { events: EventModel[]; text: string; }

type KeyHandler = (event: ReactKeyboardEvent<HTMLDivElement>) => void;
interface ClipboardHandlerResult { processCopy: KeyHandler; processCut: KeyHandler; processPaste: KeyHandler; processEscape: KeyHandler; }

/**
 * Scheduler clipboard engine backed by `navigator.clipboard`: copy, cut (same-scheduler move; copy elsewhere),
 * paste (transform + add), Escape (cancel local cut). Keystrokes arrive via useKeyboard; this hook installs no DOM listeners.
 *
 * @returns {ClipboardHandlerResult} Memoized copy/cut/paste/escape handlers wired to the active view.
 * @private
 */
export const useClipboard: () => ClipboardHandlerResult =
    (): ClipboardHandlerResult => {
        const context: ActiveViewProps = useSchedulerPropsContext();
        const eventsData: EventModel[] = useSchedulerEventsContext().eventsData as EventModel[];
        const { schedulerRef, clipboard, readOnly, eventSettings, onClipboardCopy, onClipboardCut,
            onClipboardPaste, resources: schedulerResources, dateRange, eventOverlap, confirmationDialog, groupedResourceFields } = context;
        const { locale } = useProviderContext();
        const { getString } = useSchedulerLocalization(locale || 'en-US');
        const settings: ClipboardProps = clipboard ?? {};
        const resourceGrouping: ReturnType<typeof useResourceGroupingContext> = useResourceGroupingContext();
        const setResourceValues: ((groupIndex?: number) => Record<string, unknown>) | undefined = useSetResourceValues();
        const localCut: { current: LocalCut | null } = useRef<LocalCut | null>(null);
        const consumedCut: { current: string | null } = useRef<string | null>(null);

        const cloneEvents: (events: EventModel[]) => EventModel[] = (events: EventModel[]): EventModel[] =>
            JSON.parse(JSON.stringify(events)) as EventModel[];

        const hydrateDates: (events: EventModel[]) => EventModel[] = (events: EventModel[]): EventModel[] =>
            events.map((event: EventModel): EventModel => ({
                ...event,
                ...(typeof event.startTime === 'string' && { startTime: new Date(event.startTime) }),
                ...(typeof event.endTime === 'string' && { endTime: new Date(event.endTime) })
            }));

        const applyGhostClass: (element: HTMLElement | null | undefined, guids: string[], mode: 'dimmed' | 'dashed' | 'none') => void = (
            element: HTMLElement | null | undefined, guids: string[], mode: 'dimmed' | 'dashed' | 'none'
        ): void => {
            if (!element || mode === 'none' || guids.length === 0) { return; }
            const modifier: string = mode === 'dashed' ? CSS_CLASSES.APPOINTMENT_DASHED : CSS_CLASSES.APPOINTMENT_DIMMED;
            const opposite: string = mode === 'dashed' ? CSS_CLASSES.APPOINTMENT_DIMMED : CSS_CLASSES.APPOINTMENT_DASHED;
            for (const guid of guids) {
                const selector: string = `[data-guid="${guid}"]`;
                applyClassToElements(element, selector, CSS_CLASSES.APPOINTMENT_GHOST);
                removeClassFromElements(element, selector, opposite);
                applyClassToElements(element, selector, modifier);
            }
        };

        const clearGhostClass: (element: HTMLElement | null | undefined) => void = (element: HTMLElement | null | undefined): void => {
            if (!element) { return; }
            const nodes: NodeListOf<Element> = element.querySelectorAll('.' + CSS_CLASSES.APPOINTMENT_GHOST);
            removeClass(nodes, CSS_CLASSES.APPOINTMENT_GHOST);
            removeClass(nodes, CSS_CLASSES.APPOINTMENT_DASHED);
            removeClass(nodes, CSS_CLASSES.APPOINTMENT_DIMMED);
        };

        const readSelection: (eventsData: EventModel[], element: HTMLElement | null) => EventModel[] = (
            eventsData: EventModel[], element: HTMLElement | null
        ): EventModel[] => {
            const selected: { data?: EventModel | EventModel[] } = getSelectedEvents(eventsData, element ?? undefined);
            if (selected && !isNullOrUndefined(selected.data)) {
                return Array.isArray(selected.data) ? selected.data : [selected.data];
            }
            const active: HTMLElement | null = document.activeElement as HTMLElement | null;
            if (!element || !active || !element.contains(active) || !active.classList.contains(CSS_CLASSES.APPOINTMENT)
                || active.closest('.' + CSS_CLASSES.POPUP_WRAPPER)) { return []; }
            const focusedGuid: string | null = active.getAttribute('data-guid');
            const focusedEvent: EventModel | undefined = focusedGuid ? EventService.getEventByGuid(eventsData, focusedGuid) : undefined;
            if (!focusedEvent) { return []; }
            if (!active.classList.contains(CSS_CLASSES.APPOINTMENT_ACTIVE)) {
                element.querySelectorAll('.' + CSS_CLASSES.APPOINTMENT + '.' + CSS_CLASSES.APPOINTMENT_ACTIVE)
                    .forEach((node: Element): void => { node.classList.remove(CSS_CLASSES.APPOINTMENT_ACTIVE); });
                active.classList.add(CSS_CLASSES.APPOINTMENT_ACTIVE);
            }
            return [focusedEvent];
        };

        const getClipboardSurface: () => Partial<Clipboard> | null = (): Partial<Clipboard> | null => {
            const surface: Partial<Clipboard> | undefined = navigator.clipboard;
            return surface && typeof surface.writeText === 'function' && typeof surface.readText === 'function' ? surface : null;
        };

        const writeSystemClipboard: (text: string) => void = (text: string): void => {
            try {
                getClipboardSurface()?.writeText(text);
            } catch { /* graceful no-op outside browser context */ }
        };

        const resolveTargetCell: () => SchedulerCellDetails | null = useCallback((): SchedulerCellDetails | null => {
            const element: HTMLElement | undefined = schedulerRef.current?.element;
            if (element) {
                const selectedCell: HTMLElement | null = element.querySelector(
                    '.' + CSS_CLASSES.SELECTED_CELL
                ) as HTMLElement | null;
                if (selectedCell && schedulerRef.current?.getCellDetails) {
                    const cell: SchedulerCellDetails | null = schedulerRef.current.getCellDetails(selectedCell);
                    if (cell && cell.startTime) {
                        if (selectedCell.closest('.' + CSS_CLASSES.MONTH_VIEW)) {
                            return {
                                ...cell,
                                isAllDay: true,
                                endTime: DateService.addDays(cell.startTime, 1)
                            };
                        }
                        return cell;
                    }
                }
            }
            return null;
        }, [schedulerRef]);

        const hasOpenPopup: () => boolean = (): boolean => {
            const el: HTMLElement | undefined = schedulerRef.current?.element;
            return !!el && (
                el.querySelector('.' + CSS_CLASSES.POPUP_WRAPPER) !== null ||
                el.querySelector('.' + CSS_CLASSES.MORE_POPUP_WRAPPER) !== null
            );
        };

        const isViewBlocked: () => boolean = (): boolean =>
            hasOpenPopup() || context.viewType === 'Agenda';

        const computeResourceFields: (
            sourceEvent: EventModel, ancestorWithGroupIndex: HTMLElement | null, isLocalMove: boolean
        ) => Record<string, unknown> = useCallback((
            sourceEvent: EventModel,
            ancestorWithGroupIndex: HTMLElement | null,
            isLocalMove: boolean
        ): Record<string, unknown> => {
            const targetGroupIndex: number | undefined = getGroupIndexFromElement(ancestorWithGroupIndex);
            if (!resourceGrouping || !schedulerResources || schedulerResources.length === 0
                || targetGroupIndex === undefined || !setResourceValues) {
                return {};
            }
            if (isLocalMove && Boolean(resourceGrouping.metadata?.groupEdit)) {
                const sourceRecord: Record<string, unknown> = sourceEvent as Record<string, unknown>;
                const leafIndex: number = (resourceGrouping.allLeafResources ?? []).findIndex((leaf: { groupOrder?: string[] }): boolean =>
                    !!leaf.groupOrder?.length && leaf.groupOrder.every((value: string, index: number): boolean => {
                        const field: string | undefined = schedulerResources[parseInt(index.toString(), 10)]?.field;
                        const sourceValue: unknown = field ? sourceRecord[`${field}`] : undefined;
                        return sourceValue !== undefined && String(sourceValue) === String(value);
                    }));
                return buildGroupEditResourceFields(
                    sourceEvent, leafIndex >= 0 ? leafIndex : undefined, targetGroupIndex, setResourceValues
                );
            }
            return setResourceValues(targetGroupIndex);
        }, [resourceGrouping, schedulerResources, setResourceValues]);

        const canApplyMove: (moved: EventModel[], ignored?: EventModel[]) => boolean = useCallback((
            moved: EventModel[], ignored: EventModel[] = []
        ): boolean => {
            const others: EventModel[] = ignored.length === 0 ? eventsData : eventsData.filter((e: EventModel): boolean =>
                !ignored.some((src: EventModel): boolean => (src.guid !== undefined && src.guid === e.guid)
                    || (src.id !== undefined && src.id === e.id)));
            if (dateRange && moved.some((e: EventModel): boolean =>
                !DateService.isEventWithinDateRange(e.startTime, e.endTime, dateRange))) {
                return false;
            }
            const showAlert: (titleKey: string, messageKey: string) => void = (titleKey: string, messageKey: string): void => {
                confirmationDialog?.show({
                    title: getString(titleKey),
                    message: getString(messageKey),
                    confirmText: getString('ok'),
                    showCancel: false,
                    onConfirm: () => confirmationDialog?.hide()
                });
            };
            if (moved.some((e: EventModel): boolean => EventService.isBlockRange(e, others, groupedResourceFields))) {
                showAlert('alert', 'blockAlert');
                return false;
            }
            if (eventOverlap === false && moved.some((e: EventModel): boolean => EventService.checkEventOverlap(e, others))) {
                showAlert('eventOverlap', 'overlapAlert');
                return false;
            }
            return true;
        }, [dateRange, eventOverlap, confirmationDialog, eventsData, getString, groupedResourceFields]);

        const processCopy: (event: ReactKeyboardEvent<HTMLDivElement>) => void =
            useCallback((event: ReactKeyboardEvent<HTMLDivElement>): void => {
                if (isViewBlocked() || !schedulerRef.current?.element) { return; }
                schedulerRef.current?.closeQuickInfoPopup?.();
                const events: EventModel[] = readSelection(eventsData, schedulerRef.current?.element ?? null);
                if (events.length === 0) { return; }
                if (onClipboardCopy) {
                    const args: SchedulerClipboardCopyEvent = { cancel: false, events };
                    onClipboardCopy(args);
                    if (args.cancel) { return; }
                }
                localCut.current = null;
                consumedCut.current = null;
                writeSystemClipboard(JSON.stringify({ events: cloneEvents(events) }));
                clearGhostClass(schedulerRef.current?.element);
                event.preventDefault();
                event.stopPropagation();
            }, [eventsData, onClipboardCopy, context.viewType]);

        const processCut: (event: ReactKeyboardEvent<HTMLDivElement>) => void =
            useCallback((event: ReactKeyboardEvent<HTMLDivElement>): void => {
                if (isViewBlocked() || readOnly || !schedulerRef.current?.element
                    || (eventSettings && eventSettings.allowDeleting === false)) { return; }
                schedulerRef.current?.closeQuickInfoPopup?.();
                const events: EventModel[] = readSelection(eventsData, schedulerRef.current?.element ?? null);
                if (events.length === 0) { return; }
                if (events.some((e: EventModel): boolean => Boolean(e.isReadonly) || Boolean(e.isBlock))) { return; }
                if (onClipboardCut) {
                    const cutArgs: SchedulerClipboardCutEvent = { cancel: false, events };
                    onClipboardCut(cutArgs);
                    if (cutArgs.cancel) { return; }
                }
                const ghostGuids: string[] = events
                    .map((e: EventModel): string | undefined => (e as { guid?: string }).guid)
                    .filter((guid: string | undefined): guid is string => Boolean(guid));
                const cutStyleMode: 'dimmed' | 'dashed' | 'none' = settings.cutStyleMode ?? 'dimmed';
                const cloned: EventModel[] = cloneEvents(events);
                const text: string = JSON.stringify({ events: cloned });
                writeSystemClipboard(text);
                localCut.current = { events: hydrateDates(cloned), text };
                consumedCut.current = null;
                clearGhostClass(schedulerRef.current?.element);
                applyGhostClass(schedulerRef.current?.element, ghostGuids, cutStyleMode);
                requestAnimationFrame((): void => {
                    applyGhostClass(schedulerRef.current?.element, ghostGuids, cutStyleMode);
                });
                event.preventDefault();
                event.stopPropagation();
            }, [eventsData, onClipboardCut, readOnly, eventSettings, settings.cutStyleMode, context.viewType]);

        const applyPaste: (
            event: ReactKeyboardEvent<HTMLDivElement>,
            pastedEvents: EventModel[],
            isExternalData: boolean,
            text: string
        ) => void = useCallback((
            event: ReactKeyboardEvent<HTMLDivElement>,
            pastedEvents: EventModel[],
            isExternalData: boolean,
            text: string
        ): void => {
            if (pastedEvents.length === 0) { return; }
            if (consumedCut.current !== null && consumedCut.current === text) { return; }
            const hydrated: EventModel[] = hydrateDates(pastedEvents);
            const sourceEntry: LocalCut | undefined = localCut.current && localCut.current.text === text
                ? localCut.current : undefined;
            const targetCell: SchedulerCellDetails | null = resolveTargetCell();
            if (!targetCell || !targetCell.startTime || !targetCell.endTime) { return; }
            const targetEnd: number = targetCell.endTime.getTime();
            const baseStartDate: Date = new Date(hydrated[0].startTime);
            const baseStart: number = baseStartDate.getTime();
            // Calendar-day maths from year/month/day (Date.UTC has no DST), never elapsed local milliseconds.
            const calendarDayDiff: (from: Date, to: Date) => number = (from: Date, to: Date): number =>
                Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate())
                    - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / MS_PER_DAY);
            const preserveDuration: boolean = settings.preserveDuration !== false;
            const targetStart: number = targetCell.startTime.getTime();
            const existingIdSet: Set<string | number> = new Set(
                eventsData
                    .map((e: EventModel): string | number | undefined => e.id)
                    .filter((id: string | number | undefined): id is string | number => id !== undefined)
            );
            const assignedIdSet: Set<string | number> = new Set();
            const transformed: EventModel[] = hydrated.map((sourceEvent: EventModel): EventModel => {
                const clone: Record<string, unknown> = { ...sourceEvent };
                const sourceStartTime: Date = sourceEvent.startTime;
                const sourceEndTime: Date = sourceEvent.endTime;
                const sourceStart: number = sourceStartTime.getTime();
                const sourceEnd: number = sourceEndTime.getTime();
                const sourceDuration: number = Math.max(0, sourceEnd - sourceStart);
                const newStart: Date = new Date(targetStart + (sourceStart - baseStart));
                const targetIsAllDay: boolean = Boolean(targetCell.isAllDay);
                const sourceWasAllDay: boolean = Boolean(sourceEvent.isAllDay);
                clone.startTime = newStart;
                if (targetIsAllDay) {
                    const endsAtLaterMidnight: boolean = !sourceWasAllDay && sourceEnd > sourceStart
                        && sourceEndTime.getHours() === 0 && sourceEndTime.getMinutes() === 0
                        && sourceEndTime.getSeconds() === 0 && sourceEndTime.getMilliseconds() === 0;
                    const coveredDays: number = calendarDayDiff(sourceStartTime, sourceEndTime)
                        + (endsAtLaterMidnight ? 0 : 1);
                    const spanDays: number = Math.max(0, coveredDays - 1);
                    const dayStart: Date = new Date(targetCell.startTime.getFullYear(), targetCell.startTime.getMonth(),
                                                    targetCell.startTime.getDate() + calendarDayDiff(baseStartDate, sourceStartTime));
                    clone.isAllDay = true;
                    clone.startTime = dayStart;
                    clone.endTime = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + spanDays);
                } else if (sourceWasAllDay) {
                    clone.isAllDay = false;
                    clone.endTime = new Date(newStart.getTime() + Math.max(sourceDuration, MS_PER_DAY));
                } else {
                    clone.endTime = preserveDuration
                        ? new Date(newStart.getTime() + sourceDuration)
                        : new Date(targetEnd);
                }
                const candidateElement: HTMLElement | null = targetCell.element;
                const ancestorWithGroupIndex: HTMLElement | null = candidateElement?.closest
                    ? candidateElement.closest('[data-group-index]') as HTMLElement | null
                    : null;
                const userResourceFields: Record<string, unknown> =
                    computeResourceFields(sourceEvent, ancestorWithGroupIndex, sourceEntry !== undefined);
                Object.assign(clone, userResourceFields);

                const sourceRecord: Record<string, unknown> = sourceEvent as Record<string, unknown>;
                const userPrimaryId: unknown = userResourceFields.resourceId;
                const sourceFieldValue: unknown = sourceRecord.resourceId;
                const primaryResourceId: unknown = userPrimaryId !== undefined
                    ? userPrimaryId
                    : (sourceFieldValue !== undefined ? sourceFieldValue : sourceEvent.resourceId);
                if (primaryResourceId !== undefined) {
                    clone.resourceId = primaryResourceId;
                    clone.resourceIds = [primaryResourceId];
                }
                if (settings.detachRecurrenceOnPaste !== false) {
                    delete clone.recurrenceRule;
                    delete clone.recurrenceID;
                    delete clone.recurrenceException;
                    clone.guid = EventService.generateEventGuid();
                }

                const eventRecordWithId: EventModel = clone as EventModel;
                const preserveOriginalId: boolean = sourceEntry !== undefined
                    && isNullOrUndefined(sourceEvent.recurrenceID);
                const idCollides: boolean = eventRecordWithId.id === undefined
                    || existingIdSet.has(eventRecordWithId.id)
                    || assignedIdSet.has(eventRecordWithId.id);
                if (!preserveOriginalId && idCollides) {
                    const collected: Array<string | number> = Array.from(existingIdSet).concat(Array.from(assignedIdSet));
                    const numericIds: number[] = collected.filter(
                        (id: string | number): id is number => typeof id === 'number' && !isNaN(id));
                    eventRecordWithId.id = settings.generateId
                        ? settings.generateId(collected)
                        : (numericIds.length === 0 ? 1 : Math.max(...numericIds) + 1);
                    assignedIdSet.add(eventRecordWithId.id);
                }
                return eventRecordWithId;
            });
            if (onClipboardPaste) {
                const pasteArgs: SchedulerClipboardPasteEvent = {
                    cancel: false, events: transformed, targetCell, isExternalData
                };
                onClipboardPaste(pasteArgs);
                if (pasteArgs.cancel) { return; }
            }
            if (sourceEntry
                && eventSettings?.allowEditing !== false
                && !sourceEntry.events.some((e: EventModel): boolean => !isNullOrUndefined(e.recurrenceID))
                && transformed.every((e: EventModel): boolean => sourceEntry.events.some(
                    (src: EventModel): boolean => src.id !== undefined && src.id === e.id))) {
                // Identity preserved: the move is an update of the same record, one changedRecords entry.
                transformed.forEach((moved: EventModel): void => {
                    moved.guid = sourceEntry.events.find((src: EventModel): boolean => src.id === moved.id)?.guid ?? moved.guid;
                });
                if (canApplyMove(transformed)) {
                    schedulerRef.current?.saveEvent?.(transformed);
                    consumedCut.current = sourceEntry.text;
                    localCut.current = null;
                    clearGhostClass(schedulerRef.current?.element);
                }
            } else if (!sourceEntry) {
                schedulerRef.current?.addEvent?.(transformed);
            } else if (canApplyMove(transformed, sourceEntry.events)) {
                // Non-atomic: addEvent and deleteEvent are independent; the data layer may cancel either.
                schedulerRef.current?.addEvent?.(transformed);
                const hasRecurring: boolean = sourceEntry.events.some(
                    (e: EventModel): boolean => !isNullOrUndefined(e.recurrenceID));
                schedulerRef.current?.deleteEvent?.(sourceEntry.events, hasRecurring ? 'DeleteOccurrence' : undefined);
                consumedCut.current = sourceEntry.text;
                localCut.current = null;
                clearGhostClass(schedulerRef.current?.element);
            }
            event.preventDefault();
            event.stopPropagation();
        }, [eventsData, onClipboardPaste, settings, eventSettings, schedulerRef, resolveTargetCell,
            computeResourceFields, canApplyMove]);

        const processPaste: (event: ReactKeyboardEvent<HTMLDivElement>) => void =
            useCallback((event: ReactKeyboardEvent<HTMLDivElement>): void => {
                if (isViewBlocked() || readOnly
                    || (eventSettings && eventSettings.allowAdding === false)) { return; }
                const allowExternal: boolean = settings.allowExternalData !== false;
                const fields: EventFields = eventSettings?.fields ?? DEFAULT_FIELDS;
                const parseText: (text: string) => { events: EventModel[]; isExternal: boolean } | null =
                    (text: string): { events: EventModel[]; isExternal: boolean } | null => {
                        let parsed: unknown;
                        try {
                            parsed = JSON.parse(text);
                        } catch {
                            return null;
                        }
                        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)
                        && Array.isArray((parsed as { events?: unknown }).events)) {
                            return { events: (parsed as { events: EventModel[] }).events, isExternal: false };
                        }
                        if (!allowExternal || !Array.isArray(parsed) || parsed.length === 0) { return null; }
                        const events: EventModel[] = [];
                        for (const record of parsed) {
                            const mapped: EventModel | null = record && typeof record === 'object' ? makeInternalRecord(record, fields) : null;
                            if (!mapped || typeof mapped.subject !== 'string'
                            || (typeof mapped.startTime !== 'string' && typeof mapped.endTime !== 'string')) { return null; }
                            events.push(hydrateDates([mapped])[0]);
                        }
                        return { events, isExternal: true };
                    };
                const pasteText: (text: string) => void = (text: string): void => {
                    const parsedResult: { events: EventModel[]; isExternal: boolean } | null = text ? parseText(text) : null;
                    if (!parsedResult) { return; }
                    applyPaste(event, parsedResult.events, parsedResult.isExternal, text);
                };
                let externalText: string | Promise<string> | undefined;
                try {
                    externalText = getClipboardSurface()?.readText?.();
                } catch { /* graceful no-op outside browser context */ }
                if (typeof externalText !== 'object' || typeof externalText?.then !== 'function') {
                    pasteText(typeof externalText === 'string' ? externalText : '');
                    return;
                }
                externalText.then((text: string): void => pasteText(text ?? '')).catch((): void => undefined);
            }, [applyPaste, context.viewType, eventSettings?.fields]);

        const processEscape: (event: ReactKeyboardEvent<HTMLDivElement>) => void =
            useCallback((event: ReactKeyboardEvent<HTMLDivElement>): void => {
                const blocked: boolean | undefined = isViewBlocked();
                localCut.current = null;
                clearGhostClass(schedulerRef.current?.element);
                if (!blocked) {
                    event.preventDefault();
                    event.stopPropagation();
                }
            }, [context.viewType]);

        return { processCopy, processCut, processPaste, processEscape };
    };
