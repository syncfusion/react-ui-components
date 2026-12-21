import type { Rgba, Hsva } from './types';
import { clamp, clampChannel, wrapHue } from './clamp';

export const parse: (input: string) => Rgba | null = (input: string): Rgba | null => {
    if (input === null || input === undefined) {
        return null;
    }
    const text: string = String(input).trim();
    if (text.length === 0) {
        return null;
    }
    return (
        parseHex(text) ||
        parseRgbCall(text) ||
        parseHsvCall(text) ||
        null
    );
};

export const parseHex: (input: string) => Rgba | null = (input: string): Rgba | null => {
    let s: string = input.trim();
    if (s.length === 0) {
        return null;
    }
    const hasHash: boolean = s.charAt(0) === '#';
    if (hasHash) {
        s = s.slice(1);
    }
    if (s.length !== 3 && s.length !== 6 && s.length !== 8) {
        return null;
    }
    if (!/^[0-9a-fA-F]+$/.test(s)) {
        return null;
    }
    if (s.length === 3) {
        const expanded: string = s.split('').map((c: string) => c + c).join('');
        s = expanded;
    }
    const r: number = parseInt(s.slice(0, 2), 16);
    const g: number = parseInt(s.slice(2, 4), 16);
    const b: number = parseInt(s.slice(4, 6), 16);
    const a: number = s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1;
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) || Number.isNaN(a)) {
        return null;
    }
    return { r, g, b, a };
};

export const normalize: (input: string) => string = (input: string): string => {
    const trimmed: string = String(input).trim();
    if (trimmed.length === 0) {
        return '';
    }
    const rgba: Rgba | null = parse(trimmed);
    if (rgba === null) {
        return '';
    }
    return rgbaToHex(rgba);
};

export const rgbaToHex: (rgba: Rgba) => string = (rgba: Rgba): string => {
    const r: number = clampChannel(rgba.r);
    const g: number = clampChannel(rgba.g);
    const b: number = clampChannel(rgba.b);
    const aByte: number = clampChannel(Math.round((rgba.a || 0) * 255));
    const hex: (n: number) => string = (n: number): string => n.toString(16).padStart(2, '0');
    return '#' + hex(r) + hex(g) + hex(b) + hex(aByte);
};

export const rgbaToHsva: (rgba: Rgba) => Hsva = (rgba: Rgba): Hsva => {
    const rNorm: number = clamp(rgba.r, 0, 255) / 255;
    const gNorm: number = clamp(rgba.g, 0, 255) / 255;
    const bNorm: number = clamp(rgba.b, 0, 255) / 255;
    const max: number = Math.max(rNorm, gNorm, bNorm);
    const min: number = Math.min(rNorm, gNorm, bNorm);
    const delta: number = max - min;
    let h: number = 0;
    if (delta !== 0) {
        if (max === rNorm) {
            h = ((gNorm - bNorm) / delta) % 6;
        } else if (max === gNorm) {
            h = (bNorm - rNorm) / delta + 2;
        } else {
            h = (rNorm - gNorm) / delta + 4;
        }
        h *= 60;
        if (h < 0) {
            h += 360;
        }
    }
    const s: number = max === 0 ? 0 : (delta / max) * 100;
    const v: number = max * 100;
    return { h: wrapHue(h), s, v, a: rgba.a };
};

export const hsvaToRgba: (hsva: Hsva) => Rgba = (hsva: Hsva): Rgba => {
    const h: number = wrapHue(hsva.h);
    const s: number = clamp(hsva.s, 0, 100) / 100;
    const v: number = clamp(hsva.v, 0, 100) / 100;
    const a: number = clamp(hsva.a, 0, 1);
    const c: number = v * s;
    const hh: number = h / 60;
    const x: number = c * (1 - Math.abs((hh % 2) - 1));
    let r1: number = 0; let g1: number = 0; let b1: number = 0;
    if (hh < 1) {
        r1 = c; g1 = x;
    } else if (hh < 2) {
        r1 = x; g1 = c;
    } else if (hh < 3) {
        g1 = c; b1 = x;
    } else if (hh < 4) {
        g1 = x; b1 = c;
    } else if (hh < 5) {
        r1 = x; b1 = c;
    } else {
        r1 = c; b1 = x;
    }
    const m: number = v - c;
    return {
        r: clampChannel(Math.round((r1 + m) * 255)),
        g: clampChannel(Math.round((g1 + m) * 255)),
        b: clampChannel(Math.round((b1 + m) * 255)),
        a: a
    };
};

export const parseRgbCall: (input: string) => Rgba | null = (input: string): Rgba | null => {
    const m: RegExpExecArray | null = /^rgba?\s*\(\s*([^)]+?)\s*\)\s*$/i.exec(input);
    if (m === null) {
        return null;
    }
    const parts: string[] = m[1].split(/[,\s/]+/).filter((s: string) => s.length > 0);
    if (parts.length < 3 || parts.length > 4) {
        return null;
    }
    const channels: number[] = [];
    for (let i: number = 0; i < 3; i++) {
        const part: string = parts.slice(i, i + 1).join('');
        if (part.endsWith('%')) {
            const v: number = Number(part.slice(0, -1));
            if (Number.isNaN(v)) {
                return null;
            }
            channels.push((v / 100) * 255);
        } else {
            const v: number = Number(part);
            if (Number.isNaN(v)) {
                return null;
            }
            channels.push(v);
        }
    }
    let alpha: number = 1;
    if (parts.length === 4) {
        const a: string = parts[3];
        if (a.endsWith('%')) {
            alpha = Number(a.slice(0, -1)) / 100;
        } else {
            alpha = Number(a);
        }
        if (Number.isNaN(alpha)) {
            return null;
        }
    }
    return {
        r: clampChannel(channels[0]),
        g: clampChannel(channels[1]),
        b: clampChannel(channels[2]),
        a: clamp(alpha, 0, 1)
    };
};

export const parseHsvCall: (input: string) => Rgba | null = (input: string): Rgba | null => {
    const m: RegExpExecArray | null = /^hsva?\s*\(\s*([^)]+?)\s*\)\s*$/i.exec(input);
    if (m === null) {
        return null;
    }
    const parts: string[] = m[1].split(/[,\s/]+/).filter((s: string) => s.length > 0);
    if (parts.length < 3 || parts.length > 4) {
        return null;
    }
    const h: number = Number(parts[0]);
    const sPct: number = parts[1].endsWith('%') ? Number(parts[1].slice(0, -1)) : Number(parts[1]);
    const vPct: number = parts[2].endsWith('%') ? Number(parts[2].slice(0, -1)) : Number(parts[2]);
    let alpha: number = 1;
    if (parts.length === 4) {
        const a: string = parts[3];
        alpha = a.endsWith('%') ? Number(a.slice(0, -1)) / 100 : Number(a);
    }
    if ([h, sPct, vPct, alpha].some((v: number) => Number.isNaN(v))) {
        return null;
    }
    return hsvaToRgba({ h, s: sPct, v: vPct, a: alpha });
};
