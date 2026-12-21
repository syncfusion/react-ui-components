import type { DrawingType, DrawingValueRoot } from '../base/enum';
import {
    DRAWING_VERSION, type StockChartDrawing, type DrawingColors, type DrawingDocument, type StockChartDrawingPoint,
    type DrawingStroke, type StockChartDrawingTemplate,
    type StockChartDrawingV1
} from '../base/interfaces';
import { DEFAULT_DRAWING_COLORS } from './defaults';
import { getTool, isDrawingType } from './registry';
import type { RegisteredTool } from './tool';

/** Format identifier of serialized drawing documents. */
export const DRAWING_FORMAT: DrawingDocument['format'] = 'syncfusion-stockchart-drawings';

/** Options of `createDrawing`. */
export interface CreateDrawingOptions {
    id?: string;
    paneId?: string;
    colors?: DrawingColors;
    template?: StockChartDrawingTemplate | null;
    zIndex?: number;
    name?: string;
}

let counter: number = 0;

/**
 * Generates a unique drawing id.
 *
 * @param {string} [prefix] - Id prefix.
 * @returns {string} The id.
 */
export function createId(prefix: string = 'drawing'): string {
    counter += 1;
    return prefix + '_' + Date.now().toString(36) + '_' + counter.toString(36);
}

/**
 * Tells whether a value is a plain object.
 *
 * @param {*} value - Value.
 * @returns {boolean} `true` for a non-array object.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Treats a value assembled from a registered tool's parameters and style as a drawing. The parameters and style always
 * come from the tool of the same type, which keeps the discriminated union consistent.
 *
 * @param {*} value - Drawing-shaped value.
 * @returns {StockChartDrawing} The drawing.
 */
function asDrawing(value: unknown): StockChartDrawing {
    return value as StockChartDrawing;
}

/**
 * Deep merges a partial value over defaults: keeps the shape of the defaults and only accepts values of the same kind.
 *
 * @template T
 * @param {*} defaults - Default value (defines the shape).
 * @param {*} value - Partial value.
 * @returns {*} The merged value.
 */
export function mergeShape<T>(defaults: T, value: unknown): T {
    if (value === undefined) {
        return defaults;
    }
    if (Array.isArray(defaults)) {
        if (!Array.isArray(value)) {
            return defaults;
        }
        const template: unknown = defaults[0];
        return (template === undefined ? value : value.map((item: unknown): unknown => mergeShape(template, item))) as T;
    }
    if (isRecord(defaults)) {
        if (defaults === null || !isRecord(value)) {
            return defaults;
        }
        const source: Map<string, unknown> = new Map<string, unknown>(Object.entries(value));
        return Object.fromEntries(Object.entries(defaults).map(([key, def]: [string, unknown]): [string, unknown] =>
            [key, mergeShape(def, source.get(key))])) as T;
    }
    if (defaults === null) {
        return (isRecord(value) || value === null ? value : defaults) as T;
    }
    return (typeof value === typeof defaults && (typeof value !== 'number' || isFinite(value)) ? value : defaults) as T;
}

/**
 * Creates a drawing of a type with default parameters and style.
 *
 * @param {DrawingType} type - Drawing type.
 * @param {StockChartDrawingPoint[]} anchors - Anchors.
 * @param {CreateDrawingOptions} [options] - Options.
 * @returns {StockChartDrawing} The drawing.
 */
export function createDrawing(type: DrawingType, anchors: StockChartDrawingPoint[], options: CreateDrawingOptions = {}): StockChartDrawing {
    const tool: RegisteredTool = getTool(type);
    const template: StockChartDrawingTemplate | null = options.template && options.template.type === type ? options.template : null;
    const params: unknown = template ? mergeShape(tool.createParams(), template.params) : tool.createParams();
    const style: unknown = template ? mergeShape(tool.createStyle(options.colors ?? DEFAULT_DRAWING_COLORS), template.style) :
        tool.createStyle(options.colors ?? DEFAULT_DRAWING_COLORS);
    return asDrawing({
        id: options.id ?? createId(), type, version: DRAWING_VERSION, paneId: options.paneId ?? 'main',
        anchors: anchors.map((p: StockChartDrawingPoint): StockChartDrawingPoint => ({ x: p.x, y: p.y })),
        params, style, locked: false, visible: true,
        zIndex: options.zIndex ?? 0, groupId: null, name: options.name ?? tool.label
    });
}

