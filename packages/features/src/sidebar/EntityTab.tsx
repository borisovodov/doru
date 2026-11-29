import type { FocusEventHandler, ReactNode } from 'react';
import { EditorPage } from '@doru/ui';

/** The page shell shared by every entity editor tab. */
export function EntityTab({
  label,
  children,
  onBlur,
}: {
  label?: string | undefined;
  children: ReactNode;
  onBlur?: FocusEventHandler<HTMLElement> | undefined;
}) {
  return (
    <EditorPage {...(label === undefined ? {} : { label })} onBlur={onBlur}>
      {children}
    </EditorPage>
  );
}
