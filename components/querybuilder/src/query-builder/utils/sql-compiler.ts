import { RuleGroup, RuleItem, RuleModel } from '../types';
import { ConnectedEntry, isRuleGroup, joinByPrecedence, splitByOr } from './rule-tree';
import { SqlToken, SqlRules } from '../internal-types';

interface OperatorContext {
    col: string;
    value: unknown;
    allowEscape: boolean;
}

type OperatorHandler = (ctx: OperatorContext) => string;

interface ScannedToken { token: SqlToken; end: number }

export interface ParseContext {
    tokens: SqlToken[];
    pos: number;
}

const coerceValue: (raw: string) => unknown = (raw: string): unknown => {
    if (raw === 'NULL') { return null; }
    const numeric: number = Number(raw);
    if (Number.isFinite(numeric) && raw.trim() !== '') {
        return numeric;
    }
    if (raw === 'true') { return true; }
    if (raw === 'false') { return false; }
    return raw;
};

const negateOperator: (op: string) => string = (op: string): string => {
    switch (op) {
    case 'equal': return 'notEqual';
    case 'notEqual': return 'equal';
    case 'greaterThan': return 'lessThanOrEqual';
    case 'greaterThanOrEqual': return 'lessThan';
    case 'lessThan': return 'greaterThanOrEqual';
    case 'lessThanOrEqual': return 'greaterThan';
    case 'contains': return 'notContains';
    case 'notContains': return 'contains';
    case 'startsWith': return 'notStartsWith';
    case 'notStartsWith': return 'startsWith';
    case 'endsWith': return 'notEndsWith';
    case 'notEndsWith': return 'endsWith';
    case 'in': return 'notIn';
    case 'notIn': return 'in';
    case 'between': return 'notBetween';
    case 'notBetween': return 'between';
    case 'isnull': return 'isnotnull';
    case 'isnotnull': return 'isnull';
    case 'isempty': return 'isnotempty';
    case 'isnotempty': return 'isempty';
    default: return op;
    }
};

