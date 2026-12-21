import type { SankeyLinkInfo, SankeyNodeInfo } from '../base/interfaces';
import { LINK_ID_SEPARATOR } from './constants';

/**
 * Framework-independent normalized graph structure.
 * Nodes and links are extracted from flat data. Geometry fields (x0, x1, y0, y1)
 * are zeroed until layout computation.
 *
 * @private
 */
export interface SankeyGraph {
    /** Unique nodes extracted from the data source. */
    nodes: SankeyNodeInfo[];
    /** Links connecting nodes, derived from source/target/value records. */
    links: SankeyLinkInfo[];
    /** Non-fatal warnings accumulated during normalization (e.g., skipped records). */
    warnings: string[];
}

/**
 * Normalizes a value to a string ID suitable for node identification.
 * Accepts numbers, strings, and converts them; rejects null, undefined, and objects.
 *
 * @param {*} value - The value to normalize.
 * @returns {string} The normalized ID string, or empty string if invalid.
 * @private
 */
export function normalizeId(value: unknown): string {
    if (value === null || value === undefined) {return ''; }
    if (typeof value === 'object') {return ''; }
    return String(value).trim();
}

/**
 * Creates a new node model with default/zero-initialized fields.
 *
 * @param {string} id - Unique node identifier.
 * @param {number} index - Index in the nodes array.
 * @param {number} firstDataIndex - Index of the first data record that referenced this node.
 * @returns {SankeyNodeInfo} Initialized node model.
 *
 * @private
 */
function createNode(id: string, index: number, firstDataIndex: number): SankeyNodeInfo {
    return {
        id,
        label: id,
        index,
        firstDataIndex,
        column: 0,
        order: 0,
        incomingValue: 0,
        outgoingValue: 0,
        value: 0,
        x0: 0,
        x1: 0,
        y0: 0,
        y1: 0,
        fill: '',
        borderColor: '',
        sourceLinks: [],
        targetLinks: []
    };
}

/**
 * Checks if a path exists from start to goal through the adjacency graph.
 * Used to detect cycles: if `to` can already reach `from`, adding a `from→to` link would close a cycle.
 *
 * @param {Map<string, Set<string>>} adjacency - Adjacency map: node ID → set of reachable node IDs.
 * @param {string} start - Starting node ID.
 * @param {string} goal - Target node ID.
 * @returns {boolean} True if goal is reachable from start, false otherwise.
 *
 * @private
 */
function reaches(adjacency: Map<string, Set<string>>, start: string, goal: string): boolean {
    if (start === goal) {return true; }

    const stack: string[] = [start];
    const seen: Set<string> = new Set<string>([start]);

    while (stack.length) {
        const current: string = stack.pop() as string;
        const next: Set<string> | undefined = adjacency.get(current);
        if (!next) {continue; }

        for (const neighbor of next) {
            if (neighbor === goal) {return true; }
            if (!seen.has(neighbor)) {
                seen.add(neighbor);
                stack.push(neighbor);
            }
        }
    }

    return false;
}

/**
 * Normalizes flat source/target/value records into a directed acyclic graph (DAG).
 *
 * Processing rules:
 * - Skips null/undefined records and records missing required fields.
 * - Skips entries with empty, null, or invalid source/target IDs.
 * - Skips entries with non-finite or non-positive values.
 * - Skips self-links (source === target).
 * - Skips links that would create cycles (only the first link wins; later redundant links are removed).
 * - Preserves record order and allows multiple independent links between the same node pair.
 * - Node labels are initialized from their IDs.
 * - Node value is the max of incoming and outgoing link totals (representing the "flow").
 *
 * @param {Array|undefined|null} dataSource - Array of records to normalize, or null/undefined for empty graph.
 * @param {string} sourceField - Property name for the source node ID in each record.
 * @param {string} targetField - Property name for the target node ID in each record.
 * @param {string} valueField - Property name for the link value in each record.
 * @returns {SankeyGraph} Normalized graph with nodes, links, and warnings for skipped records.
 *
 * @private
 */
