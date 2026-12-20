import type { RefObject } from 'react';
import { Focus, Pencil, UserRoundPlus } from 'lucide-react';
import { IconButton, MenuButton } from '@doru/ui';
import { nls } from '../nls';
import treeMenuStyles from './treeMenus.module.css';

export interface CardToolbarProps {
  menuOpen: boolean;
  menuTriggerId: string;
  menuTriggerRef: RefObject<HTMLButtonElement | null>;
  isFocus: boolean;
  onToggleMenu(): void;
  onFocus(): void;
  onEdit(): void;
}

/** The card actions: add a relative, focus the card in the tree, or edit the person. */
export function CardToolbar({
  menuOpen,
  menuTriggerId,
  menuTriggerRef,
  isFocus,
  onToggleMenu,
  onFocus,
  onEdit,
}: CardToolbarProps) {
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
      {!isFocus && (
        <IconButton
          size="sm"
          label={nls.t('tree.canvas.focusPerson')}
          icon={<Focus size={14} aria-hidden="true" />}
          onClick={onFocus}
        />
      )}
      <IconButton
        size="sm"
        label={nls.t('tree.canvas.edit')}
        icon={<Pencil size={14} aria-hidden="true" />}
        onClick={onEdit}
      />
    </div>
  );
}
