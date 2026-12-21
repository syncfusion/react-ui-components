import { Column, NamedParameterSQL, ParameterizedSQL, RuleGroup, RuleItem, RuleModel } from '../types';
import { ConnectedEntry, isRuleGroup, joinByPrecedence, splitByOr } from './rule-tree';
import { BETWEEN_FAMILY_OPERATORS, IN_FAMILY_OPERATORS } from '../constants';
import { formatSqlGroup, tokenizeSql, ParseContext, advance, parseGroupBody, peek } from './sql-compiler';

export const toSQL: (
    tree: RuleGroup,
    columns: Column[],
    opts?: { allowEscape?: boolean; sqlLocale?: boolean }
) => string = (
    tree: RuleGroup,
    columns: Column[],
    opts?: { allowEscape?: boolean; sqlLocale?: boolean }
): string => formatSqlGroup(tree, { columns, allowEscape: opts?.allowEscape, sqlLocale: opts?.sqlLocale });

export const toParameterizedSQL: (tree: RuleGroup) => ParameterizedSQL = (
    tree: RuleGroup
): ParameterizedSQL => {
    const param: { values: unknown[] } = { values: [] };
    return { sql: formatParamGroup(tree, param), values: param.values };
};

export const toNamedParameterSQL: (tree: RuleGroup, _columns: Column[]) => NamedParameterSQL = (
    tree: RuleGroup
): NamedParameterSQL => {
    const params: Record<string, number> = {};
    const values: Record<string, unknown> = {};
    return { sql: formatNamedGroup(tree, params, values), values };
};

export const isInOperator: (operator: string) => boolean = (operator: string): boolean =>
    IN_FAMILY_OPERATORS.indexOf(operator) > -1;
export const isBetweenOperator: (operator: string) => boolean = (operator: string): boolean =>
    BETWEEN_FAMILY_OPERATORS.indexOf(operator) > -1;

export const fromSql: (sql: string) => RuleGroup = (sql: string): RuleGroup => {
    const trimmed: string = (sql || '').trim();
    if (!trimmed) { return { condition: 'and', rules: [] }; }
    let tokens: ReturnType<typeof tokenizeSql>;
    try {
        tokens = tokenizeSql(trimmed);
    } catch {
        return { condition: 'and', rules: [] };
    }
    if (tokens.length === 0) { return { condition: 'and', rules: [] }; }
    const ctx: ParseContext = { tokens, pos: 0 };
    try {
        if (peek(ctx)?.type === 'lparen') { advance(ctx); }
        const result: ReturnType<typeof parseGroupBody> = parseGroupBody(ctx);
        if (isRuleGroup(result)) { return result; }
        return { condition: 'and', rules: [result] };
    } catch {
        return { condition: 'and', rules: [] };
    }
};

export const fromParameterizedSQL: (sql: string, values: unknown[]) => RuleGroup = (
    sql: string,
    values: unknown[]
): RuleGroup => {
    const tree: RuleGroup = fromSql(sql);
    const counter: { i: number } = { i: 0 };
    const visit: (group: RuleGroup) => RuleGroup = (group: RuleGroup): RuleGroup => ({
        ...group,
        rules: group.rules.map((item: RuleItem): RuleItem => {
            if (isRuleGroup(item)) { return visit(item); }
            if (item.operator === 'isnull' || item.operator === 'isnotnull') { return item; }
            const nextValue: unknown = Array.isArray(item.value)
                ? item.value.map((): unknown => {
                    const v: unknown = values[counter.i];
                    counter.i += 1;
                    return v ?? null;
                })
                : (() => { const v: unknown = values[counter.i]; counter.i += 1; return v ?? null; })();
            return { ...item, value: nextValue as RuleModel['value'] };
        })
    });
    return visit(tree);
};

export const fromNamedParameterSQL: (sql: string, values: Record<string, unknown>) => RuleGroup = (
    sql: string,
    values: Record<string, unknown>
): RuleGroup => {
    const tree: RuleGroup = fromSql(sql);
    const visit: (group: RuleGroup) => RuleGroup = (group: RuleGroup): RuleGroup => ({
        ...group,
        rules: group.rules.map((item: RuleItem): RuleItem => {
            if (isRuleGroup(item)) { return visit(item); }
            const resolved: RuleModel = resolveNamedValue(item, values);
            return foldLikeWildcard(resolved);
        })
    });
    return visit(tree);
};