/**
 * Tells whether a value is a Phase 1 drawing.
 *
 * @param {*} value - Value.
 * @returns {boolean} `true` for a version 1 drawing.
 */
export function isDrawingV1(value: unknown): value is StockChartDrawingV1 {
    return isRecord(value) && typeof value.startX === 'number' && typeof value.startY === 'number' && !('anchors' in value);
}

/**
 * Migrates a Phase 1 drawing to the current model.
 *
 * @param {StockChartDrawingV1} old - Version 1 drawing.
 * @param {DrawingColors} [colors] - Theme colors.
 * @returns {StockChartDrawing | null} The migrated drawing, or `null` for an unknown type.
 */
export function migrateV1(old: StockChartDrawingV1, colors: DrawingColors = DEFAULT_DRAWING_COLORS): StockChartDrawing | null {
    if (!isDrawingType(old.type)) {
        return null;
    }
    const single: boolean = old.type === 'HorizontalLine' || old.type === 'VerticalLine' || old.type === 'Text';
    const anchors: StockChartDrawingPoint[] = single ? [{ x: old.startX, y: old.startY }] :
        [{ x: old.startX, y: old.startY }, { x: Number.isFinite(old.endX) ? old.endX : old.startX,
            y: Number.isFinite(old.endY) ? old.endY : old.startY }];
    const drawing: StockChartDrawing = createDrawing(old.type, anchors, { id: String(old.id), paneId: old.paneId || 'main', colors });
    const s: StockChartDrawingV1['style'] = old.style ?? {};
    const dash: DrawingStroke['dash'] = s.dashArray ? (s.dashArray.split(/[ ,]+/).length > 1 && Number(s.dashArray.split(/[ ,]+/)[0]) <= 2 ?
        'Dotted' : 'Dashed') : 'Solid';
    let next: StockChartDrawing = s.stroke ? recolor(drawing, s.stroke) : drawing;
    next = patchPrimaryStroke(next, { ...(s.strokeWidth ? { width: s.strokeWidth } : {}), dash });
    if ((next.type === 'Rectangle' || next.type === 'Ellipse') && (s.fill || s.fillOpacity !== undefined)) {
        next = { ...next, style: { ...next.style, fill: { color: s.fill ?? next.style.fill.color,
            opacity: s.fillOpacity ?? next.style.fill.opacity } } };
    }
    if (next.type === 'Text') {
        next = { ...next, params: { ...next.params, text: old.text ?? next.params.text }, style: { ...next.style, text: {
            ...next.style.text, size: s.fontSize ?? next.style.text.size, color: s.textColor ?? next.style.text.color } } };
    }
    return { ...next, locked: !!old.locked, visible: old.visible !== false };
}

/**
 * Normalizes an unknown value into a drawing: migrates Phase 1 drawings and fills missing members with defaults.
 *
 * @param {*} value - Value.
 * @param {DrawingColors} [colors] - Theme colors.
 * @returns {StockChartDrawing | null} The drawing, or `null` when the value is not a drawing.
 */
