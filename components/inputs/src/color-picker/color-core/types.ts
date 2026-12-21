export interface Rgba {
    r: number;
    g: number;
    b: number;
    a: number;
}

export interface Hsva {
    h: number;
    s: number;
    v: number;
    a: number;
}

/**
 * Specifies the color channel.
 *
 * @private
 */
export type ColorChannel = 'hex' | 'red' | 'green' | 'blue' | 'hue' | 'saturation' | 'value' | 'opacity';
