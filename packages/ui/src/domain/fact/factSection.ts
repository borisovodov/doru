import type { FactRecord } from '@doru/domain';

/** The owner of the facts edited in a fact section: a person or a family. */
type FactOwner = { personId: string; familyId?: undefined } | { familyId: string; personId?: undefined };

/** Attachment counts shown as compact badges on a fact row. */
export interface FactAttachmentCounts {
  notes: number;
  sources: number;
  media: number;
  contacts: number;
  tasks: number;
}

/**
 * The operations a fact section needs. The card edits facts through the quick
 * form; the full editor lives in the fact tab.
 */
export interface FactSectionProps {
  owner: FactOwner;
  /** The facts of this kind only; the owner editor splits the full list. */
  facts: FactRecord[];
  refresh: () => Promise<FactRecord[]>;
  onAddFact: (fact: FactRecord) => Promise<void>;
  onUpdateFact: (before: FactRecord, after: FactRecord) => Promise<void>;
  onDeleteFact: (fact: FactRecord) => Promise<void>;
  onOpenFact?: ((factId: string) => void) | undefined;
  countsFor?: ((factId: string) => FactAttachmentCounts | undefined) | undefined;
}

export function ownerKindOf(owner: FactOwner): 'person' | 'family' {
  return owner.personId !== undefined ? 'person' : 'family';
}
