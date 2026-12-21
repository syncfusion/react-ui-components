import { TreeNodeId, TreeViewFieldMapping, TreeViewDragDropPosition, TreeViewNodeMove } from '../types';

interface ProcessedDataInput {
    dataSource: readonly unknown[];
    fields: TreeViewFieldMapping;
    mode: 'hierarchical' | 'self-referential';
    draggedIds: readonly TreeNodeId[];
    targetId: TreeNodeId | null;
    position: TreeViewDragDropPosition;
}

interface ProcessedDataResult {
    moves: TreeViewNodeMove[];
    processedData: unknown[] | null;
}

interface ResolvedKeys {
    id: string;
    parentId: string;
    children: string;
}

interface FindRowResult {
    row: unknown;
    parentId: TreeNodeId | null;
    siblings: unknown[];
    indexInSiblings: number;
}

const resolveKeys: (fields: TreeViewFieldMapping, mode: 'hierarchical' | 'self-referential') => ResolvedKeys =
    (fields: TreeViewFieldMapping, mode: 'hierarchical' | 'self-referential'): ResolvedKeys => {
        const resolved: TreeViewFieldMapping = fields || {};
        return {
            id: resolved.id || 'id',
            parentId: resolved.parentId || 'parentId',
            children: mode === 'hierarchical' ? (resolved.children || 'children') : 'children'
        };
    };

const readField: (row: unknown, key: string) => TreeNodeId | null =
    (row: unknown, key: string): TreeNodeId | null => {
        if (row === null || typeof row !== 'object') { return null; }
        const value: unknown = (row as Record<string, unknown>)[key as string];
        if (value === undefined || value === null || value === '') { return null; }
        if (typeof value === 'string' || typeof value === 'number') { return value as TreeNodeId; }
        return null;
    };

const idEquals: (a: TreeNodeId | null, b: TreeNodeId | null) => boolean =
    (a: TreeNodeId | null, b: TreeNodeId | null): boolean => {
        if (a === null || b === null) { return a === b; }
        return a === b;
    };

const indexIn: (arr: readonly TreeNodeId[], id: TreeNodeId) => number =
    (arr: readonly TreeNodeId[], id: TreeNodeId): number => arr.indexOf(id);

export const computeProcessedData: (input: ProcessedDataInput) => ProcessedDataResult =
    (input: ProcessedDataInput): ProcessedDataResult => {
        const { dataSource, fields, mode, draggedIds, targetId, position } = input;

        if (position !== 'before' && position !== 'after' && position !== 'child') {
            return { moves: [], processedData: null };
        }
        if (targetId === null || draggedIds.length === 0) {
            return { moves: [], processedData: null };
        }

        if (mode === 'self-referential') {
            return computeSelfReferential(dataSource, fields, draggedIds, targetId, position);
        }
        return computeHierarchical(dataSource, fields, draggedIds, targetId, position);
    };

