import { MaskToken, MaskEditResult, MaskDeletionKind } from './types';
import { nextEditablePosition, prevEditablePosition } from './caret';

const transformChar: (token: MaskToken, character: string) => string = (token: MaskToken, character: string): string => {
    return token.caseTransform === 'upper' ? character.toUpperCase() : token.caseTransform === 'lower' ? character.toLowerCase() : character;
};

const accepts: (token: MaskToken, character: string) => boolean = (token: MaskToken, character: string): boolean => {
    return token.type === 'slot' && !!token.matcher && token.matcher.test(character);
};

const clearRange: (chars: string[], tokens: MaskToken[], promptChar: string, start: number, end: number) => void =
(chars: string[], tokens: MaskToken[], promptChar: string, start: number, end: number): void => {
    for (let index: number = Math.max(start, 0); index < Math.min(end, tokens.length); index++) {
        if (tokens[index as number].type === 'slot') { chars[index as number] = promptChar; }
    }
};

const toChars: (value: string, tokens: MaskToken[], promptChar: string) => string[] =
(value: string, tokens: MaskToken[], promptChar: string): string[] => {
    return tokens.map((token: MaskToken, index: number) => {
        return token.type === 'literal' ? (token.value as string) : (value[index as number] === undefined ? promptChar : value[index as number]);
    });
};

export const buildEmptyTemplate: (tokens: MaskToken[], promptChar: string) => string =
(tokens: MaskToken[], promptChar: string): string => {
    return tokens.map((token: MaskToken) => token.type === 'literal' ? token.value : promptChar).join('');
};

export const stripToRaw: (value: string, tokens: MaskToken[], promptChar: string) => string =
(value: string, tokens: MaskToken[], promptChar: string): string => {
    let raw: string = '';
    tokens.forEach((token: MaskToken, index: number) => {
        const character: string | undefined = value[index as number];
        if (token.type === 'slot' && character !== undefined && character !== promptChar) { raw += character; }
    });
    return raw;
};

export const completed: (value: string, tokens: MaskToken[], promptChar: string) => boolean =
(value: string, tokens: MaskToken[], promptChar: string): boolean => {
    return tokens.every((token: MaskToken, index: number) => {
        return token.type !== 'slot' || !token.required || (value[index as number] !== undefined && value[index as number] !== promptChar);
    });
};

export const applyInput: (value: string, tokens: MaskToken[], promptChar: string, start: number, end: number,
    character: string) => MaskEditResult | null =
(value: string, tokens: MaskToken[], promptChar: string, start: number, end: number, character: string): MaskEditResult | null => {
    const slotIndex: number = nextEditablePosition(tokens, start);
    if (slotIndex >= tokens.length || !accepts(tokens[slotIndex as number], character)) { return null; }
    const chars: string[] = toChars(value, tokens, promptChar);
    clearRange(chars, tokens, promptChar, start, end);
    chars[slotIndex as number] = transformChar(tokens[slotIndex as number], character);
    return { value: chars.join(''), caret: nextEditablePosition(tokens, slotIndex + 1) };
};

export const applyPaste: (value: string, tokens: MaskToken[], promptChar: string, start: number, end: number,
    text: string) => MaskEditResult =
(value: string, tokens: MaskToken[], promptChar: string, start: number, end: number, text: string): MaskEditResult => {
    const chars: string[] = toChars(value, tokens, promptChar);
    clearRange(chars, tokens, promptChar, start, end);
    let position: number = nextEditablePosition(tokens, start);
    let caret: number = start;
    for (const character of Array.from(text)) {
        if (position >= tokens.length) { break; }
        if (accepts(tokens[position as number], character)) {
            chars[position as number] = transformChar(tokens[position as number], character);
            caret = nextEditablePosition(tokens, position + 1);
            position = caret;
        }
    }
    return { value: chars.join(''), caret };
};

export const applyDeletion: (value: string, tokens: MaskToken[], promptChar: string, start: number, end: number,
    kind: MaskDeletionKind) => MaskEditResult | null =
(value: string, tokens: MaskToken[], promptChar: string, start: number, end: number, kind: MaskDeletionKind): MaskEditResult | null => {
    const chars: string[] = toChars(value, tokens, promptChar);
    let caret: number = start;
    if (end > start) {
        clearRange(chars, tokens, promptChar, start, end);
        const firstSlot: number = nextEditablePosition(tokens, start);
        caret = firstSlot < end ? firstSlot : start;
    } else if (kind === 'backspace') {
        const slotIndex: number = prevEditablePosition(tokens, start);
        if (slotIndex < 0) { return null; }
        chars[slotIndex as number] = promptChar;
        caret = slotIndex;
    } else if (kind === 'delete') {
        const slotIndex: number = nextEditablePosition(tokens, start);
        if (slotIndex >= tokens.length) { return null; }
        chars[slotIndex as number] = promptChar;
    } else if (kind === 'wordBackspace') {
        clearRange(chars, tokens, promptChar, 0, start);
        caret = nextEditablePosition(tokens, 0);
    } else {
        clearRange(chars, tokens, promptChar, start, tokens.length);
    }
    return { value: chars.join(''), caret };
};

export const formatFromRaw: (raw: string, tokens: MaskToken[], promptChar: string) => string =
(raw: string, tokens: MaskToken[], promptChar: string): string => {
    return applyPaste(buildEmptyTemplate(tokens, promptChar), tokens, promptChar, 0, 0, raw).value;
};
