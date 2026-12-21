import {
    useRef,
    useMemo,
    memo,
    JSX,
    RefObject,
    MemoExoticComponent,
    useEffect,
    useLayoutEffect,
    useState,
    ReactNode,
    FC,
    MouseEvent,
    InputHTMLAttributes,
    isValidElement,
    createElement,
    useCallback,
    KeyboardEvent as ReactKeyboardEvent
} from 'react';
import {
    ColumnType,
    FilterBarType
} from '../types/enum';
import { MutableGridSetter, IValueFormatter, ValueType } from '../types/interfaces';
import { GridRef } from '../types/grid.interfaces';
import { FilterPredicates, FilterTemplateProps } from '../types/filter.interfaces';
import { ColumnProps, IColumnBase, ColumnRef } from '../types/column.interfaces';
import { ChangeEvent as DDLChangeEvent, DropDownList, FieldSettingsModel, PopupSettings } from '@syncfusion/react-dropdowns/src/drop-down-list/index';
import { useColumn } from '../hooks/useColumn';
import { NumericChangeEvent, NumericTextBox, NumericTextBoxProps } from '@syncfusion/react-inputs/src/numeric-textbox/index';
import { TextBox, TextBoxChangeEvent, TextBoxProps } from '@syncfusion/react-inputs/src/textbox/index';
import { getNumberPattern } from '@syncfusion/react-base/src/internationalization';
import { IL10n } from '@syncfusion/react-base/src/l10n';
import { isNullOrUndefined } from '@syncfusion/react-base/src/util';
import { LabelMode, Variant } from '@syncfusion/react-base/src/enums';
import { useGridComputedProvider, useGridMutableProvider } from '../contexts/GridProviders';
import { FilterIcon } from '@syncfusion/react-icons/src/icons/filter';
import { TimelineTodayIcon } from '@syncfusion/react-icons/src/icons/timeline-today';
import { DatePicker, DatePickerChangeEvent } from '@syncfusion/react-calendars/src/datepicker/index';
import {
    DateRangePicker as SyncfusionDateRangePicker,
    IDateRangePicker
} from '@syncfusion/react-calendars/src/daterangepicker/index';
import { DateRangePickerProps } from '@syncfusion/react-calendars/src/daterangepicker/types';
import DateTimePicker from '@syncfusion/react-calendars/src/datetimepicker/datetimepicker';
import { DateTimePickerProps } from '@syncfusion/react-calendars/src/datetimepicker/types';
import { getCustomDateFormat, getDatePickerParams, getDateRangePickerParams } from '../utils/utils';
import {
    FILTER_CSS_CLASSES,
    NULL_OPERATORS,
    FILTER_INPUT_ID_SUFFIX,
    DEFAULT_DATE_FORMAT,
    LABEL_MODES,
    DROPDOWN_FIELD_SETTINGS,
    DROPDOWN_POPUP_SETTINGS
} from '../constants/FilterBarConstants';

type GridDateRangePickerParams = Partial<DateRangePickerProps> & {
    presetMode?: 'Default' | 'Custom' | 'Both';
};

interface GridDateRangePickerProps extends
    Omit<DateRangePickerProps, 'presets' | 'pickerIcon' | 'open' | 'onOpen' | 'onClose'>,
    Omit<InputHTMLAttributes<HTMLInputElement>, keyof DateRangePickerProps> {
    pickerParams?: GridDateRangePickerParams;
    enablePreset?: boolean;
}

/**
 * Renders the Grid date-range picker with direct calendar-icon access.
 *
 * @param {GridDateRangePickerProps} root0 - Grid date-range picker properties.
 * @param {GridDateRangePickerParams} root0.pickerParams - Grid-owned picker parameters.
 * @returns {JSX.Element} The rendered date-range picker.
 * @private
 */
