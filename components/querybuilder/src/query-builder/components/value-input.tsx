import { FC, forwardRef, ForwardRefExoticComponent, isValidElement, memo, ReactNode, Ref, RefAttributes, useCallback, useEffect, useMemo, useState } from 'react';
import { RadioButton, RadioButtonChangeEvent } from '@syncfusion/react-buttons';
import { NumericTextBox, NumericChangeEvent, TextBox, TextBoxChangeEvent } from '@syncfusion/react-inputs';
import { DatePicker, DatePickerChangeEvent } from '@syncfusion/react-calendars';
import { DropDownList, ChangeEvent as DropDownChangeEvent } from '@syncfusion/react-dropdowns';
import { DisplayMode, MultiSelect, MultiSelectChangeEvent } from '@syncfusion/react-dropdowns';
import { findColumnByField } from '../utils/columns';
import { getDistinctFieldValues } from '../utils/data-source';
import { findRuleById, isMultiValueOperator, toTextValue } from '../utils/rule-tree';
import { useQueryBuilderContext } from '../context/query-builder-context';
import { CSS_CLASSES, NO_VALUE_OPERATORS } from '../constants';
import { Column, QueryBuilderDataSource, RuleModel, RuleModelValue } from '../types';
import { getQueryBuilderL10n } from '../utils/localization';
import { IL10n, useProviderContext } from '@syncfusion/react-base';
import { IQueryBuilderContext, ValueInputProps } from '../internal-types';

const isNoValueOperator: (operator: string) => boolean = (operator: string): boolean => (
    NO_VALUE_OPERATORS.indexOf(operator) > -1
);

const isInFamilyOperator: (operator: string) => boolean = (operator: string): boolean => (
    operator === 'in' || operator === 'notin' || operator === 'notIn'
);

const renderColumnTemplate: (
    column: Column | undefined,
    rule: RuleModel,
    onChange: (next: RuleModelValue) => void,
    ruleId: string,
    restSafeClass: string | undefined,
    disabled: boolean
) => ReactNode | null = (
    column: Column | undefined,
    rule: RuleModel,
    onChange: (next: RuleModelValue) => void,
    ruleId: string,
    restSafeClass: string | undefined,
    disabled: boolean
): ReactNode | null => {
    const tpl: unknown = column?.template;
    if (tpl === undefined || tpl === null) { return null; }
    if (typeof tpl === 'function') {
        const rendered: unknown = (tpl as (props: { rule: RuleModel; column?: Column; ruleId: string; onChange: (value: RuleModelValue)
        => void }) => ReactNode)({
            rule,
            column,
            ruleId,
            onChange
        });
        if (rendered === undefined || rendered === null || rendered === false) { return null; }
        return (
            <div
                className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_TEMPLATE} ${restSafeClass ?? ''}`}
                data-control="value"
                data-rule-id={ruleId}
                aria-disabled={disabled ? 'true' : 'false'}
            >
                {rendered as ReactNode}
            </div>
        );
    }
    if (isValidElement(tpl)) {
        return (
            <div
                className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_TEMPLATE} ${restSafeClass ?? ''}`}
                data-control="value"
                data-rule-id={ruleId}
                aria-disabled={disabled ? 'true' : 'false'}
            >
                {tpl}
            </div>
        );
    }
    return null;
};

interface DataSourceMultiSelectProps {
    ruleId: string;
    field: string;
    source: QueryBuilderDataSource;
    selected: Array<string | number | boolean>;
    onChange: (value: RuleModelValue) => void;
    disabled: boolean;
    className?: string;
    ariaLabel?: string;
    placeholder: string;
}