const computeSelfReferential: (
    dataSource: readonly unknown[],
    fields: TreeViewFieldMapping,
    draggedIds: readonly TreeNodeId[],
    targetId: TreeNodeId,
    position: TreeViewDragDropPosition
) => ProcessedDataResult =
    (
        dataSource: readonly unknown[],
        fields: TreeViewFieldMapping,
        draggedIds: readonly TreeNodeId[],
        targetId: TreeNodeId,
        position: TreeViewDragDropPosition
    ): ProcessedDataResult => {
        const keys: ResolvedKeys = resolveKeys(fields, 'self-referential');

        const originalRows: Array<{ id: TreeNodeId; row: unknown; parentId: TreeNodeId | null }> = [];
        for (let i: number = 0; i < dataSource.length; i++) {
            const row: unknown = dataSource[i as number];
            if (row === null || typeof row !== 'object') { continue; }
            const id: TreeNodeId | null = readField(row, keys.id);
            if (id === null) { continue; }
            originalRows.push({ id: id, row: row, parentId: readField(row, keys.parentId) });
        }

        const targetIndex: number = originalRows.findIndex((r: { id: TreeNodeId }): boolean => idEquals(r.id, targetId));
        if (targetIndex < 0) { return { moves: [], processedData: null }; }
        const targetRow: { id: TreeNodeId; row: unknown; parentId: TreeNodeId | null } = originalRows[targetIndex as number];
        const targetParentId: TreeNodeId | null = position === 'child' ? targetRow.id : targetRow.parentId;

        const draggedSet: Set<TreeNodeId> = new Set(draggedIds);
        const moves: TreeViewNodeMove[] = [];
        const newRows: Array<{ id: TreeNodeId; row: unknown; parentId: TreeNodeId | null }> = [];

        for (let i: number = 0; i < draggedIds.length; i++) {
            const id: TreeNodeId | undefined = draggedIds[i as number];
            if (id === undefined) { continue; }
            const found: { id: TreeNodeId; row: unknown; parentId: TreeNodeId | null } | undefined =
                originalRows.find((r: { id: TreeNodeId }): boolean => idEquals(r.id, id));
            if (!found) { continue; }
            const oldIndex: number = indexIn(
                originalRows
                    .filter((r: { id: TreeNodeId; parentId: TreeNodeId | null }): boolean => r.parentId === found.parentId)
                    .map((r: { id: TreeNodeId }): TreeNodeId => r.id),
                found.id
            );
            moves.push({
                id: id,
                oldParentId: found.parentId,
                newParentId: targetParentId,
                newIndex: 0,
                oldIndex: oldIndex < 0 ? 0 : oldIndex
            });
        }

        for (let i: number = 0; i < originalRows.length; i++) {
            const r: { id: TreeNodeId; row: unknown; parentId: TreeNodeId | null } = originalRows[i as number];
            if (draggedSet.has(r.id)) { continue; }
            newRows.push({ id: r.id, row: r.row, parentId: r.parentId });
        }

        const childOrder: Map<TreeNodeId | null, TreeNodeId[]> = new Map();
        for (let i: number = 0; i < newRows.length; i++) {
            const r: { id: TreeNodeId; row: unknown; parentId: TreeNodeId | null } = newRows[i as number];
            const arr: TreeNodeId[] = childOrder.get(r.parentId) || [];
            arr.push(r.id);
            childOrder.set(r.parentId, arr);
        }

        const targetSiblings: TreeNodeId[] = childOrder.get(targetParentId) || [];
        let insertAt: number;
        if (position === 'before') {
            insertAt = targetSiblings.indexOf(targetRow.id);
        } else if (position === 'after') {
            insertAt = targetSiblings.indexOf(targetRow.id) + 1;
        } else {
            insertAt = targetSiblings.length;
        }
        if (insertAt < 0) { insertAt = targetSiblings.length; }

        for (let i: number = 0; i < draggedIds.length; i++) {
            const id: TreeNodeId | undefined = draggedIds[i as number];
            if (id === undefined) { continue; }
            const move: TreeViewNodeMove | undefined = moves.find((m: TreeViewNodeMove): boolean => idEquals(m.id, id));
            if (!move) { continue; }
            move.newIndex = insertAt + i;
        }

        const targetArr: TreeNodeId[] = (childOrder.get(targetParentId) || []).slice();
        for (let i: number = 0; i < draggedIds.length; i++) {
            const id: TreeNodeId | undefined = draggedIds[i as number];
            if (id === undefined) { continue; }
            targetArr.splice(insertAt + i, 0, id);
        }
        childOrder.set(targetParentId, targetArr);

        const result: unknown[] = [];
        const emitted: Set<TreeNodeId> = new Set();
        const emitChildren: (parentId: TreeNodeId | null) => void = (parentId: TreeNodeId | null): void => {
            const kids: TreeNodeId[] = childOrder.get(parentId) || [];
            for (let i: number = 0; i < kids.length; i++) {
                const kid: TreeNodeId | undefined = kids[i as number];
                if (kid === undefined || emitted.has(kid)) { continue; }
                emitted.add(kid);
                const rowInfo: { id: TreeNodeId; row: unknown; parentId: TreeNodeId | null } | undefined =
                    newRows.find((r: { id: TreeNodeId; parentId: TreeNodeId | null }): boolean => idEquals(r.id, kid));
                if (!rowInfo) {
                    const orig: { id: TreeNodeId; row: unknown; parentId: TreeNodeId | null } | undefined =
                        originalRows.find((r: { id: TreeNodeId }): boolean => idEquals(r.id, kid));
                    if (orig) {
                        result.push(maybeRewriteParentId(orig.row, targetParentId, keys.parentId));
                        emitChildren(kid);
                    }
                    continue;
                }
                result.push(rowInfo.row);
                emitChildren(kid);
            }
        };
        emitChildren(null);

        return { moves: moves, processedData: result };
    };

