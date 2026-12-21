import { clamp } from './helper';

/**
 * Generates an SVG path for a closed ribbon (quadrilateral with curved sides) connecting two vertical edges.
 *
 * The ribbon represents a data flow from a source to a target, with width proportional to the flow value.
 * Path structure: M (start upper) → C (curve to target upper) → L (line down by width) →
 * C (curve back to source lower) → Z (close).
 *
 * Parameters:
 * - `curvature` (0..1): Fraction of horizontal distance used for cubic Bézier control points.
 *   - 0 = straight ribbon (no curves)
 *   - 0.55 = default Sankey appearance (moderate S-curve)
 *   - 1.0 = strongest S-curve
 *
 * - `vertical`: If false, assumes flow is along X axis (standard Sankey).
 *   If true, flow is along Y axis. The function works for both LTR (sx < tx) and RTL (sx > tx).
 *
 * Arguments are (flow, breadth) pairs:
 * - Horizontal (vertical=false): (x, y) where x is flow, y is breadth
 * - Vertical (vertical=true): (y, x) where y is flow, x is breadth
 *
 * @param {number} sx - Source position along flow axis.
 * @param {number} sy - Source position along breadth axis (top edge).
 * @param {number} tx - Target position along flow axis.
 * @param {number} ty - Target position along breadth axis (top edge).
 * @param {number} width - Ribbon width along the breadth axis.
 * @param {number} curvature - Curvature factor (0..1, clamped).
 * @param {boolean} vertical - If true, swap axes: flow→Y, breadth→X (default: false).
 * @returns {string} SVG path data string for the ribbon.
 *
 * @private
 */
export function linkRibbonPath(
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    width: number,
    curvature: number,
    vertical: boolean = false
): string {
    const c: number = clamp(curvature, 0, 1);
    const w: number = Math.max(0, width);
    const dx: number = tx - sx;
    const c0: number = sx + dx * c;
    const c1: number = tx - dx * c;

    // Round to 2 decimal places for compact SVG
    const round: (n: number) => number = (n: number): number => Math.round(n * 100) / 100;

    // Convert (flow, breadth) → SVG coordinates "x,y"
    // If vertical, swap: (flow, breadth) → (breadth, flow)
    const point: (flow: number, breadth: number) => string = (flow: number, breadth: number): string =>
        vertical ? `${round(breadth)},${round(flow)}` : `${round(flow)},${round(breadth)}`;

    return (
        `M${point(sx, sy)}` + // Move to source top
    `C${point(c0, sy)} ${point(c1, ty)} ${point(tx, ty)}` + // Curve to target top
    `L${point(tx, ty + w)}` + // Line down to target bottom
    `C${point(c1, ty + w)} ${point(c0, sy + w)} ${point(sx, sy + w)}` + // Curve back to source bottom
    'Z' // Close path
    );
}

