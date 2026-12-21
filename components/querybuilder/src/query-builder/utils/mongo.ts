import { RuleGroup, RuleItem, RuleModel } from '../types';
import { ConnectedEntry, isRuleGroup, splitByOr } from './rule-tree';
import { BETWEEN_FAMILY_OPERATORS, IN_FAMILY_OPERATORS } from '../constants';

type MongoValue = unknown;
type MongoOperator = Record<string, MongoValue>;
type MongoGroupOp = Record<string, MongoOperator[]>;

const makeRule: (field: string, operator: string, value: unknown) => RuleModel = (
    field: string,
    operator: string,
    value: unknown
): RuleModel => ({ field, operator, value: value as RuleModel['value'] });

const opValue: (opObj: Record<string, unknown>, key: string) => RuleModel['value'] = (
    opObj: Record<string, unknown>,
    key: string
): RuleModel['value'] => opObj[key as string] as RuleModel['value'];

const formatRule: (rule: RuleModel) => MongoOperator = (rule: RuleModel): MongoOperator => {
    const field: string = rule.field;
    switch (rule.operator) {
    case 'equal':
        return { [field]: rule.value };
    case 'notEqual':
        return { [field]: { $ne: rule.value } };
    case 'contains':
        return { [field]: { $regex: rule.value, $options: 'i' } };
    case 'startsWith':
        return { [field]: { $regex: `^${rule.value}`, $options: 'i' } };
    case 'endsWith':
        return { [field]: { $regex: `${rule.value}$`, $options: 'i' } };
    case 'greaterThan':
        return { [field]: { $gt: rule.value } };
    case 'greaterThanOrEqual':
        return { [field]: { $gte: rule.value } };
    case 'lessThan':
        return { [field]: { $lt: rule.value } };
    case 'lessThanOrEqual':
        return { [field]: { $lte: rule.value } };
    case 'in': {
        const list: MongoValue[] = Array.isArray(rule.value) ? rule.value : [];
        return { [field]: { $in: list } };
    }
    case 'notIn': {
        const list: MongoValue[] = Array.isArray(rule.value) ? rule.value : [];
        return { [field]: { $nin: list } };
    }
    case 'between': {
        const list: MongoValue[] = Array.isArray(rule.value) ? rule.value : [];
        return { [field]: { $gte: list[0] ?? null, $lte: list[1] ?? null } };
    }
    case 'notBetween': {
        const list: MongoValue[] = Array.isArray(rule.value) ? rule.value : [];
        return { $or: [{ [field]: { $lt: list[0] ?? null } }, { [field]: { $gt: list[1] ?? null } }] } as unknown as MongoOperator;
    }
    case 'notStartsWith':
        return { [field]: { $not: { $regex: `^${rule.value}`, $options: 'i' } } };
    case 'notEndsWith':
        return { [field]: { $not: { $regex: `${rule.value}$`, $options: 'i' } } };
    case 'notContains':
        return { [field]: { $not: { $regex: rule.value, $options: 'i' } } };
    case 'before':
        return { [field]: { $lt: rule.value } };
    case 'after':
        return { [field]: { $gt: rule.value } };
    case 'isnull':
        return { [field]: null };
    case 'isnotnull':
        return { [field]: { $ne: null } };
    case 'isempty':
        return { [field]: '' };
    case 'isnotempty':
        return { [field]: { $ne: '' } };
    default:
        return { [field]: rule.value };
    }
};

const formatGroup: (group: RuleGroup) => MongoGroupOp | MongoOperator[] | unknown =
(group: RuleGroup): MongoGroupOp | MongoOperator[] | unknown => {
    const entries: ConnectedEntry<MongoOperator>[] = [];
    for (const ruleItem of group.rules as RuleItem[]) {
        entries.push({
            connector: ruleItem.connector ?? group.condition,
            value: isRuleGroup(ruleItem) ? formatGroup(ruleItem) as MongoOperator : formatRule(ruleItem)
        });
    }
    const items: MongoOperator[] = entries.map((entry: ConnectedEntry<MongoOperator>): MongoOperator => entry.value);
    if (group.not) {
        return { $nor: items };
    }
    if (items.length === 0) {
        return {};
    }
    if (items.length === 1) {
        return items[0] as MongoOperator;
    }
    const runs: MongoOperator[][] = splitByOr(entries);
    const operators: MongoOperator[] = runs.map(
        (run: MongoOperator[]): MongoOperator => run.length === 1 ? run[0] as MongoOperator : { $and: run }
    );
    return operators.length === 1 ? operators[0] as MongoOperator : { $or: operators };
};

export const toMongo: (
    tree: RuleGroup,
) => string = (tree: RuleGroup): string => {
    const result: MongoGroupOp | MongoOperator[] | unknown = formatGroup(tree);
    return JSON.stringify(result);
};

export const isMongoInOperator: (operator: string) => boolean = (operator: string): boolean => IN_FAMILY_OPERATORS.indexOf(operator) > -1;
export const isMongoBetweenOperator: (operator: string) => boolean = (operator: string): boolean =>
    BETWEEN_FAMILY_OPERATORS.indexOf(operator) > -1;

