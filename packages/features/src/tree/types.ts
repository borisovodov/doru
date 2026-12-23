import type { FactRecord, FamilyRecord, NewRecord, PersonCounts, PersonRecord, RelativeIntent } from '@doru/domain';

export type { PersonCounts } from '@doru/domain';

export interface TreeCanvasApi {
  /** Creates a person (used to add the first person of an empty tree). */
  addPerson(person: NewRecord<PersonRecord>): Promise<void>;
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
    person: NewRecord<PersonRecord>,
  ): Promise<{ refreshFailed: boolean; isLatestWrite: boolean }>;
  /**
   * Links an existing person using the selected family target. The refresh
   * contract matches addRelative: the write may have committed even when the
   * snapshot reload fails.
   */
  linkRelative(intent: RelativeIntent, relativeId: string): Promise<{ refreshFailed: boolean; isLatestWrite: boolean }>;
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
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  /** Family facts used to derive the union order; optional for embeds/tests. */
  facts?: readonly FactRecord[] | undefined;
  /** Person id → primary media URL, used for the card avatar. */
  photos?: ReadonlyMap<string, string> | undefined;
  api: TreeCanvasApi;
  /** Whether the initial snapshot is loaded; delays initial camera placement until it is. */
  ready?: boolean | undefined;
  /** Whether the initial snapshot for the project could not be loaded. */
  loadFailed?: boolean | undefined;
  /** Focused person owned by the window-level navigation history. */
  focusPersonId: string | null;
  /** Reports a new focus (double-click on a card) to the owner. */
  onFocusPerson(personId: string): void;
}
