import { memo, useCallback, useMemo, useState, type FC, type HTMLAttributes, type ReactNode } from 'react';
import type { ColorPickerApi, ResolvedPresetGroup } from '../internal-types';
import type { ColorPickerSwatchKind } from '../types';
import { useColorPickerApi, useIsUnstyled } from '../context/color-picker-context';
import { useColorPickerLocale } from '../hooks/use-color-picker-locale';
import { composeClass, mergePropsWithClass } from '../utils/merge-props';
import { COLORPICKER_CLASSES } from '../constants';
import { toRows } from '../utils/palette';
import { sameHex } from '../color-core';
import { getSwatchGroupLabelProps, getSwatchRowProps } from '../getters/component-props';

/**
 * `ColorPickerSwatchGroup` is a semantic layout container for preset or recently selected color swatches in `ColorPicker`.
 * Provides consistent styling and structure for rendering labeled groups of selectable colors.
 *
 * ```tsx
 * import { ColorPicker, ColorPickerPanel, ColorPickerPaletteView, ColorPickerNoColorButton, ColorPickerSwatchGroup, ColorPickerFooterControls, ColorPickerModeSwitcher, ColorPickerFooter, ColorPickerApplyButton, ColorPickerCancelButton } from '@syncfusion/react-inputs';
 *
 * export default function App() {
 *     return (
 *         <ColorPicker>
 *             <ColorPickerPanel>
 *                 <ColorPickerPaletteView>
 *                     <ColorPickerNoColorButton />
 *                     <ColorPickerSwatchGroup kind="recent" />
 *                     <ColorPickerSwatchGroup kind="preset" />
 *                     <ColorPickerFooterControls>
 *                         <ColorPickerModeSwitcher />
 *                         <ColorPickerFooter>
 *                             <ColorPickerCancelButton />
 *                             <ColorPickerApplyButton />
 *                         </ColorPickerFooter>
 *                     </ColorPickerFooterControls>
 *                 </ColorPickerPaletteView>
 *             </ColorPickerPanel>
 *         </ColorPicker>
 *     );
 * }
 * ```
 */
export interface ColorPickerSwatchGroupProps {
    /**
     * Specifies which colors the group renders.
     *
     * @default 'preset'
     */
    kind?: ColorPickerSwatchKind;

    /**
     * Specifies additional class names merged onto the component.
     *
     * @default -
     */
    className?: string;
}

type IColorPickerSwatchGroupProps = ColorPickerSwatchGroupProps & HTMLAttributes<HTMLDivElement>;

interface SwatchGridProps {
    kind: ColorPickerSwatchKind;
    label: string;
    showLabel: boolean;
    colors: string[];
    columns: number;
    className: string;
    rest: object;
    unstyled: boolean;
    api: ColorPickerApi;
}

interface SwatchGridItem {
    key: string;
    props: HTMLAttributes<HTMLSpanElement>;
    onFocus: () => void;
    className?: string;
}

