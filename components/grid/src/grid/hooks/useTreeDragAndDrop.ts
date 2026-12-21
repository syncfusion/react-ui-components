/**
 * TreeGrid row drag-and-drop hook.
 *
 * Builds on `useDragAndDrop` by supplying an opt-in override that owns drop resolution,
 * drop application and drop indicators for hierarchical data. The base hook continues to
 * own drag transport: which row is being dragged, the drag clone and count badge,
 * autoscroll, selection bookkeeping and the `onRowDragStart` / `onRowDrag` / `onRowDrop`
 * lifecycle. Only drop *semantics* are provided here.
 *
 * All hierarchy behaviour lives in this file:
 * - complete subtree movement (a parent travels with all of its descendants)
 * - `Above` / `Below` / `Child` placement resolved from the pointer band
 * - circular-hierarchy and duplicate-movement prevention
 * - mutation of the hierarchical datasource for both supported tree data modes
 * - expansion-state preservation keyed by stable record identity
 *
 * The normal Grid keeps using `useDragAndDrop` with no overrides, so its behaviour is
 * unchanged.
 *
 * @private
 */
import { RefObject, useCallback, useEffect, useMemo, useRef } from 'react';
import { ContentTableRef, GroupedData } from '../types';
import {
    DragAndDropHandlers,
    DragAndDropOverrides,
    DragOverrideContext,
    DropOverrideContext,
    DragGridEndpoint,
    getDragGridEndpoint
} from './useDragAndDrop';
import {
    TreeDropPosition,
    TreeHierarchyConfig,
    NormalizedTreeRow,
    collectAllRecords,
    collectSubtree,
    detachNode,
    getRecordIdentityAccessor,
    insertNode,
    isInvalidTreeDrop,
    resolveTreeSourceArray,
    computeSourceAfterRemoval,
    computeDestinationAfterInsert,
    registerTreeDragEndpoint,
    getTreeDragEndpoint,
    ITreeDragHooks
} from '../utils/treeDataUtils';
import { TreeGridRow } from '../types/treeData.interfaces';
import { useDragAndDrop } from './useDragAndDrop';
import { useGridComputedProvider, useGridMutableProvider } from '../contexts';

const CSS_ROW_DRAG_INDICATOR_ABOVE: string = 'sf-row-drag-indicator-above';
const CSS_ROW_DRAG_INDICATOR_BELOW: string = 'sf-row-drag-indicator-below';
const CSS_ROW_DRAG_DOTTED_INDICATOR: string = 'sf-row-drag-dotted-indicator';
const CSS_ROW_DRAG_INDENTED_INDICATOR: string = 'sf-row-drag-indented-indicator';
const CSS_ROW_DRAG_INDENTED_CELL: string = 'sf-row-drag-indented-cell';
const CSS_ROW_DRAG_INDENTED_LINE: string = 'sf-row-drag-indented-line';
/** Every indicator class the TreeGrid drag flow owns. Exactly one may be active at a time. */
const CSS_ROW_DRAG_INDICATORS: string[] = [
    CSS_ROW_DRAG_INDICATOR_ABOVE,
    CSS_ROW_DRAG_INDICATOR_BELOW,
    CSS_ROW_DRAG_DOTTED_INDICATOR,
    CSS_ROW_DRAG_INDENTED_INDICATOR
];
const CSS_ROW_DRAG_NOT_ALLOWED: string = 'sf-row-drag-not-allowed';
const CSS_ROW_DRAG_CLONE: string = 'sf-row-dragclone';
const CSS_ROW_DRAG_NOT_ALLOWED_ICON: string = 'sf-row-drag-not-allowed-icon';
const CSS_ROW_DRAG_NOT_ALLOWED_ICON_HOST: string = 'sf-row-drag-not-allowed-icon-host';
const CSS_ROW_DRAG_NOT_ALLOWED_ICON_ANCHOR: string = 'sf-row-drag-not-allowed-icon-anchor';
const NOT_ALLOWED_STYLE_ID: string = 'sf-tree-drag-not-allowed-style';
const NOT_ALLOWED_STYLE: string =
    '.' + CSS_ROW_DRAG_NOT_ALLOWED + ' { cursor: not-allowed !important; }\n' +
    '.' + CSS_ROW_DRAG_NOT_ALLOWED + ' .sf-row-drag-handle { cursor: not-allowed !important; }\n' +
    '.' + CSS_ROW_DRAG_CLONE + ' span.' + CSS_ROW_DRAG_NOT_ALLOWED_ICON_ANCHOR + ' {' +
    ' align-items: center; display: inline-flex; gap: 4px; justify-content: center; vertical-align: middle; }\n' +
    '.' + CSS_ROW_DRAG_CLONE + ' .' + CSS_ROW_DRAG_NOT_ALLOWED_ICON + ' {' +
    ' border: 2px solid currentColor; border-radius: 50%; box-sizing: border-box; color: #b3261e;' +
    ' display: inline-flex; flex: 0 0 20px; height: 20px; pointer-events: none; position: relative; width: 20px; }\n' +
    '.' + CSS_ROW_DRAG_CLONE + ' .' + CSS_ROW_DRAG_NOT_ALLOWED_ICON + '::after {' +
    ' background-color: currentColor; content: ""; height: 2px; left: 1px; position: absolute;' +
    ' top: calc(50% - 1px); transform: rotate(-45deg); width: calc(100% - 2px); }\n';

function ensureNotAllowedStyle(): void {
    if (typeof document === 'undefined') {
        return;
    }
    if (document.getElementById(NOT_ALLOWED_STYLE_ID)) {
        return;
    }
    const style: HTMLStyleElement = document.createElement('style');
    style.id = NOT_ALLOWED_STYLE_ID;
    style.textContent = NOT_ALLOWED_STYLE;
    document.head.appendChild(style);
}

