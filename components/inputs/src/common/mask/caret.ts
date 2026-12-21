import { MaskToken } from './types';

export const nextEditablePosition: (tokens: MaskToken[], position: number) => number = (tokens: MaskToken[], position: number): number => {
    for (let index: number = Math.max(position, 0); index < tokens.length; index++) {
        if (tokens[index as number].type === 'slot') { return index; }
    }
    return tokens.length;
};

export const prevEditablePosition: (tokens: MaskToken[], position: number) => number = (tokens: MaskToken[], position: number): number => {
    for (let index: number = Math.min(position, tokens.length) - 1; index >= 0; index--) {
        if (tokens[index as number].type === 'slot') { return index; }
    }
    return -1;
};

export const snapToNearestEditable: (tokens: MaskToken[], position: number) => number = (tokens: MaskToken[], position: number): number => {
    const clamped: number = Math.min(Math.max(position, 0), tokens.length);
    if (clamped === tokens.length || tokens[clamped as number].type === 'slot') { return clamped; }
    const next: number = nextEditablePosition(tokens, clamped);
    const previous: number = prevEditablePosition(tokens, clamped);
    if (previous < 0) { return next; }
    return (clamped - (previous + 1)) < (next - clamped) ? previous + 1 : next;
};

export const firstEmptyPosition: (tokens: MaskToken[], value: string, promptChar: string) => number =
(tokens: MaskToken[], value: string, promptChar: string): number => {
    for (let index: number = 0; index < tokens.length; index++) {
        if (tokens[index as number].type === 'slot' && value[index as number] === promptChar) { return index; }
    }
    return tokens.length;
};

export const endPosition: (tokens: MaskToken[], value: string, promptChar: string) => number =
(tokens: MaskToken[], value: string, promptChar: string): number => {
    for (let index: number = tokens.length - 1; index >= 0; index--) {
        if (tokens[index as number].type === 'slot' && value[index as number] !== promptChar) {
            return nextEditablePosition(tokens, index + 1);
        }
    }
    return nextEditablePosition(tokens, 0);
};
