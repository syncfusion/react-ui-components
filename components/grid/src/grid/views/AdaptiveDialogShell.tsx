import { JSX, ReactNode, useCallback } from 'react';
import { CloseIcon } from '@syncfusion/react-icons/src/icons/close';
import { ArrowLeftIcon } from '@syncfusion/react-icons/src/icons/arrow-left';
import { Dialog } from '@syncfusion/react-popups/src/dialog/index';
import { useGridComputedProvider, useGridMutableProvider } from '../contexts/GridProviders';
import { useAdaptiveDialog } from '../hooks/useAdaptiveDialog';

const CSS_ADAPTIVE_HEADER: string = 'sf-adaptive-dialog-header';
const CSS_ADAPTIVE_HEADER_LEFT: string = 'sf-adaptive-dialog-header-left';
const CSS_ADAPTIVE_HEADER_TITLE: string = 'sf-adaptive-dialog-title';
const CSS_ADAPTIVE_HEADER_RIGHT: string = 'sf-adaptive-dialog-header-right';

export interface AdaptiveDialogShellProps {
    dialogId: string;
    title: string;
    onClose: () => void;
    onBack?: () => void;
    headerRight?: ReactNode;
    className?: string;
    children: ReactNode;
}

export const AdaptiveDialogShell: React.FC<AdaptiveDialogShellProps> = ({
    dialogId,
    title,
    onClose,
    onBack,
    headerRight,
    className,
    children
}: AdaptiveDialogShellProps): JSX.Element => {
    const { id } = useGridComputedProvider();
    const { getParentElement } = useGridMutableProvider();
    const { dialogStyle, dialogTarget } = useAdaptiveDialog();

    const handleDialogClose: () => void = useCallback((): void => {
        (onBack ?? onClose)?.();
    }, [onBack, onClose]);

    const renderAdaptiveHeader: () => JSX.Element = useCallback((): JSX.Element => (
        <div className={CSS_ADAPTIVE_HEADER}>
            <div className={CSS_ADAPTIVE_HEADER_LEFT}>
                {onBack ? (
                    <button
                        type="button"
                        className="sf-btn sf-dlg-closeicon-btn sf-adaptive-back-btn"
                        onClick={onBack}
                        aria-label="Back"
                    >
                        <ArrowLeftIcon />
                    </button>
                ) : (
                    <button
                        type="button"
                        className="sf-btn sf-dlg-closeicon-btn sf-adaptive-close-btn"
                        onClick={onClose}
                        aria-label="Close"
                    >
                        <CloseIcon />
                    </button>
                )}
                <div className={CSS_ADAPTIVE_HEADER_TITLE}>{title}</div>
            </div>
            <div className={CSS_ADAPTIVE_HEADER_RIGHT}>{headerRight}</div>
        </div>
    ), [title, onBack, onClose, headerRight]);

    return (
        <Dialog
            id={id + dialogId}
            open={true}
            modal={true}
            closeIcon={false}
            animation={{ effect: 'None', duration: 0, delay: 0 }}
            header={renderAdaptiveHeader()}
            target={dialogTarget ?? getParentElement()}
            style={dialogStyle ?? { position: 'absolute' }}
            onClose={handleDialogClose}
            className={'sf-adaptive-dialog' + (className ? ' ' + className : '')}
        >
            {children}
        </Dialog>
    );
};
