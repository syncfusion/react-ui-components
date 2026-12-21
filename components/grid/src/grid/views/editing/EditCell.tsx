import { forwardRef, useImperativeHandle, useRef, RefObject, useCallback, JSX, isValidElement, memo, createElement, useMemo, useState, useEffect, RefAttributes, ForwardRefExoticComponent } from 'react';
import { ActionType, EditType } from '../../types/enum';
import { ValueType } from '../../types/interfaces';
import { FocusedCellInfo, IFocusMatrix } from '../../types/focus.interfaces';
import { MutableGridSetter } from '../../types/interfaces';
import { GridRef } from '../../types/grid.interfaces';
import { EditParams, EditCellProps, EditCellRef, EditCellInputRef } from '../../types/edit.interfaces';
import { TextBox, ITextBox, TextBoxProps, TextBoxChangeEvent } from '@syncfusion/react-inputs/src/textbox/index';
import { NumericTextBox, INumericTextBox, NumericTextBoxProps, NumericChangeEvent } from '@syncfusion/react-inputs/src/numeric-textbox/index';
import { Checkbox, ICheckbox, CheckboxProps, CheckboxChangeEvent } from '@syncfusion/react-buttons/src/check-box/check-box';
import { DatePicker, IDatePicker, DatePickerProps, DatePickerChangeEvent } from '@syncfusion/react-calendars/src/datepicker/index';
import { DropDownList, IDropDownList, DropDownListProps, ChangeEvent as DDLChangeEvent, DataLoadEvent } from '@syncfusion/react-dropdowns/src/drop-down-list/index';
import { useGridComputedProvider, useGridMutableProvider } from '../../contexts/GridProviders';
import { getCustomDateFormat } from '../../utils/utils';
import { getNumberPattern } from '@syncfusion/react-base/src/internationalization';
import { Position, Variant } from '@syncfusion/react-base/src/enums';
import { DataManager, DataResult, DataUtil, Predicate, Query } from '@syncfusion/react-data';

// CSS class constants
const CSS_FIELD_CLASS: string = 'sf-field';
const CSS_ERROR_CLASS: string = 'sf-error';
const CSS_FOCUS_CLASS: string = 'sf-focus';
const CSS_CHECKBOX_WRAPPER: string = 'sf-checkbox-wrapper';
const GRID_EDIT_PREFIX: string = 'grid-edit-';
const ADAPTOR_URL: string = 'UrlAdaptor';
const EDITOR_POPUP_OPEN_EVENT: string = 'sf-grid-editor-popup-open';

/**
 * EditCell component for rendering different types of edit inputs
 *
 * @param props - EditCell component props
 * @param ref - Forward ref for imperative methods
 * @returns {JSX.Element | string} EditCell component
 */
