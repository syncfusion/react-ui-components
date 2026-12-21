import { useCallback, useEffect, useState } from 'react';
import { excelExportService } from '../services/excel-export-service';
import type { CsvExportSettings, UseCsvExportReturn, UseGridCsvExportOptions } from '../types/csv-export.interfaces';
import { GridTelemetryFeatures } from '../types/enum';
import { initializeTelemetryFeature } from '@syncfusion/react-base/src/telemetry';

/**
 * Hook for managing CSV export state and execution.
 *
 * Provides a `csvExport` function that delegates to `excelExportService` with CSV format and
 * exposes `isExporting`, `progress`, and `error` for UI feedback.
 *
 * @template T - Data row type
 * @param {UseGridCsvExportOptions<T>|undefined} options - Optional grid-aware export options
 * @returns {UseCsvExportReturn<T>} An object with `csvExport`, `progress`, `isExporting`, and `error`
 */
export function useGridCsvExport<T = Record<string, unknown>>(
    options?: UseGridCsvExportOptions<T>
): UseCsvExportReturn<T> {
    const [progress, setProgress] = useState<number>(0);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const csvExport: (settings?: CsvExportSettings<T>) => Promise<Blob> = useCallback(async (
        settings?: CsvExportSettings<T>
    ): Promise<Blob> => {
        setIsExporting(true);
        setError(null);
        setProgress(0);

        try {
            setProgress(10);
            const blob: Blob = await excelExportService<T>(settings, options, 'csv');
            setProgress(100);

            setTimeout(() => {
                setIsExporting(false);
                setProgress(0);
            }, 500);

            return blob;
        } catch (err) {
            const errorMessage: string = err instanceof Error ? err.message : String(err);
            setError(errorMessage);
            setIsExporting(false);
            setProgress(0);

            throw new Error(`CSV export failed: ${errorMessage}`);
        }
    }, [options]);

    useEffect(() => {
        initializeTelemetryFeature(GridTelemetryFeatures.ExcelExport, 'DataGrid');
    }, []);

    return {
        csvExport,
        progress,
        isExporting,
        error
    };
}

export default useGridCsvExport;
