import { useCallback, useEffect, useMemo, useRef, useId, type PointerEvent, type RefObject, type SyntheticEvent } from 'react';
import type { ColorPickerEventArgs, OpenChangeReason } from './types';
import type { Hsva } from './color-core';
import type { ColorChangeSource, UseColorPickerOptions, ColorPickerState, ColorPickerApi, ResolvedPresetGroup } from './internal-types';
import { ColorPickerMode, ColorInputFormat } from './types';
import { useColorPickerState, hsvaFromInput } from './hooks/use-color-picker-state';
import { useColorPickerLocale } from './hooks/use-color-picker-locale';
import type { ColorPickerLocalized } from './hooks/use-color-picker-locale';
import { rgbaToHex, hsvaToRgba, parse, rgbaToHsva, type Rgba } from './color-core';
import { buildInitial } from './state/build-initial';
import { normalisePropValue } from './utils/use-color-picker-internal';
import { useColorPickerPropGetters } from './getters';
import { resolveColumns, resolvePresetGroups, resolveRecentLimit } from './utils/palette';

const buildEventArgs: (input: ColorPickerEventArgs) => ColorPickerEventArgs =
    (input: ColorPickerEventArgs): ColorPickerEventArgs => ({
        name: input.name,
        value: input.value,
        previousValue: input.previousValue,
        currentValue: input.currentValue,
        opacity: input.opacity,
        interacted: input.interacted,
        event: input.event
    });

/**
 * Headless Color Picker hook.
 *
 * Owns state and behaviour. Consumers compose their own markup from the
 * returned prop getters. The hook backs the unstyled and the styled
 * compositions internally too.
 *
 * @param {UseColorPickerOptions} [options] - Hook options
 * @returns {ColorPickerApi} Color picker API with state and prop getters
 */
