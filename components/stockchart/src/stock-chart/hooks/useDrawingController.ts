/**
 * Drawing state of the Stock Chart: the drawing collection (controlled or internal), selection, palette state, undo /
 * redo history (one entry per committed change), templates, persistence per symbol / interval and JSON import / export.
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
    createHistory, normalizeDrawings, parseDrawings, pushHistory, redoHistory, serializeDrawings, undoHistory, type StockChartDrawing,
    type StockChartDrawingAction, type DrawingColors, type StockChartDrawingEvent, type StockChartDrawingTemplate,
    type DrawingToolType, type History, type StockChartDrawingChangeEventName, type StockChartDrawingHistoryAction,
    type MagnetMode, type ParsedDrawings
} from '../../drawing-tool';
import { ROOT_DEFAULTS } from '../base/default-properties';
import type { StockChartDrawingPersistence, StockChartProps } from '../base/interfaces';
import { useSyncOnChange } from './state';
import type { DrawingSettings } from './useStockChartConfig';

/** Style changes of the same drawings closer together than this (ms) are one undo step (colour picker drags). */
const STYLE_MERGE_MS: number = 1000;

/**
 * Drawing state and actions.
 *
 * @private
 */
export interface DrawingController {
    drawings: StockChartDrawing[];
    selectedIds: string[];
    activeTool: DrawingToolType;
    magnet: MagnetMode;
    stayInDrawingMode: boolean;
    managerOpen: boolean;
    templates: StockChartDrawingTemplate[];
    canUndo: boolean;
    canRedo: boolean;
    setActiveTool: (tool: DrawingToolType) => void;
    setMagnet: (mode: MagnetMode) => void;
    setStayInDrawingMode: (value: boolean) => void;
    setManagerOpen: (open: boolean) => void;
    setTemplates: (templates: StockChartDrawingTemplate[]) => void;
    undo: () => void;
    redo: () => void;
    /** Proposes a whole-collection change (raises `drawingChange` or `drawingRemove`). */
    propose: (
        name: StockChartDrawingChangeEventName, action: StockChartDrawingAction, next: StockChartDrawing[], affected: StockChartDrawing[]
    ) => boolean;
    handleEvent: (args: StockChartDrawingEvent) => void;
    exportJson: () => string;
    importJson: (json: string) => number;
}

/**
 * Storage key of the persisted drawings.
 *
 * @param {StockChartDrawingPersistence | undefined} persistence - Persistence settings.
 * @param {string} symbol - Symbol.
 * @param {string} interval - Interval.
 * @returns {string | null} The key, or `null` when persistence is disabled.
 * @private
 */
export function persistenceKey(persistence: StockChartDrawingPersistence | undefined, symbol: string, interval: string): string | null {
    if (!persistence || !persistence.enabled) {
        return null;
    }
    const base: string = persistence.storageKey || 'sf-stockchart-drawings';
    const scope: string = persistence.scope ?? 'SymbolInterval';
    return scope === 'Global' ? base : scope === 'Symbol' ? base + ':' + symbol : base + ':' + symbol + ':' + interval;
}

/**
 * Storage used for persistence.
 *
 * @param {StockChartDrawingPersistence | undefined} persistence - Persistence settings.
 * @returns {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null} The storage.
 */
function storageOf(persistence: StockChartDrawingPersistence | undefined): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
    if (persistence && persistence.storage !== undefined) {
        return persistence.storage;
    }
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

/**
 * Loads and saves the drawings of the current symbol / interval.
 *
 * @param {*} key - Storage key.
 * @param {*} persistence - Persistence settings.
 * @param {*} drawings - Drawings.
 * @param {*} templates - Templates.
 * @param {*} restore - Applies loaded drawings.
 * @returns {void} No value is returned.
 */