const resolveNamedValue: (rule: RuleModel, values: Record<string, unknown>) => RuleModel = (
    rule: RuleModel,
    values: Record<string, unknown>
): RuleModel => {
    if (Array.isArray(rule.value)) {
        const newValue: unknown[] = rule.value.map((placeholderVal: unknown): unknown => {
            if (typeof placeholderVal === 'string' && placeholderVal.startsWith(':')) {
                return values[placeholderVal.slice(1)] ?? null;
            }
            return placeholderVal;
        });
        return { ...rule, value: newValue as RuleModel['value'] };
    }
    if (typeof rule.value === 'string' && rule.value.startsWith(':')) {
        return { ...rule, value: (values[rule.value.slice(1)] ?? null) as RuleModel['value'] };
    }
    return rule;
};

const foldLikeWildcard: (rule: RuleModel) => RuleModel = (rule: RuleModel): RuleModel => {
    if (typeof rule.value !== 'string') { return rule; }
    const str: string = rule.value;
    if (rule.operator === 'contains' || rule.operator === 'notContains') {
        const endsOp: string = rule.operator === 'contains' ? 'endsWith' : 'notEndsWith';
        const startsOp: string = rule.operator === 'contains' ? 'startsWith' : 'notStartsWith';
        if (str.startsWith('%') && str.endsWith('%') && str.length >= 2) {
            return { ...rule, value: str.slice(1, -1) };
        }
        if (str.startsWith('%')) { return { ...rule, operator: endsOp, value: str.slice(1) }; }
        if (str.endsWith('%')) { return { ...rule, operator: startsOp, value: str.slice(0, -1) }; }
    }
    return rule;
};

const formatParamGroup: (group: RuleGroup, param: { values: unknown[] }) => string = (
    group: RuleGroup,
    param: { values: unknown[] }
): string => {
    if (group.rules.length === 0) { return ''; }

    const entries: ConnectedEntry<string>[] = (group.rules as RuleItem[])
        .map((ruleItem: RuleItem): ConnectedEntry<string> => ({
            connector: ruleItem.connector ?? group.condition,
            value: isRuleGroup(ruleItem) ? formatParamGroup(ruleItem, param) : formatParamRule(ruleItem, param)
        }))
        .filter((entry: ConnectedEntry<string>): boolean => entry.value.length > 0);
    const joined: string = joinByPrecedence(splitByOr(entries));

    if (!joined) { return ''; }
    return group.not ? `NOT (${joined})` : `(${joined})`;
};

const formatParamRule: (rule: RuleModel, param: { values: unknown[] }) => string = (
    rule: RuleModel,
    param: { values: unknown[] }
): string => {
    const col: string = rule.field;
    const value: unknown = rule.value;
    switch (rule.operator) {
    case 'in': case 'notIn': {
        const list: unknown[] = Array.isArray(value) ? value as unknown[] : [];
        const placeholders: string = list.map((item: unknown): string => { param.values.push(item); return '?'; }).join(', ');
        const keyword: string = rule.operator === 'in' ? 'IN' : 'NOT IN';
        return list.length > 0 ? `${col} ${keyword} (${placeholders})` : `${col} ${keyword} (NULL)`;
    }
    case 'between': case 'notBetween': {
        const list: unknown[] = Array.isArray(value) ? value as unknown[] : [];
        param.values.push(list[0] ?? null);
        param.values.push(list[1] ?? null);
        return `${col} ${rule.operator === 'between' ? 'BETWEEN' : 'NOT BETWEEN'} ? AND ?`;
    }
    case 'contains': case 'notContains': param.values.push(`%${value}%`); return `${col} ${rule.operator === 'notContains' ? 'NOT LIKE' : 'LIKE'} ?`;
    case 'startsWith': case 'notStartsWith': param.values.push(`${value}%`); return `${col} ${rule.operator === 'notStartsWith' ? 'NOT LIKE' : 'LIKE'} ?`;
    case 'endsWith': case 'notEndsWith': param.values.push(`%${value}`); return `${col} ${rule.operator === 'notEndsWith' ? 'NOT LIKE' : 'LIKE'} ?`;
    case 'isnull': return `${col} IS NULL`;
    case 'isnotnull': return `${col} IS NOT NULL`;
    case 'isempty': param.values.push(''); return `${col} = ?`;
    case 'isnotempty': param.values.push(''); return `${col} <> ?`;
    case 'equal': param.values.push(value); return `${col} = ?`;
    case 'notEqual': param.values.push(value); return `${col} <> ?`;
    case 'greaterThan': param.values.push(value); return `${col} > ?`;
    case 'greaterThanOrEqual': param.values.push(value); return `${col} >= ?`;
    case 'lessThan': param.values.push(value); return `${col} < ?`;
    case 'lessThanOrEqual': param.values.push(value); return `${col} <= ?`;
    case 'before': param.values.push(value); return `${col} < ?`;
    case 'after': param.values.push(value); return `${col} > ?`;
    default: param.values.push(value); return `${col} = ?`;
    }
};

