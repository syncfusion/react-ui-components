export const sanitizeNavigateUrl: (raw: unknown) => string | undefined =
    (raw: unknown): string | undefined => {
        if (typeof raw !== 'string') { return undefined; }
        const trimmed: string = raw.trim();
        if (trimmed === '') { return undefined; }
        const lowered: string = trimmed.toLowerCase();
        const schemeMatch: RegExpMatchArray | null = lowered.match(/^([a-z][a-z0-9+.-]*):/);
        if (schemeMatch) {
            const scheme: string = (schemeMatch[1] as string).toLowerCase();
            if (
                scheme === 'http' ||
                scheme === 'https' ||
                scheme === 'mailto' ||
                scheme === 'tel'
            ) {
                return trimmed;
            }
            return undefined;
        }
        if (trimmed.startsWith('//')) { return trimmed; }
        if (trimmed.startsWith('/')) { return trimmed; }
        if (trimmed.startsWith('?') || trimmed.startsWith('#')) { return trimmed; }
        if (/^[a-zA-Z0-9._~-]/.test(trimmed)) { return trimmed; }
        return undefined;
    };