export function normalizeGraph(
    dataSource: ReadonlyArray<unknown> | null | undefined,
    sourceField: string,
    targetField: string,
    valueField: string
): SankeyGraph {
    const warnings: string[] = [];
    const nodes: SankeyNodeInfo[] = [];
    const links: SankeyLinkInfo[] = [];
    const nodeMap: Map<string, SankeyNodeInfo> = new Map<string, SankeyNodeInfo>();
    const adjacency: Map<string, Set<string>> = new Map<string, Set<string>>();

    if (!Array.isArray(dataSource)) {
        warnings.push('Missing dataSource.');
        return { nodes, links, warnings };
    }
    if (!sourceField || !targetField || !valueField) {
        warnings.push('Missing sourceField/targetField/valueField.');
        return { nodes, links, warnings };
    }

    const getNode: (id: string, recordIndex: number) => SankeyNodeInfo = (id: string, recordIndex: number): SankeyNodeInfo => {
        let node: SankeyNodeInfo | undefined = nodeMap.get(id);
        if (!node) {
            node = createNode(id, nodes.length, recordIndex);
            nodeMap.set(id, node);
            nodes.push(node);
        }
        return node;
    };

    dataSource.forEach((record: unknown, recordIndex: number) => {
        if (record === null || record === undefined || typeof record !== 'object') {
            warnings.push(`Record ${recordIndex}: null record skipped.`);
            return;
        }
        const r: Record<string, unknown> = record as Record<string, unknown>;
        const sourceVal: unknown = Reflect.get(r, sourceField);
        const targetVal: unknown = Reflect.get(r, targetField);
        const raw: unknown = Reflect.get(r, valueField);
        const sourceId: string = normalizeId(sourceVal);
        const targetId: string = normalizeId(targetVal);
        const value: number = typeof raw === 'number' ? raw : raw === null || raw === undefined || raw === '' ? NaN : Number(raw);

        if (!sourceId || !targetId) {
            warnings.push(`Record ${recordIndex}: empty source or target.`);
            return;
        }
        if (!Number.isFinite(value) || value <= 0) {
            warnings.push(`Record ${recordIndex}: invalid or non-positive value "${String(raw)}".`);
            return;
        }
        if (sourceId === targetId) {
            warnings.push(`Record ${recordIndex}: self-link "${sourceId}" removed.`);
            return;
        }
        if (reaches(adjacency, targetId, sourceId)) {
            warnings.push(`Record ${recordIndex}: detected cycle "${sourceId}${LINK_ID_SEPARATOR}${targetId}" removed.`);
            return;
        }

        const source: SankeyNodeInfo = getNode(sourceId, recordIndex);
        const target: SankeyNodeInfo = getNode(targetId, recordIndex);
        let set: Set<string> | undefined = adjacency.get(sourceId);
        if (!set) {adjacency.set(sourceId, (set = new Set())); }
        set.add(targetId);

        const link: SankeyLinkInfo = {
            id: `${sourceId}${LINK_ID_SEPARATOR}${targetId}#${links.length}`,
            index: links.length,
            label: `${source.label} → ${target.label}`,
            source,
            target,
            value,
            originalData: record,
            width: 0,
            sourceOffset: 0,
            targetOffset: 0,
            y0: 0,
            y1: 0,
            path: '',
            fill: '',
            borderColor: ''
        };
        links.push(link);
        source.sourceLinks.push(link);
        target.targetLinks.push(link);
    });

    for (const link of links) {
        link.label = `${link.source.label} → ${link.target.label}`;
    }

    for (const node of nodes) {
        node.incomingValue = node.targetLinks.reduce((s: number, l: SankeyLinkInfo) => s + l.value, 0);
        node.outgoingValue = node.sourceLinks.reduce((s: number, l: SankeyLinkInfo) => s + l.value, 0);
        node.value = Math.max(node.incomingValue, node.outgoingValue);
    }

    return { nodes, links, warnings };
}

/**
 * Deep-clones a normalized graph, creating independent node and link instances.
 *
 * The layout algorithm mutates node geometry and link properties. This function clones
 * the graph so layout mutations don't affect the memoized normalization result, enabling
 * efficient re-layout on prop changes without re-normalizing data.
 *
 * Link references are updated to point to cloned nodes; link adjacency lists
 * (source/target's sourceLinks/targetLinks) are rebuilt.
 *
 * @param {SankeyGraph} graph - The normalized graph to clone.
 * @returns {{ nodes: Array<SankeyNodeInfo>, links: Array<SankeyLinkInfo> }} New nodes and links arrays with updated references.
 * @private
 */
export function cloneGraph(
    graph: SankeyGraph
): { nodes: SankeyNodeInfo[]; links: SankeyLinkInfo[] } {
    // Clone nodes, resetting link adjacency
    const nodes: SankeyNodeInfo[] = graph.nodes.map((n: SankeyNodeInfo) => ({
        ...n,
        sourceLinks: [] as SankeyLinkInfo[],
        targetLinks: [] as SankeyLinkInfo[]
    }));

    // Clone links, updating references to cloned nodes
    const links: SankeyLinkInfo[] = graph.links.map((link: SankeyLinkInfo) => {
        // Get source and target nodes from cloned array by index
        // Indices are guaranteed to be valid from the original graph structure
        const sourceNode: SankeyNodeInfo | undefined = nodes[link.source.index];
        const targetNode: SankeyNodeInfo | undefined = nodes[link.target.index];

        if (!sourceNode || !targetNode) {
            throw new Error('Invalid link reference: source or target node not found in cloned graph');
        }

        const clonedLink: SankeyLinkInfo = {
            ...link,
            source: sourceNode,
            target: targetNode
        };

        clonedLink.source.sourceLinks.push(clonedLink);
        clonedLink.target.targetLinks.push(clonedLink);

        return clonedLink;
    });

    return { nodes, links };
}
