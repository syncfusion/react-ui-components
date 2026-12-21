import { createElement as createDomElement, remove as removeElement } from '@syncfusion/react-base';
import { TreeViewDragDropPosition } from '../types';
import { TREE_VIEW_CLASSES, COMMON_CLASSES } from '../../common/constants';

const ICON_CACHE: Map<Exclude<TreeViewDragDropPosition, 'none'>, SVGSVGElement> = new Map();

const HELPER_ICON_PATHS: Map<Exclude<TreeViewDragDropPosition, 'none'>, string> = new Map([
    ['before', 'M5 3H22V5H5V3ZM5 19H22V21H5V19ZM11 11H22V13H11V11ZM2 8.06751V15.9325C2 16.3564 2.49443 16.588 2.82009 16.3166L7.53907 12.3841C7.77894 12.1842 7.77894 11.8158 7.53907 11.6159L2.82009 7.6834C2.49443 7.41202 2 7.6436 2 8.06751Z'],
    ['after', 'M5 3H22V5H5V3ZM5 19H22V21H5V19ZM11 11H22V13H11V11ZM2 8.06751V15.9325C2 16.3564 2.49443 16.588 2.82009 16.3166L7.53907 12.3841C7.77894 12.1842 7.77894 11.8158 7.53907 11.6159L2.82009 7.6834C2.49443 7.41202 2 7.6436 2 8.06751Z'],
    ['child', 'M3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12ZM12 1C5.92487 1 1 5.92487 1 12C1 18.0751 5.92487 23 12 23C18.0751 23 23 18.0751 23 12C23 5.92487 18.0751 1 12 1ZM13 11V7H11V11H7V13H11V17H13V13H17V11H13Z'],
    ['invalid', 'M6.38231 4.9681C7.92199 3.73647 9.87499 3 12 3C16.9706 3 21 7.02944 21 12C21 14.125 20.2635 16.078 19.0319 17.6177L6.38231 4.9681ZM4.9681 6.38231C3.73647 7.92199 3 9.87499 3 12C3 16.9706 7.02944 21 12 21C14.125 21 16.078 20.2635 17.6177 19.0319L4.9681 6.38231ZM12 1C5.92487 1 1 5.92487 1 12C1 18.0751 5.92487 23 12 23C18.0751 23 23 18.0751 23 12C23 5.92487 18.0751 1 12 1Z']
]);

const buildHelperIconNode: (position: Exclude<TreeViewDragDropPosition, 'none'>) => SVGSVGElement =
    (position: Exclude<TreeViewDragDropPosition, 'none'>): SVGSVGElement => {
        const path: SVGPathElement = createDomElement('path', {
            attrs: {
                d: HELPER_ICON_PATHS.get(position) as string,
                'fill-rule': 'evenodd',
                'clip-rule': 'evenodd',
                fill: 'currentcolor'
            }
        }) as unknown as SVGPathElement;
        const svg: SVGSVGElement = createDomElement('svg', {
            attrs: {
                class: 'sf-icon sf-icon-size',
                viewBox: '0 0 24 24',
                focusable: 'false',
                'aria-hidden': 'true'
            }
        }) as unknown as SVGSVGElement;
        svg.appendChild(path);
        return svg;
    };

const iconForPosition: (position: TreeViewDragDropPosition) => Exclude<TreeViewDragDropPosition, 'none'> =
    (position: TreeViewDragDropPosition): Exclude<TreeViewDragDropPosition, 'none'> => {
        return position === 'none' ? 'before' : position;
    };

const renderIcon: (position: TreeViewDragDropPosition) => Node = (position: TreeViewDragDropPosition): Node => {
    const key: Exclude<TreeViewDragDropPosition, 'none'> = iconForPosition(position);
    const cached: SVGSVGElement | undefined = ICON_CACHE.get(key);
    if (cached) { return cached.cloneNode(true) as SVGSVGElement; }
    if (typeof document === 'undefined') {
        return createDomElement('span') as HTMLSpanElement;
    }
    const node: SVGSVGElement = buildHelperIconNode(key);
    ICON_CACHE.set(key, node);
    return node.cloneNode(true) as SVGSVGElement;
};

