import { forwardRef, ForwardRefExoticComponent, memo, Ref, RefAttributes } from 'react';
import { DropDownList, ChangeEvent as DropDownChangeEvent, IDropDownList } from '@syncfusion/react-dropdowns';
import { findRuleById } from '../utils/rule-tree';
import { useQueryBuilderContext } from '../context/query-builder-context';
import { CSS_CLASSES } from '../constants';
import { FieldOption, RuleModel } from '../types';
import { IQueryBuilderContext, SelectorItem, SelectorProps } from '../internal-types';
import { getQueryBuilderL10n } from '../utils/localization';
import { IL10n, useProviderContext } from '@syncfusion/react-base';

const FieldSelector: ForwardRefExoticComponent<SelectorProps & RefAttributes<IDropDownList>> = (
    forwardRef<IDropDownList, SelectorProps>((props: SelectorProps, ref: Ref<IDropDownList>) => {
        const { ruleId = 'Default', ...rest } = props;
        const ctx: IQueryBuilderContext | undefined = useQueryBuilderContext();
        if (!ctx?.queryBuilder) {
            return null;
        }
        const { rule, fields, changeField } = ctx.queryBuilder;
        const { locale } = useProviderContext();
        const l10n: IL10n = getQueryBuilderL10n(locale);
        const target: RuleModel | null = findRuleById(rule, ruleId);
        if (!target) {
            return null;
        }

        const dataSource: SelectorItem[] = fields.map((opt: FieldOption): SelectorItem => ({ text: opt.label, value: opt.field }));

        const onDropdownChange: (e: DropDownChangeEvent) => void = (e: DropDownChangeEvent): void => {
            const next: string | number | boolean | object | null = e?.value;
            if (typeof next === 'string') {
                changeField(ruleId, next);
            } else {
                changeField(ruleId, String(next ?? ''));
            }
        };

        return (
            <DropDownList
                ref={ref}
                id={`sf-qb-field-${ruleId}`}
                className={`${CSS_CLASSES.FIELD} ${rest.className ?? ''}`}
                placeholder={l10n.getConstant('selectField')}
                disabled={rest.disabled ?? false}
                dataSource={dataSource}
                fields={{ text: 'text', value: 'value' }}
                value={target.field ?? ''}
                onChange={onDropdownChange}
                data-rule-id={ruleId}
            />
        );
    })
);

export default memo(FieldSelector);
