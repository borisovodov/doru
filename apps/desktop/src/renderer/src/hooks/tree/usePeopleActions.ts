import { useCallback, useRef } from 'react';
import type { NewRecord, PersonRecord, RelativeIntent } from '@doru/domain';
import type { RefreshTree } from './types';

export function usePeopleActions(projectPath: string | null | undefined, refreshTree: RefreshTree) {
  // Counts relative writes in commit order. A reload can outlive a later
  // write, so the promise resolution order cannot tell which save is newest.
  const writeSequenceRef = useRef(0);
  /**
   * Creates a person and links them using the selected family target. The
   * canvas picks the union or parent family before opening the draft; one
   * undo removes the person and the link.
   */
  const addRelative = useCallback(
    async (
      intent: RelativeIntent,
      person: NewRecord<PersonRecord>,
    ): Promise<{ refreshFailed: boolean; isLatestWrite: boolean }> => {
      if (!projectPath) {
        return { refreshFailed: false, isLatestWrite: true };
      }
      await window.doru.addRelative(projectPath, intent, person);
      // The write already committed; a failed or discarded snapshot reload must
      // not make the draft look like a failed save (a retry would duplicate the
      // person). Retry the reload once so the new relative can still appear,
      // without ever repeating the mutation itself. A double failure is
      // reported to the canvas so it can offer the reload again.
      //
      // Capture the commit position now: the reload may still be pending when
      // a newer write commits, and only the newest write may publish the
      // stale-view notice or the reveal.
      writeSequenceRef.current += 1;
      const writeSequence = writeSequenceRef.current;
      let published = false;
      try {
        published = await refreshTree();
      } catch {
        // Retry below.
      }
      if (!published) {
        try {
          published = await refreshTree();
        } catch {
          // Report the stale view below.
        }
      }
      return {
        refreshFailed: !published,
        isLatestWrite: writeSequence === writeSequenceRef.current,
      };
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
    async (person: NewRecord<PersonRecord>) => {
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
