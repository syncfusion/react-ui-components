import { useState, type ChangeEvent, type JSX, type KeyboardEvent } from 'react';
import type { StockChartDrawing, StockChartDrawingTemplate } from '../../base/interfaces';
import { byZIndex, createId, parseDrawings, serializeDrawings, type ParsedDrawings } from '../../common/model';
import { getTool } from '../../common/registry';
import type { DrawingActions } from '../../user-interaction/actions';

/** Properties of the drawing manager. */
export interface DrawingManagerProps {
    id: string;
    drawings: StockChartDrawing[];
    selectedIds: string[];
    templates: StockChartDrawingTemplate[];
    actions: DrawingActions;
    allowDelete: boolean;
    select: (ids: string[]) => boolean;
    onClose: () => void;
    onTemplatesChange?: (templates: StockChartDrawingTemplate[]) => void;
}

/**
 * Downloads text as a file.
 *
 * @param {string} text - File content.
 * @param {string} fileName - File name.
 * @returns {void}
 */
export function downloadText(text: string, fileName: string): void {
    const url: string = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link: HTMLAnchorElement = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout((): void => URL.revokeObjectURL(url), 0);
}

/**
 * Imports drawings from a JSON document; drawings whose id already exists receive a new id.
 *
 * @param {string} json - JSON text.
 * @param {StockChartDrawing[]} existing - Current drawings.
 * @returns {ParsedDrawings} The parsed drawings.
 */
export function importDocument(json: string, existing: StockChartDrawing[]): ParsedDrawings {
    const parsed: ParsedDrawings = parseDrawings(json);
    const ids: Set<string> = new Set<string>(existing.map((d: StockChartDrawing): string => d.id));
    return {
        ...parsed,
        drawings: parsed.drawings.map((d: StockChartDrawing): StockChartDrawing => (ids.has(d.id) ? { ...d, id: createId() } : d))
    };
}

/**
 * Row of the manager list.
 *
 * @param {RowProps} props - Properties.
 * @returns {JSX.Element} The row.
 */
function ManagerRow(props: RowProps): JSX.Element {
    const d: StockChartDrawing = props.drawing;
    const selected: boolean = props.selected;
    return (
        // A plain list: rows hold buttons, which an ARIA listbox option may not contain. The name button carries the
        // selection (aria-pressed); Hide and Lock are toggle buttons whose name stays fixed while aria-pressed reports the state.
        <li className={'sf-drawing-manager-row' + (selected ? ' sf-selected' : '')}>
            <button type="button" className="sf-drawing-manager-name" aria-pressed={selected}
                aria-label={d.name + ', ' + getTool(d.type).label + (d.groupId ? ', grouped' : '')}
                onClick={(): void => { props.select([d.id]); }} onDoubleClick={(): void => props.onRename(d.id)}
                onKeyDown={(e: KeyboardEvent<HTMLButtonElement>): void => {
                    if (e.key === 'F2') { e.preventDefault(); props.onRename(d.id); }
                }}>
                {d.name}<span className="sf-drawing-manager-type">{getTool(d.type).label + (d.groupId ? ' · grouped' : '')}</span>
            </button>
            <button type="button" aria-label={'Rename ' + d.name} onClick={(): void => props.onRename(d.id)}>Rename</button>
            <button type="button" aria-label={'Hide ' + d.name} aria-pressed={!d.visible}
                onClick={(): void => { props.actions.hide([d.id], d.visible); }}>Hide</button>
            <button type="button" aria-label={'Lock ' + d.name} aria-pressed={d.locked}
                onClick={(): void => { props.actions.lock([d.id], !d.locked); }}>Lock</button>
            {props.allowDelete ? <button type="button" aria-label={'Remove ' + d.name}
                onClick={(): void => { props.actions.remove([d.id]); }}>Remove</button> : null}
        </li>
    );
}

/** Properties of a manager row. */
interface RowProps {
    drawing: StockChartDrawing;
    selected: boolean;
    actions: DrawingActions;
    allowDelete: boolean;
    select: (ids: string[]) => boolean;
    onRename: (id: string) => void;
}

