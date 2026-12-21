import type { JSX, RefObject } from 'react';
import { Provider } from '@syncfusion/react-base';
import type { PeriodSelectorProps } from '../base/interfaces';
import { PeriodSelectorRenderer } from '../renderer/PeriodSelectorRenderer';
import type { PeriodSelectorState } from '../hooks/usePeriodSelector';

interface PeriodSelectorLayoutProps {
    props: PeriodSelectorProps;
    state: PeriodSelectorState;
    rootRef: RefObject<HTMLDivElement | null>;
}

/**
 * Applies provider locale and direction around the selector renderer when configured.
 *
 * @param {PeriodSelectorLayoutProps} args - Layout properties.
 * @returns {JSX.Element} The selector layout.
 */
export function PeriodSelectorLayout(args: PeriodSelectorLayoutProps): JSX.Element {
    const { props, state, rootRef } = args;
    const content: JSX.Element = <PeriodSelectorRenderer props={props} state={state} rootRef={rootRef} />;
    if (props.locale !== undefined || props.enableRtl !== undefined) {
        return <Provider locale={props.locale} dir={props.enableRtl ? 'rtl' : 'ltr'}>{content}</Provider>;
    }
    return content;
}
