import { forwardRef, ForwardRefExoticComponent, memo, Ref, RefAttributes } from 'react';
import { DropDownList, ChangeEvent as DropDownChangeEvent, IDropDownList } from '@syncfusion/react-dropdowns';
import { findColumnByField } from '../utils/columns';
import { findRuleById } from '../utils/rule-tree';
import { useQueryBuilderContext } from '../context/query-builder-context';
import { CSS_CLASSES } from '../constants';
import { getOperatorsForColumn } from '../utils/operators';
import { IQueryBuilderContext, SelectorItem, SelectorProps } from '../internal-types';
import { getQueryBuilderL10n } from '../utils/localization';
import { IL10n, useProviderContext } from '@syncfusion/react-base';
import { Column, OperatorModel, RuleModel } from '../types';

const OperatorSelector: ForwardRefExoticComponent<SelectorProps & RefAttributes<IDropDownList>> = (
    forwardRef<IDropDownList, SelectorProps>((props: SelectorProps, ref: Ref<IDropDownList>) => {
        const { ruleId, ...rest } = props;
        const ctx: IQueryBuilderContext | undefined = useQueryBuilderContext();
        if (!ctx?.queryBuilder) {
            return null;
        }
        const { rule, columns, operators, changeOperator } = ctx.queryBuilder;
        const { locale } = useProviderContext();
        const l10n: IL10n = getQueryBuilderL10n(locale);
        const target: RuleModel | null = findRuleById(rule, ruleId);
        if (!target) {
            return null;
        }

        const column: Column | undefined = findColumnByField(columns, target.field);
        const columnForOps: Column = column ?? {
            field: target.field,
            label: target.label ?? target.field,
            type: target.type ?? 'string'
        };
        const operatorList: OperatorModel[] = getOperatorsForColumn(columnForOps, operators);
        const dataSource: SelectorItem[] = operatorList.map((op: OperatorModel) => ({ text: op.text, value: op.value }));

        const onDropdownChange: (e: DropDownChangeEvent) => void = (
            e: DropDownChangeEvent
        ): void => {
            const next: string | number | boolean | object | null = e?.value;
            changeOperator(ruleId, typeof next === 'string' ? next : String(next ?? ''));
        };

        return (
            <DropDownList
                ref={ref}
                id={`sf-qb-operator-${ruleId}`}
                className={`${CSS_CLASSES.OPERATOR} ${rest.className ?? ''}`}
                placeholder={l10n.getConstant('selectOperator')}
                disabled={rest.disabled ?? false}
                dataSource={dataSource}
                fields={{ text: 'text', value: 'value' }}
                value={target.operator ?? ''}
                onChange={onDropdownChange}
                data-rule-id={ruleId}
            />
        );
    })
);

export default memo(OperatorSelector);
