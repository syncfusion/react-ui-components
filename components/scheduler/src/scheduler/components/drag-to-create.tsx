import { FC, RefObject } from 'react';
import { useDragToCreate } from '../hooks/useDragToCreate';

/**
 * Hosts the drag-to-create gesture. It renders nothing; it must sit below the clone event provider of a Scheduler.
 *
 * @param {object} props The component props.
 * @param {RefObject<HTMLDivElement>} props.rootRef The Scheduler root that receives the press listeners.
 * @returns {null} Nothing.
 * @private
 */
export const DragToCreate: FC<{ rootRef: RefObject<HTMLDivElement> }> = ({ rootRef }: { rootRef: RefObject<HTMLDivElement> }): null => {
    useDragToCreate(rootRef);
    return null;
};

export default DragToCreate;
