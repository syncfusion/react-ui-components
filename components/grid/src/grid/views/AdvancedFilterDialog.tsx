import { JSX, useCallback, useMemo, useRef } from 'react';
import {
    QueryBuilder,
    type DragEventArgs,
    type IQueryBuilderComponent
} from '@syncfusion/react-querybuilder';
import { Button, Color, Variant } from '@syncfusion/react-buttons';
import { Dialog } from '@syncfusion/react-popups/src/dialog/index';
import { useGridComputedProvider } from '../contexts/GridProviders';
import { useAdaptiveDialog } from '../hooks/useAdaptiveDialog';
import { AdvancedFilterDialogProps } from '../types/advanced-filter.interfaces';

/** CSS class constants */
const CSS_DIALOG_BODY: string = 'sf-advanced-filter-dialog-body';
const CSS_DIALOG_FOOTER: string = 'sf-advanced-filter-dialog-footer';
const CSS_VALIDATION: string = 'sf-advanced-filter-validation';
const CSS_BUILDER_WRAPPER: string = 'sf-advanced-filter-builder';
const CSS_ADVANCED_FILTER_DRAG_HELPER: string = 'sf-advanced-filter-drag-helper';


/**
 * Advanced Filter dialog component.
 *
 * @param {AdvancedFilterDialogProps} props - Component props.
 * @returns {JSX.Element | null} The rendered dialog, or null when closed.
 * @private
 */