const DataSourceMultiSelect: FC<DataSourceMultiSelectProps> = (
    props: DataSourceMultiSelectProps
): ReactNode => {
    const { ruleId, field, source, selected, onChange, disabled, className, ariaLabel, placeholder } = props;
    const [values, setValues] = useState<Array<string | number | boolean>>([]);
    const [loadError, setLoadError] = useState<boolean>(false);
    const { locale } = useProviderContext();
    const l10n: IL10n = useMemo<IL10n>(() => getQueryBuilderL10n(locale), [locale]);

    useEffect((): (() => void) => {
        let active: boolean = true;
        setValues([]);
        setLoadError(false);
        getDistinctFieldValues(source, field).then((next: Array<string | number | boolean>): void => {
            if (active) { setValues(next); }
        }).catch((): void => {
            if (active) { setLoadError(true); }
        });
        return (): void => { active = false; };
    }, [source, field]);

    const dataSource: Array<{ text: string; value: string | number | boolean }> = values.map(
        (value: string | number | boolean) => ({ text: String(value), value })
    );
    const onDDChange: (e: MultiSelectChangeEvent) => void = (e: MultiSelectChangeEvent): void => {
        const next: unknown = (e?.value as unknown) ?? [];
        const array: Array<string | number | boolean> = Array.isArray(next)
            ? next as Array<string | number | boolean>
            : [next as string | number | boolean];
        onChange(array as RuleModelValue);
    };

    return (
        <>
            <MultiSelect
                id={`sf-qb-value-${ruleId}`}
                className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_ARRAY} ${className ?? ''}`}
                dataSource={dataSource}
                fields={{ text: 'text', value: 'value' }}
                checkbox={true}
                mode={DisplayMode.Auto}
                value={selected}
                onChange={onDDChange}
                placeholder={placeholder}
                disabled={disabled}
                aria-label={ariaLabel ?? l10n.getConstant('selectMultipleValuesLabel')}
                data-control="value"
                data-rule-id={ruleId}
            />
            {loadError && <span role="alert">{l10n.getConstant('loadValuesError')}</span>}
        </>
    );
};

const ValueInput: ForwardRefExoticComponent<ValueInputProps & RefAttributes<HTMLDivElement>> = (
    forwardRef<HTMLDivElement, ValueInputProps>((props: ValueInputProps, ref: Ref<HTMLDivElement>): ReactNode => {
        const { ruleId, ...rest } = props;
        const ctx: IQueryBuilderContext | undefined = useQueryBuilderContext();
        const { locale } = useProviderContext();

        const queryBuilder: IQueryBuilderContext['queryBuilder'] = ctx?.queryBuilder ?? null;
        if (!queryBuilder) { return null; }
        const target: RuleModel | null = findRuleById(queryBuilder.rule, ruleId);
        if (!target) { return null; }
        const column: Column | undefined = findColumnByField(queryBuilder.columns, target.field);

        const l10n: IL10n = useMemo<IL10n>(
            () => getQueryBuilderL10n(locale),
            [locale]
        );
        const onChangeValue: (value: RuleModelValue) => void = useCallback(
            (value: RuleModelValue): void => { queryBuilder.changeValue(ruleId, value); },
            [queryBuilder, ruleId]
        );

        const fieldType: string = column?.type ?? target.type ?? 'string';
        const restSafe: { disabled: boolean; className?: string; } = {
            disabled: rest.disabled ?? false,
            className: rest.className
        };
        const ariaLabel: string | undefined = rest['aria-label'];
        const renderNumericTextBox: ( value: number | null, className: string, onChange: (value: number | null) => void) => ReactNode = (
            value: number | null, className: string, onChange: (value: number | null) => void ): ReactNode => {
            const stepProp: { step?: number } | undefined =
                column && typeof column.step === 'number' && Number.isFinite(column.step) ? { step: column.step } : undefined;
            return (
                <NumericTextBox
                    id={`sf-qb-value-${ruleId}`}
                    className={className}
                    value={value}
                    placeholder={l10n.getConstant('enterNumber')}
                    aria-label={ariaLabel ?? l10n.getConstant('numericValue')}
                    data-rule-id={ruleId}
                    disabled={restSafe.disabled}
                    {...(stepProp || {})}
                    onChange={(e: NumericChangeEvent): void => {
                        onChange(typeof e?.value === 'number' ? e.value : null);
                    }}
                />
            );
        };

        if (isNoValueOperator(target.operator)) {
            return null;
        }
        const customTemplate: ReactNode | null = renderColumnTemplate(
            column,
            target as RuleModel,
            onChangeValue,
            ruleId,
            restSafe.className,
            restSafe.disabled
        );
        if (customTemplate) { return customTemplate; }
        if (isInFamilyOperator(target.operator)) {
            const list: Array<string | number | boolean> | undefined = column?.values as Array<string | number | boolean> | undefined;
            const selected: Array<string | number | boolean> = Array.isArray(target.value)
                ? target.value as Array<string | number | boolean>
                : [];

            if (Array.isArray(list) && list.length > 0) {
                const ds: Array<{ text: string; value: string | number | boolean }> =
                (list as Array<string | number | boolean>).map((opt: string | number | boolean) => ({
                    text: String(opt),
                    value: opt
                }));
                const onDDChange: (e: MultiSelectChangeEvent) => void = (e: MultiSelectChangeEvent): void => {
                    const next: unknown = (e?.value as unknown) ?? [];
                    const arr: Array<string | number | boolean> = Array.isArray(next)
                        ? (next as Array<string | number | boolean>)
                        : [next as string | number | boolean];
                    onChangeValue(arr as RuleModelValue);
                };
                return (
                    <MultiSelect
                        ref={ref as Ref<HTMLDivElement>}
                        id={`sf-qb-value-${ruleId}`}
                        className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_ARRAY} ${restSafe.className ?? ''}`}
                        dataSource={ds}
                        fields={{ text: 'text', value: 'value' }}
                        checkbox={true}
                        mode={DisplayMode.Auto}
                        value={selected}
                        onChange={onDDChange}
                        placeholder={l10n.getConstant('selectMultipleValues')}
                        disabled={restSafe.disabled}
                        aria-label={ariaLabel ?? l10n.getConstant('selectMultipleValuesLabel')}
                        data-control="value"
                        data-rule-id={ruleId}
                    />
                );
            }
            if (ctx?.dataSource) {
                return (
                    <DataSourceMultiSelect
                        ruleId={ruleId}
                        field={target.field}
                        source={ctx.dataSource}
                        selected={selected}
                        onChange={onChangeValue}
                        disabled={restSafe.disabled}
                        className={restSafe.className}
                        ariaLabel={ariaLabel}
                        placeholder={l10n.getConstant('selectMultipleValues')}
                    />
                );
            }
            const fallbackList: Array<string | number | boolean> = Array.isArray(target.value)
                ? (target.value as Array<string | number | boolean>)
                : [];
            if (fieldType === 'number') {
                const numericValue: number | null = typeof fallbackList[0] === 'number' ? fallbackList[0] : null;
                return renderNumericTextBox(
                    numericValue,
                    `${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_ARRAY} ${restSafe.className ?? ''}`,
                    (nextValue: number | null): void => {
                        const next: Array<string | number | boolean> = [...fallbackList];
                        if (nextValue === null) {
                            next.shift();
                        } else if (next.length > 0) {
                            next[0] = nextValue;
                        } else {
                            next.push(nextValue);
                        }
                        onChangeValue(next as RuleModelValue);
                    }
                );
            }
            const fallbackText: string = fallbackList.map((opt: string | number | boolean) => String((opt))).join(', ');
            const parseFallbackText: (text: string) => Array<string | number | boolean> = (
                text: string
            ): Array<string | number | boolean> => {
                const trimmed: string = (text ?? '').trim();
                if (trimmed === '') { return []; }
                const parts: string[] = trimmed.split(',').map((p: string) => p.trim()).filter((p: string) => p !== '');
                if (fieldType === 'number') {
                    return parts.map((p: string) => (Number.isFinite(Number(p)) ? Number(p) : p));
                }
                return parts;
            };

            return (
                <TextBox
                    id={`sf-qb-value-${ruleId}`}
                    className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_ARRAY} ${restSafe.className ?? ''}`}
                    value={fallbackText}
                    placeholder={l10n.getConstant('enterValue')}
                    aria-label={ariaLabel ?? l10n.getConstant('value')}
                    data-control="value"
                    data-rule-id={ruleId}
                    disabled={restSafe.disabled}
                    onChange={(e: TextBoxChangeEvent): void => {
                        const arr: Array<string | number | boolean> = parseFallbackText(e?.value ?? '');
                        onChangeValue(arr as RuleModelValue);
                    }}
                />
            );
        }

        if (isMultiValueOperator(target.operator) && (target.operator === 'between' || target.operator === 'notBetween')) {
            const range: unknown[] = Array.isArray(target.value) ? (target.value as unknown[]) : [null, null];
            const stepProp: { step?: number } | undefined =
                column && typeof column.step === 'number' && Number.isFinite(column.step) ? { step: column.step } : undefined;
            const datePickerFormat: string =
                column && typeof column.format === 'string' && column.format.length > 0
                    ? column.format
                    : (fieldType === 'datetime' ? 'yyyy-MM-ddTHH:mm:ss' : 'yyyy-MM-dd');

            const emitEdge: (idx: 0 | 1, val: string | number | null | Date)
            => void = (idx: 0 | 1, val: string | number | null | Date): void => {
                const current: unknown[] = Array.isArray(target.value) ? (target.value as unknown[]).slice() : [null, null];
                if (fieldType === 'number') {
                    current[idx as number] = val === null ? null : (Number.isFinite(Number(val)) ? Number(val) : null);
                } else if (fieldType === 'date' || fieldType === 'datetime') {
                    if (val === null || val === '') {
                        current[idx as number] = null;
                    } else if (val instanceof Date) {
                        current[idx as number] = Number.isNaN(val.getTime()) ? null : val;
                    } else {
                        const str: string = String(val).trim();
                        if (str === '') {
                            current[idx as number] = null;
                        } else {
                            const parsed: Date = new Date(str);
                            current[idx as number] = Number.isNaN(parsed.getTime()) ? str : parsed;
                        }
                    }
                } else {
                    current[idx as number] = val === '' ? null : val;
                }
                onChangeValue(current as RuleModelValue);
            };

            const resolveEdgeDate: (edge: unknown) => Date | null = (edge: unknown): Date | null => {
                if (edge instanceof Date) {
                    return Number.isNaN(edge.getTime()) ? null : edge;
                }
                if (typeof edge === 'string' && edge !== '') {
                    const parsed: Date = new Date(edge);
                    return Number.isNaN(parsed.getTime()) ? null : parsed;
                }
                return null;
            };

            if (fieldType === 'number') {
                const startNum: number | null = typeof range[0] === 'number' ? range[0] : null;
                const endNum: number | null = typeof range[1] === 'number' ? range[1] : null;
                return (
                    <div
                        ref={ref as Ref<HTMLDivElement>}
                        className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_BETWEEN} ${CSS_CLASSES.VALUE_BETWEEN_NO_SEPARATOR} ${CSS_CLASSES.VALUE_BETWEEN_NUMERIC} ${restSafe.className ?? ''}`}
                        data-control="value"
                        data-rule-id={ruleId}
                    >
                        <NumericTextBox
                            className={CSS_CLASSES.VALUE}
                            value={startNum}
                            placeholder={l10n.getConstant('start')}
                            aria-label={l10n.getConstant('betweenStartValue')}
                            data-control="between-start"
                            disabled={restSafe.disabled}
                            {...(stepProp || {})}
                            onChange={(e: NumericChangeEvent): void => { emitEdge(0, e?.value ?? null); }}
                        />
                        <NumericTextBox
                            className={CSS_CLASSES.VALUE}
                            value={endNum}
                            placeholder={l10n.getConstant('end')}
                            aria-label={l10n.getConstant('betweenEndValue')}
                            data-control="between-end"
                            disabled={restSafe.disabled}
                            {...(stepProp || {})}
                            onChange={(e: NumericChangeEvent): void => { emitEdge(1, e?.value ?? null); }}
                        />
                    </div>
                );
            }

            if (fieldType === 'date' || fieldType === 'datetime') {
                const startDate: Date | null = resolveEdgeDate(range[0]);
                const endDate: Date | null = resolveEdgeDate(range[1]);
                const datePickerClass: string = fieldType === 'datetime'
                    ? `${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_DATETIME} ${CSS_CLASSES.VALUE_BETWEEN_DATE}`
                    : `${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_DATE} ${CSS_CLASSES.VALUE_BETWEEN_DATE}`;
                const placeholder: string = fieldType === 'datetime' ? 'YYYY-MM-DDTHH:mm:ss' : 'Select a date';
                return (
                    <div
                        ref={ref as Ref<HTMLDivElement>}
                        className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_BETWEEN} ${CSS_CLASSES.VALUE_BETWEEN_NO_SEPARATOR} ${restSafe.className ?? ''}`}
                        data-control="value"
                        data-rule-id={ruleId}
                    >
                        <DatePicker
                            id={`sf-qb-value-${ruleId}-start`}
                            className={`${datePickerClass} ${restSafe.className ?? ''}`}
                            format={datePickerFormat}
                            value={startDate ?? undefined as unknown as Date}
                            placeholder={placeholder}
                            clearButton={false}
                            aria-label={l10n.getConstant('betweenStartDate')}
                            data-control="between-start"
                            disabled={restSafe.disabled}
                            onChange={(e: DatePickerChangeEvent): void => { emitEdge(0, e?.value ?? null); }}
                        />
                        <DatePicker
                            id={`sf-qb-value-${ruleId}-end`}
                            className={`${datePickerClass} ${restSafe.className ?? ''}`}
                            format={datePickerFormat}
                            value={endDate ?? undefined as unknown as Date}
                            placeholder={placeholder}
                            aria-label={l10n.getConstant('betweenEndDate')}
                            data-control="between-end"
                            disabled={restSafe.disabled}
                            onChange={(e: DatePickerChangeEvent): void => { emitEdge(1, e?.value ?? null); }}
                        />
                    </div>
                );
            }

            const startStr: string = toTextValue(range[0]);
            const endStr: string = toTextValue(range[1]);
            return (
                <div
                    ref={ref as Ref<HTMLDivElement>}
                    className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_BETWEEN} ${CSS_CLASSES.VALUE_BETWEEN_NO_SEPARATOR} ${restSafe.className ?? ''}`}
                    data-control="value"
                    data-rule-id={ruleId}
                >
                    <TextBox
                        value={startStr}
                        placeholder={l10n.getConstant('start')}
                        aria-label={l10n.getConstant('betweenStartValue')}
                        data-control="between-start"
                        disabled={restSafe.disabled}
                        onChange={(e: TextBoxChangeEvent): void => { emitEdge(0, e?.value ?? ''); }}
                    />
                    <TextBox
                        value={endStr}
                        placeholder={l10n.getConstant('end')}
                        aria-label={l10n.getConstant('betweenEndValue')}
                        data-control="between-end"
                        disabled={restSafe.disabled}
                        onChange={(e: TextBoxChangeEvent): void => { emitEdge(1, e?.value ?? ''); }}
                    />
                </div>
            );
        }

        if (fieldType === 'boolean') {
            const suppliedValues: Array<string | number | boolean> | undefined =
                (column && Array.isArray(column.values) && (column.values as Array<string | number | boolean>).length > 0)
                    ? (column.values as Array<string | number | boolean>)
                    : undefined;
            const defaultLabels: string[] = ['True', 'False'];
            const labels: string[] = suppliedValues
                ? (suppliedValues as Array<string | number | boolean>).map((opt: string | number | boolean) => String(opt)) : defaultLabels;
            const storedValues: Array<string | number | boolean> = suppliedValues ?? [true, false];
            const matchIndex: number = ((): number => {
                const v: unknown = target.value;
                if (v === undefined || v === null) { return -1; }
                if (typeof v === 'boolean') {
                    const boolIdx: number = v ? 0 : 1;
                    return boolIdx < storedValues.length ? boolIdx : -1;
                }
                if (typeof v === 'string' || typeof v === 'number') {
                    const str: string = String(v).toLowerCase();
                    return (storedValues as Array<string | number | boolean>)
                        .findIndex((opt: string | number | boolean) => String(opt).toLowerCase() === str);
                }
                return -1;
            })();
            const isCheckedAt: (idx: number) => boolean = (idx: number): boolean => {
                if (matchIndex === -1) {
                    return idx === 0;
                }
                return matchIndex === idx;
            };
            return (
                <div
                    ref={ref as Ref<HTMLDivElement>}
                    role="radiogroup"
                    className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_BOOLEAN} ${restSafe.className ?? ''}`}
                    aria-label={ariaLabel ?? l10n.getConstant('booleanValue')}
                    data-control="value"
                    data-rule-id={ruleId}
                >
                    {labels.slice(0, 2).map((label: string, idx: number): ReactNode => {
                        const storedValue: string | number | boolean = storedValues[idx as number];
                        const valueAttr: string = String(storedValue);
                        const radioValue: string | number | boolean = suppliedValues
                            ? (typeof storedValue === 'boolean' ? valueAttr : storedValue)
                            : (idx === 0);
                        return (
                            <RadioButton
                                key={`${valueAttr}-${idx}`}
                                name={`bool-${ruleId}`}
                                value={valueAttr}
                                label={label}
                                checked={isCheckedAt(idx)}
                                disabled={restSafe.disabled}
                                data-rule-id={ruleId}
                                data-control={`bool-${idx}`}
                                onChange={(e: RadioButtonChangeEvent): void => {
                                    if (e.value !== valueAttr) { return; }
                                    onChangeValue(radioValue as unknown as RuleModelValue);
                                }}
                            />
                        );
                    })}
                </div>
            );
        }

        if (Array.isArray(column?.values) && (column?.values as unknown[]).length > 0) {
            const ds: Array<{ text: string; value: string | number | boolean }> = (
                column?.values as Array<string | number | boolean>).map((opt: string | number | boolean) => ({
                text: String(opt),
                value: opt
            }));
            const onDDChange: (e: DropDownChangeEvent) => void = (e: DropDownChangeEvent): void => {
                onChangeValue((e?.value ?? null) as RuleModelValue);
            };
            return (
                <DropDownList
                    ref={ref as Ref<HTMLDivElement>}
                    id={`sf-qb-value-${ruleId}`}
                    className={`${CSS_CLASSES.VALUE} ${restSafe.className ?? ''}`}
                    dataSource={ds}
                    fields={{ text: 'text', value: 'value' }}
                    value={(target.value as string | number | boolean) ?? ''}
                    placeholder={l10n.getConstant('selectValue')}
                    disabled={restSafe.disabled}
                    aria-label={ariaLabel ?? l10n.getConstant('selectValue')}
                    data-rule-id={ruleId}
                    onChange={onDDChange}
                />
            );
        }

        if (fieldType === 'number') {
            const numericValue: number | null = typeof target.value === 'number' ? target.value : null;
            return renderNumericTextBox(
                numericValue,
                `${CSS_CLASSES.VALUE} ${restSafe.className ?? ''}`,
                (nextValue: number | null): void => {
                    onChangeValue(nextValue as RuleModelValue);
                }
            );
        }

        if (fieldType === 'date') {
            const resolveDate: () => Date | null = (): Date | null => {
                if (target.value instanceof Date) {
                    return Number.isNaN(target.value.getTime()) ? null : target.value;
                }
                if (typeof target.value === 'string' && target.value !== '') {
                    const parsed: Date = new Date(target.value);
                    return Number.isNaN(parsed.getTime()) ? null : parsed;
                }
                return null;
            };
            const dateValue: Date | null = resolveDate();
            const columnFormat: string | undefined = column?.format as string | undefined;
            return (
                <DatePicker
                    ref={ref as unknown as Ref<HTMLDivElement>}
                    id={`sf-qb-value-${ruleId}`}
                    className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_DATE} ${restSafe.className ?? ''}`}
                    format={(columnFormat && columnFormat.length > 0) ? columnFormat : 'yyyy-MM-dd'}
                    value={dateValue ?? undefined as unknown as Date}
                    placeholder={l10n.getConstant('selectDate')}
                    aria-label={ariaLabel ?? l10n.getConstant('dateValue')}
                    clearButton={false}
                    data-control="value"
                    disabled={restSafe.disabled}
                    onChange={(e: DatePickerChangeEvent): void => {
                        const picked: Date | null = e?.value ?? null;
                        if (!picked) {
                            onChangeValue(null as unknown as RuleModelValue);
                            return;
                        }
                        onChangeValue(picked as unknown as RuleModelValue);
                    }}
                />
            );
        }

        if (fieldType === 'datetime') {
            const resolveDateTime: () => Date | null = (): Date | null => {
                if (target.value instanceof Date) {
                    return Number.isNaN(target.value.getTime()) ? null : target.value;
                }
                if (typeof target.value === 'string' && target.value !== '') {
                    const parsed: Date = new Date(target.value);
                    return Number.isNaN(parsed.getTime()) ? null : parsed;
                }
                return null;
            };
            const dateTimeValue: Date | null = resolveDateTime();
            const columnFormat: string | undefined = column?.format as string | undefined;
            return (
                <DatePicker
                    ref={ref as unknown as Ref<HTMLDivElement>}
                    id={`sf-qb-value-${ruleId}`}
                    className={`${CSS_CLASSES.VALUE} ${CSS_CLASSES.VALUE_DATETIME} ${restSafe.className ?? ''}`}
                    format={(columnFormat && columnFormat.length > 0) ? columnFormat : 'yyyy-MM-ddTHH:mm:ss'}
                    value={dateTimeValue ?? undefined as unknown as Date}
                    placeholder={l10n.getConstant('datetimeFormat')}
                    aria-label={ariaLabel ?? l10n.getConstant('datetimeValue')}
                    disabled={restSafe.disabled}
                    onChange={(e: DatePickerChangeEvent): void => {
                        const picked: Date | null = e?.value ?? null;
                        if (!picked) {
                            onChangeValue(null as unknown as RuleModelValue);
                            return;
                        }
                        onChangeValue(picked as unknown as RuleModelValue);
                    }}
                />
            );
        }

        if (fieldType === 'boolean') {
            return null;
        }

        const v: string = typeof target.value === 'string' ? target.value : '';
        return (
            <TextBox
                id={`sf-qb-value-${ruleId}`}
                className={`${CSS_CLASSES.VALUE} ${restSafe.className ?? ''}`}
                value={v}
                placeholder={l10n.getConstant('enterValue')}
                aria-label={ariaLabel ?? l10n.getConstant('value')}
                data-rule-id={ruleId}
                disabled={restSafe.disabled}
                onChange={(e: TextBoxChangeEvent): void => {
                    const next: string = e?.value ?? '';
                    onChangeValue((next === '' ? null : next) as unknown as RuleModelValue);
                }}
            />
        );
    })
);

export default memo(ValueInput);