const escapeIdentifier: (text: string, allowEscape: boolean) => string = (
    text: string,
    allowEscape: boolean
): string => {
    if (!allowEscape) { return text; }
    return '`' + text.replace(/`/g, '``') + '`';
};

const quoteValue: (value: unknown, allowEscape: boolean) => string = (
    value: unknown,
    allowEscape: boolean
): string => {
    if (value === null || value === undefined) { return allowEscape ? 'NULL' : 'null'; }
    if (typeof value === 'number') { return String(value); }
    if (typeof value === 'boolean') { return value ? '1' : '0'; }
    if (value instanceof Date) { return `'${value.toISOString()}'`; }
    const text: string = String(value).replace(/'/g, '\'\'');
    return `'${text}'`;
};

const inListSql: (col: string, values: unknown, allowEscape: boolean, negated: boolean) => string = (
    col: string,
    values: unknown,
    allowEscape: boolean,
    negated: boolean
): string => {
    const list: unknown[] = Array.isArray(values) ? values as unknown[] : [];
    const items: string = list.map((value: unknown): string => quoteValue(value, allowEscape)).join(', ');
    const keyword: string = negated ? 'NOT IN' : 'IN';
    return list.length > 0 ? `${col} ${keyword} (${items})` : `${col} ${keyword} (NULL)`;
};

const betweenSql: (col: string, values: unknown, allowEscape: boolean, negated: boolean) => string = (
    col: string,
    values: unknown,
    allowEscape: boolean,
    negated: boolean
): string => {
    const list: unknown[] = Array.isArray(values) ? values as unknown[] : [];
    const start: unknown = list[0] ?? null;
    const end: unknown = list[1] ?? null;
    const keyword: string = negated ? 'NOT BETWEEN' : 'BETWEEN';
    return `${col} ${keyword} ${quoteValue(start, allowEscape)} AND ${quoteValue(end, allowEscape)}`;
};

const OPERATOR_HANDLERS: Record<string, OperatorHandler> = {
    equal:            ({ col, value, allowEscape }: OperatorContext): string => `${col} = ${quoteValue(value, allowEscape)}`,
    notEqual:         ({ col, value, allowEscape }: OperatorContext): string => `${col} <> ${quoteValue(value, allowEscape)}`,
    contains:         ({ col, value, allowEscape }: OperatorContext): string => `${col} LIKE ${quoteValue(`%${value}%`, allowEscape)}`,
    notContains:      ({ col, value, allowEscape }: OperatorContext): string => `${col} NOT LIKE ${quoteValue(`%${value}%`, allowEscape)}`,
    startsWith:       ({ col, value, allowEscape }: OperatorContext): string => `${col} LIKE ${quoteValue(`${value}%`, allowEscape)}`,
    notStartsWith:    ({ col, value, allowEscape }: OperatorContext): string => `${col} NOT LIKE ${quoteValue(`${value}%`, allowEscape)}`,
    endsWith:         ({ col, value, allowEscape }: OperatorContext): string => `${col} LIKE ${quoteValue(`%${value}`, allowEscape)}`,
    notEndsWith:      ({ col, value, allowEscape }: OperatorContext): string => `${col} NOT LIKE ${quoteValue(`%${value}`, allowEscape)}`,
    greaterThan:      ({ col, value, allowEscape }: OperatorContext): string => `${col} > ${quoteValue(value, allowEscape)}`,
    greaterThanOrEqual: ({ col, value, allowEscape }: OperatorContext): string => `${col} >= ${quoteValue(value, allowEscape)}`,
    lessThan:         ({ col, value, allowEscape }: OperatorContext): string => `${col} < ${quoteValue(value, allowEscape)}`,
    lessThanOrEqual:  ({ col, value, allowEscape }: OperatorContext): string => `${col} <= ${quoteValue(value, allowEscape)}`,
    before:           ({ col, value, allowEscape }: OperatorContext): string => `${col} < ${quoteValue(value, allowEscape)}`,
    after:            ({ col, value, allowEscape }: OperatorContext): string => `${col} > ${quoteValue(value, allowEscape)}`,
    in:               ({ col, value, allowEscape }: OperatorContext): string => inListSql(col, value, allowEscape, false),
    notIn:            ({ col, value, allowEscape }: OperatorContext): string => inListSql(col, value, allowEscape, true),
    between:          ({ col, value, allowEscape }: OperatorContext): string => betweenSql(col, value, allowEscape, false),
    notBetween:       ({ col, value, allowEscape }: OperatorContext): string => betweenSql(col, value, allowEscape, true),
    isnull:           ({ col }: OperatorContext): string => `${col} IS NULL`,
    isnotnull:        ({ col }: OperatorContext): string => `${col} IS NOT NULL`,
    isempty:          ({ col }: OperatorContext): string => `${col} = ''`,
    isnotempty:       ({ col }: OperatorContext): string => `${col} <> ''`
};

const defaultOperator: (ctx: OperatorContext) => string = (
    { col, value, allowEscape }: OperatorContext
): string => `${col} = ${quoteValue(value, allowEscape)}`;

const formatSqlRule: (rule: RuleModel, opts: SqlRules) => string = (
    rule: RuleModel,
    opts: SqlRules
): string => {
    const allowEscape: boolean = !!opts.allowEscape;
    const handler: OperatorHandler = OPERATOR_HANDLERS[rule.operator] || defaultOperator;
    return handler({ col: escapeIdentifier(rule.field, allowEscape), value: rule.value, allowEscape });
};

export const formatSqlGroup: (group: RuleGroup, opts: SqlRules) => string = (
    group: RuleGroup,
    opts: SqlRules
): string => {
    if (group.rules.length === 0) { return ''; }

    const entries: ConnectedEntry<string>[] = (group.rules as RuleItem[])
        .map((ruleItem: RuleItem): ConnectedEntry<string> => ({
            connector: ruleItem.connector ?? group.condition,
            value: isRuleGroup(ruleItem) ? formatSqlGroup(ruleItem, opts) : formatSqlRule(ruleItem, opts)
        }))
        .filter((entry: ConnectedEntry<string>): boolean => entry.value.length > 0);
    const joined: string = joinByPrecedence(splitByOr(entries));

    if (!joined) { return ''; }
    return group.not ? `NOT (${joined})` : `(${joined})`;
};

export const tokenizeSql: (sql: string) => SqlToken[] = (sql: string): SqlToken[] => {
    const tokens: SqlToken[] = [];
    let index: number = 0;
    let safety: number = 0;
    while (index < sql.length) {
        if (++safety > 100000) { break; }
        const ch: string = sql[index as number];
        if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { index += 1; continue; }
        if (ch === '(') { tokens.push({ type: 'lparen', value: '(', raw: '(' }); index += 1; continue; }
        if (ch === ')') { tokens.push({ type: 'rparen', value: ')', raw: ')' }); index += 1; continue; }
        if (ch === '\'' || ch === '"') { const s: ScannedToken = scanQuoted(sql, index, ch); tokens.push(s.token); index = s.end; continue; }
        if (ch === '`') { const s: ScannedToken = scanBackticked(sql, index); tokens.push(s.token); index = s.end; continue; }
        if (/[0-9]/.test(ch) || (ch === '-' && /[0-9]/.test(sql[index + 1] || ''))) {
            const s: ScannedToken = scanNumber(sql, index); tokens.push(s.token); index = s.end; continue;
        }
        if (ch === '=' || ch === ',' || ch === '*' || ch === '?') { tokens.push({ type: 'word', value: ch, raw: ch }); index += 1; continue; }
        if (ch === ':') { const s: ScannedToken = scanNamedPlaceholder(sql, index); tokens.push(s.token); index = s.end; continue; }
        if (ch === '<' || ch === '>' || ch === '!') { index = scanComparison(sql, index, ch, tokens); continue; }
        const s: ScannedToken = scanWord(sql, index); tokens.push(s.token); index = s.end;
    }
    return tokens;
};

const scanQuoted: (sql: string, start: number, quote: string)
=> ScannedToken = (sql: string, start: number, quote: string): ScannedToken => {
    let endIdx: number = start + 1;
    let buf: string = '';
    while (endIdx < sql.length) {
        if (sql[endIdx as number] === '\\' && endIdx + 1 < sql.length) { buf += sql[endIdx + 1]; endIdx += 2; continue; }
        if (sql[endIdx as number] === quote) {
            if (sql[endIdx + 1] === quote) { buf += quote; endIdx += 2; continue; }
            break;
        }
        buf += sql[endIdx as number];
        endIdx += 1;
    }
    return { token: { type: 'string', value: buf, raw: sql.slice(start, endIdx + 1) }, end: endIdx + 1 };
};

const scanBackticked: (sql: string, start: number) => ScannedToken = (sql: string, start: number): ScannedToken => {
    let endIdx: number = start + 1;
    let buf: string = '';
    while (endIdx < sql.length && sql[endIdx as number] !== '`') {
        if (sql[endIdx as number] === '`' && sql[endIdx + 1] === '`') { buf += '`'; endIdx += 2; continue; }
        buf += sql[endIdx as number];
        endIdx += 1;
    }
    return { token: { type: 'word', value: buf, raw: sql.slice(start, endIdx + 1) }, end: endIdx + 1 };
};

const scanNumber: (sql: string, start: number) => ScannedToken = (sql: string, start: number): ScannedToken => {
    let endIdx: number = start;
    if (sql[endIdx as number] === '-') { endIdx += 1; }
    while (endIdx < sql.length && /[0-9.]/.test(sql[endIdx as number])) { endIdx += 1; }
    const text: string = sql.slice(start, endIdx);
    return { token: { type: 'number', value: text, raw: text }, end: endIdx };
};

const scanNamedPlaceholder: (sql: string, start: number) => ScannedToken = (sql: string, start: number): ScannedToken => {
    let endIdx: number = start + 1;
    while (endIdx < sql.length && /[A-Za-z0-9_]/.test(sql[endIdx as number])) { endIdx += 1; }
    const name: string = sql.slice(start, endIdx);
    return { token: { type: 'string', value: name, raw: name }, end: endIdx };
};

const scanComparison: (sql: string, start: number, ch: string, tokens: SqlToken[]) => number = (
    sql: string, start: number, ch: string, tokens: SqlToken[]
): number => {
    const next: string = sql[start + 1] || '';
    if ((ch === '<' || ch === '>') && next === '=') { const op: string = ch + '='; tokens.push({ type: 'word', value: op, raw: op }); return start + 2; }
    if (ch === '<' && next === '>') { tokens.push({ type: 'word', value: '<>', raw: '<>' }); return start + 2; }
    if (ch === '!' && next === '=') { tokens.push({ type: 'word', value: '!=', raw: '!=' }); return start + 2; }
    tokens.push({ type: 'word', value: ch, raw: ch });
    return start + 1;
};

const scanWord: (sql: string, start: number) => ScannedToken = (sql: string, start: number): ScannedToken => {
    let endIdx: number = start;
    while (endIdx < sql.length && /[A-Za-z0-9_.]/.test(sql[endIdx as number])) { endIdx += 1; }
    const text: string = sql.slice(start, endIdx);
    const upper: string = text.toUpperCase();
    if (upper === 'AND') { return { token: { type: 'and', value: 'and', raw: text }, end: endIdx }; }
    if (upper === 'OR')  { return { token: { type: 'or',  value: 'or',  raw: text }, end: endIdx }; }
    if (upper === 'NOT') { return { token: { type: 'not', value: 'not', raw: text }, end: endIdx }; }
    return { token: { type: 'word', value: text, raw: text }, end: endIdx };
};

const COMPARISON_OPERATORS: Record<string, { base: string; negated: string }> = {
    '=':  { base: 'equal',              negated: 'notEqual' },
    '<>': { base: 'notEqual',           negated: 'equal' },
    '!=': { base: 'notEqual',           negated: 'equal' },
    '>':  { base: 'greaterThan',        negated: 'lessThanOrEqual' },
    '>=': { base: 'greaterThanOrEqual', negated: 'lessThan' },
    '<':  { base: 'lessThan',           negated: 'greaterThanOrEqual' },
    '<=': { base: 'lessThanOrEqual',    negated: 'greaterThan' }
};

const valueOfToken: (token: SqlToken | null | undefined) => unknown = (
    token: SqlToken | null | undefined
): unknown => {
    if (!token) { return null; }
    if (token.type === 'string' || token.type === 'number') { return coerceValue(token.value); }
    return token.value;
};

const isEmptyStringToken: (token: SqlToken | null | undefined) => boolean = (
    token: SqlToken | null | undefined
): boolean => !!token && token.type === 'string' && token.value === '';

const upperToken: (token: SqlToken | null | undefined) => string = (
    token: SqlToken | null | undefined
): string => (token?.value || '').toUpperCase();

export const peek: (ctx: ParseContext) => SqlToken | null = (ctx: ParseContext): SqlToken | null =>
    ctx.tokens[ctx.pos] ?? null;

export const advance: (ctx: ParseContext) => SqlToken | null = (ctx: ParseContext): SqlToken | null =>
    ctx.tokens[ctx.pos++] ?? null;

export const expect: (ctx: ParseContext, type: string, value?: string) => SqlToken | null = (
    ctx: ParseContext, type: string, value?: string
): SqlToken | null => {
    const tok: SqlToken | null = peek(ctx);
    if (!tok || tok.type !== type || (value !== undefined && tok.value.toUpperCase() !== value.toUpperCase())) {
        return null;
    }
    advance(ctx);
    return tok;
};

const parseLikePredicate: (ctx: ParseContext, field: string, negated: boolean) => RuleModel | null = (
    ctx: ParseContext, field: string, negated: boolean
): RuleModel | null => {
    const valTok: SqlToken | null = expect(ctx, 'string');
    if (!valTok) { return null; }
    const raw: string = valTok.value;
    let operator: string;
    let ruleValue: unknown;
    if (raw.startsWith('%') && raw.endsWith('%') && raw.length >= 2) {
        operator = negated ? 'notContains' : 'contains';
        ruleValue = raw.slice(1, -1);
    } else if (raw.startsWith('%')) {
        operator = negated ? 'notEndsWith' : 'endsWith';
        ruleValue = raw.slice(1);
    } else if (raw.endsWith('%')) {
        operator = negated ? 'notStartsWith' : 'startsWith';
        ruleValue = raw.slice(0, -1);
    } else {
        operator = negated ? 'notContains' : 'contains';
        ruleValue = raw;
    }
    return { field, operator, value: ruleValue as RuleModel['value'] };
};

const parseInPredicate: (ctx: ParseContext, field: string, negated: boolean) => RuleModel | null = (
    ctx: ParseContext,
    field: string,
    negated: boolean
): RuleModel | null => {
    if (!expect(ctx, 'lparen')) { return null; }
    const list: unknown[] = [];
    const nextTok: SqlToken | null = peek(ctx);
    if (nextTok && nextTok.type === 'rparen') {
        advance(ctx);
    } else {
        let hasMoreValues: boolean = true;
        while (hasMoreValues) {
            const valTok: SqlToken | null = advance(ctx);
            if (!valTok) { return null; }
            if (valTok.value !== ',') { list.push(valueOfToken(valTok)); }
            const after: SqlToken | null = peek(ctx);
            if (!after) { return null; }
            if (after.type === 'rparen') { advance(ctx); hasMoreValues = false; } else if (after.value === ',') { advance(ctx); } else { return null; }
        }
    }
    return { field, operator: negated ? 'notIn' : 'in', value: list as RuleModel['value'] };
};

const parseBetweenPredicate: (ctx: ParseContext, field: string, negated: boolean) => RuleModel | null = (
    ctx: ParseContext,
    field: string,
    negated: boolean
): RuleModel | null => {
    const startTok: SqlToken | null = advance(ctx);
    if (!startTok) { return null; }
    if (!expect(ctx, 'and')) { return null; }
    const endTok: SqlToken | null = advance(ctx);
    if (!endTok) { return null; }
    return {
        field,
        operator: negated ? 'notBetween' : 'between',
        value: [valueOfToken(startTok), valueOfToken(endTok)] as RuleModel['value']
    };
};

const parseIsPredicate: (ctx: ParseContext, outerNegated: boolean) => { operator: string; ruleValue: unknown } | null = (
    ctx: ParseContext,
    outerNegated: boolean
): { operator: string; ruleValue: unknown } | null => {
    const whatTok: SqlToken | null = advance(ctx);
    if (!whatTok) { return null; }
    let innerNegated: boolean = false;
    let operandTok: SqlToken | null = whatTok;
    if (upperToken(whatTok) === 'NOT') {
        innerNegated = true;
        operandTok = advance(ctx);
        if (!operandTok) { return null; }
    }
    const operandUpper: string = upperToken(operandTok);
    if (operandUpper === 'NULL') {
        return { operator: outerNegated !== innerNegated ? 'isnotnull' : 'isnull', ruleValue: null };
    }
    if (operandUpper === 'EMPTY') {
        return { operator: outerNegated !== innerNegated ? 'isnotempty' : 'isempty', ruleValue: '' };
    }
    return null;
};

const parseAssignmentPredicate: (
    ctx: ParseContext, op: string, negated: boolean
) => { operator: string; ruleValue: unknown } = (
    ctx: ParseContext,
    op: string,
    negated: boolean
): { operator: string; ruleValue: unknown } => {
    const valTok: SqlToken = advance(ctx) as SqlToken;
    if (isEmptyStringToken(valTok)) {
        return {
            operator: op === '=' ? (negated ? 'isnotempty' : 'isempty') : (negated ? 'isempty' : 'isnotempty'),
            ruleValue: ''
        };
    }
    return {
        operator: op === '=' ? (negated ? 'notEqual' : 'equal') : (negated ? 'equal' : 'notEqual'),
        ruleValue: valueOfToken(valTok)
    };
};

const parsePredicate: (ctx: ParseContext) => RuleModel | null = (ctx: ParseContext): RuleModel | null => {
    const fieldTok: SqlToken | null = expect(ctx, 'word');
    if (!fieldTok) { return null; }
    const field: string = fieldTok.value;
    let opTok: SqlToken | null = advance(ctx);
    if (!opTok) { return null; }
    let negated: boolean = false;
    if (opTok && opTok.type === 'not') { negated = true; opTok = advance(ctx); if (!opTok) { return null; } }
    const opUpper: string = upperToken(opTok);
    let operator: string = 'equal';
    let ruleValue: unknown = null;
    if (opUpper === 'LIKE') { return parseLikePredicate(ctx, field, negated); }
    if (opUpper === 'IN') { return parseInPredicate(ctx, field, negated); }
    if (opUpper === 'BETWEEN') { return parseBetweenPredicate(ctx, field, negated); }
    if (opUpper === 'IS') {
        const r: { operator: string; ruleValue: unknown } | null = parseIsPredicate(ctx, negated);
        if (!r) { return null; }
        operator = r.operator; ruleValue = r.ruleValue;
    } else if (opUpper === '=' || opUpper === '<>' || opUpper === '!=') {
        const r: { operator: string; ruleValue: unknown } = parseAssignmentPredicate(ctx, opUpper, negated);
        operator = r.operator; ruleValue = r.ruleValue;
    } else if (opUpper in COMPARISON_OPERATORS) {
        const valTok: SqlToken | null = advance(ctx);
        if (!valTok) { return null; }
        const mapping: { base: string; negated: string } = COMPARISON_OPERATORS[opUpper as string];
        operator = negated ? mapping.negated : mapping.base;
        ruleValue = valueOfToken(valTok);
    } else {
        return null;
    }
    return { field, operator, value: ruleValue as RuleModel['value'] };
};

export const parseGroupBody: (ctx: ParseContext) => RuleGroup | RuleModel = (
    ctx: ParseContext
): RuleGroup | RuleModel => {
    const initialTok: SqlToken | null = peek(ctx);
    let negated: boolean = false;
    if (initialTok && initialTok.type === 'not') { advance(ctx); negated = true; }
    if (peek(ctx)?.type === 'lparen') { advance(ctx); }
    if (!peek(ctx)) { return { condition: 'and', rules: [] }; }
    let condition: 'and' | 'or' = 'and';
    const items: RuleItem[] = [];
    let parsing: boolean = true;
    while (parsing) {
        const cur: SqlToken | null = peek(ctx);
        if (!cur) { break; }
        if (cur.type === 'rparen') { parsing = false; break; }
        if (cur.type === 'and' || cur.type === 'or') { condition = cur.value as 'and' | 'or'; advance(ctx); continue; }
        if (cur.type === 'lparen') { advance(ctx); items.push(parseGroupBody(ctx) as RuleItem); continue; }
        const pred: RuleModel | null = parsePredicate(ctx);
        if (pred) { items.push(pred); } else { break; }
    }
    if (peek(ctx)?.type === 'rparen') { advance(ctx); }
    if (negated && items.length > 0) {
        if (items.length === 1 && !isRuleGroup(items[0])) {
            const ruleModel: RuleModel = items[0] as RuleModel;
            return { condition, not: true, rules: [{ ...ruleModel, operator: negateOperator(ruleModel.operator) }] };
        }
        return { condition, not: true, rules: items };
    }
    if (items.length === 1 && !isRuleGroup(items[0])) { return items[0] as RuleModel; }
    return { condition, rules: items };
};
