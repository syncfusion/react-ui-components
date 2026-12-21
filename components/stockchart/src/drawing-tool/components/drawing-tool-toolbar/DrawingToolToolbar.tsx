import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent, type RefObject } from 'react';
import type { DrawingGroup, DrawingToolType, DrawingType, MagnetMode } from '../../base/enum';
import type { DrawingToolbarProps } from '../../base/interfaces';
import { DRAWING_GROUP_LABELS, DRAWING_GROUPS, getTool, toolLabel } from '../../common/registry';

/** Icons of the cursors and toolbar actions (24×24 paths). */
const TOOLBAR_ICONS: { Select: string; Pan: string; magnet: string; stay: string; lock: string; hide: string; manager: string;
    remove: string; clear: string; undo: string; redo: string; } = {
    Select: 'M6 3L6 19L10.5 14.5L13.5 21L16 20L13 13.5H19Z', Pan: 'M12 3V21M3 12H21M12 3L9 6M12 3L15 6M12 21L9 18M12 21L15 18',
    magnet: 'M6 4V12a6 6 0 0 0 12 0V4H14V12a2 2 0 0 1-4 0V4ZM6 7H10M14 7H18', stay: 'M5 19L19 5M15 5H19V9M4 4H9M4 4V9',
    lock: 'M6 11H18V21H6ZM8 11V7a4 4 0 0 1 8 0V11', hide: 'M2 12C5 6 19 6 22 12C19 18 5 18 2 12ZM4 20L20 4',
    manager: 'M4 5H20M4 12H20M4 19H20', remove: 'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6', clear: 'M5 5L19 19M19 5L5 19',
    undo: 'M7 7H17a6 6 0 0 1 0 12H9M7 7L10 4M7 7L10 10', redo: 'M17 7H7a6 6 0 0 0 0 12h8M17 7L14 4M17 7L14 10'
};

/**
 * Inline SVG icon of a palette tool or action.
 *
 * @param {DrawingIconProps} props - Icon name.
 * @returns {JSX.Element} The icon.
 */