function usePersistence(key: string | null, persistence: StockChartDrawingPersistence | undefined, drawings: StockChartDrawing[],
                        templates: StockChartDrawingTemplate[], restore: (doc: ParsedDrawings) => void): void {
    const loadedKey: RefObject<string | null> = useRef<string | null>(null);
    // The drawings shown when a key was loaded belong to the previous key (uncontrolled) or to the host (controlled) and must
    // not be written over the stored document before the loaded drawings have been applied.
    const shownAtLoad: RefObject<string | null> = useRef<string | null>(null);
    const latest: RefObject<{ persistence: StockChartDrawingPersistence | undefined; restore: (doc: ParsedDrawings) => void }> =
        useRef({ persistence, restore });
    latest.current = { persistence, restore };
    useEffect((): void => {
        if (!key) { loadedKey.current = null; return; }
        const text: string | null | undefined = storageOf(latest.current.persistence)?.getItem(key);
        shownAtLoad.current = serializeDrawings(drawings, []);
        latest.current.restore(text ? parseDrawings(text) : { drawings: [], templates: [], rejected: 0, error: null });
        loadedKey.current = key;
    }, [key]);
    useEffect((): void => {
        if (key && loadedKey.current === key) {
            if (shownAtLoad.current !== null && serializeDrawings(drawings, []) === shownAtLoad.current) { return; }
            shownAtLoad.current = null;
            try {
                storageOf(latest.current.persistence)?.setItem(key, serializeDrawings(drawings, templates));
            } catch {
                // Storage full or unavailable: drawings stay in memory.
            }
        }
    }, [key, drawings, templates]);
}

/**
 * Drawing state of the Stock Chart.
 *
 * @param {StockChartProps} props - Properties.
 * @param {RefObject<StockChartProps>} propsRef - Latest properties.
 * @param {DrawingSettings} settings - Drawing settings.
 * @param {DrawingColors} colors - Theme colors.
 * @returns {DrawingController} The controller.
 * @private
 */