export const GridDateRangePicker: FC<GridDateRangePickerProps> = ({
    pickerParams,
    enablePreset = false,
    ...pickerProps
}: GridDateRangePickerProps) => {
    const [isOpen, setIsOpen] = useState<boolean>(pickerParams?.open ?? false);
    const [openFromCalendarIcon, setOpenFromCalendarIcon] = useState<boolean>(false);
    const [pendingModeOpen, setPendingModeOpen] = useState<boolean>(false);
    const [nextIconOpensPresetList, setNextIconOpensPresetList] = useState<boolean>(false);
    const dateRangePickerRef: RefObject<IDateRangePicker | null> = useRef<IDateRangePicker | null>(null);
    const resolvedParams: Partial<DateRangePickerProps> = useMemo(
        () => getDateRangePickerParams(pickerParams),
        [pickerParams]
    );

    useLayoutEffect(() => {
        if (pendingModeOpen) {
            setPendingModeOpen(false);
            setIsOpen(true);
        }
    }, [pendingModeOpen]);

    useEffect(() => {
        if (!isOpen || !enablePreset || !resolvedParams.presets?.length) {
            return undefined;
        }
        const inputElement: HTMLInputElement | null | undefined =
            dateRangePickerRef.current?.element?.querySelector<HTMLInputElement>('[aria-controls]');
        const popupId: string | null | undefined = inputElement?.getAttribute('aria-controls');
        const presetList: HTMLElement | null | undefined = popupId
            ? document.getElementById(popupId)?.querySelector<HTMLElement>('.sf-daterangepicker-preset .sf-list-parent')
            : null;
        if (!presetList) {
            return undefined;
        }
        let selectedPresetIndex: number = resolvedParams.presets.length;
        if (!openFromCalendarIcon) {
            const [start, end] = pickerProps.value ?? [null, null];
            if (!start || !end) {
                return undefined;
            }
            selectedPresetIndex = resolvedParams.presets.findIndex(
                (preset: NonNullable<DateRangePickerProps['presets']>[number]) =>
                    preset.start.getTime() === start.getTime() && preset.end.getTime() === end.getTime()
            );
            if (selectedPresetIndex < 0) {
                return undefined;
            }
        }
        const focusPresetOption: () => void = (): void => {
            const presetOption: Element | null = presetList.children.item(selectedPresetIndex);
            if (presetOption instanceof HTMLElement) {
                presetOption.focus();
                if (openFromCalendarIcon) {
                    presetOption.click();
                }
            }
        };
        const focusTimer: number = window.setTimeout(focusPresetOption, 0);
        return () => window.clearTimeout(focusTimer);
    }, [isOpen, openFromCalendarIcon, enablePreset, resolvedParams.presets, pickerProps.value]);
    const configuredInputProps: DateRangePickerProps['inputProps'] = {
        ...resolvedParams.inputProps,
        ...pickerProps.inputProps
    };
    const handleOpen: () => void = (): void => {
        setIsOpen(true);
        pickerParams?.onOpen?.();
    };
    const handleClose: () => void = (): void => {
        setIsOpen(false);
        setOpenFromCalendarIcon(false);
        setPendingModeOpen(false);
        pickerParams?.onClose?.();
    };
    const handleChange: NonNullable<DateRangePickerProps['onChange']> = useCallback(
        (value: [Date | null, Date | null]): void => {
            const [start, end] = value;
            const presetSelected: boolean = !!(
                enablePreset &&
                start &&
                end &&
                resolvedParams.presets?.some((preset: NonNullable<DateRangePickerProps['presets']>[number]) =>
                    preset.start.getTime() === start.getTime() && preset.end.getTime() === end.getTime())
            );
            setNextIconOpensPresetList(presetSelected);
            (pickerProps.onChange ?? resolvedParams.onChange)?.(value);
        },
        [enablePreset, pickerProps.onChange, resolvedParams.onChange, resolvedParams.presets]
    );
    const handleCalendarIconClick: (event: MouseEvent<HTMLInputElement>) => void = (
        event: MouseEvent<HTMLInputElement>): void => {
        const target: EventTarget = event.target;
        if (target instanceof Element && target.closest('.sf-input-icon[aria-label="select date range"]')) {
            event.stopPropagation();
            if (!pickerProps.disabled && !pickerProps.readOnly && !pickerParams?.disabled && !pickerParams?.readOnly) {
                if (pickerParams?.open ?? isOpen) {
                    setOpenFromCalendarIcon(false);
                    setIsOpen(false);
                    setPendingModeOpen(false);
                    pickerParams?.onClose?.();
                } else {
                    setOpenFromCalendarIcon(!(enablePreset && nextIconOpensPresetList));
                    setNextIconOpensPresetList(false);
                    setIsOpen(false);
                    setPendingModeOpen(true);
                    pickerParams?.onOpen?.();
                }
            }
        }
        pickerProps.onClickCapture?.(event);
    };
    const defaultPickerIcon: ReactNode = <TimelineTodayIcon viewBox="0 0 24 26" />;
    const configuredPickerIcon: ReactNode = pickerParams?.pickerIcon;
    const pickerIcon: ReactNode = configuredPickerIcon === false || configuredPickerIcon === null ? configuredPickerIcon :
        configuredPickerIcon === undefined || configuredPickerIcon === true ? defaultPickerIcon : configuredPickerIcon;
    return (
        <SyncfusionDateRangePicker
            ref={dateRangePickerRef}
            {...resolvedParams}
            {...pickerProps}
            presets={enablePreset ? resolvedParams.presets : []}
            pickerIcon={pickerIcon}
            open={pendingModeOpen ? false : (pickerParams?.open ?? isOpen)}
            inputProps={configuredInputProps}
            onClickCapture={handleCalendarIconClick}
            onChange={handleChange}
            onOpen={handleOpen}
            onClose={handleClose}
        />
    );
};