export function DrawingIcon(props: DrawingIconProps): JSX.Element {
    const actions: Map<string, string> = new Map<string, string>(Object.entries(TOOLBAR_ICONS));
    const path: string = actions.get(props.name) ?? getTool(props.name as DrawingType).icon;
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d={path} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

/** Properties of a drawing icon. */
export interface DrawingIconProps {
    name: DrawingToolType | keyof typeof TOOLBAR_ICONS;
}

/**
 * Group of the palette a tool belongs to.
 *
 * @param {DrawingToolType} tool - Tool.
 * @returns {DrawingGroup} The group.
 */
function groupOf(tool: DrawingToolType): DrawingGroup {
    return tool === 'Select' || tool === 'Pan' ? 'Cursor' : getTool(tool).group;
}

/** Properties of a palette group. */
interface GroupProps {
    id: string;
    group: DrawingGroup;
    tools: DrawingToolType[];
    activeTool: DrawingToolType;
    current: DrawingToolType;
    open: boolean;
    /** The palette is vertical (the flyout opens beside the group instead of below it). */
    vertical: boolean;
    onOpen: (open: boolean) => void;
    onSelect: (tool: DrawingToolType) => void;
}

/** Viewport position of an open flyout. */
interface FlyoutPosition {
    left: number;
    top: number;
}

/**
 * Detects pointer events on the browser's page scrollbar, which should not dismiss an anchored flyout.
 *
 * @param {PointerEvent} event - Pointer event.
 * @returns {boolean} Whether the event targets a page scrollbar.
 */
function isPageScrollbarPointer(event: PointerEvent): boolean {
    const root: HTMLElement = document.documentElement;
    if (event.target !== root && event.target !== document.body) { return false; }
    return (root.clientWidth > 0 && window.innerWidth > root.clientWidth && event.clientX >= root.clientWidth) ||
        (root.clientHeight > 0 && window.innerHeight > root.clientHeight && event.clientY >= root.clientHeight);
}

/**
 * Positions an open flyout in viewport coordinates next to its group (below it for a horizontal palette), mirrored in RTL
 * layouts and kept inside the viewport. Fixed positioning keeps the flyout visible when the palette scrolls or clips its
 * content.
 *
 * @param {boolean} open - The flyout is open.
 * @param {boolean} vertical - The palette is vertical.
 * @param {RefObject<HTMLDivElement | null>} group - Group element.
 * @param {RefObject<HTMLDivElement | null>} menu - Flyout element.
 * @returns {FlyoutPosition | null} The position, or `null` while it is not measured yet.
 */
function useFlyoutPosition(open: boolean, vertical: boolean, group: RefObject<HTMLDivElement | null>,
                           menu: RefObject<HTMLDivElement | null>): FlyoutPosition | null {
    const [position, setPosition] = useState<FlyoutPosition | null>(null);
    useLayoutEffect((): (() => void) | void => {
        if (!open || !group.current || !menu.current) {
            setPosition(null);
            return;
        }
        const update: () => void = (): void => {
            const groupElement: HTMLDivElement | null = group.current;
            const menuElement: HTMLDivElement | null = menu.current;
            if (!groupElement || !menuElement) { return; }
            const g: DOMRect = groupElement.getBoundingClientRect();
            const m: DOMRect = menuElement.getBoundingClientRect();
            const rtl: boolean = getComputedStyle(groupElement).direction === 'rtl';
            let left: number = vertical ? (rtl ? g.left - m.width - 2 : g.right + 2) : (rtl ? g.right - m.width : g.left);
            let top: number = vertical ? g.top : g.bottom + 2;
            left = Math.max(4, Math.min(left, window.innerWidth - m.width - 4));
            if (top + m.height > window.innerHeight - 4 && g.top - m.height - 2 > 0) { top = g.top - m.height - 2; }
            setPosition({ left, top });
        };
        const scrollAncestors: HTMLElement[] = [];
        let ancestor: HTMLElement | null = group.current.parentElement;
        while (ancestor) {
            ancestor.addEventListener('scroll', update);
            scrollAncestors.push(ancestor);
            ancestor = ancestor.parentElement;
        }
        update();
        document.addEventListener('scroll', update, true);
        window.addEventListener('scroll', update, true);
        window.addEventListener('resize', update);
        return (): void => {
            document.removeEventListener('scroll', update, true);
            window.removeEventListener('scroll', update, true);
            window.removeEventListener('resize', update);
            scrollAncestors.forEach((element: HTMLElement): void => element.removeEventListener('scroll', update));
        };
    }, [open, vertical, group, menu]);
    return position;
}

/**
 * Palette group: a button showing the group's current tool that toggles a flyout menu with every tool of the group.
 *
 * @param {GroupProps} props - Properties.
 * @returns {JSX.Element} The group.
 */
function PaletteGroup(props: GroupProps): JSX.Element {
    const menu: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const groupRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const label: string = DRAWING_GROUP_LABELS.get(props.group) ?? props.group;
    const hasMenu: boolean = props.tools.length > 1;
    const position: FlyoutPosition | null = useFlyoutPosition(props.open, props.vertical, groupRef, menu);
    const positioned: boolean = position !== null;
    useEffect((): void => {
        // Hidden elements cannot receive focus: the focus moves into the flyout once it is positioned.
        if (props.open && positioned) {
            // The checked tool receives the focus (a selector list would match the first item in document order instead).
            (menu.current?.querySelector<HTMLElement>('[aria-checked="true"]') ??
                menu.current?.querySelector<HTMLElement>('[role="menuitemradio"]'))?.focus();
        }
    }, [props.open, positioned]);
    const onMenuKey: (e: KeyboardEvent<HTMLDivElement>) => void = (e: KeyboardEvent<HTMLDivElement>): void => {
        const items: HTMLElement[] = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
        const index: number = items.indexOf(document.activeElement as HTMLElement);
        const step: number = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        e.stopPropagation();
        if (step) {
            e.preventDefault();
            items[(index + step + items.length) % items.length]?.focus();
        } else if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
            (e.key === 'Home' ? items[0] : items[items.length - 1])?.focus();
        } else if (e.key === 'Escape' || e.key === 'ArrowLeft' || e.key === 'Tab') {
            // Tab closes the flyout as well and returns to its button, so focus never stays in a closed popup.
            e.preventDefault();
            props.onOpen(false);
            document.getElementById(props.id)?.focus();
        }
    };
    return (
        <div ref={groupRef} className="sf-drawing-group" role="group" aria-label={label}>
            {/* A group with several tools opens its flyout from the tool button itself (no separate chevron button): click toggles
                the flyout, ArrowRight opens it and Escape / ArrowLeft inside it closes it and returns the focus here. */}
            <button type="button" id={props.id} className={'sf-drawing-tool-button' + (props.tools.indexOf(props.activeTool) > -1 ?
                ' sf-active' : '') + (hasMenu ? ' sf-drawing-group-trigger' : '')} aria-pressed={hasMenu ? undefined :
                props.current === props.activeTool} title={hasMenu ? label : toolLabel(props.current)}
            aria-label={hasMenu ? label + ': ' + toolLabel(props.current) : toolLabel(props.current)}
            aria-haspopup={hasMenu ? 'menu' : undefined} aria-expanded={hasMenu ? props.open : undefined}
            onClick={(): void => {
                if (!hasMenu) {
                    props.onSelect(props.current);
                } else if (props.activeTool !== props.current) {
                    props.onSelect(props.current);
                } else {
                    props.onOpen(!props.open);
                }
            }}
            onKeyDown={hasMenu ? (e: KeyboardEvent<HTMLButtonElement>): void => {
                if (e.key === 'ArrowRight' || e.key === 'Escape' && props.open) {
                    e.preventDefault();
                    e.stopPropagation();
                    props.onOpen(e.key === 'ArrowRight');
                }
            } : undefined}>
                <DrawingIcon name={props.current} />
            </button>
            {props.open ? (
                <div ref={menu} className="sf-drawing-flyout" role="menu" aria-label={label} onKeyDown={onMenuKey}
                    style={{ position: 'fixed', left: position?.left ?? -9999, top: position?.top ?? -9999,
                        visibility: position ? 'visible' : 'hidden' }}>
                    {props.tools.map((tool: DrawingToolType): JSX.Element => (
                        <button key={tool} type="button" role="menuitemradio" aria-checked={tool === props.activeTool} tabIndex={-1}
                            className={'sf-drawing-flyout-item' + (tool === props.activeTool ? ' sf-active' : '')}
                            onClick={(): void => {
                                props.onSelect(tool);
                                props.onOpen(false);
                                // Picking a tool returns the focus to the group button instead of losing it to the page.
                                document.getElementById(props.id)?.focus();
                            }}>
                            <DrawingIcon name={tool} /><span>{toolLabel(tool)}</span>
                        </button>
                    ))}
                </div>
            ) : null}
        </div>
    );
}