export const AdvancedFilterDialog: React.FC<AdvancedFilterDialogProps> = ({
    isOpen,
    draftRule,
    onRuleChange,
    fieldCatalogue,
    operatorsByType,
    onApply,
    onCancel,
    onAttachQueryBuilder,
    validationErrors,
    labels
}: AdvancedFilterDialogProps): JSX.Element | null => {
    const queryBuilderRef: React.MutableRefObject<IQueryBuilderComponent | null> = useRef<IQueryBuilderComponent | null>(null);
    const initialFocusRef: React.MutableRefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
    const { id, serviceLocator } = useGridComputedProvider() as { id?: string; serviceLocator?: { getService: <T>(name: string) => T } };
    const { dialogStyle, dialogTarget } = useAdaptiveDialog();


    const localization: { getConstant: (key: string) => string } | undefined = useMemo(() => {
        try {
            return serviceLocator?.getService<{ getConstant: (key: string) => string }>('localization');
        } catch {
            return undefined;
        }
    }, [serviceLocator]);

    const titleText: string = labels?.title ?? localization?.getConstant('advancedFilterTitle') ?? 'Advanced Filter';
    const applyText: string = labels?.apply || localization?.getConstant('applyButtonLabel') || 'Apply';
    const cancelText: string = labels?.cancel ?? localization?.getConstant('cancelButtonLabel') ?? 'Cancel';
    /**
     * Handle Query Builder ref attachment so the parent can include it in events.
     */
    const setQueryBuilderRef: React.RefCallback<IQueryBuilderComponent | null> = useCallback(
        (instance: IQueryBuilderComponent | null) => {
            queryBuilderRef.current = instance;
            onAttachQueryBuilder(instance);
        }, [onAttachQueryBuilder]);

    const OnQueryBuilderDragStart: ({ source }: DragEventArgs) => void = useCallback(({ source }: DragEventArgs) => {
        const dialogBody: HTMLElement | null = initialFocusRef.current;
        const dragHelper: HTMLElement | null = document.body.querySelector<HTMLElement>(
            `.${CSS_ADVANCED_FILTER_DRAG_HELPER}`
        );
        const dialogElement: HTMLElement | null = initialFocusRef.current?.closest('.sf-advanced-filter-dialog');
        if (!dragHelper || !dialogElement) {
            return;
        }

        const draggedElement: HTMLElement | null = dialogBody
            ? Array.from(dialogBody.querySelectorAll<HTMLElement>('.sf-qb-rule, .sf-qb-group'))
                .find((element: HTMLElement) => element.dataset.ruleId === source || element.dataset.groupId === source)
            : null;
        if (draggedElement) {
            const draggedRect: DOMRect = draggedElement.getBoundingClientRect();
            dragHelper.className = `${draggedElement.className} ${CSS_ADVANCED_FILTER_DRAG_HELPER}`;
            dragHelper.replaceChildren(...Array.from(draggedElement.childNodes, (node: Node) => node.cloneNode(true)));
            dragHelper.removeAttribute('id');
            dragHelper.querySelectorAll('[id]').forEach((element: Element) => element.removeAttribute('id'));
            dragHelper.style.boxSizing = 'border-box';
            dragHelper.style.width = `${draggedRect.width}px`;
            dragHelper.style.height = `${draggedRect.height}px`;

            if (draggedElement.classList.contains('sf-qb-rule')) {
                dragHelper.style.display = 'flex';
                dragHelper.style.flexDirection = 'row';
                dragHelper.style.alignItems = 'center';
                dragHelper.style.flexWrap = 'nowrap';
                dragHelper.style.padding = 'var(--sf-spacing-16)';
            }
            dragHelper.style.background =
                'linear-gradient(0deg, rgba(var(--sf-color-primary), 0.05), rgba(var(--sf-color-primary), 0.05)), ' +
                'rgba(var(--sf-color-surface))';
            dragHelper.style.border = 'var(--sf-spacing-1) solid rgba(var(--sf-color-outline-variant))';
        }
        const dialogRect: DOMRect = dialogElement.getBoundingClientRect();
        const dialogStyle: CSSStyleDeclaration = window.getComputedStyle(dialogElement);
        const dialogLeft: number = dialogRect.left + window.pageXOffset + (parseFloat(dialogStyle.borderLeftWidth) || 0);
        const dialogTop: number = dialogRect.top + window.pageYOffset + (parseFloat(dialogStyle.borderTopWidth) || 0);
        dialogElement.appendChild(dragHelper);
        requestAnimationFrame(() => {
            if (!dragHelper.isConnected) {
                return;
            }
            const left: number = parseFloat(dragHelper.style.left);
            const top: number = parseFloat(dragHelper.style.top);
            if (Number.isFinite(left)) {
                dragHelper.style.left = `${left - dialogLeft}px`;
            }
            if (Number.isFinite(top)) {
                dragHelper.style.top = `${top - dialogTop}px`;
            }
        });
    }, []);

    const OnDragHandleMouseOver: (event: React.MouseEvent<HTMLDivElement>) => void = useCallback(
        (event: React.MouseEvent<HTMLDivElement>) => {
            if (!(event.target instanceof Element)) {
                return;
            }
            const dragHandle: HTMLElement | null = event.target.closest('.sf-qb-drag-handle');
            if (dragHandle instanceof HTMLElement) {
                dragHandle.style.cursor = 'move';
            }
        }, []);

    if (!isOpen) {
        return null;
    }

    /**
     * Render the dialog header with close button.
     *
     * @returns {JSX.Element} The header element.
     * @private
     */
    const renderHeader: () => JSX.Element = (): JSX.Element => (
        <div className="sf-advanced-filter-header">
            <span className="sf-advanced-filter-title">{titleText}</span>
        </div>
    );

    return (
        <Dialog
            id={(id ?? '') + '_advanced_filter_dialog'}
            className="sf-advanced-filter-dialog"
            open={isOpen}
            modal={true}
            initialFocusRef={initialFocusRef}
            target={dialogTarget ?? (typeof document !== 'undefined' ? document.body : null)}
            header={renderHeader()}
            onClose={onCancel}
            style={{
                width: '820px',
                height: '480px',
                maxWidth: 'calc(100vw - 32px)',
                maxHeight: 'calc(100vh - 32px)',
                minWidth: '520px',
                minHeight: '360px',
                ...dialogStyle,
                overflow: 'hidden'
            }}
            footer={
                <div className={CSS_DIALOG_FOOTER}>
                    <Button
                        id={(id ?? '') + '_advanced_filter_cancel'}
                        variant={Variant.Standard}
                        color={Color.Secondary}
                        onClick={onCancel}
                        aria-label={cancelText}
                    >
                        {cancelText}
                    </Button>
                    <Button
                        id={(id ?? '') + '_advanced_filter_apply'}
                        variant={Variant.Standard}
                        color={Color.Primary}
                        onClick={onApply}
                        aria-label={applyText}
                    >
                        {applyText}
                    </Button>
                </div>
            }
        >
            <div ref={initialFocusRef} tabIndex={-1} className={CSS_DIALOG_BODY} onMouseOver={OnDragHandleMouseOver}>
                {validationErrors.length > 0 && (
                    <div className={CSS_VALIDATION} role="alert" aria-live="polite">
                        {labels?.validationError ?? 'Invalid filter rule:'}
                        <ul>
                            {validationErrors.map((err: string, idx: number) => (
                                <li key={`err-${idx}`}>{err}</li>
                            ))}
                        </ul>
                    </div>
                )}
                <div className={CSS_BUILDER_WRAPPER}>
                    <QueryBuilder
                        ref={setQueryBuilderRef}
                        rule={draftRule || { condition: 'and', rules: [] }}
                        onChange={onRuleChange}
                        columns={fieldCatalogue}
                        operators={operatorsByType}
                        draggable={true}
                        onDragStart={OnQueryBuilderDragStart}
                        allowValidation={true}
                        className="sf-advanced-filter-querybuilder"
                    />
                </div>
            </div>
        </Dialog>
    );
};
