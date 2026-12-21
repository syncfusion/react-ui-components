import { JSX, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@syncfusion/react-buttons/src/button/button';
import { Color, Variant } from '@syncfusion/react-base/src/enums';
import { DataManager } from '@syncfusion/react-data';
import { IL10n } from '@syncfusion/react-base/src/l10n';
import { ColumnProps } from '../types/column.interfaces';
import { ExcelFilterArgs, filterModule } from '../types/filter.interfaces';
import { FilterType } from '../types/enum';
import { useGridComputedProvider, useGridMutableProvider } from '../contexts/GridProviders';
import { getColumnKey, getColumnLabel } from './FilterToolPanel';
import { ExcelFilter } from './common/Excel-CheckBox-filter';
import { FilterClearIcon } from '@syncfusion/react-icons/src/icons/filter-clear';
import { AdaptiveDialogShell } from './AdaptiveDialogShell';

const CSS_FILTER_LIST_ROW: string = 'sf-adaptive-filter-list-row';
const CSS_FILTER_FIELD_LABEL: string = 'sf-adaptive-filter-field';

export interface AdaptiveFilterDialogProps {
    filterableColumns: ColumnProps[];
    filterModule: filterModule;
    localization: IL10n;
    isOpen?: boolean;
    onClose: () => void;
}

export const AdaptiveFilterDialog: React.FC<AdaptiveFilterDialogProps> = ({
    filterableColumns,
    filterModule,
    localization,
    isOpen = true,
    onClose
}: AdaptiveFilterDialogProps): JSX.Element | null => {
    const [internalOpen, setInternalOpen] = useState<boolean>(isOpen);
    const [selectedField, setSelectedField] = useState<string | null>(null);
    const onApplyRef: React.RefObject<(() => void) | null> = useRef<(() => void) | null>(null);
    const grid: ReturnType<typeof useGridComputedProvider> = useGridComputedProvider();
    const { currentViewData } = useGridMutableProvider();

    const handleColumnSelect: (field: string) => void = useCallback((field: string): void => {
        setSelectedField(field);
    }, []);

    const handleClearAll: (event?: React.MouseEvent<HTMLElement>) => void =
        useCallback((event?: React.MouseEvent<HTMLElement>): void => {
            event?.stopPropagation();
            filterModule.clearFilter?.();
        }, [filterModule]);

    const selectedColumn: ColumnProps | undefined = useMemo(() => filterableColumns.find(
        (column: ColumnProps) => column.field === selectedField
    ), [filterableColumns, selectedField]);

    const createFilterOptions: (column: ColumnProps) => ExcelFilterArgs = useCallback(
        (column: ColumnProps): ExcelFilterArgs => {
            const resolvedFilterType: FilterType | string =
                column.filter?.type === 'FilterBar' ? 'Menu' : column.filter?.type;
            const resolvedColumnType: string = column.type ?? 'string';
            const dataManager: DataManager = grid.dataSource instanceof DataManager
                ? grid.dataSource
                : new DataManager(grid.dataSource as Object[]);
            const headerCell: HTMLElement | null = grid.element instanceof HTMLElement
                ? grid.element.querySelector(
                    `th[data-mappinguid="${column.uid}"], th:has([data-mappinguid="${column.uid}"])`)
                : null;
            return {
                filterType: resolvedFilterType,
                type: column.type,
                field: column.field,
                format: column.format,
                formatFn: column.formatFn,
                column,
                columns: filterableColumns,
                dataSource: grid.dataSource,
                dataManager,
                filteredColumns: filterModule?.filterSettings?.columns,
                parentCurrentViewDataCount: currentViewData?.length,
                parentElement: grid.element,
                target: headerCell ?? grid.element,
                query: grid.query?.clone?.(),
                cssClass: grid.cssClass,
                handler: filterModule?.filterHandler,
                serviceLocator: grid.serviceLocator,
                id: `${grid.id}_${getColumnKey(column)}`,
                loadingIndicator: grid.filterSettings?.loadingIndicator,
                operators: filterModule?.customOperators?.[`${resolvedColumnType}Operator`] ??
                    filterModule?.customOperators?.stringOperator,
                ignoreAccent: grid.filterSettings?.ignoreAccent,
                caseSensitive: grid.filterSettings?.caseSensitive,
                enableSort: grid.sortSettings?.enabled,
                disableSearchOption: column.filter?.hideSearchbox,
                disableSortOption: false,
                enableHtmlSanitizer: grid.enableHtmlSanitizer,
                mode: grid.filterSettings?.mode,
                immediateModeDelay: grid.filterSettings?.immediateModeDelay,
                height: 0,
                isRemote: false
            };
        }, [grid, filterableColumns, filterModule, currentViewData?.length]);

    // Mirror parent open state so the dialog stays mounted across parent re-renders
    // (e.g. window resize) and only its local UI state is preserved.
    useEffect(() => {
        if (isOpen && !internalOpen) {
            setInternalOpen(true);
        } else if (!isOpen && internalOpen) {
            setInternalOpen(false);
            setSelectedField(null);
        }
    }, [isOpen, internalOpen]);

    if (!internalOpen) {
        return null;
    }

    return selectedField && selectedColumn ? (
        <AdaptiveDialogShell
            dialogId="_adaptive_filter"
            title={getColumnLabel(selectedColumn)}
            onClose={onClose}
            onBack={(): void => setSelectedField(null)}
            headerRight={
                <Button
                    variant={Variant.Standard}
                    color={Color.Primary}
                    className="sf-adaptive-filter-apply-btn"
                    aria-label={localization?.getConstant('oKButton') ?? 'OK'}
                    onClick={(): void => onApplyRef.current?.()}
                >
                    {localization?.getConstant('oKButton') ?? 'OK'}
                </Button>
            }
        >
            <ExcelFilter
                isOpen={true}
                embedded={true}
                hideFooter={true}
                options={createFilterOptions(selectedColumn)}
                applyRef={onApplyRef}
                onApply={onClose}
                onCancel={(): void => setSelectedField(null)}
            />
        </AdaptiveDialogShell>
    ) : (
        <AdaptiveDialogShell
            dialogId="_adaptive_filter"
            title={localization?.getConstant('filterDialogTitle') ?? 'Filter'}
            onClose={onClose}
            headerRight={
                <Button
                    variant={Variant.Standard}
                    color={Color.Secondary}
                    className="sf-adaptive-filter-clear-btn"
                    aria-label={localization?.getConstant('clearFilter') ?? 'Clear Filter'}
                    title={localization?.getConstant('clearFilter') ?? 'Clear Filter'}
                    onClick={handleClearAll}
                >
                    <FilterClearIcon />
                </Button>
            }
        >
            {filterableColumns.map((column: ColumnProps) => {
                const field: string = column.field as string;
                return (
                    <div
                        key={field}
                        className={CSS_FILTER_LIST_ROW}
                        onClick={(): void => handleColumnSelect(field)}
                    >
                        <span className={CSS_FILTER_FIELD_LABEL}>{getColumnLabel(column)}</span>
                    </div>
                );
            })}
        </AdaptiveDialogShell>
    );
};
