import { FC, ReactNode, useState } from 'react';
import { Tooltip } from '@syncfusion/react-popups';
import { CSS_CLASSES } from '../common/constants';
import { HeaderTooltipTemplate, SchedulerResourceHeaderProps } from '../types/scheduler-types';
import { useResourceGroupingContext } from '../context/resource-grouping-context';

/**
 * Props for the {@link ResourceHeaderTooltip} component.
 *
 * @private
 */
export interface ResourceHeaderTooltipProps {
    /**
     * The template configured on `group.headerTooltipTemplate`.
     */
    template: HeaderTooltipTemplate;

    /**
     * The scheduler content to wrap.
     */
    children: ReactNode;
}

/**
 * Wraps the scheduler content and displays the `headerTooltipTemplate`
 * content in a tooltip that follows the cursor when the user hovers a
 * resource header.
 *
 * @private
 * @param {ResourceHeaderTooltipProps} root0 - Component props.
 * @param {HeaderTooltipTemplate} root0.template - Header tooltip template.
 * @param {ReactNode} root0.children - Tooltip children.
 * @returns {ReactElement} A Tooltip wrapping the provided children.
 */
export const ResourceHeaderTooltip: FC<ResourceHeaderTooltipProps> = ({
    template,
    children
}: ResourceHeaderTooltipProps): ReactNode => {
    const { resourceByGroupOrder } = useResourceGroupingContext();
    const [content, setContent] = useState<ReactNode>(null);

    const onFilterTarget: (target: HTMLElement) => HTMLElement | null = (target: HTMLElement): HTMLElement | null => {
        const headerCell: HTMLElement | null = target.closest('[data-resource-key]') as HTMLElement | null;
        if (!headerCell) {
            return null;
        }
        const key: string | null = headerCell.getAttribute('data-resource-key');
        if (!key) {
            return null;
        }
        const data: SchedulerResourceHeaderProps | undefined = resourceByGroupOrder.get(key);
        if (!data) {
            return null;
        }
        setContent(typeof template === 'function'
            ? (template as (props: SchedulerResourceHeaderProps) => ReactNode)(data)
            : template);
        return headerCell;
    };

    return (
        <Tooltip
            className={CSS_CLASSES.SCHEDULER_TOOLTIP}
            followCursor
            onFilterTarget={onFilterTarget}
            arrow={false}
            content={<>{content}</>}
            position="RightBottom"
            closeDelay={100}>
            {children}
        </Tooltip>
    );
};

export default ResourceHeaderTooltip;