export const fromMongo: (input: string | Record<string, unknown>) => RuleGroup = (
    input: string | Record<string, unknown>
): RuleGroup => {
    let parsed: unknown;
    if (typeof input === 'string') {
        const trimmed: string = input.trim();
        if (!trimmed) {
            return { condition: 'and', rules: [] };
        }
        try {
            parsed = JSON.parse(trimmed);
        } catch {
            return { condition: 'and', rules: [] };
        }
    } else {
        parsed = input;
    }
    if (!parsed || typeof parsed !== 'object') {
        return { condition: 'and', rules: [] };
    }
    const items: RuleItem[] = parseMongoNode(parsed as Record<string, unknown>);
    if (items.length === 1 && !isRuleGroup(items[0])) {
        return { condition: 'and', rules: items };
    }
    if (items.length === 1 && isRuleGroup(items[0])) {
        return items[0] as RuleGroup;
    }
    return { condition: 'and', rules: items };
};

const parseMongoNode: (node: Record<string, unknown>) => RuleItem[] = (
    node: Record<string, unknown>
): RuleItem[] => {
    const items: RuleItem[] = [];
    if ('$and' in node && Array.isArray(node.$and)) {
        const children: RuleItem[] = (node.$and as unknown[]).flatMap((child: unknown): RuleItem[] => {
            if (child && typeof child === 'object') {
                return parseMongoNode(child as Record<string, unknown>);
            }
            return [];
        });
        items.push({ condition: 'and', rules: children });
        return items;
    }
    if ('$or' in node && Array.isArray(node.$or)) {
        const children: RuleItem[] = (node.$or as unknown[]).flatMap((child: unknown): RuleItem[] => {
            if (child && typeof child === 'object') {
                return parseMongoNode(child as Record<string, unknown>);
            }
            return [];
        });
        items.push({ condition: 'or', rules: children });
        return items;
    }
    if ('$nor' in node && Array.isArray(node.$nor)) {
        const children: RuleItem[] = (node.$nor as unknown[]).flatMap((child: unknown): RuleItem[] => {
            if (child && typeof child === 'object') {
                return parseMongoNode(child as Record<string, unknown>);
            }
            return [];
        });
        items.push({ condition: 'and', not: true, rules: children });
        return items;
    }
    for (const field of Object.keys(node)) {
        const val: unknown = node[field as string];
        if (val === null) {
            items.push(makeRule(field, 'isnull', null));
            continue;
        }
        if (val === '') {
            items.push(makeRule(field, 'isempty', ''));
            continue;
        }
        if (typeof val !== 'object' || Array.isArray(val)) {
            items.push(makeRule(field, 'equal', val));
            continue;
        }
        const opObj: Record<string, unknown> = val as Record<string, unknown>;

        if ('$ne' in opObj) {
            const neVal: unknown = opObj.$ne;
            if (neVal === null) {
                items.push(makeRule(field, 'isnotnull', null));
            } else if (neVal === '') {
                items.push(makeRule(field, 'isnotempty', ''));
            } else {
                items.push(makeRule(field, 'notEqual', neVal));
            }
            continue;
        }
        if ('$gt' in opObj) {
            items.push(makeRule(field, 'greaterThan', opValue(opObj, '$gt')));
            continue;
        }
        if ('$gte' in opObj) {
            items.push(makeRule(field, 'greaterThanOrEqual', opValue(opObj, '$gte')));
            continue;
        }
        if ('$lt' in opObj) {
            items.push(makeRule(field, 'lessThan', opValue(opObj, '$lt')));
            continue;
        }
        if ('$lte' in opObj) {
            items.push(makeRule(field, 'lessThanOrEqual', opValue(opObj, '$lte')));
            continue;
        }
        if ('$in' in opObj && Array.isArray(opObj.$in)) {
            items.push(makeRule(field, 'in', opValue(opObj, '$in')));
            continue;
        }
        if ('$nin' in opObj && Array.isArray(opObj.$nin)) {
            items.push(makeRule(field, 'notIn', opValue(opObj, '$nin')));
            continue;
        }
        if ('$regex' in opObj) {
            const pattern: string = String(opObj.$regex);
            if (pattern.startsWith('^') && pattern.endsWith('$') && pattern.length >= 2) {
                items.push(makeRule(field, 'equal', pattern.slice(1, -1)));
            } else if (pattern.startsWith('^')) {
                items.push(makeRule(field, 'startsWith', pattern.slice(1)));
            } else if (pattern.endsWith('$')) {
                items.push(makeRule(field, 'endsWith', pattern.slice(0, -1)));
            } else {
                items.push(makeRule(field, 'contains', pattern));
            }
            continue;
        }
        if ('$not' in opObj) {
            const notVal: unknown = opObj.$not;
            if (notVal && typeof notVal === 'object' && '$regex' in (notVal as Record<string, unknown>)) {
                const pattern: string = String((notVal as Record<string, unknown>).$regex);
                if (pattern.startsWith('^')) {
                    items.push(makeRule(field, 'notStartsWith', pattern.slice(1)));
                } else if (pattern.endsWith('$')) {
                    items.push(makeRule(field, 'notEndsWith', pattern.slice(0, -1)));
                } else {
                    items.push(makeRule(field, 'notContains', pattern));
                }
                continue;
            }
        }
        items.push(makeRule(field, 'equal', null));
    }
    return items;
};