/** Fraction of the target row occupied by the `Above` band. */
const ABOVE_BAND: number = 0.25;
/** Fraction of the target row marking the start of the `Below` band; the middle is `Child`. */
const BELOW_BAND: number = 0.75;

/**
 * Per-grid drag state captured while the pointer moves and consumed on drop.
 *
 * @private
 */
interface TreeDragSession<T> {
    position: TreeDropPosition | null;
    targetRow: HTMLTableRowElement | null;
    targetIndex: number;
    fromIndex: number;
    draggedRecords: T[];
}

/**
 * Resolves the drop position from the pointer's vertical offset within the target row.
 *
 * The top 25% resolves to `Above`, the bottom 25% to `Below`, and the middle 50% to
 * `Child`. Boundaries are deterministic: a pointer exactly on either band edge resolves
 * to `Child`.
 *
 * @param {number} clientY - Pointer vertical coordinate.
 * @param {DOMRect} rect - Bounding rectangle of the target row.
 * @returns {TreeDropPosition} The resolved drop position.
 */
export function resolveTreeDropPosition(clientY: number, rect: DOMRect): TreeDropPosition {
    const height: number = rect.height;
    if (!height || height <= 0) {
        return 'child';
    }
    const ratio: number = (clientY - rect.top) / height;
    if (ratio < ABOVE_BAND) {
        return 'above';
    }
    if (ratio > BELOW_BAND) {
        return 'below';
    }
    return 'child';
}

/**
 * Reads the hierarchical datasource that `useTreeData` normalizes from.
 *
 * `useTreeData` is invoked with `props.dataSource` when the caller passes an array, and
 * `useRender` re-seeds from `dataManager.dataSource.json` when the caller passes a
 * `DataManager`. Mutating the resolved array in place keeps both paths consistent,
 * because `useTreeData`'s normalization memo depends on that array identity.
 *
 * @param {object} provider - Provider value carrying the datasource.
 * @param {unknown} provider.dataSource - Source value from the grid provider.
 * @returns {TreeGridRow[] | null} The hierarchical source array, or null when unavailable.
 */
function getTreeSource(provider: { dataSource?: unknown } | undefined): TreeGridRow[] | null {
    return resolveTreeSourceArray<TreeGridRow>(provider?.dataSource);
}

/**
 * Supplies row drag-and-drop handlers for a TreeGrid.
 *
 * @template T - Data type for grid rows
 * @param {RefObject<ContentTableRef<T>>} contentTableRef - Reference to the content table.
 * @returns {DragAndDropHandlers} Drag-and-drop handlers for hierarchical movement.
 */
