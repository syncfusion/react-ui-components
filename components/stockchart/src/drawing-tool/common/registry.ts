import type { DrawingGroup, DrawingToolType, DrawingType } from '../base/enum';
import type { DrawingToolInfo } from '../base/interfaces';
import { ANNOTATION_TOOLS } from '../tools/annotations';
import { BAR_TOOLS } from '../tools/bars';
import { CHANNEL_TOOLS } from '../tools/channels';
import { FIBONACCI_TOOLS } from '../tools/fibonacci';
import { GANN_TOOLS } from '../tools/gann';
import { LINE_TOOLS } from '../tools/lines';
import { PATTERN_TOOLS } from '../tools/patterns';
import { POSITION_TOOLS } from '../tools/positions';
import { SHAPE_TOOLS } from '../tools/shapes';
import type { RegisteredTool } from './tool';

/** Palette group order. */
export const DRAWING_GROUPS: DrawingGroup[] = ['Cursor', 'Lines', 'GannFibonacci', 'Shapes', 'Annotations', 'Patterns', 'Measurement'];

/** Display names of the palette groups. */
export const DRAWING_GROUP_LABELS: Map<DrawingGroup, string> = new Map<DrawingGroup, string>([
    ['Cursor', 'Cursors'], ['Lines', 'Trend Line Tools'], ['GannFibonacci', 'Gann and Fibonacci Tools'], ['Shapes', 'Geometric Shapes'],
    ['Annotations', 'Annotation Tools'], ['Patterns', 'Patterns'], ['Measurement', 'Prediction and Measurement Tools']
]);

/** All registered tools in palette order. */
export const TOOLS: RegisteredTool[] = [
    ...LINE_TOOLS, ...CHANNEL_TOOLS,
    ...FIBONACCI_TOOLS.slice(0, 2), ...GANN_TOOLS.slice(0, 4), ...FIBONACCI_TOOLS.slice(2, 4), ...GANN_TOOLS.slice(4, 8),
    ...FIBONACCI_TOOLS.slice(4, 7), ...GANN_TOOLS.slice(8), ...FIBONACCI_TOOLS.slice(7),
    ...SHAPE_TOOLS, ...ANNOTATION_TOOLS, ...PATTERN_TOOLS, ...POSITION_TOOLS, ...BAR_TOOLS
];

const REGISTRY: Map<DrawingType, RegisteredTool> = new Map<DrawingType, RegisteredTool>(TOOLS.map((tool: RegisteredTool):
[DrawingType, RegisteredTool] => [tool.type, tool]));

/** Every drawing type in palette order. */
export const ALL_DRAWING_TYPES: DrawingType[] = TOOLS.map((tool: RegisteredTool): DrawingType => tool.type);

/** Every palette tool: the cursors followed by all drawing types. */
export const ALL_DRAWING_TOOLS: DrawingToolType[] = ['Select', 'Pan', ...ALL_DRAWING_TYPES];

/**
 * Registered tool of a drawing type.
 *
 * @param {DrawingType} type - Drawing type.
 * @returns {RegisteredTool} The tool.
 */
export function getTool(type: DrawingType): RegisteredTool {
    return REGISTRY.get(type) as RegisteredTool;
}

/**
 * Tells whether a value is a known drawing type.
 *
 * @param {*} value - Value.
 * @returns {boolean} `true` for a registered drawing type.
 */
export function isDrawingType(value: unknown): value is DrawingType {
    return typeof value === 'string' && REGISTRY.has(value as DrawingType);
}

/**
 * Palette information of a tool (cursors included).
 *
 * @param {DrawingToolType} type - Tool.
 * @returns {DrawingToolInfo | null} The information, or `null` for the cursors.
 */
export function toolInfo(type: DrawingToolType): DrawingToolInfo | null {
    if (type === 'Select' || type === 'Pan') {
        return null;
    }
    const tool: RegisteredTool = getTool(type);
    return { type: tool.type, group: tool.group, label: tool.label };
}

/**
 * Display label of a palette tool.
 *
 * @param {DrawingToolType} type - Tool.
 * @returns {string} The label.
 */
export function toolLabel(type: DrawingToolType): string {
    return type === 'Select' ? 'Select' : type === 'Pan' ? 'Pan' : getTool(type).label;
}
