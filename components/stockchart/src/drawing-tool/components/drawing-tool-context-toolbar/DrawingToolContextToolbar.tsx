import type { ChangeEvent, JSX, KeyboardEvent, ReactNode } from 'react';
import type { DrawingLineDash } from '../../base/enum';
import type { StockChartDrawing, DrawingRect, DrawingStroke, StockChartDrawingTemplate } from '../../base/interfaces';
import { drawingText, primaryColor, primaryStroke } from '../../common/model';
import type { DrawingActions } from '../../user-interaction/actions';
import { moveToolbarFocus } from '../../utils/toolbar-keys';

/** Icons of the context toolbar (24×24 paths). */
const ACTION_ICONS: { settings: string; text: string; clone: string; front: string; back: string; lock: string; unlock: string;
    hide: string; show: string; group: string; ungroup: string; remove: string; template: string; } = {
    settings: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
    text: 'M5 5H19M12 5V20M9 20H15', clone: 'M8 8H20V20H8ZM4 4H16V8M4 4V16H8', front: 'M4 4H14V14H4ZM10 10H20V20H10Z',
    back: 'M10 10H20V20H10ZM4 4H14V14H4Z', lock: 'M6 11H18V21H6ZM8 11V7a4 4 0 0 1 8 0V11',
    unlock: 'M6 11H18V21H6ZM8 11V7a4 4 0 0 1 8 0',
    hide: 'M2 12C5 6 19 6 22 12C19 18 5 18 2 12ZM4 20L20 4',
    show: 'M2 12C5 6 19 6 22 12C19 18 5 18 2 12ZM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6Z',
    group: 'M3 3H10V10H3ZM14 14H21V21H14ZM10 7H17V14', ungroup: 'M3 3H10V10H3ZM14 14H21V21H14Z',
    remove: 'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6', template: 'M4 4H20V20H4ZM4 9H20M9 9V20'
};

/** Properties of the context toolbar. */
export interface ContextToolbarProps {
    id: string;
    selection: StockChartDrawing[];
    bounds: DrawingRect;
    width: number;
    templates: StockChartDrawingTemplate[];
    allowDelete: boolean;
    actions: DrawingActions;
    onSettings: (id: string) => void;
    onEditText: (id: string) => void;
    onSaveTemplate: (drawing: StockChartDrawing) => void;
}

/**
 * Icon button of the context toolbar.
 *
 * @param {ActionButtonProps} props - Properties.
 * @returns {JSX.Element} The button.
 */
function ActionButton(props: ActionButtonProps): JSX.Element {
    return (
        <button type="button" className="sf-drawing-action" title={props.label} aria-label={props.label} aria-pressed={props.pressed}
            onClick={props.onClick}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d={props.icon} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {props.children}
        </button>
    );
}

/** Properties of an action button. */
interface ActionButtonProps {
    label: string;
    icon: string;
    onClick: () => void;
    pressed?: boolean;
    children?: ReactNode;
}

/** Properties of the style controls. */
interface StyleControlsProps {
    selection: StockChartDrawing[];
    actions: DrawingActions;
}

/**
 * Color, width and line style controls of the primary part.
 *
 * @param {StyleControlsProps} props - Properties.
 * @returns {JSX.Element} The controls.
 */
function StyleControls(props: StyleControlsProps): JSX.Element {
    const first: StockChartDrawing = props.selection[0] as StockChartDrawing;
    const ids: string[] = props.selection.map((d: StockChartDrawing): string => d.id);
    const stroke: DrawingStroke | null = primaryStroke(first);
    return (
        <>
            <input type="color" className="sf-drawing-color" aria-label="Color" value={toHex(primaryColor(first))}
                onChange={(e: ChangeEvent<HTMLInputElement>): void => { props.actions.recolor(ids, e.target.value); }} />
            {stroke ? (
                <>
                    <select aria-label="Line width" value={String(stroke.width)} className="sf-drawing-select"
                        onChange={(e: ChangeEvent<HTMLSelectElement>): void => {
                            props.actions.stroke(ids, { width: Number(e.target.value) });
                        }}>
                        {[1, 1.5, 2, 3, 4].concat([1, 1.5, 2, 3, 4].indexOf(stroke.width) < 0 ? [stroke.width] : [])
                            .map((w: number): JSX.Element => <option key={w} value={String(w)}>{w + 'px'}</option>)}
                    </select>
                    <select aria-label="Line style" value={stroke.dash} className="sf-drawing-select"
                        onChange={(e: ChangeEvent<HTMLSelectElement>): void => {
                            props.actions.stroke(ids, { dash: e.target.value as DrawingLineDash });
                        }}>
                        <option value="Solid">Solid</option>
                        <option value="Dashed">Dashed</option>
                        <option value="Dotted">Dotted</option>
                    </select>
                </>
            ) : null}
        </>
    );
}

