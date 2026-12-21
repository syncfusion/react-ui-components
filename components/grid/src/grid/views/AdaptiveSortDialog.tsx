import { JSX, useCallback, useMemo, useState } from 'react';
import { Button } from '@syncfusion/react-buttons/src/button/button';
import { Color, Variant } from '@syncfusion/react-base/src/enums';
import { IL10n } from '@syncfusion/react-base/src/l10n';
import { SortDirection } from '../types/enum';
import { ColumnProps } from '../types/column.interfaces';
import { SortModule } from '../types/sort.interfaces';
import { AdaptiveDialogShell } from './AdaptiveDialogShell';

const CSS_SORT_ROW: string = 'sf-adaptive-sort-row';
const CSS_SORT_FIELD: string = 'sf-adaptive-sort-field';
const CSS_SORT_SELECTOR: string = 'sf-adaptive-sort-selector';

const nextState: (state: AdaptiveSortState) => AdaptiveSortState = (state: AdaptiveSortState): AdaptiveSortState =>
    state === 'None' ? 'Ascending' : state === 'Ascending' ? 'Descending' : 'None';

type AdaptiveSortState = 'None' | 'Ascending' | 'Descending';

export interface AdaptiveSortDialogProps {
    sortableColumns: ColumnProps[];
    sortModule: SortModule;
    localization: IL10n;
    onClose: () => void;
}

export const AdaptiveSortDialog: React.FC<AdaptiveSortDialogProps> = ({
    sortableColumns,
    sortModule,
    localization,
    onClose
}: AdaptiveSortDialogProps): JSX.Element => {
    const directionOf: (field: string) => AdaptiveSortState = useCallback((field: string): AdaptiveSortState => {
        const descriptorField: string | undefined = sortModule?.sortSettings?.columns?.find(
            (column: { field?: string; direction?: string }) => column.field === field
        )?.direction as string | undefined;
        return (descriptorField === SortDirection.Ascending || descriptorField === SortDirection.Descending)
            ? descriptorField as AdaptiveSortState
            : 'None';
    }, [sortModule]);

    const [stagedDirections, setStagedDirections] = useState<Map<string, AdaptiveSortState>>(() => {
        const initial: Map<string, AdaptiveSortState> = new Map<string, AdaptiveSortState>();
        sortableColumns.forEach((column: ColumnProps): void => {
            initial.set(column.field as string, directionOf(column.field as string));
        });
        return initial;
    });

    const sortStates: { text: string; value: AdaptiveSortState }[] = useMemo(() => ([
        { text: localization?.getConstant('sortNone') ?? 'None', value: 'None' },
        { text: localization?.getConstant('sortAscending') ?? 'Ascending', value: 'Ascending' },
        { text: localization?.getConstant('sortDescending') ?? 'Descending', value: 'Descending' }
    ]), [localization]);

    const getStateText: (state: AdaptiveSortState) => string = useCallback((state: AdaptiveSortState): string =>
        sortStates.find((item: { text: string; value: AdaptiveSortState }) => item.value === state)?.text ?? state, [sortStates]);

    const handleStageChange: (field: string, value: AdaptiveSortState) => void = useCallback((
        field: string, value: AdaptiveSortState
    ): void => {
        setStagedDirections((prev: Map<string, AdaptiveSortState>): Map<string, AdaptiveSortState> => {
            const next: Map<string, AdaptiveSortState> = new Map<string, AdaptiveSortState>(prev);
            next.set(field, value);
            return next;
        });
    }, []);

    const handleOk: () => void = useCallback((): void => {
        const sortedFields: string[] = sortModule?.sortSettings?.columns
            ?.map((column: { field?: string }) => column.field as string) ?? [];
        const fieldsToClear: string[] = sortedFields.filter((field: string) => stagedDirections.get(field) === 'None');
        if (fieldsToClear.length) {
            sortModule.clearSortingAsync?.(fieldsToClear);
        }
        const appliedFields: string[] = sortModule?.sortSettings?.columns
            ?.map((column: { field?: string }) => column.field as string) ?? [];
        sortableColumns.forEach((column: ColumnProps): void => {
            const field: string = column.field as string;
            const staged: AdaptiveSortState | undefined = stagedDirections.get(field);
            if (staged !== 'None' && staged !== directionOf(field)) {
                sortModule.sortColumnAsync?.(field, staged, true);
            } else if (staged !== 'None' && !appliedFields.includes(field)) {
                sortModule.sortColumnAsync?.(field, staged, true);
            }
        });
        onClose();
    }, [sortableColumns, stagedDirections, sortModule, directionOf, onClose]);

    const handleClear: () => void = useCallback((): void => {
        setStagedDirections((prev: Map<string, AdaptiveSortState>): Map<string, AdaptiveSortState> => {
            const cleared: Map<string, AdaptiveSortState> = new Map<string, AdaptiveSortState>();
            prev.forEach((_state: AdaptiveSortState, field: string): void => {
                cleared.set(field, 'None');
            });
            return cleared;
        });
    }, []);

    return (
        <AdaptiveDialogShell
            dialogId="_adaptive_sort"
            title={localization?.getConstant('sortDialogTitle') ?? 'Sort'}
            onClose={onClose}
            headerRight={
                <>
                    <Button
                        variant={Variant.Standard}
                        color={Color.Secondary}
                        onClick={handleClear}
                    >
                        {localization?.getConstant('clear') ?? 'Clear'}
                    </Button>
                    <Button
                        variant={Variant.Standard}
                        color={Color.Primary}
                        onClick={handleOk}
                    >
                        {localization?.getConstant('okButtonLabel') ?? 'OK'}
                    </Button>
                </>
            }
        >
            {sortableColumns.map((column: ColumnProps) => {
                const field: string = column.field as string;
                return (
                    <div key={field} className={CSS_SORT_ROW}>
                        <div className={CSS_SORT_FIELD}>{column.headerText || field}</div>
                        <div className={CSS_SORT_SELECTOR}>
                            <Button
                                variant={Variant.Outlined}
                                color={Color.Primary}
                                className="sf-adaptive-sort-btn"
                                data-sort-state={stagedDirections.get(field) ?? 'None'}
                                aria-label={`${column.headerText || field}: ${getStateText(stagedDirections.get(field) ?? 'None')}`}
                                onClick={(): void => handleStageChange(field, nextState(stagedDirections.get(field) ?? 'None'))}
                            >
                                {getStateText(stagedDirections.get(field) ?? 'None')}
                            </Button>
                        </div>
                    </div>
                );
            })}
        </AdaptiveDialogShell>
    );
};
