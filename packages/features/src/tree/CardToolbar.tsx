import type { RefObject } from 'react';
import { Pencil, UserRoundPlus } from 'lucide-react';
import { IconButton, MenuButton } from '@doru/ui';
import { nls } from '../nls';
import treeMenuStyles from './treeMenus.module.css';

export interface CardToolbarProps {
  menuOpen: boolean;
  menuTriggerId: string;
  menuTriggerRef: RefObject<HTMLButtonElement | null>;
  onToggleMenu(): void;
  onEdit(): void;
}

/** The two card actions: add a relative through the menu, or edit the person. */
export function CardToolbar({ menuOpen, menuTriggerId, menuTriggerRef, onToggleMenu, onEdit }: CardToolbarProps) {
  return (
    <div className={`card-toolbar ${treeMenuStyles['counterShift']}`}>
      <MenuButton
        ref={menuTriggerRef}
        id={menuTriggerId}
        label={nls.t('tree.canvas.addRelative')}
        icon={<UserRoundPlus size={14} aria-hidden="true" />}
        open={menuOpen}
        onClick={onToggleMenu}
      />
      <IconButton
        size="sm"
        label={nls.t('tree.canvas.edit')}
        icon={<Pencil size={14} aria-hidden="true" />}
        onClick={onEdit}
      />
    </div>
  );
}
