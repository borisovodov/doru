import { Broom } from 'lucide-react';
import { invalidateCloseFlush } from '../../lib/datetime';
import { IconButton, type IconButtonSize } from '../icon-button/IconButton';

export interface ClearButtonProps {
  /** Accessible name, also rendered as the tooltip. */
  label: string;
  onClear: () => void;
  /** The input that keeps focus when it was the active element. */
  focusRef?: { current: HTMLElement | null } | undefined;
  size?: IconButtonSize;
  className?: string;
}

/**
 * The inline clear action shared by date fields. It keeps the field's focus
 * (preventing the blur that would commit the text being discarded) and
 * invalidates the window close flush because the draft changes outside a
 * normal field edit.
 */
export function ClearButton({ label, onClear, focusRef, size = 'md', className }: ClearButtonProps) {
  return (
    <IconButton
      className={className}
      size={size}
      label={label}
      icon={<Broom size={size === 'sm' ? 13 : 15} aria-hidden="true" />}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        invalidateCloseFlush();
        const target = focusRef?.current;
        const keepFocus = target !== null && target !== undefined && document.activeElement === target;
        onClear();
        // Do not pull focus from another field: its blur would commit a draft
        // against the value this clear is replacing.
        if (keepFocus) {
          target.focus();
        }
      }}
    />
  );
}