const SwatchGrid: FC<SwatchGridProps> = memo((props: SwatchGridProps): ReactNode => {
    const { kind, label, showLabel, colors, columns, className, rest, unstyled, api } = props;
    const rows: string[][] = useMemo((): string[][] => toRows(colors, columns), [colors, columns]);
    const draft: string = api.draft;
    const selectedIndex: number = useMemo(
        (): number => colors.findIndex((color: string): boolean => (color === '' ? api.noColor : !api.noColor && sameHex(color, draft))),
        [api.noColor, colors, draft]
    );
    const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
    const handleSwatchFocus: (index: number) => void = useCallback(
        (index: number): void => setFocusedIndex(index),
        []
    );
    const tabbableIndex: number = focusedIndex !== null && focusedIndex < colors.length
        ? focusedIndex
        : (selectedIndex >= 0 ? selectedIndex : 0);
    const swatchRows: SwatchGridItem[][] = useMemo(
        (): SwatchGridItem[][] => rows.map((row: string[], rowIndex: number): SwatchGridItem[] => (
            row.map((color: string, columnIndex: number): SwatchGridItem => {
                const index: number = rowIndex * columns + columnIndex;
                const selected: boolean = color === '' ? api.noColor : sameHex(color, draft);
                const tileClass: string = unstyled ? '' : [
                    COLORPICKER_CLASSES.TILE,
                    COLORPICKER_CLASSES.CURSOR_POINTER,
                    color === '' ? COLORPICKER_CLASSES.NO_COLOR_TILE : '',
                    selected ? COLORPICKER_CLASSES.SELECTED : ''
                ].filter(Boolean).join(' ');
                return {
                    key: `${color}-${index}`,
                    props: api.getSwatchProps(kind, color, index === tabbableIndex),
                    onFocus: (): void => handleSwatchFocus(index),
                    className: tileClass || undefined
                };
            })
        )),
        [api.getSwatchProps, api.noColor, columns, draft, handleSwatchFocus, kind, rows, tabbableIndex, unstyled]
    );
    const gridProps: Record<string, unknown> = useMemo((): Record<string, unknown> => {
        return mergePropsWithClass(api.getSwatchGroupProps(kind, label) as object, rest, className);
    }, [api, kind, label, rest, className]);
    const swatchRowClassName: string | undefined = useMemo((): string | undefined => (
        unstyled ? undefined : `${COLORPICKER_CLASSES.SWATCH_ROW} ${COLORPICKER_CLASSES.DISPLAY_FLEX}`
    ), [unstyled]);

    return (
        <div {...gridProps}>
            {showLabel ? <div {...getSwatchGroupLabelProps()}
                className={unstyled ? undefined : COLORPICKER_CLASSES.SWATCH_GROUP_LABEL}>{label}</div> : null}
            {swatchRows.map((row: SwatchGridItem[], rowIndex: number): ReactNode => (
                <div key={rowIndex} {...getSwatchRowProps()} className={swatchRowClassName}>
                    {row.map((swatch: SwatchGridItem): ReactNode => (
                        <span key={swatch.key} {...swatch.props} onFocus={swatch.onFocus} className={swatch.className} />
                    ))}
                </div>
            ))}
        </div>
    );
});

SwatchGrid.displayName = 'SwatchGrid';

export const ColorPickerSwatchGroup: FC<IColorPickerSwatchGroupProps> = memo((props: IColorPickerSwatchGroupProps): ReactNode => {
    const { kind = 'preset', className, ...rest } = props;
    const api: ColorPickerApi = useColorPickerApi();
    const unstyled: boolean = useIsUnstyled();
    const l10n: ReturnType<typeof useColorPickerLocale> = useColorPickerLocale();

    const mergedClassName: string = useMemo((): string => {
        const groupClass: string = kind === 'recent' ? COLORPICKER_CLASSES.RECENT_GROUP : COLORPICKER_CLASSES.PRESET_GROUP;
        return composeClass(
            `${groupClass} ${COLORPICKER_CLASSES.FLEX_COLUMN}`,
            className,
            unstyled
        );
    }, [kind, className, unstyled]);

    if (kind === 'recent') {
        if (api.recent.length === 0) {
            return null;
        }
        return (
            <SwatchGrid
                kind='recent'
                label={l10n.recentColors}
                showLabel={true}
                colors={api.recent}
                columns={api.columns}
                className={mergedClassName}
                rest={rest}
                unstyled={unstyled}
                api={api}
            />
        );
    }

    return (
        <>
            {api.presetGroups.map((group: ResolvedPresetGroup, index: number): ReactNode => (
                <SwatchGrid
                    key={`${group.label}-${index}`}
                    kind='preset'
                    label={group.label || l10n.colorPalette}
                    showLabel={group.label !== ''}
                    colors={group.colors}
                    columns={group.columns}
                    className={mergedClassName}
                    rest={rest}
                    unstyled={unstyled}
                    api={api}
                />
            ))}
        </>
    );
});

ColorPickerSwatchGroup.displayName = 'ColorPickerSwatchGroup';
