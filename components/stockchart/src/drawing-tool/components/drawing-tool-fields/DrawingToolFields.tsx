import type { ChangeEvent, JSX } from 'react';
import type { DrawingType } from '../../base/enum';
import { isRecord } from '../../common/model';
import { EMOJI_GLYPHS, ICON_GLYPHS, STICKER_GLYPHS } from '../../tools/bars';
import { toHex } from '../drawing-tool-context-toolbar/DrawingToolContextToolbar';

/** Choices of enumerated members, by member name. */
const OPTIONS: Map<string, string[]> = new Map<string, string[]>([
    ['textAlign', ['Start', 'Center', 'End']], ['align', ['Start', 'Center', 'End']], ['textPosition', ['Above', 'On', 'Below']],
    ['labelSide', ['Left', 'Right']], ['direction', ['Left', 'Right']], ['placement', ['Left', 'Right']],
    ['dash', ['Solid', 'Dashed', 'Dotted']], ['kind', ['Number', 'Currency', 'Percentage', 'Custom']],
    ['connector', ['Straight', 'Elbow', 'Curved', 'Arrow']], ['sizing', ['Auto', 'Fixed']],
    ['source', ['Close', 'Open', 'High', 'Low', 'HL2']],
    ['degree', ['Primary', 'Intermediate', 'Minor', 'Minute']], ['mode', ['HighLow', 'OpenClose', 'Line']],
    ['textOrientation', ['Horizontal', 'Vertical']], ['dateFormat', ['Date', 'DateTime', 'Time']],
    ['anchor', ['TopLeft', 'Center', 'BottomLeft']]
]);

/** Choices that depend on the drawing type. */
const TYPE_OPTIONS: Map<string, string[]> = new Map<string, string[]>([
    ['Rectangle.textPosition', ['Inside', 'Above', 'Below']], ['LongPosition.sizing', ['Quantity', 'Risk']],
    ['ShortPosition.sizing', ['Quantity', 'Risk']], ['Icon.glyph', ICON_GLYPHS], ['Sticker.glyph', STICKER_GLYPHS],
    ['Emoji.glyph', EMOJI_GLYPHS]
]);

/**
 * Human readable label of a member name (`showPriceChange` → `Show price change`).
 *
 * @param {string} key - Member name.
 * @returns {string} The label.
 */
export function humanize(key: string): string {
    const words: string = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Choices of a member.
 *
 * @param {DrawingType} type - Drawing type.
 * @param {string} key - Member name.
 * @returns {string[] | undefined} The choices.
 */
export function optionsFor(type: DrawingType, key: string): string[] | undefined {
    return TYPE_OPTIONS.get(type + '.' + key) ?? OPTIONS.get(key);
}

/** Properties of a field editor. */
export interface FieldProps {
    type: DrawingType;
    id: string;
    name: string;
    path: string[];
    value: unknown;
    onChange: (path: string[], value: unknown) => void;
}

/**
 * Editor of a primitive value.
 *
 * @param {FieldProps} props - Properties.
 * @returns {JSX.Element | null} The editor.
 */
function ValueField(props: FieldProps): JSX.Element | null {
    const id: string = props.id + '_' + props.path.join('_');
    const label: string = humanize(props.name);
    const value: unknown = props.value;
    const options: string[] | undefined = optionsFor(props.type, props.name);
    let control: JSX.Element | null = null;
    if (typeof value === 'boolean') {
        control = <input id={id} type="checkbox" checked={value}
            onChange={(e: ChangeEvent<HTMLInputElement>): void => props.onChange(props.path, e.target.checked)} />;
    } else if (typeof value === 'number') {
        control = <input id={id} type="number" value={String(value)} step="any"
            onChange={(e: ChangeEvent<HTMLInputElement>): void => {
                const next: number = parseFloat(e.target.value);
                if (isFinite(next)) { props.onChange(props.path, next); }
            }} />;
    } else if (typeof value === 'string' && options) {
        control = (
            <select id={id} value={value}
                onChange={(e: ChangeEvent<HTMLSelectElement>): void => props.onChange(props.path, e.target.value)}>
                {(options.indexOf(value) < 0 ? [value, ...options] : options).map((o: string): JSX.Element =>
                    <option key={o} value={o}>{o}</option>)}
            </select>
        );
    } else if (typeof value === 'string' && props.name === 'color') {
        control = <input id={id} type="color" value={toHex(value)}
            onChange={(e: ChangeEvent<HTMLInputElement>): void => props.onChange(props.path, e.target.value)} />;
    } else if (typeof value === 'string' && props.name === 'text') {
        control = <textarea id={id} value={value} rows={3}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>): void => props.onChange(props.path, e.target.value)} />;
    } else if (typeof value === 'string') {
        control = <input id={id} type="text" value={value}
            onChange={(e: ChangeEvent<HTMLInputElement>): void => props.onChange(props.path, e.target.value)} />;
    }
    return control ? <div className="sf-drawing-field"><label htmlFor={id}>{label}</label>{control}</div> : null;
}

/**
 * Editor of any value: objects become field sets, arrays list their items.
 *
 * @param {FieldProps} props - Properties.
 * @returns {JSX.Element | null} The editor.
 */
export function Field(props: FieldProps): JSX.Element | null {
    const value: unknown = props.value;
    if (Array.isArray(value)) {
        return (
            <fieldset className="sf-drawing-fieldset sf-drawing-list">
                <legend>{humanize(props.name)}</legend>
                {value.map((item: unknown, i: number): JSX.Element => (
                    <div className="sf-drawing-list-item" key={i}>
                        <Field {...props} name={isRecord(item) ? '#' + (i + 1) : String(i + 1)} path={[...props.path, String(i)]}
                            value={item} />
                    </div>
                ))}
            </fieldset>
        );
    }
    if (isRecord(value)) {
        return (
            <fieldset className="sf-drawing-fieldset">
                <legend>{humanize(props.name)}</legend>
                {Object.entries(value).map(([key, item]: [string, unknown]): JSX.Element =>
                    <Field key={key} {...props} name={key} path={[...props.path, key]} value={item} />)}
            </fieldset>
        );
    }
    return <ValueField {...props} />;
}
