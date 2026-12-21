import { MaskToken } from './types';
import { BUILTIN_TOKENS, DIRECTIVES } from './constants';

const escapeSet: (text: string) => string = (text: string): string => text.replace(/[\\\]^-]/g, '\\$&');

const buildCustomMatchers: (custom?: Record<string, RegExp | string>) => Record<string, RegExp> =
(custom?: Record<string, RegExp | string>): Record<string, RegExp> => {
    const result: Record<string, RegExp> = {};
    if (!custom) { return result; }
    Object.keys(custom).forEach((key: string) => {
        const entry: RegExp | string = custom[key as string];
        if (key.length !== 1 || DIRECTIVES.indexOf(key) > -1 || !entry) { return; }
        if (entry instanceof RegExp) {
            result[key as string] = entry;
        } else if (typeof entry === 'string' && entry.length > 0) {
            // eslint-disable-next-line security/detect-non-literal-regexp
            result[key as string] = new RegExp('^[' + Array.from(entry).map(escapeSet).join('') + ']$');
        }
    });
    return result;
};

export const parseMask: (mask: string, customCharacters?: Record<string, RegExp | string>) => MaskToken[] =
(mask: string, customCharacters?: Record<string, RegExp | string>): MaskToken[] => {
    const custom: Record<string, RegExp> = buildCustomMatchers(customCharacters);
    const tokens: MaskToken[] = [];
    let transform: 'upper' | 'lower' | 'none' = 'none';
    for (let index: number = 0; index < mask.length; index++) {
        const character: string = mask[index as number];
        if (character === '\\') {
            const escaped: string | undefined = index + 1 < mask.length ? mask[index + 1] : undefined;
            tokens.push({ type: 'literal', value: escaped === undefined ? '\\' : escaped });
            index++;
        } else if (character === '<') {
            transform = 'lower';
        } else if (character === '>') {
            transform = 'upper';
        } else if (character === '|') {
            transform = 'none';
        } else if (Object.prototype.hasOwnProperty.call(custom, character)) {
            tokens.push({ type: 'slot', matcher: custom[character as string], required: true, caseTransform: transform });
        } else if (Object.prototype.hasOwnProperty.call(BUILTIN_TOKENS, character)) {
            const definition: { matcher: RegExp; required: boolean } = BUILTIN_TOKENS[character as string];
            tokens.push({ type: 'slot', matcher: definition.matcher, required: definition.required, caseTransform: transform });
        } else {
            tokens.push({ type: 'literal', value: character });
        }
    }
    return tokens;
};
