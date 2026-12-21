import { useEffect, useRef, useState, type ChangeEvent, type JSX, type KeyboardEvent, type RefObject } from 'react';
import type { DrawingValueRoot } from '../../base/enum';
import type { StockChartDrawing, StockChartDrawingPoint } from '../../base/interfaces';
import { setDrawingValue } from '../../common/model';
import { getTool } from '../../common/registry';
import { Field } from '../drawing-tool-fields/DrawingToolFields';

/** Tabs of the settings dialog. */
type SettingsTab = 'Style' | 'Inputs' | 'Coordinates' | 'Visibility';

/** Properties of the settings dialog. */
export interface SettingsDialogProps {
    id: string;
    drawing: StockChartDrawing;
    onApply: (drawing: StockChartDrawing) => void;
    onClose: () => void;
}

/**
 * Formats a time as the value of a `datetime-local` input (UTC).
 *
 * @param {number} time - Epoch milliseconds.
 * @returns {string} The input value.
 */
export function toDateInput(time: number): string {
    return isFinite(time) ? new Date(time).toISOString().slice(0, 16) : '';
}

/**
 * Anchor coordinate editors.
 *
 * @param {TabProps} props - Properties.
 * @returns {JSX.Element} The editors.
 */
function CoordinatesTab(props: TabProps): JSX.Element {
    const screen: boolean = getTool(props.draft.type).screen;
    const update: (index: number, patch: Partial<StockChartDrawingPoint>) => void =
        (index: number, patch: Partial<StockChartDrawingPoint>): void => {
            props.setDraft({
                ...props.draft,
                anchors: props.draft.anchors.map(
                    (p: StockChartDrawingPoint, i: number): StockChartDrawingPoint => (i === index ? { ...p, ...patch } : p))
            });
        };
    return (
        <div className="sf-drawing-coordinates">
            {props.draft.anchors.slice(0, 12).map((p: StockChartDrawingPoint, i: number): JSX.Element => (
                <fieldset key={i} className="sf-drawing-fieldset">
                    <legend>{'Anchor ' + (i + 1)}</legend>
                    <div className="sf-drawing-field">
                        <label htmlFor={props.id + '_x' + i}>{screen ? 'Horizontal position (0-1)' : 'Time'}</label>
                        {screen ? <input id={props.id + '_x' + i} type="number" step="0.01" value={String(p.x)}
                            onChange={(e: ChangeEvent<HTMLInputElement>): void => update(i, { x: parseFloat(e.target.value) || 0 })} /> :
                            <input id={props.id + '_x' + i} type="datetime-local" value={toDateInput(p.x)}
                                onChange={(e: ChangeEvent<HTMLInputElement>): void => {
                                    const time: number = Date.parse(e.target.value + 'Z');
                                    if (isFinite(time)) { update(i, { x: time }); }
                                }} />}
                    </div>
                    <div className="sf-drawing-field">
                        <label htmlFor={props.id + '_y' + i}>{screen ? 'Vertical position (0-1)' : 'Price'}</label>
                        <input id={props.id + '_y' + i} type="number" step="any" value={String(p.y)}
                            onChange={(e: ChangeEvent<HTMLInputElement>): void => {
                                const value: number = parseFloat(e.target.value);
                                if (isFinite(value)) { update(i, { y: value }); }
                            }} />
                    </div>
                </fieldset>
            ))}
        </div>
    );
}

/** Properties of a settings tab. */
interface TabProps {
    id: string;
    draft: StockChartDrawing;
    setDraft: (d: StockChartDrawing) => void;
}

/**
 * Name, visibility, lock and paint order editors.
 *
 * @param {TabProps} props - Properties.
 * @returns {JSX.Element} The editors.
 */
function VisibilityTab(props: TabProps): JSX.Element {
    const d: StockChartDrawing = props.draft;
    return (
        <div>
            <div className="sf-drawing-field">
                <label htmlFor={props.id + '_name'}>Name</label>
                <input id={props.id + '_name'} type="text" value={d.name}
                    onChange={(e: ChangeEvent<HTMLInputElement>): void => props.setDraft({ ...d, name: e.target.value })} />
            </div>
            <div className="sf-drawing-field">
                <label htmlFor={props.id + '_visible'}>Visible</label>
                <input id={props.id + '_visible'} type="checkbox" checked={d.visible}
                    onChange={(e: ChangeEvent<HTMLInputElement>): void => props.setDraft({ ...d, visible: e.target.checked })} />
            </div>
            <div className="sf-drawing-field">
                <label htmlFor={props.id + '_locked'}>Locked</label>
                <input id={props.id + '_locked'} type="checkbox" checked={d.locked}
                    onChange={(e: ChangeEvent<HTMLInputElement>): void => props.setDraft({ ...d, locked: e.target.checked })} />
            </div>
            <div className="sf-drawing-field">
                <label htmlFor={props.id + '_z'}>Order</label>
                <input id={props.id + '_z'} type="number" value={String(d.zIndex)}
                    onChange={(e: ChangeEvent<HTMLInputElement>): void => {
                        props.setDraft({ ...d, zIndex: parseInt(e.target.value, 10) || 0 });
                    }} />
            </div>
        </div>
    );
}

