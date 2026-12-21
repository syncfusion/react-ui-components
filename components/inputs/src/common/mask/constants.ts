export const MASK_CLASSES: { MASKED: string } = {
    MASKED: 'sf-masked'
};

export const DEFAULT_PROMPT_CHAR: string = '_';

export const BUILTIN_TOKENS: Record<string, { matcher: RegExp; required: boolean }> = {
    '0': { matcher: /^[0-9]$/, required: true },
    '9': { matcher: /^[0-9 ]$/, required: false },
    '#': { matcher: /^[0-9 +-]$/, required: false },
    'L': { matcher: /^[a-zA-Z]$/, required: true },
    '?': { matcher: /^[a-zA-Z]$/, required: false },
    '&': { matcher: /^[\s\S]$/, required: true },
    'C': { matcher: /^[\s\S]$/, required: false },
    'A': { matcher: /^[a-zA-Z0-9]$/, required: true },
    'a': { matcher: /^[a-zA-Z0-9 ]$/, required: false }
};

export const DIRECTIVES: string[] = ['<', '>', '|', '\\'];