export function normalizeDrawing(value: unknown, colors: DrawingColors = DEFAULT_DRAWING_COLORS): StockChartDrawing | null {
    if (isDrawingV1(value)) {
        return migrateV1(value, colors);
    }
    if (!isRecord(value) || !isDrawingType(value.type) || !Array.isArray(value.anchors)) {
        return null;
    }
    const anchors: StockChartDrawingPoint[] = value.anchors.filter((p: unknown): p is StockChartDrawingPoint => isRecord(p) && typeof p.x === 'number' &&
        typeof p.y === 'number' && isFinite(p.x) && isFinite(p.y)).map((p: StockChartDrawingPoint): StockChartDrawingPoint => ({ x: p.x, y: p.y }));
    if (!anchors.length) {
        return null;
    }
    const base: StockChartDrawing = createDrawing(value.type, anchors, { id: typeof value.id === 'string' && value.id ? value.id : undefined,
        paneId: typeof value.paneId === 'string' ? value.paneId : 'main', colors });
    return asDrawing({
        ...base,
        params: mergeShape(base.params, value.params),
        style: mergeShape(base.style, value.style),
        locked: value.locked === true,
        visible: value.visible !== false,
        zIndex: typeof value.zIndex === 'number' && isFinite(value.zIndex) ? value.zIndex : 0,
        groupId: typeof value.groupId === 'string' ? value.groupId : null,
        name: typeof value.name === 'string' && value.name ? value.name : base.name
    });
}

/**
 * Normalizes a drawing collection, dropping invalid entries and duplicate ids.
 *
 * @param {*} list - Drawings.
 * @param {DrawingColors} [colors] - Theme colors.
 * @returns {StockChartDrawing[]} Valid drawings.
 */
export function normalizeDrawings(list: unknown, colors: DrawingColors = DEFAULT_DRAWING_COLORS): StockChartDrawing[] {
    if (!Array.isArray(list)) {
        return [];
    }
    const seen: Set<string> = new Set<string>();
    const out: StockChartDrawing[] = [];
    for (const item of list) {
        const drawing: StockChartDrawing | null = normalizeDrawing(item, colors);
        if (drawing && !seen.has(drawing.id)) {
            seen.add(drawing.id);
            out.push(drawing);
        }
    }
    return out;
}

/**
 * Serializes drawings and templates as a JSON document.
 *
 * @param {StockChartDrawing[]} drawings - Drawings.
 * @param {StockChartDrawingTemplate[]} [templates] - Templates.
 * @returns {string} The JSON text.
 */
export function serializeDrawings(drawings: StockChartDrawing[], templates: StockChartDrawingTemplate[] = []): string {
    const doc: DrawingDocument = { format: DRAWING_FORMAT, version: DRAWING_VERSION, drawings, templates };
    return JSON.stringify(doc);
}

/** Result of parsing a drawing document. */
export interface ParsedDrawings {
    drawings: StockChartDrawing[];
    templates: StockChartDrawingTemplate[];
    /** Number of entries that were rejected. */
    rejected: number;
    /** Error message when the text is not a drawing document. */
    error: string | null;
}

/**
 * Parses a drawing document (or a bare drawing array, current or Phase 1 format).
 *
 * @param {string} json - JSON text.
 * @param {DrawingColors} [colors] - Theme colors.
 * @returns {ParsedDrawings} The parsed drawings.
 */
export function parseDrawings(json: string, colors: DrawingColors = DEFAULT_DRAWING_COLORS): ParsedDrawings {
    let data: unknown;
    try {
        data = JSON.parse(json);
    } catch {
        return { drawings: [], templates: [], rejected: 0, error: 'Invalid JSON' };
    }
    const list: unknown = Array.isArray(data) ? data : isRecord(data) && data.format === DRAWING_FORMAT ? data.drawings : null;
    if (!Array.isArray(list)) {
        return { drawings: [], templates: [], rejected: 0, error: 'Not a drawing document' };
    }
    const drawings: StockChartDrawing[] = normalizeDrawings(list, colors);
    const rawTemplates: unknown = isRecord(data) ? data.templates : [];
    const templates: StockChartDrawingTemplate[] = Array.isArray(rawTemplates) ?
        rawTemplates.map((t: unknown): StockChartDrawingTemplate | null => normalizeTemplate(t, colors))
            .filter((t: StockChartDrawingTemplate | null): t is StockChartDrawingTemplate => !!t) : [];
    return { drawings, templates, rejected: list.length - drawings.length, error: null };
}

