import { useCallback, useLayoutEffect, useMemo, useRef, RefObject } from 'react';
import { isNullOrUndefined, useProviderContext } from '@syncfusion/react-base';
import { useSchedulerPropsContext } from '../context/scheduler-context';
import type { SchedulerInlineEditActions } from '../context/scheduler-inline-edit-context';
import { useSchedulerEventsContext } from '../context/scheduler-events-context';
import { useSetResourceValues } from './useResourceGrouping';
import { EventService } from '../services/EventService';
import { EventModel, SchedulerResource } from '../types/scheduler-types';
import { getRecurrenceStringFromDate } from '../../recurrence-editor';
import { useSchedulerLocalization } from '../common/locale';

type InlineTarget = NonNullable<ReturnType<SchedulerInlineEditActions['getActive']>>;

/**
 * Why the inline input asked for a commit.
 *
 * - `'blur'`: the input lost the focus.
 * - `'explicit'`: the user pressed Enter or Tab.
 *
 * @private
 */
export type InlineCommitReason = 'blur' | 'explicit';

/**
 * Controller returned by `useInlineEdit` and exposed through
 * `useSchedulerInlineEditController`.
 *
 * @private
 */
export interface UseInlineEditControllerResult {
    /** Begin an inline edit on the given cell or event target. */
    start: (target: InlineTarget) => void;
    /**
     * Apply the typed subject to the active session (cell creation or event edit).
     *
     * @param {string} value - The current input value.
     * @param {InlineCommitReason} [reason] - Why the commit was requested.
     */
    commit: (value: string, reason?: InlineCommitReason) => void;
    /** Discard the active session without saving. */
    cancel: () => void;
    /** Commit the active session using the draft kept by the provider. */
    commitSession: () => void;
}

/** @private */
type InlineEditDependencies = {
    props: ReturnType<typeof useSchedulerPropsContext>;
    eventsData: EventModel[];
    eventsProcessed: EventModel[];
    setResourceValues: (groupIndex?: number) => Record<string, any>;
    getString: (key: string) => string;
    getActive: SchedulerInlineEditActions['getActive'];
    cancelSession: SchedulerInlineEditActions['cancel'];
    startSession: SchedulerInlineEditActions['start'];
};

/**
 * Builds the shared inline-edit controller. Every dependency except the session actions is read
 * from the Scheduler, events, localization and resource-grouping contexts.
 *
 * @param {SchedulerInlineEditActions} actions - Stable session actions exposed by `SchedulerInlineEditProvider`.
 * @returns {UseInlineEditControllerResult} Stable start, commit, cancel and commitSession handlers.
 * @private
 */