export function useDrawingController(props: StockChartProps, propsRef: RefObject<StockChartProps>, settings: DrawingSettings,
                                     colors: DrawingColors): DrawingController {
    const controlled: boolean = settings.drawings !== undefined;
    const controlledDrawings: StockChartDrawing[] = useMemo(
        (): StockChartDrawing[] => normalizeDrawings(settings.drawings ?? [], colors),
        [settings.drawings, colors]);
    const [internal, setInternal] = useState<StockChartDrawing[]>([]);
    const drawings: StockChartDrawing[] = controlled ? controlledDrawings : internal;
    const [selected, setSelected] = useState<string[]>([]);
    const selectedIds: string[] = selected.filter((id: string): boolean => drawings.some((d: StockChartDrawing): boolean => d.id === id));
    const [activeTool, setActiveTool] = useState<DrawingToolType>(settings.activeTool || 'Select');
    useSyncOnChange(settings.activeTool, setActiveTool);
    const [magnet, setMagnet] = useState<MagnetMode>(settings.magnet);
    useSyncOnChange(settings.magnet, setMagnet);
    const [stayInDrawingMode, setStayInDrawingMode] = useState<boolean>(settings.stayInDrawingMode);
    useSyncOnChange(settings.stayInDrawingMode, setStayInDrawingMode);
    const [managerOpen, setManagerOpen] = useState<boolean>(settings.showManager);
    useSyncOnChange(settings.showManager, setManagerOpen);
    const [templates, setTemplates] = useState<StockChartDrawingTemplate[]>(settings.templates ?? []);
    useSyncOnChange(settings.templates, setTemplates);
    const [history, setHistory] = useState<History<StockChartDrawing[]>>(createHistory<StockChartDrawing[]>);
    const latest: RefObject<StockChartDrawing[]> = useRef<StockChartDrawing[]>(drawings);
    latest.current = drawings;
    const commit: (next: StockChartDrawing[], record: boolean) => void = (next: StockChartDrawing[], record: boolean): void => {
        const previous: StockChartDrawing[] = latest.current;
        if (record) {
            setHistory((h: History<StockChartDrawing[]>): History<StockChartDrawing[]> =>
                pushHistory(h, previous, settings.historyLimit));
        }
        latest.current = next;
        if (!controlled) { setInternal(next); }
    };
    // A colour picker reports every intermediate colour while it is dragged; consecutive style changes of the same drawings
    // form one undo step instead of flooding the history.
    const lastStyle: RefObject<{ key: string; at: number } | null> = useRef<{ key: string; at: number } | null>(null);
    const recordFor: (args: StockChartDrawingEvent) => boolean = (args: StockChartDrawingEvent): boolean => {
        if (args.name !== 'drawingChange' || args.action !== 'Style') {
            lastStyle.current = null;
            return true;
        }
        const key: string = args.affected.map((d: StockChartDrawing): string => d.id).sort().join('|');
        const now: number = Date.now();
        const merge: boolean = !!lastStyle.current && lastStyle.current.key === key && now - lastStyle.current.at < STYLE_MERGE_MS;
        lastStyle.current = { key, at: now };
        return !merge;
    };
    const raise: (args: StockChartDrawingEvent) => boolean = (args: StockChartDrawingEvent): boolean => {
        const p: StockChartProps = propsRef.current;
        const handler: ((a: StockChartDrawingEvent) => void) | undefined = args.name === 'drawingRemove' ? p.drawingRemove : args.name ===
            'drawingComplete' ? p.drawingComplete : args.name === 'drawingSelect' ? p.drawingSelect : args.name === 'drawingStart' ?
                p.drawingStart : p.drawingChange;
        handler?.(args);
        return !args.cancel;
    };
    const key: string | null = persistenceKey(settings.persistence, props.symbol ?? ROOT_DEFAULTS.symbol,
                                              props.interval ?? ROOT_DEFAULTS.interval);
    usePersistence(key, settings.persistence, drawings, templates, (doc: ParsedDrawings): void => {
        if (!controlled) { setInternal(doc.drawings); } else if (doc.drawings.length) {
            // Controlled drawings: the stored drawings are offered to the host, which applies `args.drawings` to accept them.
            raise({ name: 'drawingChange', cancel: false, action: 'Import', drawing: null, affected: doc.drawings,
                drawings: doc.drawings, selectedIds: [] });
        }
        if (doc.templates.length) { setTemplates(doc.templates); }
        setSelected([]);
        setHistory(createHistory<StockChartDrawing[]>());
    });
    const step: (direction: StockChartDrawingHistoryAction) => void = (direction: StockChartDrawingHistoryAction): void => {
        const current: StockChartDrawing[] = latest.current;
        const result: { history: History<StockChartDrawing[]>; value: StockChartDrawing[] } | null = direction === 'Undo' ? undoHistory(history, current) :
            redoHistory(history, current);
        if (result && raise({ name: 'drawingChange', cancel: false, action: direction, drawing: null, affected: [], drawings: result.value,
            selectedIds: [] })) {
            setHistory(result.history);
            commit(result.value, false);
            lastStyle.current = null;
            setSelected([]);
        }
    };
    return {
        drawings, selectedIds, activeTool, magnet, stayInDrawingMode, managerOpen, templates, canUndo: history.past.length > 0,
        canRedo: history.future.length > 0, setActiveTool, setMagnet, setStayInDrawingMode, setManagerOpen, setTemplates,
        undo: (): void => step('Undo'), redo: (): void => step('Redo'),
        propose: (
            name: StockChartDrawingChangeEventName,
            action: StockChartDrawingAction,
            next: StockChartDrawing[],
            affected: StockChartDrawing[]
        ): boolean => {
            const args: StockChartDrawingEvent = {
                name, cancel: false, action,
                drawing: affected.length === 1 ? affected[0] as StockChartDrawing : null,
                affected, drawings: next,
                selectedIds: selectedIds.filter((id: string): boolean =>
                    next.some((d: StockChartDrawing): boolean => d.id === id))
            };
            if (!raise(args)) { return false; }
            commit(args.drawings, recordFor(args));
            setSelected(args.selectedIds);
            return true;
        },
        handleEvent: (args: StockChartDrawingEvent): void => {
            if (!raise(args)) { return; }
            if (args.name === 'drawingChange' || args.name === 'drawingComplete' || args.name === 'drawingRemove') {
                commit(args.drawings, recordFor(args));
            }
            if (args.name !== 'drawingStart') { setSelected(args.selectedIds); }
        },
        exportJson: (): string => serializeDrawings(drawings, templates),
        importJson: (json: string): number => {
            const parsed: ParsedDrawings = parseDrawings(json, colors);
            const current: StockChartDrawing[] = latest.current;
            const ids: Set<string> = new Set<string>(current.map((d: StockChartDrawing): string => d.id));
            const added: StockChartDrawing[] = parsed.drawings.filter((d: StockChartDrawing): boolean => !ids.has(d.id));
            if (parsed.templates.length) { setTemplates([...templates, ...parsed.templates]); }
            if (!added.length) { return 0; }
            const args: StockChartDrawingEvent = { name: 'drawingChange', cancel: false, action: 'Import', drawing: null, affected: added,
                drawings: [...current, ...added], selectedIds };
            if (!raise(args)) { return 0; }
            commit(args.drawings, true);
            return added.length;
        }
    };
}