/**
 * Toggle / action button of the palette.
 *
 * @param {ActionProps} props - Properties.
 * @returns {JSX.Element} The button.
 */
function ActionButton(props: ActionProps): JSX.Element {
    return (
        <button type="button" id={props.id} className={'sf-drawing-tool-button' + (props.pressed ? ' sf-active' : '')} title={props.label}
            aria-label={props.label} aria-pressed={props.pressed} aria-disabled={props.disabled} disabled={props.disabled}
            onClick={props.onClick}>
            <DrawingIcon name={props.icon} />
        </button>
    );
}

/** Properties of an action button. */
interface ActionProps {
    id: string;
    label: string;
    icon: keyof typeof TOOLBAR_ICONS;
    pressed?: boolean;
    disabled?: boolean;
    onClick: () => void;
}

/** Magnet modes in toggle order. */
const MAGNET_ORDER: MagnetMode[] = ['None', 'Weak', 'Strong'];

/**
 * Drawing palette: tools grouped by catalog group (with flyout menus) and the Magnet, Stay in Drawing Mode, Lock All,
 * Hide All, Drawing Manager and Remove actions. Arrow keys move between the buttons.
 *
 * @param {DrawingToolbarProps} props - Properties.
 * @returns {JSX.Element} The toolbar.
 */
