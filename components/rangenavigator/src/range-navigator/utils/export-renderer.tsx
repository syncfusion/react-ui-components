import { exportSvgs } from './helper';
import type { ExportOptions } from './export';

/**
 * Exports Range Navigator sources using the shared export pipeline.
 *
 * @param {ExportOptions} options - Export configuration.
 * @returns {void} No return value.
 * @private
 */
export function exportRangeNavigator(options: ExportOptions): void {
    exportSvgs(
        options.sources,
        options.type,
        options.fileName,
        options.orientation,
        options.width,
        options.height,
        options.isVertical,
        options.theme
    );
}
