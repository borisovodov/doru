import type { RefObject } from 'react';
import { Pencil, UserRoundPlus } from 'lucide-react';
import { IconButton, MenuButton } from '@doru/ui';
import { nls } from '../nls';
import treeMenuStyles from './treeMenus.module.css';

export interface UnionToolbarProps {
  canAdd: boolean;
  menuOpen: boolean;
  menuTriggerId: string;
  menuTriggerRef: RefObject<HTMLButtonElement | null>;
  onToggleMenu(): void;
  onEdit(): void;
}

/** The union actions: add to the family menu, and open the family editor. */
export function UnionToolbar({
  canAdd,
  menuOpen,
  menuTriggerId,
  menuTriggerRef,
  onToggleMenu,
  onEdit,
}: UnionToolbarProps) {
  return (
    <div className={`union-toolbar ${treeMenuStyles['counterShift']}`}>
      {canAdd ? (
        <MenuButton
          ref={menuTriggerRef}
          id={menuTriggerId}
          label={nls.t('tree.canvas.addToFamily')}
          icon={<UserRoundPlus size={14} aria-hidden="true" />}
          open={menuOpen}
          onClick={onToggleMenu}
        />
      ) : null}
      <IconButton
        size="sm"
        label={nls.t('tree.canvas.editFamily')}
        icon={<Pencil size={14} aria-hidden="true" />}
        onClick={onEdit}
      />
    </div>
  );
}
