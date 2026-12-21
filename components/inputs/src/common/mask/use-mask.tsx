import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, ChangeEventHandler, ClipboardEvent, ClipboardEventHandler, CompositionEvent, CompositionEventHandler,
    FocusEvent, FocusEventHandler, KeyboardEvent, KeyboardEventHandler, MouseEvent, MouseEventHandler,
    RefObject } from 'react';
import { IL10n, L10n } from '@syncfusion/react-base';
import { MaskToken, MaskEditResult, MaskDeletionKind, UseMaskOptions, UseMaskResult } from './types';
import { DEFAULT_PROMPT_CHAR } from './constants';
import { parseMask } from './tokenizer';
import { applyInput, applyDeletion, applyPaste, buildEmptyTemplate, completed as isCompleted, formatFromRaw, stripToRaw } from './engine';
import { endPosition, firstEmptyPosition, nextEditablePosition, prevEditablePosition, snapToNearestEditable } from './caret';

interface MaskSnapshot {
    current: string;
    tokens: MaskToken[];
    promptChar: string;
    template: string;
    active: boolean;
    readOnly: boolean;
    disabled: boolean;
    isControlled: boolean;
    onChange?: UseMaskOptions['onChange'];
}

interface TextRange {
    start: number;
    end: number;
}

export const useMask: (options: UseMaskOptions) => UseMaskResult = (options: UseMaskOptions): UseMaskResult => {
    const { mask, value, defaultValue, customCharacters, autoClear = false, disabled = false, readOnly = false,
        required = false, locale, onChange } = options;
    const active: boolean = typeof mask === 'string' && mask.length > 0;
    const promptChar: string = options.promptChar && Array.from(options.promptChar).length === 1 ? options.promptChar : DEFAULT_PROMPT_CHAR;
    const tokens: MaskToken[] = useMemo(() => active ? parseMask(mask as string, customCharacters) : [], [mask, customCharacters, active]);
    const template: string = useMemo(() => buildEmptyTemplate(tokens, promptChar), [tokens, promptChar]);
    const normalize: (text?: string) => string = (text?: string): string => {
        if (text === undefined || text === '') { return template; }
        return text.length === template.length ? text : formatFromRaw(text, tokens, promptChar);
    };
    const isControlled: boolean = value !== undefined;
    const [state, setState] = useState<string>(() => normalize(defaultValue));
    const [touched, setTouched] = useState<boolean>(false);
    const [, setRevision] = useState<number>(0);
    const inputRef: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement | null>(null);
    const current: string = !active ? (isControlled ? (value as string) : (defaultValue ?? '')) : (isControlled ? normalize(value) : state);
    const raw: string = active ? stripToRaw(current, tokens, promptChar) : current;
    const isComplete: boolean = active ? isCompleted(current, tokens, promptChar) : true;
    const hasValue: boolean = active ? current !== template : current !== '';

    const snapshotRef: RefObject<MaskSnapshot> = useRef<MaskSnapshot>({
        current, tokens, promptChar, template, active, readOnly, disabled, isControlled, onChange
    });
    snapshotRef.current = { current, tokens, promptChar, template, active, readOnly, disabled, isControlled, onChange };

    const pendingCaret: RefObject<number | null> = useRef<number | null>(null);
    const composing: RefObject<TextRange | null> = useRef<TextRange | null>(null);
    const mouseDown: RefObject<boolean> = useRef<boolean>(false);
    const previousTokens: RefObject<MaskToken[] | null> = useRef<MaskToken[] | null>(null);

    const canMutate: () => boolean = useCallback((): boolean => {
        const { active: isActive, readOnly: isReadOnly, disabled: isDisabled } = snapshotRef.current;
        return isActive && !isReadOnly && !isDisabled;
    }, []);

    const setCaret: (position: number) => void = useCallback((position: number): void => {
        const input: HTMLInputElement | null = inputRef.current;
        if (input && document.activeElement === input) {
            input.setSelectionRange(position, position);
        }
    }, []);

    const getSelection: () => TextRange = useCallback((): TextRange => {
        const input: HTMLInputElement | null = inputRef.current;
        const start: number = input?.selectionStart ?? 0;
        return { start, end: input?.selectionEnd ?? start };
    }, []);

    const commit: (next: string, caret: number, event?: ChangeEvent<HTMLInputElement>) => void =
    useCallback((next: string, caret: number, event?: ChangeEvent<HTMLInputElement>): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        pendingCaret.current = caret;
        if (next === snapshot.current) {
            setCaret(caret);
            return;
        }
        if (!snapshot.isControlled) { setState(next); }
        if (snapshot.onChange) {
            snapshot.onChange({
                event, value: next, unmaskedValue: stripToRaw(next, snapshot.tokens, snapshot.promptChar),
                completed: isCompleted(next, snapshot.tokens, snapshot.promptChar)
            });
        }
    }, [setCaret]);

    const insert: (text: string, range: TextRange) => void = useCallback((text: string, range: TextRange): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        const result: MaskEditResult = Array.from(text).length === 1
            ? (applyInput(snapshot.current, snapshot.tokens, snapshot.promptChar, range.start, range.end, text)
                ?? { value: snapshot.current, caret: range.start })
            : applyPaste(snapshot.current, snapshot.tokens, snapshot.promptChar, range.start, range.end, text);
        commit(result.value, result.caret);
    }, [commit]);

    const remove: (kind: MaskDeletionKind) => void = useCallback((kind: MaskDeletionKind): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        const { start, end } = getSelection();
        const result: MaskEditResult | null = applyDeletion(snapshot.current, snapshot.tokens, snapshot.promptChar, start, end, kind);
        if (result) { commit(result.value, result.caret); }
    }, [commit, getSelection]);

    const clear: () => void = useCallback((): void => {
        if (!canMutate()) { return; }
        commit(snapshotRef.current.template, nextEditablePosition(snapshotRef.current.tokens, 0));
    }, [canMutate, commit]);

    useLayoutEffect(() => {
        if (pendingCaret.current !== null) {
            setCaret(pendingCaret.current);
            pendingCaret.current = null;
        }
    });

    useEffect(() => {
        if (!active) { previousTokens.current = null; return; }
        const previous: MaskToken[] | null = previousTokens.current;
        previousTokens.current = tokens;
        if (!previous || previous === tokens) { return; }
        const snapshot: MaskSnapshot = snapshotRef.current;
        const next: string = formatFromRaw(stripToRaw(snapshot.current, previous, snapshot.promptChar), tokens, snapshot.promptChar);
        if (next === snapshot.current) { return; }
        if (!snapshot.isControlled) { setState(next); }
        if (snapshot.onChange) {
            snapshot.onChange({
                event: undefined, value: next, unmaskedValue: stripToRaw(next, tokens, snapshot.promptChar),
                completed: isCompleted(next, tokens, snapshot.promptChar)
            });
        }
    }, [tokens, active]);

    useEffect(() => {
        const input: HTMLInputElement | null = inputRef.current;
        if (!input || !active) { return; }
        if (required && (!isComplete || !hasValue)) {
            const l10n: IL10n = L10n('textbox', { maskIncomplete: 'Please fill in all required positions.' }, locale);
            input.setCustomValidity(l10n.getConstant('maskIncomplete'));
        } else {
            input.setCustomValidity('');
        }
    }, [required, isComplete, hasValue, active, locale]);

    const onKeyDown: KeyboardEventHandler<HTMLInputElement> = useCallback((event: KeyboardEvent<HTMLInputElement>): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        if (!snapshot.active || snapshot.disabled || composing.current || event.nativeEvent.isComposing) { return; }
        const key: string = event.key;
        const hasModifier: boolean = event.ctrlKey || event.metaKey;
        const input: HTMLInputElement = event.currentTarget;
        const lowerKey: string = key.toLowerCase();
        if (hasModifier && (lowerKey === 'z' || lowerKey === 'y')) {
            event.preventDefault();
            return;
        }
        if (key === 'Backspace' || key === 'Delete') {
            event.preventDefault();
            if (snapshot.readOnly) { return; }
            remove(key === 'Backspace' ? (hasModifier ? 'wordBackspace' : 'backspace') : (hasModifier ? 'wordDelete' : 'delete'));
            return;
        }
        if (!hasModifier && !event.altKey && Array.from(key).length === 1) {
            event.preventDefault();
            if (!snapshot.readOnly) { insert(key, getSelection()); }
            return;
        }
        if (event.shiftKey || hasModifier || event.altKey) { return; }
        const start: number = input.selectionStart ?? 0;
        const collapsed: boolean = start === input.selectionEnd;
        let target: number | null = null;
        if (key === 'Home') {
            target = nextEditablePosition(snapshot.tokens, 0);
        } else if (key === 'End') {
            target = endPosition(snapshot.tokens, snapshot.current, snapshot.promptChar);
        } else if (key === 'ArrowLeft' && collapsed && start > 0) {
            if (snapshot.tokens[start - 1].type === 'slot') {
                target = start - 1;
            } else {
                const previousSlot: number = prevEditablePosition(snapshot.tokens, start);
                target = previousSlot < 0 ? start : previousSlot + 1;
            }
        } else if (key === 'ArrowRight' && collapsed && start < snapshot.tokens.length) {
            target = snapshot.tokens[start as number].type === 'slot' ? start + 1 : nextEditablePosition(snapshot.tokens, start);
        }
        if (target !== null) {
            event.preventDefault();
            input.setSelectionRange(target, target);
        }
    }, [commit, insert, remove]);

    const onChangeHandler: ChangeEventHandler<HTMLInputElement> = useCallback((event: ChangeEvent<HTMLInputElement>): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        if (!snapshot.active || snapshot.disabled || composing.current) { return; }
        const text: string = event.target.value;
        if (text === snapshot.current || snapshot.readOnly) { return; }
        const previous: string = snapshot.current;
        let prefix: number = 0;
        while (prefix < previous.length && prefix < text.length && previous[prefix as number] === text[prefix as number]) { prefix++; }
        let suffix: number = 0;
        while (suffix < previous.length - prefix && suffix < text.length - prefix
            && previous[previous.length - 1 - suffix] === text[text.length - 1 - suffix]) { suffix++; }
        const inserted: string = text.slice(prefix, text.length - suffix);
        const removedEnd: number = previous.length - suffix;
        const result: MaskEditResult | null = inserted === ''
            ? applyDeletion(previous, snapshot.tokens, snapshot.promptChar, prefix, removedEnd, 'delete')
            : applyPaste(previous, snapshot.tokens, snapshot.promptChar, prefix, removedEnd, inserted);
        if (result && result.value !== previous) {
            commit(result.value, result.caret, event);
        } else {
            pendingCaret.current = prefix;
            setRevision((revision: number) => revision + 1);
        }
    }, [commit]);

    const onPaste: ClipboardEventHandler<HTMLInputElement> = useCallback((event: ClipboardEvent<HTMLInputElement>): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        if (!snapshot.active || snapshot.disabled) { return; }
        event.preventDefault();
        if (snapshot.readOnly) { return; }
        insert(event.clipboardData.getData('text'), getSelection());
    }, [insert, getSelection]);

    const onMouseDown: MouseEventHandler<HTMLInputElement> = useCallback((event: MouseEvent<HTMLInputElement>): void => {
        mouseDown.current = true;
        const snapshot: MaskSnapshot = snapshotRef.current;
        const input: HTMLInputElement = event.currentTarget;
        if (!snapshot.active || snapshot.disabled || event.button !== 0 || document.activeElement === input
            || snapshot.current !== snapshot.template) { return; }
        event.preventDefault();
        input.focus();
        const position: number = firstEmptyPosition(snapshot.tokens, snapshot.current, snapshot.promptChar);
        input.setSelectionRange(position, position);
    }, []);

    const onMouseUp: MouseEventHandler<HTMLInputElement> = useCallback((event: MouseEvent<HTMLInputElement>): void => {
        mouseDown.current = false;
        const snapshot: MaskSnapshot = snapshotRef.current;
        const input: HTMLInputElement = event.currentTarget;
        if (!snapshot.active || input.selectionStart !== input.selectionEnd) { return; }
        let position: number = snapToNearestEditable(snapshot.tokens, input.selectionStart ?? 0);
        if (position >= snapshot.tokens.length || snapshot.current[position as number] === snapshot.promptChar) {
            position = Math.min(position, firstEmptyPosition(snapshot.tokens, snapshot.current, snapshot.promptChar));
        }
        input.setSelectionRange(position, position);
    }, []);

    const onCompositionStart: CompositionEventHandler<HTMLInputElement> = useCallback((): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        if (!snapshot.active || snapshot.disabled) { return; }
        composing.current = getSelection();
    }, [getSelection]);

    const onCompositionEnd: CompositionEventHandler<HTMLInputElement> = useCallback((event: CompositionEvent<HTMLInputElement>): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        const range: TextRange | null = composing.current;
        composing.current = null;
        if (!snapshot.active || snapshot.disabled || !range || snapshot.readOnly) { return; }
        const result: MaskEditResult = applyPaste(
            snapshot.current, snapshot.tokens, snapshot.promptChar, range.start, range.end, event.data
        );
        if (result.value === snapshot.current) {
            setRevision((revision: number) => revision + 1);
        }
        commit(result.value, result.caret);
    }, [commit]);

    const onFocus: FocusEventHandler<HTMLInputElement> = useCallback((event: FocusEvent<HTMLInputElement>): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        if (!snapshot.active || mouseDown.current) { return; }
        const position: number = firstEmptyPosition(snapshot.tokens, snapshot.current, snapshot.promptChar);
        event.currentTarget.setSelectionRange(position, position);
    }, []);

    const onBlur: FocusEventHandler<HTMLInputElement> = useCallback((): void => {
        const snapshot: MaskSnapshot = snapshotRef.current;
        if (!snapshot.active) { return; }
        setTouched(true);
        const isFilled: boolean = isCompleted(snapshot.current, snapshot.tokens, snapshot.promptChar);
        const incomplete: boolean = !isFilled && snapshot.current !== snapshot.template;
        if (autoClear && !snapshot.readOnly && !snapshot.disabled && incomplete) {
            commit(snapshot.template, 0);
        }
    }, [autoClear, commit]);

    const getInputProps: UseMaskResult['getInputProps'] = (): ReturnType<UseMaskResult['getInputProps']> => ({
        value: current,
        onChange: onChangeHandler,
        onKeyDown,
        onPaste,
        onMouseDown,
        onMouseUp,
        onCompositionStart,
        onCompositionEnd,
        onFocus,
        onBlur
    });

    return { getInputProps, maskedValue: current, hasValue, unmaskedValue: raw, completed: isComplete, touched, clear, inputRef };
};