/**
 * FilterBase component renders a table cell (th or td) with appropriate content
 *
 * @component
 * @private
 * @param {IColumnBase} props - Component properties
 * @param {RefObject<ColumnRef>} ref - Forwarded ref to expose internal elements
 * @returns {JSX.Element} The rendered table cell (th or td)
 */
const FilterBase: MemoExoticComponent<(props: Partial<IColumnBase>) => JSX.Element> = memo((props: Partial<IColumnBase>) => {

    // Get column-specific APIs and properties
    const { gridAPI, gridInternal } = useColumn(props);
    const { cssClass, filterModule, virtualSettings } = useGridMutableProvider();
    const CSS_FILTER_INPUT_TEXT: string = FILTER_CSS_CLASSES.FILTER_INPUT_TEXT + (cssClass !== '' ? (' ' + cssClass) : '');

    const {
        cellType,
        visibleClass,
        formattedValue
    } = gridInternal;

    const { ...column } = gridAPI;

    const {
        index,
        field,
        customAttributes
    } = column;

    const { className, role, title } = customAttributes;
    const grid: Partial<GridRef> & Partial<MutableGridSetter> = useGridComputedProvider();
    const { serviceLocator, scrollModule } = grid;
    const formatter: IValueFormatter = serviceLocator?.getService<IValueFormatter>('valueFormatter');
    const filterBarClass: string = column.filterTemplate ? FILTER_CSS_CLASSES.FILTER_TEMPLATE_CELL : '';
    const fltrData: FilterTemplateProps = { column: column };
    fltrData[column.field] = undefined;
    const columnType: string = column.type;
    const isFilterbarOperator: boolean = grid.filterSettings.enableFilterBarOperator;
    const configuredFilterBarType: string | FilterBarType = column.filter.filterBarType;
    const initialOperator: string = column.filter.operator ||
        (isFilterbarOperator && configuredFilterBarType === FilterBarType.DateRangePicker &&
            (columnType === 'date' || columnType === 'dateonly') ? 'between' :
            columnType === 'string' ? 'startsWith' : 'equal');
    const localization: IL10n = serviceLocator?.getService<IL10n>('localization');

    // Create ref for the cell element
    const cellRef: RefObject<ColumnRef> = useRef<ColumnRef>({
        cellRef: useRef<HTMLTableCellElement>(null)
    });
    const [inputValue, setInputValue] = useState<ValueType | ValueType[]>(null);

    const filterColumn: FilterPredicates = useMemo(() => {
        return grid.filterSettings?.columns?.find((col: FilterPredicates) => col.field === column.field);
    }, [grid.filterSettings?.columns]);
    const updateColumn: ColumnProps = useMemo(() => {
        const columns: ColumnProps[] = grid.getColumns();
        const startVirtualIndex: number = scrollModule?.virtualColumnInfo.startIndex;
        const endVirtualIndex: number = scrollModule?.virtualColumnInfo.endIndex;
        const visibleColumns: ColumnProps[] = grid.getVisibleColumns?.();
        const finalColumns: ColumnProps[] = grid.isStackedHeader ? grid.stackedFlattedColumnProps : virtualSettings.enableColumn ?
            (visibleColumns?.length ? visibleColumns : columns)?.slice(startVirtualIndex, endVirtualIndex) : columns;
        return finalColumns?.find((col: ColumnProps) => col.field === column.field);
    }, [column, grid?.getVisibleColumns, scrollModule?.virtualColumnInfo.startIndex, scrollModule?.virtualColumnInfo.endIndex]);
    const filterVal: ValueType | ValueType[] = useMemo(() => filterColumn?.value, [filterColumn]);
    let operatorVal: string = initialOperator;
    let placeholderVal: string = localization?.getConstant(operatorVal);
    const operators: { value: string; text: string }[] = useMemo(() => {
        const resolvedType: string = updateColumn?.type ?? column?.type ?? 'string';
        let operators: { value: string; text: string }[] = filterModule?.customOperators?.[`${resolvedType}Operator`] ??
            filterModule?.customOperators?.stringOperator ?? [];
        if (isFilterbarOperator && updateColumn?.filter.filterOperators?.length) {
            const filterOperators: string[] = updateColumn?.filter.filterOperators;
            operators = [];
            for (let i: number = 0; i < filterOperators.length; i++) {
                operators.push(
                    {
                        value: filterOperators[parseInt(i.toString(), 10)],
                        text: localization?.getConstant(filterOperators[parseInt(i.toString(), 10)])
                    });
            }
            if (!operators.filter((operator: { value: string; text: string }) => operator.value === operatorVal).length) {
                operatorVal = operators[0].value;
                placeholderVal = operators[0].text;
            }
        }
        return operators;
    }, [updateColumn?.type, updateColumn?.filter?.filterOperators]);
    const [operator, setOperator] = useState<string>(operatorVal);
    const [placeholder, setPlaceholder] = useState<string>(placeholderVal);
    const filterBarType: string | FilterBarType = columnType === 'datetime' ? FilterBarType.DateTimePicker :
        (columnType === 'date' || columnType === 'dateonly') &&
        configuredFilterBarType === FilterBarType.DateRangePicker ?
            (!isFilterbarOperator || operator === 'between' ? FilterBarType.DateRangePicker : FilterBarType.TextBox) :
            (columnType === 'date' || columnType === 'dateonly') &&
            configuredFilterBarType === FilterBarType.DatePicker ?
                (operator === 'between' ? FilterBarType.DateRangePicker : FilterBarType.DatePicker) :
                configuredFilterBarType;
    if (isFilterbarOperator && updateColumn?.type) {
        column.filter.operator = operatorVal;
    }

    useEffect(() => {
        setOperator(operatorVal);
        setPlaceholder(placeholderVal);
    }, [operatorVal, placeholderVal]);

    useEffect(() => {
        let value: ValueType | ValueType[] = !isNullOrUndefined(filterVal) ?
            filterVal : '';
        if (!isNullOrUndefined(column.format) && !isNullOrUndefined(filterVal) && typeof filterVal !== 'string'
            && (updateColumn as IColumnBase)?.formatFn && filterBarType !== FilterBarType.DatePicker &&
            filterBarType !== FilterBarType.NumericTextBox) {
            value = formatter.toView(filterVal as  number | Date, (updateColumn as IColumnBase)?.formatFn).toString();
        }
        if (filterBarType === FilterBarType.DateRangePicker) {
            setInputValue(filterColumn?.isRangeFilter ?
                [filterColumn.rangeValue?.start ?? null, filterColumn.rangeValue?.end ?? null] as unknown as ValueType[] : null);
        } else if (filterBarType === FilterBarType.DatePicker || filterBarType === FilterBarType.NumericTextBox ||
            filterBarType === FilterBarType.DateTimePicker) {
            setInputValue(filterVal ? filterVal : null);
        } else if (!(updateColumn?.type === 'number' && isNaN(value as number))) {
            setInputValue(value.toString());
        }
    }, [filterVal]);

    const handleChange: (e: TextBoxChangeEvent | NumericChangeEvent | DatePickerChangeEvent) => void = (
        e: TextBoxChangeEvent | NumericChangeEvent | DatePickerChangeEvent) => {
        setInputValue((e as NumericChangeEvent | DatePickerChangeEvent | TextBoxChangeEvent).value);
        const isDateSingle: boolean = filterBarType === FilterBarType.DatePicker || filterBarType === FilterBarType.DateTimePicker;
        if (isDateSingle && grid.filterSettings?.mode === 'Immediate' && e.value instanceof Date) {
            filterModule?.filterByColumn(column.field, 'equal', e.value);
        } else if (isDateSingle && grid.filterSettings?.mode === 'Immediate' && e.value === null &&
            document.activeElement.tagName === 'INPUT' && (document.activeElement as HTMLInputElement).value.length > 1) {
            filterModule?.removeFilteredColsByField?.(column.field, true);
        }
    };

    const handleRangeChange: (val: [Date | null, Date | null], apply?: boolean) => void = (
        val: [Date | null, Date | null], apply: boolean = false): void => {
        const range: [Date | null, Date | null] = val ?? [null, null];
        setInputValue(range as unknown as ValueType[]);
        if (!apply && grid.filterSettings?.mode !== 'Immediate') {
            return;
        }
        if (!range[0] && !range[1]) {
            filterModule?.removeFilteredColsByField?.(column.field, true);
        } else if (!(range[0] && range[1] && range[1].getTime() < range[0].getTime())) {
            filterModule?.filterByDateRange?.(column.field, range[0], range[1], columnType as 'date' | 'dateonly');
        }
    };

    const handleRangeKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void = (
        event: ReactKeyboardEvent<HTMLInputElement>): void => {
        if (event.key !== 'Enter' || grid.filterSettings?.mode !== 'OnEnter') {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const range: [Date | null, Date | null] = Array.isArray(inputValue) ? [
            inputValue[0] instanceof Date ? inputValue[0] : null,
            inputValue[1] instanceof Date ? inputValue[1] : null
        ] : [null, null];
        handleRangeChange(range, true);
    };

    const dropDownOnChange: (e: DDLChangeEvent) => void = useCallback((e: DDLChangeEvent) => {
        setOperator(e.value as string);
        setPlaceholder(operators.filter((op: { value: string; text: string }) => {
            return (op as object as { value: string }).value === (e.value as string);
        })[0]['text'] as string);
        column.filter.operator = e.value as string;
        grid.columns.find((col: ColumnProps) => col.field === column.field).filter.operator = e.value as string;
        const value: string = e.value as string;
        if (operator === 'between' || value === 'between') {
            setInputValue(null);
            filterModule?.removeFilteredColsByField?.(column.field, true);
        }
        const valInput: HTMLInputElement = document.getElementById(column.field + FILTER_INPUT_ID_SUFFIX) as HTMLInputElement;
        if (NULL_OPERATORS.includes(value)) {
            valInput.setAttribute('readOnly', 'true');
            filterModule?.filterByColumn(column.field, value, null, filterModule?.getFilterProperties?.predicate,
                                         filterModule?.getFilterProperties?.caseSensitive,
                                         filterModule?.getFilterProperties?.ignoreAccent);
        }
        else if (valInput && valInput.readOnly) {
            valInput.removeAttribute('readOnly');
            filterModule?.removeFilteredColsByField?.(column.field);
        }
    }, [operators, grid.filterSettings?.enableFilterBarOperator, operator, filterModule, column.field]);


    /**
     * Render editor component with fallback to HTML input
     * This structure allows easy replacement when Syncfusion components become available
     * Added disabled state support for non-editable columns
     * Primary key fields should be enabled during add operations
     *
     * @returns {JSX.Element} The rendered editor component as JSX element
     */
    const renderFilter: () => JSX.Element = (): JSX.Element => {
        if (props.cell?.column?.type === ColumnType.Checkbox || props.cell?.column?.type === ColumnType.SingleGroup ||
            props.cell?.column?.type === ColumnType.Pin || props.cell?.column?.type === ColumnType.RowDragAndDrop) { return<></>; }
        const id: string = column.field + FILTER_INPUT_ID_SUFFIX;
        const isDisabled: boolean = !column.allowFilter;
        const computedPlaceholder: string = isFilterbarOperator ? placeholder : '';
        const labelModeValue: LabelMode = isFilterbarOperator ? LABEL_MODES.ALWAYS : LABEL_MODES.NEVER;
        const variantValue: Variant = isFilterbarOperator ? Variant.Outlined : Variant.Standard;

        switch (filterBarType) {
        case FilterBarType.NumericTextBox:
            return (
                <NumericTextBox
                    id={id}
                    title={title}
                    className={CSS_FILTER_INPUT_TEXT}
                    value={inputValue ? inputValue as number : null}
                    format={(typeof (column.format) === 'object' ? getNumberPattern(column.format, false)?.toLowerCase() :
                        (column.format as string)?.toLowerCase()) ?? 'n'} // only provided string format support.
                    onChange={handleChange}
                    placeholder={computedPlaceholder}
                    labelMode={labelModeValue}
                    variant={variantValue}
                    disabled={isDisabled}
                    tabIndex={isDisabled ? -1 : 0}
                    spinButton={false}
                    {...column.filter.params as NumericTextBoxProps}
                />
            );

        case FilterBarType.DatePicker:
            return (
                <DatePicker
                    id={id}
                    title={title}
                    className={CSS_FILTER_INPUT_TEXT}
                    value={inputValue ? new Date(inputValue as Date) : null}
                    format={updateColumn?.format ? getCustomDateFormat(updateColumn?.format, updateColumn?.type) : DEFAULT_DATE_FORMAT} // only provided string format support
                    onChange={(e: DatePickerChangeEvent) => handleChange(e)}
                    placeholder={computedPlaceholder}
                    labelMode={labelModeValue}
                    variant={variantValue}
                    disabled={isDisabled}
                    strictMode={false}
                    {...getDatePickerParams(column.filter.params as Record<string, unknown>)}
                />
            );

        case FilterBarType.DateRangePicker: {
            const rangeVal: [Date | null, Date | null] = Array.isArray(inputValue) ?
                [inputValue[0] ? new Date(inputValue[0] as Date) : null, inputValue[1] ? new Date(inputValue[1] as Date) : null] :
                [null, null];
            const isInvalidRange: boolean = !!(rangeVal[0] && rangeVal[1] && rangeVal[1].getTime() < rangeVal[0].getTime());
            const rangePickerOnKeyDown: unknown = (column.filter.params as Record<string, unknown>)?.onKeyDown;
            return (
                <>
                    <GridDateRangePicker
                        pickerParams={column.filter.params}
                        enablePreset={column.filter.enablePreset}
                        id={id}
                        title={title}
                        className={CSS_FILTER_INPUT_TEXT}
                        value={rangeVal}
                        format={updateColumn?.format ? getCustomDateFormat(updateColumn?.format, updateColumn?.type) : DEFAULT_DATE_FORMAT}
                        onChange={(e: { value: [Date | null, Date | null] } | [Date | null, Date | null]) =>
                            handleRangeChange(Array.isArray(e) ? e : e?.value)}
                        placeholder={computedPlaceholder}
                        labelMode={labelModeValue}
                        variant={variantValue}
                        disabled={isDisabled}
                        onKeyDown={(event: ReactKeyboardEvent<HTMLInputElement>) => {
                            if (typeof rangePickerOnKeyDown === 'function') {
                                (rangePickerOnKeyDown as (event: ReactKeyboardEvent<HTMLInputElement>) => void)(event);
                            }
                            handleRangeKeyDown(event);
                        }}
                    />
                    {isInvalidRange && <div className='sf-error' role='alert'>
                        {localization?.getConstant('dateRangeInvalidMessage')}
                    </div>}
                </>
            );
        }

        case FilterBarType.DateTimePicker:
            return (
                <DateTimePicker
                    id={id}
                    title={title}
                    className={CSS_FILTER_INPUT_TEXT}
                    value={inputValue ? new Date(inputValue as Date) : null}
                    format={updateColumn?.format ? getCustomDateFormat(updateColumn?.format, updateColumn?.type) : 'M/d/yyyy hh:mm a'}
                    onChange={(e: DatePickerChangeEvent) => handleChange(e)}
                    placeholder={computedPlaceholder}
                    labelMode={labelModeValue}
                    variant={variantValue}
                    disabled={isDisabled}
                    {...column.filter.params as unknown as DateTimePickerProps}
                />
            );

        default:
            return (
                <TextBox
                    id={id}
                    title={title}
                    className={CSS_FILTER_INPUT_TEXT}
                    value={inputValue?.toString() || ''}
                    onChange={handleChange}
                    clearButton={true}
                    placeholder={computedPlaceholder}
                    labelMode={labelModeValue}
                    variant={variantValue}
                    disabled={isDisabled}
                    tabIndex={isDisabled ? -1 : 0}
                    {...column.filter.params as TextBoxProps}
                />
            );
        }
    };
    const [isFocused, setIsFocused] = useState<boolean>(false);

    const handleFocus: () => void = useCallback(() => {
        setIsFocused(true);
    }, []);

    const handleBlur: () => void = useCallback(() => {
        setIsFocused(false);
    }, []);
    const fields: FieldSettingsModel = useMemo(() => DROPDOWN_FIELD_SETTINGS, []);
    const popupSettings: PopupSettings = useMemo(() => DROPDOWN_POPUP_SETTINGS, []);
    const filterIcon: JSX.Element = useMemo(() => (<FilterIcon />), []);

    /**
     * Memoized filter cell content
     */
    const filterCellContent: JSX.Element | null = useMemo(() => {
        const combinedClassName: string = [
            ...new Set((`${props.cell.className} ${className} ${filterBarClass} ${visibleClass || ''}`.trim()).split(' '))
        ].join(' ');
        return (
            <th
                ref={cellRef.current.cellRef}
                {...customAttributes}
                role={role}
                className={combinedClassName}
                data-mappinguid={column.uid}
                data-colindex={column?.customAttributes?.['data-colindex']}
            >
                {column.filterTemplate ? (typeof column.filterTemplate === 'string' || isValidElement(column.filterTemplate) ?
                    column.filterTemplate : createElement(column.filterTemplate, fltrData))
                    : <div className={FILTER_CSS_CLASSES.FILTER_DIV_INPUT + (isFilterbarOperator ? ` ${FILTER_CSS_CLASSES.GRID_FILTERBAR}` : '') +
                        (column?.type === ColumnType.Checkbox || column?.type === ColumnType.SingleGroup || column?.type === ColumnType.Pin ? ` ${FILTER_CSS_CLASSES.DISABLED}` : '')}>
                        {renderFilter()}
                        {isFilterbarOperator && <DropDownList
                            value={operator}
                            title={'operator'}
                            fields={fields}
                            dataSource={operators}
                            onFocus={!updateColumn?.allowFilter ? undefined : handleFocus}
                            onBlur={!updateColumn?.allowFilter ? undefined : handleBlur}
                            onOpen={!updateColumn?.allowFilter ? undefined : handleBlur}
                            className={`${FILTER_CSS_CLASSES.FILTERBAR_DROPDOWN}${isFocused ? ` ${FILTER_CSS_CLASSES.FOCUSED}` : ''}`}
                            onChange={dropDownOnChange}
                            disabled={!updateColumn?.allowFilter}
                            labelMode={LABEL_MODES.NEVER}
                            ignoreCase={true}
                            dropdownIcon={filterIcon}
                            popupSettings={popupSettings}
                            tabIndex={!updateColumn?.allowFilter ? -1 : 0}
                        />}
                    </div>}
            </th>
        );
    }, [cellType, index, className, isFocused, visibleClass, formattedValue, field, updateColumn?.filterTemplate,
        inputValue, cssClass, operator, placeholder, isFilterbarOperator, operators, updateColumn?.allowFilter]);

    // Return the appropriate cell content based on cell type
    return filterCellContent;
});

/**
 * Set display name for debugging purposes
 */
FilterBase.displayName = 'FilterBase';

/**
 * Export the FilterBase component for internal use
 *
 * @private
 */
export { FilterBase };
