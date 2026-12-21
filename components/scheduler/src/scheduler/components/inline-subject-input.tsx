import { ChangeEvent, FC, FocusEvent, KeyboardEvent, MouseEvent, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useProviderContext } from '@syncfusion/react-base';
import { CSS_CLASSES } from '../common/constants';
import { useSchedulerLocalization } from '../common/locale';
import { useSchedulerInlineEditActions, useSchedulerInlineEditController } from '../context/scheduler-inline-edit-context';
import type { InlineCommitReason } from '../hooks/useInlineEdit';

/** @private */
export interface InlineSubjectInputProps {
    /** Initial value: the existing subject for edits, empty for new cells and untitled events. */
    initialValue: string;
    /** Accessible label for the input. Defaults to the localized Add Title label. */
    ariaLabel?: string;
    /** Class name appended to the input (e.g. to position inside cells). */
    className?: string;
}

/**
 * Shared inline-edit input. Used by cells, appointments, Agenda items and the More popup.
 * Commits only on Enter, Tab or blur. Escape cancels.
 *
 * @param {InlineSubjectInputProps} props - Input props.
 * @returns {HTMLElement} The rendered input element.
 * @private
 */
export const InlineSubjectInput: FC<InlineSubjectInputProps> = (
    { initialValue, ariaLabel, className }: InlineSubjectInputProps
) => {
    const inputRef: React.RefObject<HTMLInputElement> = useRef<HTMLInputElement>(null);
    const committedRef: React.MutableRefObject<boolean> = useRef<boolean>(false);
    const unmountedRef: React.MutableRefObject<boolean> = useRef<boolean>(false);
    const restoreTargetRef: React.MutableRefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
    const restoreFocusRef: React.MutableRefObject<boolean> = useRef<boolean>(false);
    const { setDraft, getActive, getDraft } = useSchedulerInlineEditActions();
    const { commit, cancel } = useSchedulerInlineEditController();
    const { locale } = useProviderContext();
    const { getString } = useSchedulerLocalization(locale || 'en-US');
    const addTitleLabel: string = getString('addTitle');

    // The editor is uncontrolled, so its value has to be seeded once, at mount. Virtualization can
    // unmount the editor and mount it again for the same session; the session draft is then the
    // source of truth, because it holds the text the user typed before the editor was unmounted.
    const seededRef: React.MutableRefObject<boolean> = useRef<boolean>(false);
    const seededValueRef: React.MutableRefObject<string> = useRef<string>(initialValue);
    if (!seededRef.current) {
        seededRef.current = true;
        const draft: string | null = getDraft();
        seededValueRef.current = draft === null ? initialValue : draft;
    }
    const seededValue: string = seededValueRef.current;

    const commitIfPending: (value: string, reason: InlineCommitReason) => void =
        useCallback((value: string, reason: InlineCommitReason): void => {
            if (committedRef.current) { return; }
            committedRef.current = true;
            commit(value, reason);
        }, [commit]);

    const handleDoubleClick: () => void = useCallback((): void => {
        if (committedRef.current) { return; }
        committedRef.current = true;
        cancel();
    }, [cancel]);

    useEffect((): (() => void) | void => {
        const input: HTMLInputElement | null = inputRef.current;
        if (!input) { return; }
        const active: HTMLElement | null = document.activeElement as HTMLElement | null;
        restoreTargetRef.current = getActive()?.kind === 'event'
            ? input.closest<HTMLElement>(`.${CSS_CLASSES.APPOINTMENT}`)
            : (active && active !== document.body && active !== input ? active : null);
        input.focus();
        const length: number = input.value.length;
        if (input.type === 'text') {
            input.setSelectionRange(length, length);
        }
        return (): void => {
            const target: HTMLElement | null = restoreTargetRef.current;
            if (restoreFocusRef.current && target?.isConnected) { target.focus(); }
        };
    }, [getActive]);

    // Virtualization can unmount the editor while the session is still active. The session and its
    // draft must survive that, so the unmount neither commits nor cancels. The cleanup runs in the
    // layout phase, before the DOM node is removed, so the flag is already set when the removal
    // makes the browser fire the final blur.
    useLayoutEffect((): (() => void) => {
        unmountedRef.current = false;
        return (): void => { unmountedRef.current = true; };
    }, []);

    const handleKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void = useCallback((e: KeyboardEvent<HTMLInputElement>): void => {
        const native: globalThis.KeyboardEvent = e.nativeEvent;
        if ((e.key === 'Enter' || e.key === 'Escape') && (native.isComposing || native.keyCode === 229)) {
            e.stopPropagation();
            return;
        }
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Delete' || e.key === 'Backspace' ||
            e.key === 'Escape' || e.key.startsWith('Arrow')) {
            e.stopPropagation();
            if (e.key !== 'Escape') {
                e.nativeEvent.stopImmediatePropagation?.();
            }
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            restoreFocusRef.current = !committedRef.current;
            commitIfPending(inputRef.current?.value ?? '', 'explicit');
        } else if (e.key === 'Tab') {
            commitIfPending(inputRef.current?.value ?? '', 'explicit');
        } else if (e.key === 'Escape') {
            e.preventDefault();
            if (!committedRef.current) {
                restoreFocusRef.current = true;
                committedRef.current = true;
                cancel();
            }
        }
    }, [commitIfPending, cancel]);

    const handleBlur: (e: FocusEvent<HTMLInputElement>) => void = useCallback((e: FocusEvent<HTMLInputElement>): void => {
        // A blur that arrives after the editor was unmounted (virtualization dropped the cell)
        // must not commit: the session is preserved and the restored editor owns the commit.
        if (unmountedRef.current) { return; }
        commitIfPending(e.currentTarget.value, 'blur');
    }, [commitIfPending]);

    const handleMouseDown: (e: MouseEvent<HTMLInputElement>) => void = useCallback((e: MouseEvent<HTMLInputElement>): void => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation?.();
    }, []);

    const handleClick: (e: MouseEvent<HTMLInputElement>) => void = useCallback((e: MouseEvent<HTMLInputElement>): void => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation?.();
    }, []);

    const handleChange: (e: ChangeEvent<HTMLInputElement>) => void = useCallback((e: ChangeEvent<HTMLInputElement>): void => {
        setDraft(e.target.value);
    }, [setDraft]);

    const mergedClassName: string = [CSS_CLASSES.INLINE_SUBJECT, className].filter(Boolean).join(' ');

    return (
        <input
            ref={inputRef}
            type='text'
            defaultValue={seededValue}
            placeholder={addTitleLabel}
            className={mergedClassName}
            aria-label={ariaLabel || addTitleLabel}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            onClick={handleClick}
            onDoubleClick={handleDoubleClick}
            onMouseDown={handleMouseDown}
            onPointerDown={handleMouseDown}
            onChange={handleChange}
        />
    );
};

InlineSubjectInput.displayName = 'InlineSubjectInput';
export default InlineSubjectInput;