export const EditCell: ForwardRefExoticComponent<EditCellProps<unknown> & RefAttributes<EditCellRef>> =
    memo(forwardRef(function EditCell<T>({
        column,
        value,
        data,
        error,
        onChange,
        onBlur,
        onFocus,
        isAdd,
        disabled,
        formState,
        rowObject,
        popupRef
    }: EditCellProps<T>, ref: React.ForwardedRef<EditCellRef>): JSX.Element | string {
        // Type for component refs that can be either native HTML elements or Syncfusion components
        const inputRef: RefObject<EditCellInputRef> = useRef<EditCellInputRef>(null);

        // Access grid context to get complete dataSource for dropdown
        const gridContext: Partial<GridRef<T>> & Partial<MutableGridSetter<T>> = useGridComputedProvider<T>();
        const { cssClass, commandColumnModule, editModule, focusModule } = useGridMutableProvider();

        const dataSource: T[] | DataManager | DataResult = gridContext.dataSource;

        // Only one editor popup (DatePicker calendar / DropDownList list) may be open per grid at a time.
        const [popupOpen, setPopupOpen] = useState<boolean>(false);
        const getGridRoot: () => Element | Document = (): Element | Document =>
            ((inputRef.current as { element?: HTMLElement } | null)?.element)?.closest?.('.sf-grid') ?? document;
        const handlePopupOpen: () => void = (): void => {
            setPopupOpen(true);
            getGridRoot().dispatchEvent(new CustomEvent(EDITOR_POPUP_OPEN_EVENT, { detail: inputRef.current }));
        };
        useEffect(() => {
            const root: Element | Document = getGridRoot();
            const onOtherOpen: (e: Event) => void = (e: Event): void => {
                if ((e as CustomEvent).detail !== inputRef.current) {
                    setPopupOpen(false);
                }
            };
            root.addEventListener(EDITOR_POPUP_OPEN_EVENT, onOtherOpen);
            return () => root.removeEventListener(EDITOR_POPUP_OPEN_EVENT, onOtherOpen);
        }, []);

        /**
         * Focuses the input element (works with both native inputs and Syncfusion components)
         * Enhanced focus handling with proper element checking
         */
        const focus: () => void = useCallback(() => {
            // Don't focus disabled elements
            // Primary key fields should be enabled during add operations
            // Added disabled prop to fully support showAddNewRow functionality
            const isDisabled: boolean = disabled || column.allowEdit === false || (column.isPrimaryKey === true && !isAdd);
            if (isDisabled || !inputRef.current) {
                return;
            }

            // Use requestAnimationFrame to ensure DOM is ready
            requestAnimationFrame(() => {
                const currentInput: HTMLInputElement | HTMLSelectElement | ITextBox | INumericTextBox | ICheckbox | IDatePicker
                | IDropDownList = inputRef.current;

                // Check if currentInput is a valid DOM element before using DOM methods
                if (!currentInput) {
                    return;
                }

                if ('element' in currentInput && currentInput.element) {
                    if (gridContext?.editSettings?.mode === 'Cell' || gridContext?.editSettings?.allowBatchSave === true) {
                        focusModule.setActiveMatrix('Content');
                        const matrix: IFocusMatrix = focusModule.getActiveMatrix();
                        const focusedCell: FocusedCellInfo = focusModule.getFocusedCell();
                        matrix.current = [focusedCell.rowIndex, focusedCell.colIndex];
                    }
                    // For Syncfusion components, focus the underlying element
                    const element: HTMLElement = currentInput.element as HTMLElement;
                    if (element && typeof element.querySelector === 'function') {
                        if (element && !element.hasAttribute('disabled') && !(element.hasAttribute('readonly') && !element.classList.contains('sf-dropdown-list')) && typeof element.focus === 'function') {
                            ((element.classList.contains('sf-date-wrapper') || element.classList.contains('sf-datepicker')) ? element.querySelector('input') : element).focus();
                        }
                    }
                    else if (element && !element.hasAttribute('disabled') && !element.hasAttribute('readonly') && typeof element.focus === 'function') {
                        element.focus();
                    }
                }
            });
        }, [column.allowEdit, column.isPrimaryKey, isAdd, disabled, gridContext, focusModule]);

        /**
         * Gets the current value from the active editor component if available,
         * falling back to the initial prop value. Formats the value according
         * to the column type to preserve correct types (e.g. number, boolean, date).
         *
         * @returns {ValueType | Object | null} The current value of the edit cell
         */
        const getValue: () => ValueType | Object | null = (): ValueType | Object | null => {
            const currentInput: EditCellInputRef | null = inputRef.current;
            let rawValue: unknown = value;
            if (currentInput) {
                if ('checked' in currentInput && typeof currentInput.checked === 'boolean') {
                    rawValue = currentInput.checked;
                } else if ('value' in currentInput && currentInput.value !== undefined) {
                    rawValue = currentInput.value;
                } else if ('element' in currentInput && currentInput.element) {
                    const nativeInput: HTMLInputElement | HTMLSelectElement | null =
                        (currentInput.element as HTMLElement).querySelector('input, select, textarea');
                    if (nativeInput && 'value' in nativeInput) {
                        rawValue = nativeInput.value;
                    }
                }
            }
            if (column?.type === 'number' && typeof rawValue === 'string' && rawValue !== '') {
                const parsed: number = Number(rawValue);
                return isNaN(parsed) ? rawValue : parsed;
            }
            return rawValue as ValueType | Object | null;
        };

        /**
         * Sets the value
         */
        const setValue: (newValue: ValueType | Object | null) => void = useCallback((newValue: ValueType | Object | null) => {
            onChange?.(newValue);
        }, [onChange, value]);

        // Expose imperative methods via ref
        useImperativeHandle(ref, () => ({
            focus,
            getValue,
            setValue,
            inputRef
        }), [focus, getValue, setValue, onChange, isAdd, inputRef, disabled]);

        /**
         * Handle Syncfusion component change events
         * Prevents input values from clearing during typing
         */
        const handleSyncfusionChange: (newValue: ValueType | null | Object) => void =
            useCallback((newValue: ValueType | null) => {
                // Call onChange immediately for form validator state real-time updates
                onChange?.(newValue);
            }, [onChange]);

        /**
         * Handle Syncfusion component blur events
         * Enhanced blur handling with proper element checking and validation trigger
         */
        const handleSyncfusionBlur: () => void = useCallback(() => {
            setTimeout(() => {
                onBlur?.(inputRef.current?.value ?? value);
            }, 0); // Datepicker blur validation remove fix
        }, [onBlur, value, formState]);

        /**
         * Handle Syncfusion component focus events
         * Enhanced focus handling to maintain focus state
         */
        const handleSyncfusionFocus: () => void = useCallback(() => {
            onFocus?.();
        }, [onFocus, formState]);

        /**
         * Render editor component with fallback to HTML input
         * This structure allows easy replacement when Syncfusion components become available
         * Added disabled state support for non-editable columns
         * Primary key fields should be enabled during add operations
         *
         * @param {string} editorType - The type of editor to render (textbox, numeric, checkbox, etc.)
         * @param {Object} editorProps - Additional properties to pass to the editor component
         * @returns {JSX.Element} The rendered editor component as JSX element
         */
        const renderEditor: (editorType: string, editorProps?: EditParams) => JSX.Element =
            (editorType: string, editorProps: EditParams = {}): JSX.Element => {
                // Use isAdd parameter to determine if this is an add operation
                // This replaces the complex isAddOperation calculation with the passed parameter
                // Added disabled prop to fully support showAddNewRow functionality
                const isDisabled: boolean = disabled || column.allowEdit === false || (column.isPrimaryKey === true && !isAdd);
                const baseProps: {[key: string]: string | number | boolean} = useMemo(() => ({
                    'data-mappinguid': column.uid,
                    'id': `${commandColumnModule?.commandEdit.current && rowObject?.uid ? rowObject.uid + '-' : ''}${GRID_EDIT_PREFIX}${column.field}`
                }), [column.uid, column.field, commandColumnModule?.commandEdit, rowObject?.uid]);
                const popupMode: boolean = editModule?.editSettings.mode === 'Popup' && popupRef ? true : false;
                const placeHolder: string = column.headerText ? column.headerText : column.field;
                // Popup (incl. adaptive mobile) editors use the outlined input style.
                const popupVariantProps: { [key: string]: unknown } = popupMode ? { variant: Variant.Outlined } : {};
                // Show error styling only after the user interacted with the field or attempted a save.
                const showError: boolean = popupMode ? false :
                    !!formState?.errors?.[column.field] && (!!formState?.touched?.[column.field] || !!formState?.submitted);

                switch (editorType) {
                case 'textbox':
                    return (
                        <TextBox
                            ref={inputRef as React.Ref<ITextBox>}
                            className={`${CSS_FIELD_CLASS}${showError ? ' ' + CSS_ERROR_CLASS : ''}` + (cssClass !== '' ? (' ' + cssClass) : '')}
                            value={value?.toString() || ''}
                            onChange={isDisabled ? undefined : (event: TextBoxChangeEvent) =>
                                handleSyncfusionChange(event.value)}
                            onBlur={isDisabled ? undefined : handleSyncfusionBlur}
                            onFocus={isDisabled ? undefined : handleSyncfusionFocus}
                            labelMode={'Never'}
                            disabled={isDisabled}
                            readOnly={isDisabled}
                            {...(popupMode ? { placeholder: placeHolder, labelMode: 'Always' } : {})}
                            {...popupVariantProps}
                            {...baseProps}
                            {...editorProps as TextBoxProps}
                        />
                    );

                case 'numeric':
                    return (
                        <NumericTextBox
                            ref={inputRef as React.Ref<INumericTextBox>}
                            className={`${CSS_FIELD_CLASS}${showError ? ' ' + CSS_ERROR_CLASS : ''}` + (cssClass !== '' ? (' ' + cssClass) : '')}
                            format={(typeof (column.format) === 'object' ? getNumberPattern(column.format, false)?.toLowerCase() :
                                (column.format as string)?.toLowerCase()) ?? 'n2'} // only provided string format support.
                            value={value as number || null}
                            onChange={isDisabled ? undefined : (event: NumericChangeEvent) =>
                                handleSyncfusionChange(event.value)}
                            onBlur={isDisabled ? undefined : handleSyncfusionBlur}
                            onFocus={isDisabled ? undefined : handleSyncfusionFocus}
                            labelMode={'Never'}
                            disabled={isDisabled}
                            readOnly={isDisabled}
                            role="spinbutton"
                            autoComplete="off"
                            {...(popupMode ? { placeholder: placeHolder, labelMode: 'Always' } : {})}
                            {...popupVariantProps}
                            {...baseProps}
                            {...editorProps as NumericTextBoxProps}
                        />
                    );

                case 'checkbox':
                    return (
                        <Checkbox
                            ref={inputRef as React.Ref<ICheckbox>}
                            className={`${CSS_FIELD_CLASS}${showError ? ' ' + CSS_ERROR_CLASS : ''}` + (cssClass !== '' ? (' ' + cssClass) : '')}
                            checked={Boolean(value)}
                            onChange={isDisabled ? undefined : (event: CheckboxChangeEvent) =>
                                handleSyncfusionChange(event.value)}
                            onBlur={isDisabled ? undefined : (args: React.FocusEventHandler<HTMLInputElement> &
                            React.FocusEvent<HTMLInputElement>) => {
                                args.target.closest(`.${CSS_CHECKBOX_WRAPPER}.${CSS_FIELD_CLASS}`)?.classList.remove(CSS_FOCUS_CLASS);
                                handleSyncfusionBlur();
                            }}
                            onFocus={isDisabled ? undefined : (args: React.FocusEventHandler<HTMLInputElement> &
                            React.FocusEvent<HTMLInputElement>) => {
                                args.target.closest(`.${CSS_CHECKBOX_WRAPPER}.${CSS_FIELD_CLASS}`)?.classList.add(CSS_FOCUS_CLASS);
                                handleSyncfusionFocus();
                            }}
                            label={' '}
                            disabled={isDisabled}
                            {...(popupMode ? { label: placeHolder, labelPlacement: Position.Left } : {})}
                            {...baseProps}
                            {...editorProps as Omit<CheckboxProps, 'size'>}
                        />
                    );

                case 'datepicker':
                    return (
                        <DatePicker
                            ref={inputRef as React.Ref<IDatePicker>}
                            className={`${CSS_FIELD_CLASS}${showError ? ' ' + CSS_ERROR_CLASS : ''}` + (cssClass !== '' ? (' ' + cssClass) : '')}
                            value={value ? new Date(value as Date) : null}
                            onChange={isDisabled ? undefined : ((args: DatePickerChangeEvent) => {
                                const currentDate: Date | null = value ? new Date(value as Date) : null;
                                const selectedDate: Date | null = args.value as Date | null;
                                const isBatchDateEdit: boolean = gridContext?.editSettings?.allowBatchSave === true;
                                const isSameCalendarDate: boolean = isBatchDateEdit && !!currentDate && !!selectedDate &&
                                    currentDate.getFullYear() === selectedDate.getFullYear() &&
                                    currentDate.getMonth() === selectedDate.getMonth() &&
                                    currentDate.getDate() === selectedDate.getDate();
                                if (!isSameCalendarDate) {
                                    handleSyncfusionChange(selectedDate);
                                }
                            }) as (event: DatePickerChangeEvent) => void}
                            format={column.format ? getCustomDateFormat(column.format, column.type) : 'M/d/yyyy'} // only provided string format support
                            open={popupOpen}
                            onClose={isDisabled ? undefined : () => { setPopupOpen(false); handleSyncfusionBlur(); }}
                            onOpen={isDisabled ? undefined : () => { handlePopupOpen(); handleSyncfusionFocus(); }}
                            labelMode={'Never'}
                            disabled={isDisabled}
                            onBlur={isDisabled ? undefined : handleSyncfusionBlur}
                            readOnly={isDisabled}
                            {...(popupMode ? { placeholder: placeHolder, labelMode: 'Always' } : {})}
                            {...popupVariantProps}
                            {...baseProps}
                            {...editorProps as DatePickerProps}
                        />
                    );

                case 'dropdown': {
                    const data: DataManager | Object[] = (dataSource instanceof DataManager ? dataSource :
                        'result' in dataSource ? dataSource.result : new DataManager(dataSource as Object[])) as
                        DataManager | Object[];
                    const moduleName: string = (data instanceof DataManager) ?
                        ((data as DataManager).adaptor as { getModuleName?: Function })?.getModuleName?.() ?? ADAPTOR_URL : undefined;

                    const query: Query = useMemo(() => {
                        const pred: Predicate = new Predicate(column.field, 'notEqual', null, true, false);
                        if (moduleName === ADAPTOR_URL) {
                            pred.operator = pred?.operator?.toLowerCase();
                        }
                        return new Query().where(pred).select(
                            editorProps.fields
                                ? [editorProps.fields.value, editorProps.fields.text].filter(Boolean)
                                : [column.field]);
                    }, [column.field, editorProps.fields, moduleName]);

                    const handleDataLoad: (e: DataLoadEvent) => void = useCallback((e: DataLoadEvent) => {
                        e.data = DataUtil.distinct(e.data as Object[], column.field, true) as { [key: string]: unknown; }[];
                    }, [column.field]);

                    return (
                        <DropDownList
                            ref={inputRef as React.Ref<IDropDownList>}
                            className={`${CSS_FIELD_CLASS}${showError ? ' ' + CSS_ERROR_CLASS : ''}` + (cssClass !== '' ? (' ' + cssClass) : '')}
                            value={value}
                            dataSource={data}
                            fields={{ value: column.field }}
                            query={query}
                            onDataLoad={handleDataLoad}
                            onChange={isDisabled ? undefined : (args: DDLChangeEvent) => {
                                handleSyncfusionChange(args.value);
                            }}
                            open={popupOpen}
                            onClose={isDisabled ? undefined : () => { setPopupOpen(false); handleSyncfusionBlur(); }}
                            onOpen={isDisabled ? undefined : () => { handlePopupOpen(); handleSyncfusionFocus(); }}
                            disabled={isDisabled}
                            onBlur={isDisabled ? undefined : handleSyncfusionBlur}
                            popupSettings={{height: '200px', width: editorProps?.popupSettings?.width || '100%'}}
                            sortOrder={(editorProps as DropDownListProps).sortOrder}
                            labelMode={'Never'}
                            readOnly={isDisabled}
                            allowObjectBinding={editorProps.allowObjectBinding || false}
                            filterable={editorProps.filterable || false}
                            filterType={editorProps.filterType || 'StartsWith'}
                            ignoreAccent={editorProps.ignoreAccent || false}
                            ignoreCase={true}
                            {...(popupMode ? {
                                zindex: popupRef.current?.element instanceof Element
                                    ? parseInt(window.getComputedStyle(popupRef.current.element).zIndex || '1000', 10)
                                    : undefined,
                                placeholder: placeHolder,
                                labelMode: 'Always'
                            } : {})}
                            {...baseProps}
                            {...editorProps as DropDownListProps}
                        />
                    );
                }

                default:
                    return (
                        <TextBox
                            ref={inputRef as React.Ref<ITextBox>}
                            className={`${CSS_FIELD_CLASS}${showError ? ' ' + CSS_ERROR_CLASS : ''}` + (cssClass !== '' ? (' ' + cssClass) : '')}
                            value={value?.toString() || ''}
                            onChange={isDisabled ? undefined : (event: TextBoxChangeEvent) =>
                                handleSyncfusionChange(event.value)}
                            onBlur={isDisabled ? undefined : handleSyncfusionBlur}
                            onFocus={isDisabled ? undefined : handleSyncfusionFocus}
                            labelMode={'Never'}
                            disabled={isDisabled}
                            readOnly={isDisabled}
                            {...(popupMode ? { placeholder: placeHolder, labelMode: 'Always' } : {})}
                            {...popupVariantProps}
                            {...baseProps}
                            {...editorProps as TextBoxProps}
                        />
                    );
                }
            };

        // Render custom edit template if provided
        if (column.editTemplate) {
            if (typeof column.editTemplate === 'string' || isValidElement(column.editTemplate)) {
                return column.editTemplate;
            } else {
                return createElement(column.editTemplate, {
                    defaultValue: value,
                    column,
                    data,
                    error,
                    action: isAdd ? 'Add' : ActionType.Edit,
                    onChange
                });
            }
        }

        // Support edit.type property patterns
        const editType: string | EditType = column.edit?.type;
        const editParams: EditParams = column.edit?.params || {};

        // Render based on edit type configuration
        if (editType) {
            let editorComponent: JSX.Element;
            switch (editType) {

            case EditType.NumericTextBox:
                editorComponent = renderEditor('numeric', editParams);
                break;

            case EditType.TextBox:
                editorComponent = renderEditor('textbox', {
                    ...editParams
                });
                break;

            case EditType.CheckBox:
                editorComponent = renderEditor('checkbox', editParams);
                break;

            case EditType.DatePicker:
                // Use DatePicker component for datePickerEdit
                editorComponent = renderEditor('datepicker', editParams);
                break;

            case EditType.DropDownList:
                // Use DropDownList component for dropDownEdit
                editorComponent = renderEditor('dropdown', editParams);
                break;
            }

            return editorComponent;
        }

        // Render default type
        const editorComponent: JSX.Element = renderEditor('', {...editParams});
        return (
            <>
                {editorComponent}
            </>
        );
    })) as React.ForwardRefExoticComponent<EditCellProps & React.RefAttributes<EditCellRef>>;

(EditCell as React.ForwardRefExoticComponent<EditCellProps & React.RefAttributes<EditCellRef>>).displayName = 'EditCell';