/**
 * Normalizes a CSS color to `#rrggbb` for the color input (named and short colors fall back to black).
 *
 * @param {string} color - Color.
 * @returns {string} The hex color.
 */
export function toHex(color: string): string {
    if (/^#[0-9a-f]{6}$/i.test(color)) {
        return color.toLowerCase();
    }
    const short: RegExpExecArray | null = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
    if (short) {
        return ('#' + short[1] + short[1] + short[2] + short[2] + short[3] + short[3]).toLowerCase();
    }
    const rgb: RegExpExecArray | null = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(color);
    if (rgb) {
        return '#' + [rgb[1], rgb[2], rgb[3]].map((v: string): string => Math.min(255, parseInt(v, 10)).toString(16).padStart(2, '0'))
            .join('');
    }
    return '#000000';
}

/**
 * Floating toolbar of the selected drawings: style, text, settings, templates, clone, order, lock, visibility, grouping and
 * removal.
 *
 * @param {ContextToolbarProps} props - Properties.
 * @returns {JSX.Element | null} The toolbar.
 */
export function ContextToolbar(props: ContextToolbarProps): JSX.Element | null {
    const selection: StockChartDrawing[] = props.selection;
    const first: StockChartDrawing | undefined = selection[0];
    if (!first) {
        return null;
    }
    const ids: string[] = selection.map((d: StockChartDrawing): string => d.id);
    const single: boolean = selection.length === 1;
    const locked: boolean = selection.every((d: StockChartDrawing): boolean => d.locked);
    const grouped: boolean = selection.some((d: StockChartDrawing): boolean => !!d.groupId);
    const left: number = Math.max(0, Math.min(props.bounds.x, props.width - 360));
    const top: number = Math.max(0, props.bounds.y - 44);
    const templates: StockChartDrawingTemplate[] = props.templates.filter(
        (t: StockChartDrawingTemplate): boolean => single && t.type === first.type);
    return (
        <div id={props.id} className="sf-drawing-context-toolbar" role="toolbar" aria-label="Drawing options" data-drawing-ui="true"
            style={{ left, top }} onPointerDown={(e: React.PointerEvent<HTMLDivElement>): void => e.stopPropagation()}
            onKeyDown={(e: KeyboardEvent<HTMLDivElement>): void => { moveToolbarFocus(e); }}>
            {!locked ? <StyleControls selection={selection} actions={props.actions} /> : null}
            {single && drawingText(first) !== null && !locked ?
                <ActionButton label="Edit text" icon={ACTION_ICONS.text} onClick={(): void => props.onEditText(first.id)} /> : null}
            {single ?
                <ActionButton label="Settings" icon={ACTION_ICONS.settings} onClick={(): void => props.onSettings(first.id)} /> : null}
            {single ? (
                <select aria-label="Templates" className="sf-drawing-select" value=""
                    onChange={(e: ChangeEvent<HTMLSelectElement>): void => {
                        const template: StockChartDrawingTemplate | undefined =
                            templates.find((t: StockChartDrawingTemplate): boolean => t.id === e.target.value);
                        if (e.target.value === '__save__') { props.onSaveTemplate(first); } else if (template) {
                            props.actions.template(ids, template);
                        }
                    }}>
                    <option value="" disabled>Template</option>
                    <option value="__save__">Save as template…</option>
                    {templates.map((t: StockChartDrawingTemplate): JSX.Element => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
            ) : null}
            <ActionButton label="Clone" icon={ACTION_ICONS.clone} onClick={(): void => { props.actions.clone(ids); }} />
            <ActionButton label="Bring to front" icon={ACTION_ICONS.front}
                onClick={(): void => { props.actions.layer(ids, 'BringToFront'); }} />
            <ActionButton label="Send to back" icon={ACTION_ICONS.back} onClick={(): void => { props.actions.layer(ids, 'SendToBack'); }} />
            <ActionButton label={locked ? 'Unlock' : 'Lock'} icon={locked ? ACTION_ICONS.lock : ACTION_ICONS.unlock} pressed={locked}
                onClick={(): void => { props.actions.lock(ids, !locked); }} />
            <ActionButton label="Hide" icon={ACTION_ICONS.hide} onClick={(): void => { props.actions.hide(ids, true); }} />
            {!single || grouped ? <ActionButton label={grouped ? 'Ungroup' : 'Group'}
                icon={grouped ? ACTION_ICONS.ungroup : ACTION_ICONS.group}
                onClick={(): void => { if (grouped) { props.actions.ungroup(ids); } else { props.actions.group(ids); } }} /> : null}
            {props.allowDelete ? <ActionButton label="Remove" icon={ACTION_ICONS.remove}
                onClick={(): void => { props.actions.remove(ids); }} /> : null}
        </div>
    );
}
