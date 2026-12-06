import { useCallback } from 'react';
import type { PersonRecord, RelativeIntent } from '@doru/core';
import type { RefreshTree } from './types';

export function usePeopleActions(projectPath: string | null | undefined, refreshTree: RefreshTree) {
  /**
   * Creates a person and links them using the selected family target. The
   * canvas picks the union or parent family before opening the draft; one
   * undo removes the person and the link.
   */
  const addRelative = useCallback(
    async (intent: RelativeIntent, person: PersonRecord): Promise<{ refreshFailed: boolean }> => {
      if (!projectPath) {
        return { refreshFailed: false };
      }
      await window.doru.addRelative(projectPath, intent, person);
      // The write already committed; a failed or discarded snapshot reload must
      // not make the draft look like a failed save (a retry would duplicate the
      // person). Retry the reload once so the new relative can still appear,
      // without ever repeating the mutation itself. A double failure is
      // reported to the canvas so it can offer the reload again.
      try {
        if (await refreshTree()) {
          return { refreshFailed: false };
        }
      } catch {
        // Retry below.
      }
      try {
        if (await refreshTree()) {
          return { refreshFailed: false };
        }
      } catch {
        // Report the stale view below.
      }
      return { refreshFailed: true };
    },
    [projectPath, refreshTree],
  );

  const personCounts = useCallback(
    (personIds: string[]) => {
      if (!projectPath || personIds.length === 0) {
        return Promise.resolve({} as Record<string, { notes: number; sources: number; media: number }>);
      }
      return window.doru.personCounts(projectPath, personIds);
    },
    [projectPath],
  );

  /**
   * Deletes the person record together with their family links (a single
   * compound op, so one undo restores everything).
   */
  const deletePerson = useCallback(
    async (person: PersonRecord) => {
      if (!projectPath) {
        return;
      }
      await window.doru.deletePerson(projectPath, person);
      await refreshTree();
    },
    [projectPath, refreshTree],
  );
  return { addRelative, personCounts, deletePerson };
}