/**
 * Normalizes a template.
 *
 * @param {*} value - Value.
 * @param {DrawingColors} [colors] - Theme colors.
 * @returns {StockChartDrawingTemplate | null} The template.
 */
export function normalizeTemplate(value: unknown, colors: DrawingColors = DEFAULT_DRAWING_COLORS): StockChartDrawingTemplate | null {
    if (!isRecord(value) || !isDrawingType(value.type) || typeof value.name !== 'string') {
        return null;
    }
    const tool: RegisteredTool = getTool(value.type);
    return { id: typeof value.id === 'string' ? value.id : createId('template'), name: value.name, type: value.type,
        params: mergeShape(tool.createParams(), value.params), style: mergeShape(tool.createStyle(colors), value.style) };
}

/**
 * Creates a template from a drawing.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {string} name - Template name.
 * @returns {StockChartDrawingTemplate} The template.
 */
export function createTemplate(drawing: StockChartDrawing, name: string): StockChartDrawingTemplate {
    return { id: createId('template'), name, type: drawing.type, params: structuredClone(drawing.params),
        style: structuredClone(drawing.style) };
}

/**
 * Applies a template to a drawing of the same type.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {StockChartDrawingTemplate} template - Template.
 * @returns {StockChartDrawing} The updated drawing (unchanged for another type).
 */
export function applyTemplate(drawing: StockChartDrawing, template: StockChartDrawingTemplate): StockChartDrawing {
    if (template.type !== drawing.type) {
        return drawing;
    }
    return asDrawing({ ...drawing, params: mergeShape(drawing.params, template.params), style: mergeShape(drawing.style, template.style) });
}

/** Style parts checked, in order, to find the primary part of a style. */
const PRIMARY_PARTS: string[] = ['line', 'border', 'stroke', 'level', 'body', 'glyph', 'icon', 'box', 'text', 'up', 'profit', 'entry'];

/**
 * Color of a style part (stroke, fill, font or box).
 *
 * @param {*} part - Style part.
 * @returns {string | null} The visible color of the part.
 */
function partColor(part: unknown): string | null {
    if (!isRecord(part)) {
        return null;
    }
    if (typeof part.color === 'string') {
        return typeof part.opacity === 'number' && part.opacity === 0 ? null : part.color;
    }
    return isRecord(part.fill) && part.fill.opacity !== 0 && typeof part.fill.color === 'string' ? part.fill.color : null;
}

/**
 * Primary color of a drawing (the color the quick color picker edits).
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @returns {string} The color.
 */
export function primaryColor(drawing: StockChartDrawing): string {
    const parts: Map<string, unknown> = new Map<string, unknown>(Object.entries(drawing.style));
    for (const key of PRIMARY_PARTS) {
        const color: string | null = partColor(parts.get(key));
        if (color) {
            return color;
        }
    }
    return DEFAULT_DRAWING_COLORS.stroke;
}

/**
 * Replaces every occurrence of a color in a value.
 *
 * @param {*} value - Value.
 * @param {string} from - Color to replace (case-insensitive).
 * @param {string} to - New color.
 * @returns {*} The updated value.
 */
function replaceColor(value: unknown, from: string, to: string): unknown {
    if (Array.isArray(value)) {
        return value.map((item: unknown): unknown => replaceColor(item, from, to));
    }
    if (!isRecord(value)) {
        return value;
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]: [string, unknown]): [string, unknown] =>
        [key, key === 'color' && typeof item === 'string' && item.toLowerCase() === from.toLowerCase() ? to :
            replaceColor(item, from, to)]));
}

/**
 * Changes the primary color of a drawing: every part that shares the current primary color is recolored.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {string} color - New color.
 * @returns {StockChartDrawing} The updated drawing.
 */
export function recolor(drawing: StockChartDrawing, color: string): StockChartDrawing {
    return asDrawing({ ...drawing, style: replaceColor(drawing.style, primaryColor(drawing), color) });
}

/** Style parts that carry the primary line. */
const STROKE_PARTS: string[] = ['line', 'border', 'stroke', 'level', 'connector', 'outline', 'entry', 'wick', 'poc'];