export const useTreeDragAndDrop: <T>(contentTableRef: RefObject<ContentTableRef<T>>) => DragAndDropHandlers = <T, >(
    contentTableRef: RefObject<ContentTableRef<T>>
): DragAndDropHandlers => {
    const { id, dataSource } = useGridComputedProvider<T>();
    const { treeModule, currentViewData, treeDataSettings } = useGridMutableProvider<T>();
    const sessionRef: RefObject<TreeDragSession<T> | null> = useRef<TreeDragSession<T> | null>(null);
    const indicatorRowRef: RefObject<HTMLTableRowElement | null> = useRef<HTMLTableRowElement | null>(null);
    const indicatorLineRef: RefObject<HTMLSpanElement | null> = useRef<HTMLSpanElement | null>(null);

    const removeNotAllowedCloneIcon: () => void = useCallback((): void => {
        const sourceGrid: HTMLElement | null = id && typeof document !== 'undefined'
            ? document.getElementById(id) : null;
        const iconHost: HTMLElement | null =
            sourceGrid?.querySelector<HTMLElement>('.' + CSS_ROW_DRAG_NOT_ALLOWED_ICON_HOST) ?? null;
        const anchor: HTMLElement | null = iconHost?.parentElement ?? null;
        iconHost?.remove();
        anchor?.classList.remove(CSS_ROW_DRAG_NOT_ALLOWED_ICON_ANCHOR);
    }, [id]);

    const showNotAllowedCloneIcon: () => void = useCallback((): void => {
        if (!id || typeof document === 'undefined') {
            return;
        }
        const sourceGrid: HTMLElement | null = document.getElementById(id);
        const cloneRow: HTMLTableRowElement | null =
            sourceGrid?.querySelector<HTMLTableRowElement>('.' + CSS_ROW_DRAG_CLONE) ?? null;
        if (!cloneRow || cloneRow.querySelector('.' + CSS_ROW_DRAG_NOT_ALLOWED_ICON)) {
            return;
        }
        const dragCell: HTMLElement | null = cloneRow.querySelector<HTMLElement>('td.sf-row-drag-cell');
        const anchor: HTMLElement = dragCell?.querySelector<HTMLElement>(':scope > span') ??
            dragCell ?? cloneRow.querySelector<HTMLElement>('td:first-child') ?? cloneRow;
        const iconHost: HTMLSpanElement = cloneRow.ownerDocument.createElement('span');
        iconHost.className = CSS_ROW_DRAG_NOT_ALLOWED_ICON_HOST + ' ' + CSS_ROW_DRAG_NOT_ALLOWED_ICON;
        iconHost.setAttribute('role', 'img');
        iconHost.setAttribute('aria-label', 'Drop not allowed');
        anchor.classList.add(CSS_ROW_DRAG_NOT_ALLOWED_ICON_ANCHOR);
        anchor.appendChild(iconHost);
    }, [id]);

    const removeIndentedDropIndicator: () => void = useCallback((): void => {
        const line: HTMLSpanElement | null = indicatorLineRef.current;
        if (line) {
            line.parentElement?.classList.remove(CSS_ROW_DRAG_INDENTED_CELL);
            line.remove();
            indicatorLineRef.current = null;
        }
    }, []);

    const showIndentedDropIndicator: (row: HTMLTableRowElement, position: TreeDropPosition) => boolean = useCallback(
        (row: HTMLTableRowElement, position: TreeDropPosition): boolean => {
            const treeCell: HTMLElement | null = row.querySelector<HTMLElement>('.sf-tree-cell');
            const cell: HTMLTableCellElement | null = treeCell?.closest('td.sf-cell') ?? null;
            const content: Element | null = treeCell?.lastElementChild ?? null;
            const view: Window | null = row.ownerDocument.defaultView;
            if (!treeCell || !cell || !content || !view) {
                removeIndentedDropIndicator();
                return false;
            }

            const rowRect: DOMRect = row.getBoundingClientRect();
            const cellRect: DOMRect = cell.getBoundingClientRect();
            const contentRect: DOMRect = content.getBoundingClientRect();
            const cellStyle: CSSStyleDeclaration = view.getComputedStyle(cell);
            const borderLeft: number = Number.parseFloat(cellStyle.borderLeftWidth) || 0;
            const borderTop: number = Number.parseFloat(cellStyle.borderTopWidth) || 0;
            const contentStart: number = contentRect.left;
            const lineWidth: number = Math.max(0, rowRect.right - contentStart);
            if (!lineWidth) {
                removeIndentedDropIndicator();
                return false;
            }

            let line: HTMLSpanElement | null = indicatorLineRef.current;
            if (!line || line.parentElement !== cell || line.dataset.position !== position) {
                removeIndentedDropIndicator();
                line = row.ownerDocument.createElement('span');
                line.className = CSS_ROW_DRAG_INDENTED_LINE;
                line.setAttribute('aria-hidden', 'true');
                line.style.pointerEvents = 'none';
                line.dataset.position = position;
                cell.classList.add(CSS_ROW_DRAG_INDENTED_CELL);
                cell.appendChild(line);
                indicatorLineRef.current = line;
            }
            line.style.left = `${contentStart - cellRect.left - borderLeft}px`;
            line.style.width = `${lineWidth}px`;
            line.style.height = '2px';
            line.style.top = position === 'above'
                ? `${rowRect.top - cellRect.top - borderTop}px`
                : `${rowRect.bottom - cellRect.top - borderTop - 2}px`;
            return true;
        }, [removeIndentedDropIndicator]
    );

    const removeIndicators: () => void = useCallback((): void => {
        removeIndentedDropIndicator();
        removeNotAllowedCloneIcon();
        if (indicatorRowRef.current) {
            for (const className of CSS_ROW_DRAG_INDICATORS) {
                indicatorRowRef.current.classList.remove(className);
            }
            indicatorRowRef.current.classList.remove(CSS_ROW_DRAG_NOT_ALLOWED);
            indicatorRowRef.current = null;
        }
    }, [removeIndentedDropIndicator, removeNotAllowedCloneIcon]);

    const buildConfig: (source: TreeGridRow[]) => TreeHierarchyConfig<TreeGridRow> | null = useCallback(
        (source: TreeGridRow[]): TreeHierarchyConfig<TreeGridRow> | null => {
            if (!treeDataSettings?.enabled) {
                return null;
            }
            if (treeDataSettings.treeDataChildrenField) {
                return {
                    childrenField: treeDataSettings.treeDataChildrenField,
                    roots: source,
                    records: source
                };
            }
            if (treeDataSettings.treeDataIdMapping && treeDataSettings.treeDataParentIdField) {
                return {
                    parentIdField: treeDataSettings.treeDataParentIdField,
                    idField: treeDataSettings.treeDataIdMapping,
                    roots: source,
                    records: source
                };
            }
            return null;
        }, [treeDataSettings]);

    const identityOf: ((record: TreeGridRow) => string) | null = useMemo(
        (): ((record: TreeGridRow) => string) | null => {
            const source: TreeGridRow[] | null = getTreeSource({ dataSource });
            return getRecordIdentityAccessor(source ?? [], treeDataSettings?.treeDataIdMapping);
        }, [dataSource, treeDataSettings?.treeDataIdMapping]);

    const findRecordForRow: (row: Element | null, dropIndex?: number) => TreeGridRow | null = useCallback(
        (row: Element | null, dropIndex?: number): TreeGridRow | null => {
            const source: TreeGridRow[] | null = getTreeSource({ dataSource });
            if (!row || !source) {
                return null;
            }
            // `aria-rowindex` is not the rendered-view position in this Grid, so prefer the
            // index the base hook already resolved against the content rows. Only fall back
            // to the DOM attribute when no index was supplied.
            let index: number = dropIndex ?? -1;
            if (index < 0) {
                const rawIndex: string | null = row.getAttribute('aria-rowindex');
                index = rawIndex ? parseInt(rawIndex, 10) - 1 : -1;
            }
            if (index < 0) {
                return null;
            }
            // The base hook indexes the flattened content view, which is what the grid renders.
            // eslint-disable-next-line security/detect-object-injection
            const renderedRow: TreeGridRow | undefined = currentViewData?.[index] as TreeGridRow;
            if (!renderedRow) {
                return null;
            }
            // The source root array holds only top-level records in nested mode, so a
            // root-only lookup would miss every child target. Walk the whole hierarchy.
            const cfg: TreeHierarchyConfig<TreeGridRow> | null = buildConfig(source);
            const allRecords: TreeGridRow[] = cfg
                ? collectAllRecords(source, cfg)
                : source;
            if (identityOf) {
                const renderedId: string = identityOf(renderedRow);
                const match: TreeGridRow | undefined = allRecords.find(
                    (record: TreeGridRow): boolean => identityOf(record) === renderedId);
                if (match) {
                    return match;
                }
            }
            return allRecords.find((record: TreeGridRow): boolean => record === renderedRow)
                ?? allRecords.find((record: TreeGridRow): boolean => record.treeKey === renderedRow.treeKey)
                ?? null;
        }, [buildConfig, currentViewData, dataSource, identityOf]);

    const findRecordByIdentity: (record: TreeGridRow) => TreeGridRow | null = useCallback(
        (record: TreeGridRow): TreeGridRow | null => {
            const source: TreeGridRow[] | null = getTreeSource({ dataSource });
            if (!source) {
                return null;
            }
            // Search the whole hierarchy, not just the root collection. In nested mode a
            // dragged record is frequently a child stored inside its parent, so a
            // root-only lookup would never resolve it and the drop would be dropped.
            const cfg: TreeHierarchyConfig<TreeGridRow> | null = buildConfig(source);
            const allRecords: TreeGridRow[] = cfg
                ? collectAllRecords(source, cfg)
                : source;
            if (identityOf) {
                const id: string = identityOf(record);
                const match: TreeGridRow | undefined = allRecords.find(
                    (item: TreeGridRow): boolean => identityOf(item) === id);
                if (match) {
                    return match;
                }
            }
            return allRecords.find((item: TreeGridRow): boolean => item === record) ?? null;
        }, [buildConfig, dataSource, identityOf]);

    /**
     * Resolves this grid's own target record from one of its own rendered rows.
     *
     * The index addresses this grid's own flattened content view, so a sibling TreeGrid can
     * ask this grid to identify the row the pointer is over without ever consulting the
     * sibling's data. The returned record is this grid's own object, which is what the
     * hierarchy helpers expect when they insert into this grid.
     *
     * @param {Element} row - A rendered row belonging to this grid.
     * @param {number} index - Index of the row within this grid's content view.
     * @returns {TreeGridRow | null} This grid's record for the row, or null when unresolved.
     */
    const resolveOwnTargetRecord: (row: Element, index: number) => TreeGridRow | null = useCallback(
        (row: Element, index: number): TreeGridRow | null => {
            const source: TreeGridRow[] | null = getTreeSource({ dataSource });
            if (!row || !source) {
                return null;
            }
            let rowIndex: number = index ?? -1;
            if (rowIndex < 0) {
                const rawIndex: string | null = row.getAttribute('aria-rowindex');
                rowIndex = rawIndex ? parseInt(rawIndex, 10) - 1 : -1;
            }
            if (rowIndex < 0) {
                return null;
            }
            // eslint-disable-next-line security/detect-object-injection
            const renderedRow: TreeGridRow | undefined = currentViewData?.[rowIndex] as TreeGridRow;
            if (!renderedRow) {
                return null;
            }
            const cfg: TreeHierarchyConfig<TreeGridRow> | null = buildConfig(source);
            const allRecords: TreeGridRow[] = cfg ? collectAllRecords(source, cfg) : source;
            if (identityOf) {
                const renderedId: string = identityOf(renderedRow);
                const match: TreeGridRow | undefined = allRecords.find(
                    (record: TreeGridRow): boolean => identityOf(record) === renderedId);
                if (match) {
                    return match;
                }
            }
            return allRecords.find((record: TreeGridRow): boolean => record === renderedRow)
                ?? allRecords.find((record: TreeGridRow): boolean => record.treeKey === renderedRow.treeKey)
                ?? null;
        }, [buildConfig, currentViewData, dataSource, identityOf]);

    const resolveOwnTargetLevel: (row: Element, index: number) => number | null = useCallback(
        (row: Element, index: number): number | null => {
            let rowIndex: number = index ?? -1;
            if (rowIndex < 0) {
                const rawIndex: string | null = row.getAttribute('aria-rowindex');
                rowIndex = rawIndex ? parseInt(rawIndex, 10) - 1 : -1;
            }
            if (rowIndex < 0) {
                return null;
            }
            // The rendered view contains normalized tree metadata; source records do not
            // necessarily carry `treeLevel` in nested-data mode.
            // eslint-disable-next-line security/detect-object-injection
            const renderedRow: TreeGridRow | undefined = currentViewData?.[rowIndex] as TreeGridRow;
            const level: number | undefined = renderedRow?.treeLevel;
            return typeof level === 'number' && Number.isFinite(level) ? level : null;
        }, [currentViewData]);

    const lastRootIndex: number = useMemo((): number => {
        for (let index: number = (currentViewData?.length ?? 0) - 1; index >= 0; index--) {
            // eslint-disable-next-line security/detect-object-injection
            const row: TreeGridRow | undefined = currentViewData?.[index] as TreeGridRow | undefined;
            if (row?.treeLevel === 0) {
                return index;
            }
        }
        return -1;
    }, [currentViewData]);

    const resolveTrailingRootTarget: (
        grid: Element,
        clientY: number
    ) => { row: HTMLTableRowElement; index: number } | null = useCallback(
        (grid: Element, clientY: number): { row: HTMLTableRowElement; index: number } | null => {
            const lastRenderedRow: Element | null =
                grid.querySelector('.sf-grid-content tbody')?.lastElementChild ?? null;
            if (!lastRenderedRow?.matches('.sf-grid-content-row') ||
                clientY < lastRenderedRow.getBoundingClientRect().bottom) {
                return null;
            }

            const rootIndex: number = lastRootIndex;
            if (rootIndex < 0) {
                return null;
            }

            const topPinnedRowCount: number = grid.querySelectorAll('tr.sf-pinned-row-top').length;
            const ariaRowIndex: number = rootIndex + topPinnedRowCount + 1;
            const rootRow: HTMLTableRowElement | null = grid.querySelector<HTMLTableRowElement>(
                `.sf-grid-content-row[aria-rowindex="${ariaRowIndex}"]`);
            return rootRow ? { row: rootRow, index: rootIndex } : null;
        }, [lastRootIndex]);

    /**
     * Replaces this grid's own authoritative collection.
     *
     * The grid's authoritative collection is its `DataManager`'s json. Replacing it keeps the
     * datasource, the tree normalizer, the rendered view and `gridRef.treeNormalizedData`
     * pointed at the same hierarchy. The tree normalizer holds its own reference to the
     * collection, so it is updated directly as well.
     *
     * @param {TreeGridRow[]} next - The next authoritative collection.
     */
    const replaceOwnSourceData: (next: TreeGridRow[]) => void = useCallback((next: TreeGridRow[]): void => {
        const endpoint: DragGridEndpoint<TreeGridRow> | undefined = id ? getDragGridEndpoint<TreeGridRow>(id) : undefined;
        if (endpoint?.replaceSourceData) {
            endpoint.replaceSourceData(next as (TreeGridRow | GroupedData<TreeGridRow>)[]);
        }
        treeModule?.setTreeSourceData?.(next);
    }, [id, treeModule]);

    /**
     * Registers this grid's drag hooks so a sibling TreeGrid can address it.
     *
     * The hooks expose this grid's authoritative source, its identity accessor, its
     * hierarchy configuration and the seams that republish its view. They carry no
     * hierarchy semantics themselves — the caller owns the move.
     */
    useEffect((): (() => void) => {
        if (!id) {
            return (): void => { /* no grid id to register under */ };
        }
        const hooks: ITreeDragHooks<TreeGridRow> = {
            getSource: (): TreeGridRow[] => getTreeSource({ dataSource }) ?? [],
            identityOf,
            buildConfig,
            refreshTreeData: (): void => { treeModule?.refreshTreeData?.(); },
            queueExpansionRemap: (
                identityExpansion: Map<string, boolean>,
                forceExpand: Set<string>,
                identityAccessor?: (record: Record<string, unknown>) => string
            ): void => { treeModule?.queueExpansionRemap?.(identityExpansion, forceExpand, identityAccessor); },
            getExpandedKeys: (): Set<string> => treeModule?.expandedKeys ?? new Set<string>(),
            getNormalizedData: (): NormalizedTreeRow[] => treeModule?.normalizedData ?? [],
            replaceSourceData: replaceOwnSourceData,
            resolveTargetRecord: resolveOwnTargetRecord,
            resolveTargetLevel: resolveOwnTargetLevel,
            resolveTrailingRootTarget
        };
        return registerTreeDragEndpoint<TreeGridRow>(id, hooks);
    }, [
        buildConfig, dataSource, id, identityOf, replaceOwnSourceData,
        resolveOwnTargetLevel, resolveOwnTargetRecord, resolveTrailingRootTarget, treeModule
    ]);

    const captureExpansionState: (
        position: TreeDropPosition, newParent: TreeGridRow
    ) => void = useCallback((
        position: TreeDropPosition, newParent: TreeGridRow
    ): void => {
        const queue: ((
            identityExpansion: Map<string, boolean>,
            forceExpand: Set<string>,
            identityAccessor?: (record: Record<string, unknown>) => string
        ) => void) | undefined = treeModule?.queueExpansionRemap;
        if (!queue) {
            return;
        }
        // Capture the current expansion state of every record, keyed by stable
        // record identity. Only the moving records need preservation across the
        // rebuild, but every record has a new treeKey after re-normalization,
        // so we remap the entire expansion set by identity rather than picking
        // and choosing which subtree to remember.
        const expandedKeys: Set<string> = treeModule?.expandedKeys ?? new Set<string>();
        const normalizedData: NormalizedTreeRow[] = treeModule?.normalizedData ?? [];
        const identityExpansion: Map<string, boolean> = new Map<string, boolean>();
        for (const row of normalizedData) {
            const id: string = identityOf ? identityOf(row) : row.treeKey;
            identityExpansion.set(id, expandedKeys.has(row.treeKey));
        }
        const forceExpand: Set<string> = new Set<string>();
        if (position === 'child' && identityOf) {
            forceExpand.add(identityOf(newParent));
        }
        queue(identityExpansion, forceExpand, identityOf
            ? (record: Record<string, unknown>): string => identityOf(record as TreeGridRow)
            : undefined);
    }, [identityOf, treeModule]);

    const resolveDropTarget: (context: DragOverrideContext<T>) => Element | null = useCallback(
        (context: DragOverrideContext<T>): Element | null => {
            if (context.isPinnedTarget) {
                removeIndicators();
                sessionRef.current = null;
                return null;
            }
            // A connected grid that holds no rows is still a valid drop area: the dragged
            // record becomes a root record there. Such a destination has no content row
            // to resolve a position against, so the grid element itself is the target.
            //
            // A populated grid accepts trailing whitespace below its rendered rows as a
            // Below drop on its final root. Other blank areas remain invalid. The
            // destination's own collection and rendered rows determine the target.
            const emptyDestinationHooks: ITreeDragHooks<TreeGridRow> | undefined =
                context.isCrossGrid && context.targetGridId
                    ? getTreeDragEndpoint<TreeGridRow>(context.targetGridId)
                    : undefined;
            const hasNoRows: boolean = emptyDestinationHooks ?
                (emptyDestinationHooks.getSource() ?? []).length === 0 : false;
            const isEmptyDestination: boolean = context.isCrossGrid && !!context.targetGrid &&
                context.dropIndex < 0 && !context.targetRow && hasNoRows;
            let row: HTMLTableRowElement | null = context.targetRow as HTMLTableRowElement | null;
            let targetIndex: number = context.dropIndex;
            let position: TreeDropPosition | null = null;
            if (context.dropIndex < 0 && !context.targetRow && !isEmptyDestination) {
                const trailingTarget: { row: HTMLTableRowElement; index: number } | null =
                    context.targetGrid && context.isSameGrid
                        ? resolveTrailingRootTarget(context.targetGrid, context.event?.clientY ?? 0)
                        : context.targetGrid && context.isCrossGrid
                            ? emptyDestinationHooks?.resolveTrailingRootTarget?.(
                                context.targetGrid, context.event?.clientY ?? 0) ?? null
                            : null;
                if (trailingTarget) {
                    row = trailingTarget.row;
                    targetIndex = trailingTarget.index;
                    position = 'below';
                } else {
                    removeIndicators();
                    sessionRef.current = null;
                    return null;
                }
            }
            if (isEmptyDestination) {
                // The empty destination accepts the dragged records as root records.
                removeIndicators();
                sessionRef.current = {
                    position: 'child',
                    targetRow: null,
                    targetIndex: -1,
                    fromIndex: context.fromIndex,
                    draggedRecords: context.draggedRecords ?? []
                };
                indicatorRowRef.current = null;
                return context.targetGrid as Element;
            }
            if (!row) {
                removeIndicators();
                sessionRef.current = null;
                return null;
            }
            if (!position) {
                const rect: DOMRect = row.getBoundingClientRect();
                position = resolveTreeDropPosition(context.event?.clientY ?? 0, rect);
            }

            // Resolve moving records from the base hook's draggedRecords so we can
            // compute real-time validity on every mouse move, not just on drop.
            let target: TreeGridRow | null = null;
            let targetLevel: number | null = null;
            const draggedRoots: TreeGridRow[] = [];
            let config: TreeHierarchyConfig<TreeGridRow> | null = null;
            const source: TreeGridRow[] | null = getTreeSource({ dataSource });
            // When the pointer is over a sibling TreeGrid, that grid resolves its own
            // target record from its own rendered rows. The source grid must never
            // interpret the destination's row index against its own content view.
            const destinationHooks: ITreeDragHooks<TreeGridRow> | undefined = emptyDestinationHooks;
            if (source && source.length) {
                config = buildConfig(source);
                if (config) {
                    target = destinationHooks
                        ? destinationHooks.resolveTargetRecord(row, targetIndex)
                        : findRecordForRow(row, targetIndex);
                    targetLevel = destinationHooks
                        ? destinationHooks.resolveTargetLevel?.(row, targetIndex) ?? target?.treeLevel ?? null
                        : resolveOwnTargetLevel(row, targetIndex);
                    for (const record of (context.draggedRecords ?? []) as TreeGridRow[]) {
                        const match: TreeGridRow | null = findRecordByIdentity(record);
                        if (match && !draggedRoots.includes(match)) {
                            draggedRoots.push(match);
                        }
                    }
                }
            }

            // The moving records belong to this grid's hierarchy, so the cycle and
            // self-drop checks run against this grid's configuration. The target belongs
            // to the other grid, so it can never be one of the moving records.
            // The validation works on the moving roots, because each root travels with
            // its complete subtree.
            const isInvalid: boolean = !!target && !!config
                && draggedRoots.length > 0
                && isInvalidTreeDrop(draggedRoots, target, config);

            // Clear any previously applied indicator on the previous target row.
            if (indicatorRowRef.current && indicatorRowRef.current !== row) {
                for (const className of CSS_ROW_DRAG_INDICATORS) {
                    indicatorRowRef.current.classList.remove(className);
                }
                indicatorRowRef.current.classList.remove(CSS_ROW_DRAG_NOT_ALLOWED);
            }
            const resolvedTargetLevel: number = targetLevel ?? target?.treeLevel ?? 0;
            const isNestedSibling: boolean = position !== 'child' && !!target && resolvedTargetLevel > 0;
            if (isInvalid || !isNestedSibling) {
                removeIndentedDropIndicator();
            }
            // Clear all indicator classes from the new target before reapplying.
            for (const className of CSS_ROW_DRAG_INDICATORS) {
                row.classList.remove(className);
            }
            row.classList.remove(CSS_ROW_DRAG_NOT_ALLOWED);

            if (isInvalid) {
                ensureNotAllowedStyle();
                showNotAllowedCloneIcon();
                row.classList.add(CSS_ROW_DRAG_NOT_ALLOWED);
                indicatorRowRef.current = row;
                sessionRef.current = null;
                return row;
            }
            removeNotAllowedCloneIcon();
            if (position === 'child') {
                row.classList.add(CSS_ROW_DRAG_DOTTED_INDICATOR);
            } else if (position === 'above') {
                row.classList.add(CSS_ROW_DRAG_INDICATOR_ABOVE);
            } else {
                row.classList.add(CSS_ROW_DRAG_INDICATOR_BELOW);
            }
            if (isNestedSibling) {
                row.classList.add(CSS_ROW_DRAG_INDENTED_INDICATOR);
                showIndentedDropIndicator(row, position);
            }
            indicatorRowRef.current = row;
            sessionRef.current = {
                position,
                targetRow: row,
                targetIndex,
                fromIndex: context.fromIndex,
                draggedRecords: context.draggedRecords ?? []
            };
            return row;
        }, [
            buildConfig, dataSource, findRecordByIdentity, findRecordForRow,
            removeIndentedDropIndicator, removeIndicators, removeNotAllowedCloneIcon,
            resolveOwnTargetLevel, resolveTrailingRootTarget, showIndentedDropIndicator,
            showNotAllowedCloneIcon
        ]);

    /**
     * Resolves the moving roots for a drag, preserving the order they were selected in.
     *
     * A selected record that is a descendant of another selected root is dropped from the
     * result, because it already travels inside that root's subtree. This keeps each
     * complete subtree moving exactly once and prevents duplicated descendants.
     *
     * @param {T[]} draggedRecords - The records the base hook reported as dragged.
     * @param {TreeGridRow[]} source - The source grid's authoritative hierarchy.
     * @param {TreeHierarchyConfig<TreeGridRow>} config - Active hierarchy configuration.
     * @returns {TreeGridRow[]} The moving roots, in selection order.
     */
    const resolveMovingRoots: (
        draggedRecords: T[], source: TreeGridRow[], config: TreeHierarchyConfig<TreeGridRow>
    ) => TreeGridRow[] = useCallback(
        (draggedRecords: T[], source: TreeGridRow[], config: TreeHierarchyConfig<TreeGridRow>): TreeGridRow[] => {
            const allRecords: TreeGridRow[] = collectAllRecords(source, config);
            const roots: TreeGridRow[] = [];
            const coveredIdentities: Set<string> = new Set<string>();
            for (const record of draggedRecords as TreeGridRow[]) {
                const match: TreeGridRow | undefined = identityOf
                    ? allRecords.find((item: TreeGridRow): boolean => identityOf(item) === identityOf(record))
                    : allRecords.find((item: TreeGridRow): boolean => item === record);
                if (!match || roots.includes(match)) {
                    continue;
                }
                // A record already carried by an accepted root must not move a second time.
                const identity: string = identityOf ? identityOf(match) : match.treeKey;
                if (coveredIdentities.has(identity)) {
                    continue;
                }
                roots.push(match);
                for (const descendant of collectSubtree(match, config)) {
                    coveredIdentities.add(identityOf ? identityOf(descendant) : descendant.treeKey);
                }
            }
            return roots;
        }, [identityOf]);

    /**
     * Captures a grid's expansion state keyed by stable record identity.
     *
     * @param {ITreeDragHooks<TreeGridRow>} hooks - The grid's registered drag hooks.
     * @returns {Map<string, boolean>} Identity to expanded-state map.
     */
    const readExpansionByIdentity: (
        hooks: ITreeDragHooks<TreeGridRow>
    ) => Map<string, boolean> = useCallback(
        (hooks: ITreeDragHooks<TreeGridRow>): Map<string, boolean> => {
            const expandedKeys: Set<string> = hooks.getExpandedKeys();
            const normalizedData: NormalizedTreeRow[] = hooks.getNormalizedData();
            const identityExpansion: Map<string, boolean> = new Map<string, boolean>();
            for (const row of normalizedData) {
                const id: string = hooks.identityOf ? hooks.identityOf(row) : row.treeKey;
                identityExpansion.set(id, expandedKeys.has(row.treeKey));
            }
            return identityExpansion;
        }, []);

    /**
     * Performs a cross-grid hierarchy move between two TreeGrids.
     *
     * The move is computed before anything is committed. Both next hierarchies are derived
     * from the current source collections without mutating them, so a rejected or failed
     * move leaves both grids untouched. Only once both next states exist are they committed,
     * and a failure while committing the second grid restores the first grid's original
     * collection.
     *
     * @param {DropOverrideContext<T>} context - The drop context supplied by the base hook.
     * @param {TreeDragSession<T>} session - The captured drag session.
     * @returns {boolean} True when both grids were updated successfully.
     */
    const applyCrossGridDrop: (
        context: DropOverrideContext<T>, session: TreeDragSession<T>
    ) => boolean = useCallback(
        (context: DropOverrideContext<T>, session: TreeDragSession<T>): boolean => {
            const destinationId: string | null = context.targetGridId;
            if (!destinationId) {
                return false;
            }
            const destinationHooks: ITreeDragHooks<TreeGridRow> | undefined =
                getTreeDragEndpoint<TreeGridRow>(destinationId);
            if (!destinationHooks) {
                return false;
            }
            const sourceCollection: TreeGridRow[] = getTreeSource({ dataSource }) ?? [];
            const sourceConfig: TreeHierarchyConfig<TreeGridRow> | null = buildConfig(sourceCollection);
            if (!sourceConfig || !sourceCollection.length) {
                return false;
            }
            const destinationCollection: TreeGridRow[] = destinationHooks.getSource() ?? [];
            const destinationConfig: TreeHierarchyConfig<TreeGridRow> | null =
                destinationHooks.buildConfig(destinationCollection);
            if (!destinationConfig) {
                return false;
            }

            // The destination resolves its own target record and its own drop position.
            // An empty destination has no target row, so the dragged records become its
            // root records.
            const isEmptyDestination: boolean = destinationCollection.length === 0;
            const target: TreeGridRow | null = isEmptyDestination ? null :
                destinationHooks.resolveTargetRecord(session.targetRow as Element, session.targetIndex);
            if (!isEmptyDestination && !target) {
                return false;
            }
            const position: TreeDropPosition = isEmptyDestination ? 'child' : session.position;

            // Resolve the moving roots against the source hierarchy, preserving selection order.
            const draggedRoots: TreeGridRow[] = resolveMovingRoots(
                session.draggedRecords as T[], sourceCollection, sourceConfig);
            if (!draggedRoots.length) {
                return false;
            }
            const movingRecords: TreeGridRow[] = [];
            for (const root of draggedRoots) {
                for (const entry of collectSubtree(root, sourceConfig)) {
                    if (!movingRecords.includes(entry)) {
                        movingRecords.push(entry);
                    }
                }
            }

            // Validate before computing anything. The moving roots belong to the source
            // hierarchy, so their subtrees are walked with the source configuration. The
            // target belongs to the destination, so a self-drop or a cycle inside the
            // destination is impossible for this transfer; what must be rejected is a
            // destination that already holds one of the moving identities.
            // An empty destination has no target, so there is nothing to collide with.
            if (!isEmptyDestination && isInvalidTreeDrop(draggedRoots, target, sourceConfig)) {
                return false;
            }
            // A record identity must not already exist in the destination, otherwise the
            // destination would hold two records that resolve to the same identity.
            if (destinationHooks.identityOf) {
                const destinationIdentities: Set<string> = new Set<string>();
                for (const record of collectAllRecords(destinationCollection, destinationConfig)) {
                    destinationIdentities.add(destinationHooks.identityOf(record));
                }
                for (const record of movingRecords) {
                    if (destinationIdentities.has(destinationHooks.identityOf(record))) {
                        return false;
                    }
                }
            }

            // Compute both next hierarchies without mutating either collection.
            const nextSource: TreeGridRow[] = computeSourceAfterRemoval(
                sourceCollection, draggedRoots, sourceConfig);
            // An empty destination receives the moving roots as its root records.
            const nextDestination: TreeGridRow[] | null = isEmptyDestination ?
                draggedRoots.slice() :
                computeDestinationAfterInsert(
                    destinationCollection, draggedRoots, target, position, destinationConfig, sourceConfig);
            if (!nextDestination) {
                return false;
            }

            // Capture both expansion states before the commit, so each grid can restore
            // its own expanded and collapsed rows at their new tree keys.
            const sourceExpansion: Map<string, boolean> = readExpansionByIdentity({
                ...destinationHooks,
                getExpandedKeys: (): Set<string> => treeModule?.expandedKeys ?? new Set<string>(),
                getNormalizedData: (): NormalizedTreeRow[] => treeModule?.normalizedData ?? []
            });
            const destinationExpansion: Map<string, boolean> = readExpansionByIdentity(destinationHooks);
            // The moved rows keep the expansion state they had in the source grid.
            for (const [id, expanded] of sourceExpansion) {
                if (!destinationExpansion.has(id)) {
                    destinationExpansion.set(id, expanded);
                }
            }

            // Commit both grids. When the second commit fails, the first grid is restored
            // to its original collection so the move is atomic.
            try {
                replaceOwnSourceData(nextSource);
                destinationHooks.replaceSourceData(nextDestination);
            } catch {
                replaceOwnSourceData(sourceCollection);
                return false;
            }

            // Republish both grids with the restored expansion state.
            const sourceForceExpand: Set<string> = new Set<string>();
            const destinationForceExpand: Set<string> = new Set<string>();
            if (position === 'child' && identityOf && target) {
                destinationForceExpand.add(identityOf(target));
            }
            treeModule?.queueExpansionRemap?.(
                sourceExpansion, sourceForceExpand,
                identityOf ? (record: Record<string, unknown>): string => identityOf(record as TreeGridRow) : undefined);
            destinationHooks.queueExpansionRemap(
                destinationExpansion, destinationForceExpand,
                destinationHooks.identityOf
                    ? (record: Record<string, unknown>): string => destinationHooks.identityOf?.(record as TreeGridRow) as string
                    : undefined);
            treeModule?.refreshTreeData?.();
            destinationHooks.refreshTreeData();
            contentTableRef.current?.cachedRowObjects?.current?.clear?.();
            return true;
        }, [buildConfig, dataSource, identityOf, readExpansionByIdentity, resolveMovingRoots, treeModule]);

    const applyDrop: (context: DropOverrideContext<T>) => boolean = useCallback(
        (context: DropOverrideContext<T>): boolean => {
            const session: TreeDragSession<T> | null = sessionRef.current;
            sessionRef.current = null;
            if (!session || !session.position) {
                removeIndicators();
                return false;
            }
            if (context.isCrossGrid) {
                // The destination owns target resolution and the drop position; this grid
                // only owns the source hierarchy and the commit.
                const applied: boolean = applyCrossGridDrop(context, session);
                removeIndicators();
                return applied;
            }
            // A same-grid drop always has a target row.
            if (!session.targetRow) {
                removeIndicators();
                return false;
            }
            const source: TreeGridRow[] | null = getTreeSource({ dataSource });
            if (!source || !source.length) {
                removeIndicators();
                return false;
            }
            const config: TreeHierarchyConfig<TreeGridRow> | null = buildConfig(source);
            if (!config) {
                removeIndicators();
                return false;
            }
            const target: TreeGridRow | null = findRecordForRow(session.targetRow, session.targetIndex);
            if (!target) {
                removeIndicators();
                return false;
            }
            const draggedRoots: TreeGridRow[] = [];
            for (const record of session.draggedRecords as TreeGridRow[]) {
                const match: TreeGridRow | null = findRecordByIdentity(record);
                if (match && !draggedRoots.includes(match)) {
                    draggedRoots.push(match);
                }
            }
            if (!draggedRoots.length) {
                removeIndicators();
                return false;
            }
            const movingRecords: TreeGridRow[] = [];
            for (const root of draggedRoots) {
                for (const entry of collectSubtree(root, config)) {
                    if (!movingRecords.includes(entry)) {
                        movingRecords.push(entry);
                    }
                }
            }
            if (isInvalidTreeDrop(draggedRoots, target, config)) {
                removeIndicators();
                return false;

            }
            captureExpansionState(session.position, target);
            // Detach each moving root once. Nested mode removes the root from its
            // sibling list (which carries the whole subtree with it). Self-ref
            // mode removes the root from the flat record list so the descendants
            // are no longer reachable through the parent id.
            for (const root of draggedRoots) {
                detachNode(root, config);
            }
            insertNode(draggedRoots, target, session.position, config);
            // The commit above mutates the datasource in place, so the normalization
            // memo would keep serving the pre-drop snapshot and render the moved
            // record twice. Force a rebuild so the rendered hierarchy matches the
            // committed datasource. The queued expansion remap is consumed by the
            // effect that runs after this bump, and only then.
            treeModule?.refreshTreeData?.();
            // The rendered row cache is keyed by the original row indices and
            // pre-move `isExpand` values. Without this clear it serves stale
            // `isExpand=false` for moved rows even after `expandedKeys` has been
            // remapped, so the expander icon and `aria-expanded` flip to collapsed
            // while the children stay visible — the exact symptom of the
            // post-move state desync.
            contentTableRef.current?.cachedRowObjects?.current?.clear?.();
            removeIndicators();
            return true;
        }, [
            applyCrossGridDrop, buildConfig, captureExpansionState, dataSource,
            findRecordByIdentity, findRecordForRow, removeIndicators, treeModule
        ]);

    const overrides: DragAndDropOverrides<T> = useMemo((): DragAndDropOverrides<T> => ({
        resolveDropTarget,
        applyDrop,
        clearIndicators: removeIndicators
    }), [applyDrop, removeIndicators, resolveDropTarget]);

    return useDragAndDrop<T>(contentTableRef, overrides);
};

export { useTreeDragAndDrop as useTreeRowReorder };

