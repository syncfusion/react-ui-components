import { FC, JSX, ReactNode, RefObject } from 'react';
import useKeyboard from '../hooks/useKeyboard';

export interface SchedulerRootProps {
    schedulerElementRef: RefObject<HTMLDivElement>;
    classNames: string;
    height: string | number;
    width: string | number;
    rest: Record<string, unknown>;
    children: ReactNode;
}

/**
 * Renders the scheduler root element and binds keyboard handling to it. It is a separate component so that
 * {@link useKeyboard} (and the clipboard hook it drives) runs below the scheduler, events and resource grouping
 * providers; called from the top of `Scheduler` those contexts would resolve to their defaults.
 *
 * @param {SchedulerRootProps} root0 - Component props.
 * @param {RefObject<HTMLDivElement>} root0.schedulerElementRef - Ref forwarding to the scheduler root element.
 * @param {string} root0.classNames - Composed CSS class string for the scheduler root.
 * @param {string | number} root0.height - CSS height of the scheduler root.
 * @param {string | number} root0.width - CSS width of the scheduler root.
 * @param {Object} root0.rest - Additional DOM attrs forwarded to the scheduler root `<div>`.
 * @param {ReactNode} root0.children - Subtree rendered inside the scheduler root.
 * @returns {JSX.Element} The scheduler root element.
 * @private
 */
export const SchedulerRoot: FC<SchedulerRootProps> = ({
    schedulerElementRef,
    classNames,
    height,
    width,
    rest,
    children
}: SchedulerRootProps): JSX.Element => {
    const keyDownHandler: ReturnType<typeof useKeyboard> = useKeyboard();
    return (
        <div
            ref={schedulerElementRef}
            className={classNames}
            style={{ height, width }}
            tabIndex={0}
            role='application'
            aria-label="Scheduler"
            onKeyDown={keyDownHandler}
            {...rest}
        >
            {children}
        </div>
    );
};
