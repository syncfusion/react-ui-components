/**
 * Data Table: the bars of the visible range in a lightweight internal table.
 * Advanced sorting, filtering, searching, resizing, reordering, column chooser,
 * virtualization and Excel export are intentionally deferred.
 */
import { useEffect, useMemo, useRef, useState, type JSX, type KeyboardEvent, type RefObject } from 'react';
import type { StockChartDataTableSettingsProps } from '../base/interfaces';
import { DATA_TABLE_DEFAULTS } from '../base/default-properties';
import {
    columnDefinitions, delimitedText, sortByDate, type DataTableColumnDefinition, type DataTableRecord
} from './StockChartDataTableModel';
import { InternalDataGrid } from './StockChartInternalDataGrid';

/** Resolved Data Table settings. */
/** @private */
export type DataTableSettings = typeof DATA_TABLE_DEFAULTS &
Pick<StockChartDataTableSettingsProps, 'priceFormat'>;

/**
 * Properties of the Data Table dialog.
 *
 * @private
 */
export interface StockChartDataTableProps {
    id: string;
    title: string;
    records: DataTableRecord[];
    settings: DataTableSettings;
    /** Date format pattern retained for public API compatibility. */
    datePattern: string;
    formatDate: (time: number) => string;
    selectedIndex: number | null;
    locale: string;
    enableRtl: boolean;
    onSelect: (index: number | null) => void;
    onClose: () => void;
}

/**
 * Keeps focus inside the dialog and closes it with Escape.
 *
 * @param {Object} event - Keyboard event.
 * @param {Object} dialog - Dialog element, when mounted.
 * @param {Function} close - Closes the dialog.
 * @returns {void} No value is returned.
 */
function trapFocus(event: KeyboardEvent<HTMLDivElement>, dialog: HTMLDivElement | null, close: () => void): void {
    if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
    }
    if (event.key !== 'Tab' || !dialog) {
        return;
    }
    const focusable: HTMLElement[] = Array.from(
        dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex="0"]')
    ).filter((element: HTMLElement): boolean => element.offsetParent !== null);
    const first: HTMLElement | undefined = focusable[0];
    const last: HTMLElement | undefined = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
    }
    if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
    }
}

/**
 * Downloads text as a file.
 *
 * @param {string} text - File contents.
 * @param {string} fileName - File name.
 * @param {string} type - MIME type.
 * @returns {void} No value is returned.
 */
function download(text: string, fileName: string, type: string): void {
    const url: string = URL.createObjectURL(new Blob([text], { type }));
    const link: HTMLAnchorElement = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout((): void => URL.revokeObjectURL(url), 0);
}

/** Properties of the Data Table action bar. */
interface ActionsProps {
    count: number;
    settings: DataTableSettings;
    onCopy: () => void;
    onCsv: () => void;
    onClose: () => void;
}

/**
 * Action bar of the dialog.
 *
 * @param {ActionsProps} props - Action properties.
 * @returns {JSX.Element} The action bar.
 */
function DataTableActions(props: ActionsProps): JSX.Element {
    return (
        <div className="sf-stock-chart-datatable-actions" role="toolbar" aria-label="Data table actions">
            <span className="sf-stock-chart-datatable-count" role="status">
                {props.count + (props.count === 1 ? ' record' : ' records')}
            </span>
            {props.settings.allowCopy ?
                <button type="button" className="sf-stock-chart-chip" onClick={props.onCopy}>Copy</button> : null}
            {props.settings.allowExport ?
                <button type="button" className="sf-stock-chart-chip" onClick={props.onCsv}>CSV</button> : null}
            <button type="button" className="sf-stock-chart-chip sf-stock-chart-datatable-close" aria-label="Close data table"
                onClick={props.onClose}>×</button>
        </div>
    );
}

/**
 * The Stock Chart Data Table dialog.
 *
 * @param {StockChartDataTableProps} props - Data Table properties.
 * @returns {JSX.Element} The Data Table dialog.
 * @private
 */
export function StockChartDataTable(props: StockChartDataTableProps): JSX.Element {
    const dialog: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement | null>(null);
    const [status, setStatus] = useState<string>('');
    const settings: DataTableSettings = props.settings;
    const definitions: DataTableColumnDefinition[] = useMemo(
        (): DataTableColumnDefinition[] => columnDefinitions(settings.columns),
        [settings.columns]
    );
    const ordered: DataTableRecord[] = useMemo(
        (): DataTableRecord[] => sortByDate(props.records, settings.sortDirection),
        [props.records, settings.sortDirection]
    );
    const priceDecimals: number = settings.priceFormat?.maximumFractionDigits ?? 2;

    useEffect((): void => {
        dialog.current?.querySelector<HTMLElement>('.sf-stock-chart-datatable-close')?.focus();
    }, []);

    const copy: () => void = (): void => {
        const text: string = delimitedText(ordered, definitions, '\t', props.formatDate);
        if (!navigator.clipboard) {
            setStatus('Copy unavailable');
            return;
        }
        void navigator.clipboard.writeText(text).then(
            (): void => setStatus('Copied ' + ordered.length + ' records'),
            (): void => setStatus('Copy failed')
        );
    };

    const exportCsv: () => void = (): void => {
        download(
            delimitedText(ordered, definitions, ',', props.formatDate),
            'stock-data.csv',
            'text/csv'
        );
        setStatus('Exported');
    };

    return (
        <div className="sf-stock-chart-dialog-backdrop" data-drawing-ui="true">
            <div ref={dialog} id={props.id} className="sf-stock-chart-dialog sf-stock-chart-datatable" role="dialog" aria-modal="true"
                aria-labelledby={props.id + '_title'} lang={props.locale} dir={props.enableRtl ? 'rtl' : undefined}
                data-date-pattern={props.datePattern}
                onKeyDown={(event: KeyboardEvent<HTMLDivElement>): void =>
                    trapFocus(event, dialog.current, props.onClose)}>
                <div className="sf-stock-chart-dialog-header">
                    <h2 id={props.id + '_title'} className="sf-stock-chart-dialog-title">{props.title}</h2>
                    <DataTableActions count={ordered.length} settings={settings} onClose={props.onClose}
                        onCopy={copy} onCsv={exportCsv} />
                </div>
                <InternalDataGrid id={props.id + '_grid'} records={ordered} columns={definitions}
                    height={settings.height} selectedIndex={props.selectedIndex}
                    allowSelection={settings.allowSelection} syncSelection={settings.syncSelection}
                    enableRtl={props.enableRtl} formatDate={props.formatDate}
                    priceDecimals={priceDecimals} onSelect={props.onSelect} />
                <div className="sf-sr-only" role="status" aria-live="polite">{status}</div>
            </div>
        </div>
    );
}