/**
 * Modal settings dialog of a drawing with Style, Inputs, Coordinates and Visibility tabs. Edits are applied as one change.
 *
 * @param {SettingsDialogProps} props - Properties.
 * @returns {JSX.Element} The dialog.
 */
export function SettingsDialog(props: SettingsDialogProps): JSX.Element {
    const [draft, setDraft] = useState<StockChartDrawing>(props.drawing);
    const [tab, setTab] = useState<SettingsTab>('Style');
    const dialog: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const tabs: SettingsTab[] = Object.keys(draft.params).length ? ['Style', 'Inputs', 'Coordinates', 'Visibility'] :
        ['Style', 'Coordinates', 'Visibility'];
    useEffect((): (() => void) => {
        // The element that opened the dialog gets the focus back when the dialog closes (WAI-ARIA dialog pattern).
        const opener: Element | null = document.activeElement;
        dialog.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
        return (): void => {
            if (opener instanceof HTMLElement && opener.isConnected) { opener.focus(); }
        };
    }, []);
    const onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void = (e: KeyboardEvent<HTMLDivElement>): void => {
        e.stopPropagation();
        if (e.key === 'Escape') {
            props.onClose();
        } else if (e.key === 'Tab') {
            // Only tab stops take part in the focus trap: inactive tabs (tabindex -1) and disabled controls are skipped.
            const focusable: HTMLElement[] =
                Array.from(dialog.current?.querySelectorAll<HTMLElement>('button, input, select, textarea') ?? [])
                    .filter((el: HTMLElement): boolean => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled);
            const first: HTMLElement | undefined = focusable[0];
            const last: HTMLElement | undefined = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
            if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        }
    };
    const change: (root: DrawingValueRoot) => (path: string[], value: unknown) => void =
        (root: DrawingValueRoot): ((path: string[], value: unknown) => void) =>
            (path: string[], value: unknown): void => setDraft(setDrawingValue(draft, root, path, value));
    return (
        <div className="sf-drawing-dialog-backdrop" data-drawing-ui="true"
            onPointerDown={(e: React.PointerEvent): void => e.stopPropagation()}>
            <div ref={dialog} id={props.id} className="sf-drawing-dialog" role="dialog" aria-modal="true"
                aria-labelledby={props.id + '_title'} onKeyDown={onKeyDown}>
                <div className="sf-drawing-dialog-title" id={props.id + '_title'}>{getTool(draft.type).label + ' settings'}</div>
                <div role="tablist" className="sf-drawing-tabs" aria-label="Settings sections">
                    {tabs.map((t: SettingsTab): JSX.Element => (
                        <button key={t} type="button" role="tab" id={props.id + '_tab_' + t} aria-selected={t === tab}
                            aria-controls={props.id + '_panel'} tabIndex={t === tab ? 0 : -1} onClick={(): void => setTab(t)}
                            onKeyDown={(e: KeyboardEvent<HTMLButtonElement>): void => {
                                const step: number = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                                if (step) {
                                    const next: SettingsTab = tabs[(tabs.indexOf(t) + step + tabs.length) % tabs.length] as SettingsTab;
                                    setTab(next);
                                    dialog.current?.querySelector<HTMLElement>('#' + CSS.escape(props.id + '_tab_' + next))?.focus();
                                }
                            }}>{t}</button>
                    ))}
                </div>
                <div role="tabpanel" id={props.id + '_panel'} aria-labelledby={props.id + '_tab_' + tab}
                    className="sf-drawing-dialog-body">
                    {tab === 'Style' ? Object.entries(draft.style).map(([key, value]: [string, unknown]): JSX.Element =>
                        <Field key={key} type={draft.type} id={props.id} name={key} path={[key]} value={value}
                            onChange={change('style')} />) : null}
                    {tab === 'Inputs' ? Object.entries(draft.params).map(([key, value]: [string, unknown]): JSX.Element =>
                        <Field key={key} type={draft.type} id={props.id} name={key} path={[key]} value={value}
                            onChange={change('params')} />) : null}
                    {tab === 'Coordinates' ? <CoordinatesTab id={props.id} draft={draft} setDraft={setDraft} /> : null}
                    {tab === 'Visibility' ? <VisibilityTab id={props.id} draft={draft} setDraft={setDraft} /> : null}
                </div>
                <div className="sf-drawing-dialog-footer">
                    <button type="button" onClick={props.onClose}>Cancel</button>
                    <button type="button" className="sf-primary" onClick={(): void => props.onApply(draft)}>OK</button>
                </div>
            </div>
        </div>
    );
}