/**
 * Drawing manager panel: searchable list with selection, visibility, lock, rename and removal, grouping of the selection,
 * JSON export / import and template management.
 *
 * @param {DrawingManagerProps} props - Properties.
 * @returns {JSX.Element} The panel.
 */
export function DrawingManager(props: DrawingManagerProps): JSX.Element {
    const [query, setQuery] = useState<string>('');
    const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
    const [status, setStatus] = useState<string>('');
    const term: string = query.trim().toLowerCase();
    const list: StockChartDrawing[] = byZIndex(props.drawings).reverse().filter((d: StockChartDrawing): boolean => !term ||
        d.name.toLowerCase().indexOf(term) > -1 || getTool(d.type).label.toLowerCase().indexOf(term) > -1);
    const onImport: (e: ChangeEvent<HTMLInputElement>) => void = (e: ChangeEvent<HTMLInputElement>): void => {
        const file: File | undefined = e.target.files?.[0];
        e.target.value = '';
        if (!file) {
            return;
        }
        void file.text().then((text: string): void => {
            const parsed: ParsedDrawings = importDocument(text, props.drawings);
            if (parsed.error) {
                setStatus('Import failed: ' + parsed.error);
                return;
            }
            if (parsed.drawings.length) { props.actions.add(parsed.drawings, 'Import'); }
            if (parsed.templates.length) { props.onTemplatesChange?.([...props.templates, ...parsed.templates]); }
            setStatus(parsed.drawings.length + ' drawings imported' + (parsed.rejected ? ', ' + parsed.rejected + ' rejected' : ''));
        });
    };
    return (
        <section id={props.id} className="sf-drawing-manager" aria-label="Drawing manager" data-drawing-ui="true"
            onPointerDown={(e: React.PointerEvent): void => e.stopPropagation()}
            onKeyDown={(e: KeyboardEvent<HTMLElement>): void => { e.stopPropagation(); if (e.key === 'Escape') { props.onClose(); } }}>
            <header className="sf-drawing-manager-header">
                <span>{'Drawings (' + props.drawings.length + ')'}</span>
                <button type="button" aria-label="Close drawing manager" onClick={props.onClose}>×</button>
            </header>
            <input type="search" className="sf-drawing-manager-search" placeholder="Search drawings" aria-label="Search drawings"
                value={query} onChange={(e: ChangeEvent<HTMLInputElement>): void => setQuery(e.target.value)} />
            <div className="sf-drawing-manager-actions">
                <button type="button" disabled={props.selectedIds.length < 2}
                    onClick={(): void => { props.actions.group(props.selectedIds); }}>Group</button>
                <button type="button" disabled={!props.selectedIds.length}
                    onClick={(): void => { props.actions.ungroup(props.selectedIds); }}>Ungroup</button>
                <button type="button" onClick={(): void => downloadText(serializeDrawings(props.drawings, props.templates),
                                                                        'drawings.json')}>Export</button>
                <label className="sf-drawing-manager-import">Import
                    <input type="file" accept="application/json,.json" onChange={onImport} />
                </label>
            </div>
            {renaming ? (
                <input className="sf-drawing-manager-rename" aria-label="Drawing name" value={renaming.name} autoFocus
                    onChange={(e: ChangeEvent<HTMLInputElement>): void => setRenaming({ ...renaming, name: e.target.value })}
                    onKeyDown={(e: KeyboardEvent<HTMLInputElement>): void => {
                        if (e.key === 'Enter') { props.actions.rename(renaming.id, renaming.name.trim() || 'Drawing'); setRenaming(null); }
                        if (e.key === 'Escape') { e.stopPropagation(); setRenaming(null); }
                    }} />
            ) : null}
            <ul className="sf-drawing-manager-list" aria-label="Drawings">
                {list.map((d: StockChartDrawing): JSX.Element =>
                    <ManagerRow key={d.id} drawing={d} selected={props.selectedIds.indexOf(d.id) > -1}
                        actions={props.actions} allowDelete={props.allowDelete} select={props.select}
                        onRename={(id: string): void => setRenaming({ id, name: d.name })} />)}
                {!list.length ? <li className="sf-drawing-manager-empty">No drawings</li> : null}
            </ul>
            <div role="status" className="sf-drawing-manager-status">{status}</div>
        </section>
    );
}