export const useInlineEdit: (actions: SchedulerInlineEditActions) => UseInlineEditControllerResult =
    (actions: SchedulerInlineEditActions): UseInlineEditControllerResult => {
        const props: ReturnType<typeof useSchedulerPropsContext> = useSchedulerPropsContext();
        const { eventsData, eventsProcessed } = useSchedulerEventsContext();
        const setResourceValues: (groupIndex?: number) => Record<string, any> = useSetResourceValues();
        const { locale } = useProviderContext();
        const { getString } = useSchedulerLocalization(locale || 'en-US');
        const { getActive, getDraft, start: startSession, cancel: cancelSession } = actions;

        const latest: RefObject<InlineEditDependencies> = useRef<InlineEditDependencies>({
            props,
            eventsData,
            eventsProcessed,
            setResourceValues,
            getString,
            getActive,
            cancelSession,
            startSession
        });

        const findEvent: (guid: string) => EventModel | undefined = useCallback((guid: string): EventModel | undefined => {
            const { eventsData: data, eventsProcessed: processed } = latest.current;
            return EventService.getEventByGuid(data, guid) ?? EventService.getEventByGuid(processed, guid);
        }, []);

        useLayoutEffect((): void => {
            latest.current = {
                props, eventsData, eventsProcessed, setResourceValues, getString,
                getActive, cancelSession, startSession
            };
        }, [props, eventsData, eventsProcessed, setResourceValues, getString,
            getActive, cancelSession, startSession]);

        const start: (target: InlineTarget) => void = useCallback((target: InlineTarget): void => {
            const { readOnly, eventSettings } = latest.current.props;
            if (readOnly) { return; }
            if (target.kind === 'cell' && !eventSettings?.allowAdding) { return; }
            if (target.kind === 'event' && !eventSettings?.allowEditing) { return; }
            if (target.kind === 'event') {
                const event: EventModel | undefined = findEvent(target.guid);
                if (!event || event.isReadonly || event.isBlock) { return; }
            }
            startSession(target);
        }, [findEvent, startSession]);

        const commit: (value: string, reason?: InlineCommitReason) => void = useCallback(
            (value: string, reason?: InlineCommitReason): void => {
                const active: InlineTarget = getActive();
                if (!active) { return; }
                const {
                    props: currentProps, eventsData: data, setResourceValues, getString: getText
                } = latest.current;
                const { schedulerRef, eventSettings, readOnly, resources, group } = currentProps;
                const draft: string | null = getDraft();
                cancelSession();
                if (active.kind === 'cell') {
                    if (readOnly || !eventSettings?.allowAdding) { return; }
                    if (draft === null && reason !== 'explicit') { return; }
                    const subject: string = (value ?? '').trim() || getText('newEvent');
                    const idField: string = eventSettings.fields.id;
                    const subjectField: string = eventSettings.fields.subject;
                    const startField: string = eventSettings.fields.startTime;
                    const endField: string = eventSettings.fields.endTime;
                    const isAllDayField: string = eventSettings.fields.isAllDay;
                    const resourceValues: Record<string, any> = setResourceValues(active.groupIndex);
                    const newEvent: EventModel = {
                        ...resourceValues,
                        [idField]: EventService.generateEventGuid(),
                        [subjectField]: subject,
                        [startField]: active.startTime,
                        [endField]: active.endTime,
                        [isAllDayField]: active.isAllDay
                    } as EventModel;
                    schedulerRef?.current?.addEvent?.(newEvent);
                    return;
                }

                const original: EventModel | undefined = findEvent(active.guid);
                if (!original || readOnly || original.isReadonly || original.isBlock || !eventSettings?.allowEditing) { return; }
                const subjectField: string = eventSettings.fields.subject;
                const typed: string = (value ?? '').trim();
                const originalSubject: string = (original.subject ?? '').trim();
                if (typed === originalSubject) { return; }
                const subject: string = typed || getText('newEvent');
                if (subject === originalSubject) { return; }
                const updated: EventModel = { ...original, [subjectField]: subject };

                if (original.recurrenceID || original.recurrenceRule) {
                    const occurrence: EventModel = {
                        ...original,
                        [subjectField]: subject,
                        recurrenceException: original.recurrenceException ?? getRecurrenceStringFromDate(original.startTime)
                    };
                    schedulerRef?.current?.saveEvent?.(occurrence, 'EditOccurrence');
                    return;
                }

                if (!group?.groupEdit && !(original.recurrenceID || original.recurrenceRule) && !isNullOrUndefined(active.groupIndex)) {
                    const clicked: Record<string, any> = setResourceValues(active.groupIndex);
                    const parts: EventModel[] = EventService.splitEventForMultipleResources(
                        { ...original }, resources, data, false
                    );
                    const isClicked: (part: EventModel) => boolean = (part: EventModel): boolean =>
                        (resources || []).every((resource: SchedulerResource): boolean =>
                            !resource.multiple || isNullOrUndefined(clicked[resource.field]) ||
                            String((part as Record<string, any>)[resource.field]) === String(clicked[resource.field]));
                    if (parts.length > 1 && parts.some(isClicked)) {
                        const [first, ...rest]: EventModel[] = parts.map((part: EventModel): EventModel =>
                            isClicked(part) ? { ...part, [subjectField]: subject } : part);
                        schedulerRef?.current?.saveEvent?.({ ...first, id: original.id, guid: original.guid });
                        schedulerRef?.current?.addEvent?.(rest);
                        return;
                    }
                }
                schedulerRef?.current?.saveEvent?.(updated);
            },
            [getActive, getDraft, cancelSession, findEvent]
        );
        const cancel: () => void = useCallback((): void => cancelSession(), [cancelSession]);

        const commitSession: () => void = useCallback((): void => {
            const draft: string | null = getDraft();
            if (draft === null) {
                cancelSession();
                return;
            }
            commit(draft, 'explicit');
        }, [getDraft, cancelSession, commit]);
        return useMemo((): UseInlineEditControllerResult => ({
            start, commit, cancel, commitSession
        }), [start, commit, cancel, commitSession]);
    };