const computeHierarchical: (
    dataSource: readonly unknown[],
    fields: TreeViewFieldMapping,
    draggedIds: readonly TreeNodeId[],
    targetId: TreeNodeId,
    position: TreeViewDragDropPosition
) => ProcessedDataResult =
    (
        dataSource: readonly unknown[],
        fields: TreeViewFieldMapping,
        draggedIds: readonly TreeNodeId[],
        targetId: TreeNodeId,
        position: TreeViewDragDropPosition
    ): ProcessedDataResult => {
        const keys: ResolvedKeys = resolveKeys(fields, 'hierarchical');

        const sourceRows: unknown[] = dataSource.map((r: unknown): unknown => deepCloneRow(r, keys.children));

        const findRow: (rows: unknown[], id: TreeNodeId, parentId: TreeNodeId | null) => FindRowResult | null =
            (rows: unknown[], id: TreeNodeId, parentId: TreeNodeId | null): FindRowResult | null => {
                for (let i: number = 0; i < rows.length; i++) {
                    const r: unknown = rows[i as number];
                    if (r === null || typeof r !== 'object') { continue; }
                    const rid: TreeNodeId | null = readField(r, keys.id);
                    if (rid === null) { continue; }
                    if (idEquals(rid, id)) {
                        return { row: r, parentId: parentId, siblings: rows, indexInSiblings: i };
                    }
                    const kids: unknown[] = ((r as Record<string, unknown>)[keys.children] as unknown[]) || [];
                    const found: FindRowResult | null = findRow(kids, id, rid);
                    if (found) { return found; }
                }
                return null;
            };

        const targetInfo: FindRowResult | null = findRow(sourceRows, targetId, null);
        if (!targetInfo) { return { moves: [], processedData: null }; }
        const targetRow: unknown = targetInfo.row;
        const targetParentId: TreeNodeId | null = position === 'child' ? targetId : targetInfo.parentId;
        if (position === 'child') {
            const targetRecord: Record<string, unknown> = targetRow as Record<string, unknown>;
            if (!Array.isArray(targetRecord[keys.children])) {
                targetRecord[keys.children] = [];
            }
        }
        const targetSiblings: unknown[] = position === 'child'
            ? ((targetRow as Record<string, unknown>)[keys.children] as unknown[])
            : targetInfo.siblings;

        const moves: TreeViewNodeMove[] = [];
        const detached: Map<TreeNodeId, { row: unknown; oldParentId: TreeNodeId | null; oldIndex: number }> = new Map();
        for (let i: number = 0; i < draggedIds.length; i++) {
            const id: TreeNodeId | undefined = draggedIds[i as number];
            if (id === undefined) { continue; }
            const found: FindRowResult | null = findRow(sourceRows, id, null);
            if (!found) { continue; }
            const oldIndex: number = found.indexInSiblings;
            found.siblings.splice(found.indexInSiblings, 1);
            detached.set(id, { row: found.row, oldParentId: found.parentId, oldIndex: oldIndex });
            moves.push({
                id: id,
                oldParentId: found.parentId,
                newParentId: targetParentId,
                newIndex: 0,
                oldIndex: oldIndex
            });
        }

        let insertAt: number;
        if (position === 'before') {
            insertAt = targetInfo.indexInSiblings;
        } else if (position === 'after') {
            insertAt = targetInfo.indexInSiblings + 1;
        } else {
            insertAt = targetSiblings.length;
        }
        if (insertAt < 0) { insertAt = targetSiblings.length; }
        if (insertAt > targetSiblings.length) { insertAt = targetSiblings.length; }

        for (let i: number = 0; i < draggedIds.length; i++) {
            const id: TreeNodeId | undefined = draggedIds[i as number];
            if (id === undefined) { continue; }
            const move: TreeViewNodeMove | undefined = moves.find((m: TreeViewNodeMove): boolean => idEquals(m.id, id));
            if (move) { move.newIndex = insertAt + i; }
        }

        for (let i: number = 0; i < draggedIds.length; i++) {
            const id: TreeNodeId | undefined = draggedIds[i as number];
            if (id === undefined) { continue; }
            const info: { row: unknown; oldParentId: TreeNodeId | null; oldIndex: number } | undefined = detached.get(id);
            if (!info) { continue; }
            targetSiblings.splice(insertAt + i, 0, info.row);
        }

        return { moves: moves, processedData: sourceRows };
    };

const deepCloneRow: (row: unknown, childrenKey?: string) => unknown =
    (row: unknown, childrenKey?: string): unknown => {
        if (row === null || typeof row !== 'object') { return row; }
        if (Array.isArray(row)) {
            return row.map((item: unknown): unknown => deepCloneRow(item, childrenKey));
        }
        const clone: Record<string, unknown> = {};
        const keys: string[] = Object.keys(row as Record<string, unknown>);
        for (let i: number = 0; i < keys.length; i++) {
            const k: string = keys[i as number];
            const v: unknown = (row as Record<string, unknown>)[k as string];
            if (childrenKey && k === childrenKey && Array.isArray(v)) {
                clone[k as string] = (v as unknown[]).map((item: unknown): unknown => deepCloneRow(item, childrenKey));
            } else {
                clone[k as string] = v;
            }
        }
        return clone;
    };

const maybeRewriteParentId: (row: unknown, newParentId: TreeNodeId | null, parentKey: string) => unknown =
    (row: unknown, newParentId: TreeNodeId | null, parentKey: string): unknown => {
        if (row === null || typeof row !== 'object') { return row; }
        const existing: TreeNodeId | null = readField(row, parentKey);
        if (idEquals(existing, newParentId)) { return row; }
        return { ...(row as Record<string, unknown>), [parentKey]: newParentId === null ? undefined : newParentId };
    };