/**
 * Primary stroke of a drawing.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @returns {DrawingStroke | null} The stroke, or `null` for tools without a line.
 */
export function primaryStroke(drawing: StockChartDrawing): DrawingStroke | null {
    const parts: Map<string, unknown> = new Map<string, unknown>(Object.entries(drawing.style));
    const key: string | undefined = STROKE_PARTS.find((k: string): boolean => parts.has(k));
    return key ? parts.get(key) as DrawingStroke : null;
}

/**
 * Updates the primary stroke of a drawing.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {Partial<DrawingStroke>} patch - Stroke members to change.
 * @returns {StockChartDrawing} The updated drawing.
 */
export function patchPrimaryStroke(drawing: StockChartDrawing, patch: Partial<DrawingStroke>): StockChartDrawing {
    const parts: Map<string, unknown> = new Map<string, unknown>(Object.entries(drawing.style));
    const key: string | undefined = STROKE_PARTS.find((k: string): boolean => parts.has(k));
    if (!key) {
        return drawing;
    }
    const style: Record<string, unknown> = Object.fromEntries(Object.entries(drawing.style).map(([k, v]: [string, unknown]):
    [string, unknown] => [k, k === key && isRecord(v) ? { ...v, ...patch } : v]));
    return asDrawing({ ...drawing, style });
}

/**
 * Editable text of a drawing.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @returns {string | null} The text, or `null` for tools without text.
 */
export function drawingText(drawing: StockChartDrawing): string | null {
    const params: Map<string, unknown> = new Map<string, unknown>(Object.entries(drawing.params));
    const value: unknown = params.get('text');
    return typeof value === 'string' ? value : null;
}

/**
 * Sets the editable text of a drawing.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {string} value - New text.
 * @returns {StockChartDrawing} The updated drawing.
 */
export function setDrawingText(drawing: StockChartDrawing, value: string): StockChartDrawing {
    return drawingText(drawing) === null ? drawing : asDrawing({ ...drawing, params: { ...drawing.params, text: value } });
}

/**
 * Updates a nested value of a drawing's params or style by path.
 *
 * @param {StockChartDrawing} drawing - Drawing.
 * @param {'params' | 'style'} root - Root object.
 * @param {string[]} path - Property path.
 * @param {*} value - New value.
 * @returns {StockChartDrawing} The updated drawing.
 */
export function setDrawingValue(drawing: StockChartDrawing, root: DrawingValueRoot, path: string[], value: unknown): StockChartDrawing {
    const update: (target: unknown, depth: number) => unknown = (target: unknown, depth: number): unknown => {
        const key: string | undefined = path.slice(depth, depth + 1)[0];
        if (key === undefined) {
            return value;
        }
        if (Array.isArray(target)) {
            const index: number = parseInt(key, 10);
            return target.map((item: unknown, i: number): unknown => (i === index ? update(item, depth + 1) : item));
        }
        if (!isRecord(target)) {
            return target;
        }
        return Object.fromEntries(Object.entries(target).map(([k, v]: [string, unknown]): [string, unknown] =>
            [k, k === key ? update(v, depth + 1) : v]));
    };
    return root === 'params' ? asDrawing({ ...drawing, params: update(drawing.params, 0) }) :
        asDrawing({ ...drawing, style: update(drawing.style, 0) });
}

/**
 * Sorts drawings by paint order.
 *
 * @param {StockChartDrawing[]} drawings - Drawings.
 * @returns {StockChartDrawing[]} Drawings sorted by `zIndex` (stable).
 */
export function byZIndex(drawings: StockChartDrawing[]): StockChartDrawing[] {
    return drawings.map((d: StockChartDrawing, i: number): [StockChartDrawing, number] => [d, i])
        .sort((a: [StockChartDrawing, number], b: [StockChartDrawing, number]): number =>
            a[0].zIndex - b[0].zIndex || a[1] - b[1])
        .map((entry: [StockChartDrawing, number]): StockChartDrawing => entry[0]);
}