const iconClassFor: (position: TreeViewDragDropPosition) => string = (position: TreeViewDragDropPosition): string => {
    if (position === 'child') { return TREE_VIEW_CLASSES.DROP_CHILD; }
    if (position === 'invalid') { return TREE_VIEW_CLASSES.DROP_INVALID; }
    return '';
};

export const clearDragHelpers: () => void = (): void => {
    if (typeof document === 'undefined') { return; }
    const stale: NodeListOf<Element> = document.querySelectorAll(`.${TREE_VIEW_CLASSES.DRAG_HELPER}`);
    for (let i: number = 0; i < stale.length; i++) {
        const el: Element | null = stale[i as number];
        if (el) { removeElement(el as HTMLElement); }
    }
};

export const buildDragHelperElement: (
    sourceLi: HTMLElement,
    draggedCount: number,
    initialPosition: TreeViewDragDropPosition
) => HTMLElement =
    (sourceLi: HTMLElement, draggedCount: number, initialPosition: TreeViewDragDropPosition): HTMLElement => {
        clearDragHelpers();
        const wrapperClassName: string = [
            TREE_VIEW_CLASSES.DRAG_HELPER,
            COMMON_CLASSES.POS_ABSOLUTE,
            COMMON_CLASSES.CONTROL
        ].join(' ');
        const wrapper: HTMLDivElement = createDomElement('div', {
            className: wrapperClassName,
            attrs: {
                'role': 'presentation',
                'aria-hidden': 'true'
            }
        }) as HTMLDivElement;

        const inner: HTMLDivElement = createDomElement('div', {
            className: TREE_VIEW_CLASSES.DRAG_HELPER_INNER
        }) as HTMLDivElement;
        const visual: HTMLElement = sourceLi.cloneNode(true) as HTMLElement;
        visual.removeAttribute('id');
        const toggles: NodeListOf<Element> = visual.querySelectorAll(
            '.' + TREE_VIEW_CLASSES.ITEM_TOGGLE + ', .' + TREE_VIEW_CLASSES.ITEM_DEFAULT_TOGGLE
        );
        for (let i: number = 0; i < toggles.length; i++) {
            (toggles[i as number] as HTMLElement).style.display = 'none';
        }
        if (visual.firstChild) {
            inner.appendChild(visual.removeChild(visual.firstChild));
        } else {
            inner.appendChild(visual);
        }

        const iconSlot: HTMLSpanElement = createDomElement('span', {
            className: TREE_VIEW_CLASSES.DRAG_HELPER_ICON + ' ' + iconClassFor(initialPosition)
        }) as HTMLSpanElement;
        const icon: Node = renderIcon(initialPosition);
        iconSlot.appendChild(icon);

        inner.prepend(iconSlot);

        if (draggedCount > 1) {
            const count: HTMLSpanElement = createDomElement('span', {
                className: TREE_VIEW_CLASSES.DRAG_HELPER_COUNT + ' ' + COMMON_CLASSES.CONTENT_CENTER
            }) as HTMLSpanElement;
            count.setAttribute('aria-hidden', 'true');
            count.textContent = String(draggedCount);
            inner.appendChild(count);
        }

        wrapper.appendChild(inner);
        wrapper.setAttribute('data-dragging-count', String(draggedCount));
        return wrapper;
    };

export const setHelperIcon: (helper: HTMLElement, position: TreeViewDragDropPosition) => void =
    (helper: HTMLElement, position: TreeViewDragDropPosition): void => {
        if (!helper) { return; }
        const existing: Element | null = helper.querySelector('.' + TREE_VIEW_CLASSES.DRAG_HELPER_ICON);
        if (!existing) { return; }
        const fresh: Node = renderIcon(position);
        existing.className = TREE_VIEW_CLASSES.DRAG_HELPER_ICON + ' ' + iconClassFor(position);
        existing.replaceChildren(fresh);
    };

export const disposeDragHelper: (helper?: HTMLElement | null) => void =
    (helper?: HTMLElement | null): void => {
        if (helper) {
            helper.style.display = 'none';
            removeElement(helper);
        }
        clearDragHelpers();
    };