export function DrawingToolbar(props: DrawingToolbarProps): JSX.Element {
    const root: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState<DrawingGroup | null>(null);
    const [recent, setRecent] = useState<Map<DrawingGroup, DrawingToolType>>(new Map<DrawingGroup, DrawingToolType>());
    const vertical: boolean = (props.orientation ?? 'Vertical') === 'Vertical';
    const id: string = props.id ?? 'sf-drawing-toolbar';
    const select: (tool: DrawingToolType) => void = (tool: DrawingToolType): void => {
        setRecent(new Map<DrawingGroup, DrawingToolType>(recent).set(groupOf(tool), tool));
        props.onToolChange(tool);
    };
    useEffect((): (() => void) | undefined => {
        if (!open) {
            return undefined;
        }
        const close: (e: PointerEvent) => void = (e: PointerEvent): void => {
            if (isPageScrollbarPointer(e)) { return; }
            if (!(e.target instanceof Node) || !root.current?.contains(e.target)) { setOpen(null); }
        };
        document.addEventListener('pointerdown', close, true);
        return (): void => document.removeEventListener('pointerdown', close, true);
    }, [open]);

    // Pointer interactions inside the owning chart make a following body-focused Ctrl+Z belong to the chart; a pointer
    // interaction anywhere else hands the shortcut back to the host page.
    const pointerInside: { current: boolean } = useRef<boolean>(false);

    /**
     * Element that scopes the Undo/Redo shortcuts: the owning Stock Chart, or the toolbar's parent when used standalone.
     *
     * @returns {HTMLElement | null} The scope element.
     */
    const shortcutScope: () => HTMLElement | null = (): HTMLElement | null =>
        root.current?.closest<HTMLElement>('.sf-stock-chart-root') ?? root.current?.parentElement ?? null;

    /**
     * Handles keyboard shortcuts for Undo (Ctrl+Z) and Redo (Ctrl+Y, Ctrl+Shift+Z) that are meant for this chart.
     *
     * @param {KeyboardEvent<HTMLElement>} e - Keyboard event.
     * @returns {void}
     */
    const handleUndoRedoShortcut: (e: KeyboardEvent<HTMLElement>) => void = (e: KeyboardEvent<HTMLElement>): void => {
        if (e.defaultPrevented) { return; }
        const target: HTMLElement | null = e.target instanceof HTMLElement ? e.target : null;
        if (!target) { return; }
        const isEditable: boolean = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' ||
            target.isContentEditable || target.contentEditable === 'true' || target.getAttribute('role') === 'textbox' ||
            target.getAttribute('data-editable') === 'true';
        if (isEditable) { return; }
        const scope: HTMLElement | null = shortcutScope();
        const ownsFocus: boolean = !!scope && scope.contains(target);
        const bodyAfterChartPointer: boolean = (target === document.body || target === document.documentElement) &&
            pointerInside.current;
        if (!ownsFocus && !bodyAfterChartPointer) { return; }

        const mod: boolean = e.ctrlKey || e.metaKey;
        const key: string = e.key.toLowerCase();

        if (mod && key === 'z' && !e.shiftKey && props.canUndo) {
            e.preventDefault();
            props.onUndo?.();
        } else if (mod && (key === 'y' || (key === 'z' && e.shiftKey)) && props.canRedo) {
            e.preventDefault();
            props.onRedo?.();
        }
    };

    // Shortcut listener scoped to this chart; the event keeps propagating to the host page.
    useEffect((): (() => void) => {
        const handler: EventListener = handleUndoRedoShortcut as unknown as EventListener;
        const track: (e: PointerEvent) => void = (e: PointerEvent): void => {
            const scope: HTMLElement | null = shortcutScope();
            pointerInside.current = !!scope && e.target instanceof Node && scope.contains(e.target);
        };
        document.addEventListener('keydown', handler);
        document.addEventListener('pointerdown', track, true);
        return (): void => {
            document.removeEventListener('keydown', handler);
            document.removeEventListener('pointerdown', track, true);
        };
    }, [props.canUndo, props.canRedo, props.onUndo, props.onRedo]);

    const onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void = (event: KeyboardEvent<HTMLDivElement>): void => {
        const keys: string[] = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
        if (keys.indexOf(event.key) < 0 && event.key !== 'Home' && event.key !== 'End') { return; }
        const buttons: HTMLButtonElement[] = Array.from(root.current?.querySelectorAll<HTMLButtonElement>(
            '.sf-drawing-tool-button:not([disabled])') ?? []);
        const index: number = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next: number = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
            (index + (event.key === keys[1] ? 1 : -1) + buttons.length) % buttons.length;
        event.preventDefault();
        buttons.slice(next, next + 1)[0]?.focus();
    };
    const overflow: { before: boolean; after: boolean; update: () => void; scroll: (direction: -1 | 1) => void } =
        usePaletteOverflow(root, vertical);
    const groups: [DrawingGroup, DrawingToolType[]][] = DRAWING_GROUPS.map((g: DrawingGroup): [DrawingGroup, DrawingToolType[]] =>
        [g, props.tools.filter((t: DrawingToolType): boolean => groupOf(t) === g)]).filter((e: [DrawingGroup, DrawingToolType[]]):
    boolean => e[1].length > 0);
    return (
        <div ref={root} id={id} role="toolbar" aria-label="Drawing tools" aria-orientation={vertical ? 'vertical' : 'horizontal'}
            className={'sf-drawing-toolbar' + (vertical ? ' sf-vertical' : '') + (props.className ? ' ' + props.className : '')}
            style={{ overflowX: 'hidden', ...(vertical ? { overflowY: 'auto' } : {}), ...props.style }} onKeyDown={onKeyDown}
            onScroll={overflow.update} dir={props.enableRtl ? 'rtl' : undefined}>
            {overflow.before ? <button type="button" className="sf-drawing-palette-more sf-drawing-palette-more-start" tabIndex={-1}
                aria-label="Show previous drawing tools" title="More tools" style={{ ...MORE_BUTTON_STYLE, top: 0 }}
                onClick={(): void => overflow.scroll(-1)}>▲</button> : null}
            {groups.map(([group, tools]: [DrawingGroup, DrawingToolType[]], index: number): JSX.Element => {
                const current: DrawingToolType = tools.indexOf(props.activeTool) > -1 ? props.activeTool :
                    recent.get(group) ?? tools[0] as DrawingToolType;
                return (
                    <Fragment key={group}>
                        <PaletteGroup id={id + '_' + group} group={group} tools={tools} activeTool={props.activeTool}
                            current={current} open={open === group} vertical={vertical}
                            onOpen={(value: boolean): void => setOpen(value ? group : null)}
                            onSelect={select} />
                        {vertical && index < groups.length - 1 ?
                            <span className="sf-drawing-toolbar-separator" role="separator" /> : null}
                    </Fragment>
                );
            })}
            <span className="sf-drawing-toolbar-separator" role="separator" />
            <ToolbarActions id={id} props={props} />
            {overflow.after ? <button type="button" className="sf-drawing-palette-more sf-drawing-palette-more-end" tabIndex={-1}
                aria-label="Show more drawing tools" title="More tools" style={{ ...MORE_BUTTON_STYLE, bottom: 0 }}
                onClick={(): void => overflow.scroll(1)}>▼</button> : null}
        </div>
    );
}