const formatNamedGroup: (
    group: RuleGroup,
    params: Record<string, number>,
    values: Record<string, unknown>
) => string = (
    group: RuleGroup,
    params: Record<string, number>,
    values: Record<string, unknown>
): string => {
    if (group.rules.length === 0) { return ''; }

    const entries: ConnectedEntry<string>[] = (group.rules as RuleItem[])
        .map((ruleItem: RuleItem): ConnectedEntry<string> => ({
            connector: ruleItem.connector ?? group.condition,
            value: isRuleGroup(ruleItem) ? formatNamedGroup(ruleItem, params, values) : formatNamedRule(ruleItem, params, values)
        }))
        .filter((entry: ConnectedEntry<string>): boolean => entry.value.length > 0);
    const joined: string = joinByPrecedence(splitByOr(entries));

    if (!joined) { return ''; }
    return group.not ? `NOT (${joined})` : `(${joined})`;
};

const safePlaceholderToken: (text: string) => string = (text: string): string => {
    const sanitized: string = text.replace(/[^A-Za-z0-9_]/g, '_');
    return sanitized.length > 0 ? sanitized : 'p';
};

const formatNamedRule: (
    rule: RuleModel,
    params: Record<string, number>,
    values: Record<string, unknown>
) => string = (
    rule: RuleModel,
    params: Record<string, number>,
    values: Record<string, unknown>
): string => {
    const col: string = rule.field;
    const token: string = safePlaceholderToken(col);
    const value: unknown = rule.value;
    const write: (val: unknown) => string = (val: unknown): string => {
        const idx: number = (params[token as string] || 0) + 1;
        params[token as string] = idx;
        const key: string = `${token}_${idx}`;
        values[key as string] = val;
        return `:${key}`;
    };
    switch (rule.operator) {
    case 'in': case 'notIn': {
        const list: unknown[] = Array.isArray(value) ? value as unknown[] : [];
        const keyword: string = rule.operator === 'in' ? 'IN' : 'NOT IN';
        if (list.length === 0) {
            const emptyKey: string = `${token}_0`;
            values[emptyKey as string] = null;
            return `${col} ${keyword} (:${emptyKey})`;
        }
        const placeholders: string = list.map((item: unknown): string => write(item)).join(',');
        return `${col} ${keyword} (${placeholders})`;
    }
    case 'between': case 'notBetween': {
        const list: unknown[] = Array.isArray(value) ? value as unknown[] : [];
        const keyword: string = rule.operator === 'between' ? 'BETWEEN' : 'NOT BETWEEN';
        return `${col} ${keyword} ${write(list[0])} AND ${write(list[1])}`;
    }
    case 'contains': return `${col} LIKE ${write(`%${value}%`)}`;
    case 'notContains': return `${col} NOT LIKE ${write(`%${value}%`)}`;
    case 'startsWith': return `${col} LIKE ${write(`${value}%`)}`;
    case 'notStartsWith': return `${col} NOT LIKE ${write(`${value}%`)}`;
    case 'endsWith': return `${col} LIKE ${write(`%${value}`)}`;
    case 'notEndsWith': return `${col} NOT LIKE ${write(`%${value}`)}`;
    case 'greaterThan': return `${col} > ${write(value)}`;
    case 'greaterThanOrEqual': return `${col} >= ${write(value)}`;
    case 'lessThan': return `${col} < ${write(value)}`;
    case 'lessThanOrEqual': return `${col} <= ${write(value)}`;
    case 'before': return `${col} < ${write(value)}`;
    case 'after': return `${col} > ${write(value)}`;
    case 'equal': return `${col} = ${write(value)}`;
    case 'notEqual': return `${col} <> ${write(value)}`;
    case 'isnull': return `${col} IS NULL`;
    case 'isnotnull': return `${col} IS NOT NULL`;
    case 'isempty': return `${col} = ''`;
    case 'isnotempty': return `${col} <> ''`;
    default: return `${col} = ${write(value)}`;
    }
};
