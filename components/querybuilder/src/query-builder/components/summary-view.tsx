import { memo, ReactNode } from 'react';
import { TextArea, ResizeMode } from '@syncfusion/react-inputs';
import { getQueryBuilderL10n } from '../utils/localization';
import { Button } from '@syncfusion/react-buttons';
import { CSS_CLASSES } from '../constants';

/**
 * SummaryView component displays a read-only SQL preview of the current rule tree.
 *
 * @private
 */
export interface SummaryViewProps {
    /**
     * Specifies the generated SQL content to display.
     */
    content: string;

    /**
     * Specifies the callback invoked when the Edit action is triggered.
     */
    onEdit?: () => void;

    /**
     * Specifies additional CSS class for the root element.
     */
    className?: string;
}

export const SummaryView: (props: SummaryViewProps) => ReactNode = memo((props: SummaryViewProps): ReactNode => {
    const { content, onEdit, className } = props;
    const l10n: ReturnType<typeof getQueryBuilderL10n> = getQueryBuilderL10n();

    return (
        <div className={[CSS_CLASSES.SUMMARY_VIEW, className].filter(Boolean).join(' ')}>
            <TextArea
                value={content}
                readOnly
                aria-label={l10n.getConstant('summaryView')}
                className={CSS_CLASSES.SUMMARY_CONTENT}
                resizeMode={ResizeMode.None}
            />
            {onEdit && (
                <Button
                    className={CSS_CLASSES.SUMMARY_EDIT_BTN}
                    onClick={onEdit}
                    aria-label={l10n.getConstant('editRule')}
                    title={l10n.getConstant('editRule')}
                >
                    {l10n.getConstant('editRule')}
                </Button>
            )}
        </div>
    );
});