/** Style of the palette overflow buttons (they stick to the visible edge of the scrolled palette). */
const MORE_BUTTON_STYLE: CSSProperties = {
    position: 'sticky', zIndex: 1, flex: '0 0 auto', width: '100%', minHeight: '18px', padding: 0, border: 0,
    background: 'inherit', color: 'inherit', font: 'inherit', fontSize: '10px', lineHeight: '18px', cursor: 'pointer', opacity: 0.85
};

/**
 * Overflow of a vertical palette that is taller than the chart: whether tools are hidden before or after the visible part,
 * and a scroll by about one visible page. Keyboard focus already scrolls a focused tool into view; the buttons give pointer
 * users the same access (SC-UX-01).
 *
 * @param {RefObject<HTMLDivElement | null>} root - Palette element.
 * @param {boolean} vertical - The palette is vertical.
 * @returns {object} The overflow state, an update handler and the scroll action.
 */
function usePaletteOverflow(root: RefObject<HTMLDivElement | null>, vertical: boolean):
{ before: boolean; after: boolean; update: () => void; scroll: (direction: -1 | 1) => void } {
    const [state, setState] = useState<{ before: boolean; after: boolean }>({ before: false, after: false });
    const update: () => void = (): void => {
        const el: HTMLDivElement | null = root.current;
        const before: boolean = !!el && vertical && el.scrollTop > 1;
        const after: boolean = !!el && vertical && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
        setState((s: { before: boolean; after: boolean }): { before: boolean; after: boolean } =>
            (s.before === before && s.after === after ? s : { before, after }));
    };
    useLayoutEffect((): (() => void) | undefined => {
        const el: HTMLDivElement | null = root.current;
        update();
        if (!el || typeof ResizeObserver === 'undefined') { return undefined; }
        const observer: ResizeObserver = new ResizeObserver(update);
        observer.observe(el);
        return (): void => observer.disconnect();
    }, [vertical]);
    return {
        ...state, update,
        scroll: (direction: -1 | 1): void => {
            const el: HTMLDivElement | null = root.current;
            if (el) { el.scrollTop += direction * Math.max(40, el.clientHeight - 48); update(); }
        }
    };
}