export const useColorPicker: (options?: UseColorPickerOptions) => ColorPickerApi = (
    options?: UseColorPickerOptions
): ColorPickerApi => {
    const publicOptions: UseColorPickerOptions = options ?? {};
    const {
        value,
        defaultValue,
        onChange,
        onOpenChange,
        disabled,
        mode,
        inputFormat,
        open,
        inline = false,
        presets,
        columns,
        recentColorsLimit
    } = publicOptions;

    const l10n: ColorPickerLocalized = useColorPickerLocale();

    const isControlled: boolean = value !== undefined;
    const isOpenControlled: boolean = open !== undefined;

    const initialState: ColorPickerState = useMemo(
        () => buildInitial({
            value,
            defaultValue,
            mode
        }),
        []
    );
    const [state, baseDispatch] = useColorPickerState({
        value,
        defaultValue,
        inputFormat,
        mode
    });

    const lastEmittedRef: RefObject<string> = useRef<string>(initialState.lastEmitted);
    const suppressControlledEchoRef: RefObject<string | null> = useRef<string | null>(null);

    const areaFrameRef: RefObject<number | null> = useRef<number | null>(null);
    const areaRectRef: RefObject<DOMRect | null> = useRef<DOMRect | null>(null);
    const areaPointRef: RefObject<{ x: number; y: number; } | null> = useRef<{ x: number; y: number } | null>(null);
    const areaEventRef: RefObject<PointerEvent<HTMLDivElement> | null> = useRef<PointerEvent<HTMLDivElement> | null>(null);

    useEffect(() => {
        return (): void => {
            if (areaFrameRef.current !== null) {
                cancelAnimationFrame(areaFrameRef.current);
            }
        };
    }, []);

    const effectiveOpen: boolean = inline ? true : (isOpenControlled ? Boolean(open) : state.open);

    const resolvedColumns: number = useMemo((): number => resolveColumns(columns), [columns]);
    const recentLimit: number = useMemo((): number => resolveRecentLimit(recentColorsLimit), [recentColorsLimit]);
    const presetGroups: ResolvedPresetGroup[] = useMemo(
        (): ResolvedPresetGroup[] => resolvePresetGroups(presets, resolvedColumns),
        [presets, resolvedColumns]
    );

    const shouldCommitFromSource: (source: ColorChangeSource) => boolean = useCallback(
        (source: ColorChangeSource): boolean => {
            if (source === 'previous') {
                return false;
            }
            if (source === 'api' || source === 'external') {
                return true;
            }
            return inline || !state.hasApplyButton;
        },
        [inline, state.hasApplyButton]
    );

    const recentLimitFor: (source: ColorChangeSource) => number | undefined = useCallback(
        (source: ColorChangeSource): number | undefined => {
            const isPaletteSelection: boolean = source === 'preset' || source === 'recent' || source === 'palette' ||
                source === 'previous' || source === 'nocolor';
            const isImmediatePickerEdit: boolean = source === 'picker' || source === 'hue' || source === 'opacity' ||
                source === 'hex' || source === 'channel';
            return isPaletteSelection || (isImmediatePickerEdit && (inline || !state.hasApplyButton))
                ? recentLimit
                : undefined;
        },
        [inline, recentLimit, state.hasApplyButton]
    );

    const emitCommitted: (newHex: string, rgba: Rgba, interacted: boolean, event?: SyntheticEvent) => void = useCallback(
        (newHex: string, rgba: Rgba, interacted: boolean, event?: SyntheticEvent): void => {
            const previousValue: string = lastEmittedRef.current;
            if (newHex === previousValue) {
                return;
            }
            lastEmittedRef.current = newHex;
            baseDispatch({ type: 'SET_LAST_EMITTED', value: newHex });
            if (onChange) {
                onChange(buildEventArgs({
                    value: newHex,
                    previousValue,
                    currentValue: { hex: newHex, rgba },
                    opacity: rgba.a,
                    interacted,
                    event
                }));
            }
        },
        [baseDispatch, onChange]
    );

    const applyHsva: (
        next: Hsva,
        source: ColorChangeSource,
        event?: SyntheticEvent
    ) => void = useCallback(
        (next: Hsva, source: ColorChangeSource, event?: SyntheticEvent): void => {
            const newHex: string = rgbaToHex(hsvaToRgba(next));
            const shouldCommit: boolean = shouldCommitFromSource(source);
            baseDispatch({ type: 'SET_HSVA', hsva: next, source });
            if (!shouldCommit) {
                return;
            }
            const isPointerInProgress: boolean = event?.type === 'pointerdown' || event?.type === 'pointermove';
            const isHexTyping: boolean = source === 'hex' && event?.type === 'change';
            baseDispatch({
                type: 'COMMIT_PENDING',
                recentLimit: isPointerInProgress || isHexTyping ? undefined : recentLimitFor(source)
            });
            emitCommitted(newHex, hsvaToRgba(next), source !== 'api' && source !== 'external' && source !== 'format', event);
        },
        [baseDispatch, emitCommitted, recentLimitFor, shouldCommitFromSource]
    );

    const setNoColor: (source?: ColorChangeSource, event?: SyntheticEvent) => void = useCallback(
        (source: ColorChangeSource = 'nocolor', event?: SyntheticEvent): void => {
            baseDispatch({ type: 'SET_NO_COLOR' });
            if (!shouldCommitFromSource(source)) {
                return;
            }
            baseDispatch({ type: 'COMMIT_PENDING', recentLimit: recentLimitFor(source) });
            emitCommitted('', { r: 0, g: 0, b: 0, a: 0 }, source !== 'api' && source !== 'external', event);
        },
        [baseDispatch, emitCommitted, recentLimitFor, shouldCommitFromSource]
    );

    const setOpen: (next: boolean, reason?: string, _event?: SyntheticEvent) => void = useCallback(
        (next: boolean, reason: string = 'api', event?: SyntheticEvent): void => {
            if (disabled || inline) {
                return;
            }
            if (next === effectiveOpen) {
                return;
            }
            if (!isOpenControlled) {
                baseDispatch({ type: 'SET_OPEN', open: next });
            }
            if (onOpenChange) {
                onOpenChange({ open: next, reason: reason as OpenChangeReason, event });
            }
        },
        [
            baseDispatch,
            effectiveOpen,
            inline,
            isOpenControlled,
            onOpenChange,
            disabled
        ]
    );

    const setInputFormat: (format: ColorInputFormat) => void = useCallback(
        (format: ColorInputFormat) => {
            baseDispatch({ type: 'SET_INPUT_FORMAT', format });
        },
        [baseDispatch]
    );

    const lastInputFormatPropRef: RefObject<ColorInputFormat | undefined> = useRef<ColorInputFormat | undefined>(inputFormat);
    useEffect(() => {
        if (lastInputFormatPropRef.current === inputFormat) {
            return;
        }
        lastInputFormatPropRef.current = inputFormat;
        if (inputFormat !== undefined && inputFormat !== state.inputFormat) {
            baseDispatch({ type: 'SET_INPUT_FORMAT', format: inputFormat });
        }
    }, [baseDispatch, inputFormat, state.inputFormat]);

    const resolvedMode: ColorPickerMode = state.mode;
    const setMode: (next: ColorPickerMode) => void = useCallback(
        (next: ColorPickerMode) => {
            baseDispatch({ type: 'SET_MODE', mode: next });
        },
        [baseDispatch]
    );

    const lastModePropRef: RefObject<ColorPickerMode | undefined> = useRef<ColorPickerMode | undefined>(mode);
    useEffect(() => {
        if (lastModePropRef.current === mode) {
            return;
        }
        lastModePropRef.current = mode;
        if (mode !== undefined && mode !== state.mode) {
            baseDispatch({ type: 'SET_MODE', mode });
        }
    }, [baseDispatch, mode, state.mode]);

    const setColor: (next: Hsva | Rgba | string | null, source?: ColorChangeSource, event?: SyntheticEvent) => void = useCallback(
        (next: Hsva | Rgba | string | null, source: ColorChangeSource = 'api', event?: SyntheticEvent) => {
            const nextHsva: Hsva | null = hsvaFromInput(next);
            if (nextHsva === null) {
                return;
            }
            applyHsva(nextHsva, source, event);
        },
        [applyHsva]
    );

    const apply: (event?: SyntheticEvent) => void = useCallback(
        (event?: SyntheticEvent) => {
            if (disabled) {
                return;
            }
            baseDispatch({ type: 'APPLY', recentLimit: recentLimit });
            const pending: Hsva = state.pending;
            const newHex: string = state.pendingNoColor ? '' : rgbaToHex(hsvaToRgba(pending));
            emitCommitted(newHex, state.pendingNoColor ? { r: 0, g: 0, b: 0, a: 0 } : hsvaToRgba(pending), true, event);
            setOpen(false, 'api', event);
        },
        [baseDispatch, disabled, emitCommitted, recentLimit, setOpen, state.pending, state.pendingNoColor]
    );

    const cancel: (event?: SyntheticEvent, reason?: string) => void = useCallback(
        (event?: SyntheticEvent, reason: string = 'api'): void => {
            if (disabled) {
                return;
            }
            const committedValue: string = state.committed;
            lastEmittedRef.current = committedValue;
            if (isControlled && value !== undefined) {
                suppressControlledEchoRef.current = normalisePropValue(value);
            }
            baseDispatch({ type: 'CANCEL' });
            baseDispatch({ type: 'SET_LAST_EMITTED', value: committedValue });
            setOpen(false, reason, event);
        },
        [baseDispatch, disabled, isControlled, setOpen, state.committed, value]
    );

    const setHasApplyButton: (present: boolean) => void = useCallback((present: boolean): void => {
        baseDispatch({ type: 'SET_HAS_APPLY_BUTTON', present });
    }, [baseDispatch]);

    useEffect(() => {
        if (!isControlled || value === undefined) {
            return;
        }
        const normalised: string = normalisePropValue(value);
        if (suppressControlledEchoRef.current === normalised) {
            suppressControlledEchoRef.current = null;
            return;
        }
        if (normalised === '' && state.committed !== '' && lastEmittedRef.current !== '') {
            baseDispatch({ type: 'SET_NO_COLOR' });
            baseDispatch({ type: 'COMMIT_PENDING' });
            lastEmittedRef.current = '';
            return;
        }
        if (normalised !== '') {
            const rgba: Rgba | null = parse(normalised);
            const canonical: string | null = rgba === null ? null : rgbaToHex(rgba);
            if (rgba !== null && canonical !== state.committed && canonical !== lastEmittedRef.current) {
                baseDispatch({ type: 'SET_HSVA', hsva: rgbaToHsva(rgba), source: 'external' });
                baseDispatch({ type: 'COMMIT_PENDING' });
                lastEmittedRef.current = canonical as string;
            }
        }
    }, [baseDispatch, isControlled, state.committed, value]);

    const rootId: string = useId();

    const draft: string = state.pendingNoColor ? '' : rgbaToHex(hsvaToRgba(state.pending));

    const propGetters: ReturnType<typeof useColorPickerPropGetters> = useColorPickerPropGetters({
        l10n,
        state,
        effectiveOpen,
        options: publicOptions,
        resolvedMode,
        inline,
        applyHsva,
        setNoColor,
        setMode,
        setOpen,
        setInputFormat,
        apply,
        cancel,
        areaFrameRef,
        areaRectRef,
        areaPointRef,
        areaEventRef,
        rootId
    });

    return useMemo((): ColorPickerApi => ({
        value: state.committed,
        draft,
        hsva: state.pending,
        noColor: state.pendingNoColor,
        inline,
        recent: state.recent.slice(0, recentLimit),
        presetGroups,
        columns: resolvedColumns,
        open: effectiveOpen,
        mode: resolvedMode,
        inputFormat: state.inputFormat,
        setOpen,
        setColor,
        setNoColor,
        apply,
        cancel,
        setMode,
        setInputFormat,
        setHasApplyButton,
        getRootProps: propGetters.getRootProps,
        getTriggerProps: propGetters.getTriggerProps,
        getCaretProps: propGetters.getCaretProps,
        getTriggerSwatchProps: propGetters.getTriggerSwatchProps,
        getPanelProps: propGetters.getPanelProps,
        getPickerViewProps: propGetters.getPickerViewProps,
        getPaletteViewProps: propGetters.getPaletteViewProps,
        getFooterControlsProps: propGetters.getFooterControlsProps,
        getModeSwitcherProps: propGetters.getModeSwitcherProps,
        getNoColorButtonProps: propGetters.getNoColorButtonProps,
        getSwatchGroupProps: propGetters.getSwatchGroupProps,
        getSwatchProps: propGetters.getSwatchProps,
        getAreaProps: propGetters.getAreaProps,
        getAreaThumbProps: propGetters.getAreaThumbProps,
        getAreaTooltipProps: propGetters.getAreaTooltipProps,
        getHueSliderTrackProps: propGetters.getHueSliderTrackProps,
        getAlphaSliderTrackProps: propGetters.getAlphaSliderTrackProps,
        getSliderThumbProps: propGetters.getSliderThumbProps,
        getPreviewProps: propGetters.getPreviewProps,
        getPreviewPreviousProps: propGetters.getPreviewPreviousProps,
        getPreviewCurrentProps: propGetters.getPreviewCurrentProps,
        getFormatSelectProps: propGetters.getFormatSelectProps,
        getChannelInputProps: propGetters.getChannelInputProps,
        getFooterProps: propGetters.getFooterProps,
        getApplyButtonProps: propGetters.getApplyButtonProps,
        getCancelButtonProps: propGetters.getCancelButtonProps
    }), [
        apply, cancel, effectiveOpen, propGetters, resolvedMode,
        setColor, setNoColor, setInputFormat, setMode, setOpen, setHasApplyButton,
        state.committed, state.inputFormat, state.pending, state.pendingNoColor, state.recent,
        draft, inline, recentLimit, presetGroups, resolvedColumns
    ]);
};
