import type { FamilyRecord, PersonRecord, RelativeIntent } from '@doru/core';
import type { PersonCounts } from '@doru/ui/domain';

export type { CardAction, PersonCounts } from '@doru/ui/domain';

export type RelativeRelation = 'child' | 'spouse' | 'parent' | 'sibling';

export interface TreeCanvasApi {
  /** Creates a person (used to add the first person of an empty tree). */
  addPerson(person: PersonRecord): Promise<void>;
  /**
   * Creates a person and links them using the selected family target.
   * `refreshFailed` reports a committed write whose snapshot reload failed, so
   * the canvas can offer another reload without repeating the write.
   * `isLatestWrite` is false when a newer relative write committed while this
   * one's reload was still pending; only the newest write may publish the
   * stale-view notice or the reveal.
   */
  addRelative(
    intent: RelativeIntent,
    person: PersonRecord,
  ): Promise<{ refreshFailed: boolean; isLatestWrite: boolean }>;
  /**
   * Reloads the tree snapshot (used to recover a stale view after a save).
   * Resolves `true` when the snapshot was published, `false` when the reload
   * was discarded as obsolete.
   */
  refreshTree(): Promise<boolean>;
  /** Badge counts (notes, sources, media) for the given persons. */
  getPersonCounts(personIds: string[]): Promise<Record<string, PersonCounts>>;
  /** Opens the full person editor (a PersonTab). */
  openEditor(personId: string): void;
  /** Opens the family editor (a FamilyTab). */
  openFamily(familyId: string): void;
}

export interface TreeCanvasProps {
  persons: PersonRecord[];
  families: FamilyRecord[];
  /** Person id → primary media URL, used for the card avatar. */
  photos?: ReadonlyMap<string, string> | undefined;
  api: TreeCanvasApi;
  /** Focused person owned by the window-level navigation history. */
  focusPersonId: string | null;
  /** Reports a new focus (double-click on a card) to the owner. */
  onFocusPerson(personId: string): void;
}