/** Arguments of the toolbar actions. */
interface ToolbarActionsArgs {
    id: string;
    props: DrawingToolbarProps;
}

/**
 * Action buttons of the palette.
 *
 * @param {ToolbarActionsArgs} args - Arguments.
 * @returns {JSX.Element} The buttons.
 */
function ToolbarActions(args: ToolbarActionsArgs): JSX.Element {
    const { id, props } = args;
    const allowDelete: boolean = props.allowDelete ?? true;
    const nextMagnet: MagnetMode = MAGNET_ORDER[(MAGNET_ORDER.indexOf(props.magnet) + 1) % MAGNET_ORDER.length] as MagnetMode;
    return (
        <>
            <ActionButton id={id + '_magnet'} label={'Magnet: ' + (props.magnet === 'None' ? 'Off' : props.magnet)} icon="magnet"
                pressed={props.magnet !== 'None'} onClick={(): void => props.onMagnetChange(nextMagnet)} />
            <ActionButton id={id + '_stay'} label="Stay in drawing mode" icon="stay" pressed={props.stayInDrawingMode}
                onClick={(): void => props.onStayInDrawingModeChange(!props.stayInDrawingMode)} />
            <ActionButton id={id + '_lock'} label="Lock all drawings" icon="lock" pressed={props.allLocked} disabled={!props.hasDrawings}
                onClick={(): void => props.onLockAll(!props.allLocked)} />
            <ActionButton id={id + '_hide'} label="Hide all drawings" icon="hide" pressed={props.allHidden} disabled={!props.hasDrawings}
                onClick={(): void => props.onHideAll(!props.allHidden)} />
            <ActionButton id={id + '_manager'} label="Drawing manager" icon="manager" pressed={props.managerOpen}
                onClick={(): void => props.onManagerToggle(!props.managerOpen)} />
            {allowDelete ? <ActionButton id={id + '_clear'} label="Remove all drawings" icon="clear" disabled={!props.hasDrawings}
                onClick={props.onClearAll} /> : null}
            <span className="sf-drawing-toolbar-separator" role="separator" />
            <ActionButton id={id + '_undo'} label="Undo drawing action (Ctrl+Z)" icon="undo" disabled={!props.canUndo}
                onClick={(): void => props.onUndo?.()} />
            <ActionButton id={id + '_redo'} label="Redo drawing action (Ctrl+Y)" icon="redo" disabled={!props.canRedo}
                onClick={(): void => props.onRedo?.()} />
        </>
    );
}
