import type { JSX, RefObject } from 'react';
import { Button, Color, Variant } from '@syncfusion/react-buttons';
import { DateRangePicker } from '@syncfusion/react-calendars';
import { OverflowMode, Toolbar, ToolbarItem, ToolbarSpacer } from '@syncfusion/react-navigations';
import { defaultPeriodSelectorProps } from '../base/default-properties';
import type { PeriodProps, PeriodSelectorProps } from '../base/interfaces';
import type { PeriodSelectorState } from '../hooks/usePeriodSelector';

interface PeriodSelectorRendererProps {
    props: PeriodSelectorProps;
    state: PeriodSelectorState;
    rootRef: RefObject<HTMLDivElement | null>;
}

const OVERFLOW_MODES: Map<string, OverflowMode> = new Map<string, OverflowMode>(
    Object.values(OverflowMode).map((mode: OverflowMode): [string, OverflowMode] => [String(mode), mode]));

/**
 * Renders the period buttons, optional date picker and caller-provided toolbar items.
 *
 * @param {PeriodSelectorRendererProps} args - Renderer properties.
 * @returns {JSX.Element} The selector toolbar.
 */
export function PeriodSelectorRenderer(args: PeriodSelectorRendererProps): JSX.Element {
    const { props, state, rootRef } = args;
    const overflowMode: OverflowMode = OVERFLOW_MODES.get(props.overflowMode ?? defaultPeriodSelectorProps.overflowMode) ??
        OverflowMode.Scrollable;
    const showDateRangePicker: boolean = props.showDateRangePicker ?? defaultPeriodSelectorProps.showDateRangePicker;
    const { hasBounds, disabled, currentRange } = state;
    return (
        <div ref={rootRef} id={props.id} className={`sf-period-selector${props.className ? ` ${props.className}` : ''}`}
            style={{ width: props.width ?? defaultPeriodSelectorProps.width, ...props.style }}
            dir={props.enableRtl !== undefined ? (props.enableRtl ? 'rtl' : 'ltr') : undefined} aria-disabled={disabled || undefined}>
            <Toolbar aria-label={props.ariaLabel ?? defaultPeriodSelectorProps.ariaLabel} overflowMode={overflowMode}>
                {state.periods.map((period: PeriodProps, index: number): JSX.Element => (
                    <ToolbarItem key={`${period.text}_${index}`}>
                        <Button toggleable={true} selected={index === state.selectedIndex}
                            disabled={disabled || period.disabled || !hasBounds}
                            variant={Variant.Standard} color={Color.Primary} aria-pressed={index === state.selectedIndex}
                            onClick={(): void => state.onPeriodClick(index)}>
                            {period.text}
                        </Button>
                    </ToolbarItem>
                ))}
                {(showDateRangePicker || props.children) && <ToolbarSpacer />}
                {showDateRangePicker && (
                    <ToolbarItem>
                        <DateRangePicker value={hasBounds ? [new Date(currentRange.start), new Date(currentRange.end)] : [null, null]}
                            format={props.dateFormat ?? defaultPeriodSelectorProps.dateFormat} disabled={disabled || !hasBounds}
                            minDate={hasBounds ? new Date(state.minimum) : undefined}
                            maxDate={hasBounds ? new Date(state.maximum) : undefined}
                            onChange={state.onDateRangeChange} aria-label="Custom date range" />
                    </ToolbarItem>
                )}
                {props.children}
            </Toolbar>
        </div>
    );
}
