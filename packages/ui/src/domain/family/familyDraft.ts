import type { FamilyChildLink, FamilyPartnerLink, FamilyRecord } from '@doru/domain';

/** The pedigree kinds of a child link (GEDCOM PEDI). */
export const PEDIGREE_TYPES = ['birth', 'adopted', 'foster', 'sealing', 'other'] as const;

/** The status values of a child link (GEDCOM STAT). */
export const CHILD_STATUS_TYPES = ['challenged', 'disproven', 'proven'] as const;

/** An editable partner slot of a family. */
export interface PartnerLinkDraft {
  id: string;
  personId: string;
  phrase: string;
}

/** An editable child slot of a family. */
export interface ChildLinkDraft {
  id: string;
  childId: string;
  pedigree: string; // '' = unspecified
  pedigreePhrase: string;
  status: string; // '' = unspecified
  statusPhrase: string;
  fatherRelation: string;
  motherRelation: string;
  phrase: string;
}

/**
 * The editable form of a family: its partner and child slots with the
 * link details.
 */
export interface FamilyDraft {
  id: string;
  partnerLinks: PartnerLinkDraft[];
  childLinks: ChildLinkDraft[];
}

export function emptyPartnerLinkDraft(personId = ''): PartnerLinkDraft {
  return {
    id: crypto.randomUUID(),
    personId,
    phrase: '',
  };
}

export function emptyChildLinkDraft(childId = ''): ChildLinkDraft {
  return {
    id: crypto.randomUUID(),
    childId,
    pedigree: '',
    pedigreePhrase: '',
    status: '',
    statusPhrase: '',
    fatherRelation: '',
    motherRelation: '',
    phrase: '',
  };
}

export function emptyFamilyDraft(): FamilyDraft {
  return {
    id: crypto.randomUUID(),
    partnerLinks: [],
    childLinks: [],
  };
}

export function familyToDraft(family: FamilyRecord): FamilyDraft {
  // Derived slots (families stored without link rows) get deterministic
  // ids so draft comparisons against such families stay stable.
  const partnerLinks =
    family.partnerLinks ??
    family.partners.map((personId) => ({
      ...emptyPartnerLinkDraft(personId),
      id: `${family.id}#partner#${personId}`,
    }));
  const childLinks =
    family.childLinks ??
    family.children.map((childId) => ({ ...emptyChildLinkDraft(childId), id: `${family.id}#child#${childId}` }));
  return {
    id: family.id,
    partnerLinks: partnerLinks.map((link) => ({
      id: link.id,
      personId: link.personId,
      phrase: link.phrase ?? '',
    })),
    childLinks: childLinks.map((link) => ({
      id: link.id,
      childId: link.childId,
      pedigree: link.pedigree ?? '',
      pedigreePhrase: link.pedigreePhrase ?? '',
      status: link.status ?? '',
      statusPhrase: link.statusPhrase ?? '',
      fatherRelation: link.fatherRelation ?? '',
      motherRelation: link.motherRelation ?? '',
      phrase: link.phrase ?? '',
    })),
  };
}

/** Builds the family record for a save; empty slots (no person) are dropped. */
export function familyDraftToRecord(draft: FamilyDraft): FamilyRecord {
  const partnerLinks: FamilyPartnerLink[] = draft.partnerLinks
    .filter((link) => link.personId !== '')
    .map((link) => ({
      id: link.id,
      personId: link.personId,
      ...(link.phrase.trim() !== '' ? { phrase: link.phrase.trim() } : {}),
    }));
  const childLinks: FamilyChildLink[] = draft.childLinks
    .filter((link) => link.childId !== '')
    .map((link) => ({
      id: link.id,
      childId: link.childId,
      pedigree: link.pedigree.trim() || undefined,
      pedigreePhrase: link.pedigreePhrase.trim() || undefined,
      status: link.status.trim() || undefined,
      statusPhrase: link.statusPhrase.trim() || undefined,
      fatherRelation: link.fatherRelation.trim() || undefined,
      motherRelation: link.motherRelation.trim() || undefined,
      phrase: link.phrase.trim() || undefined,
    }));
  return {
    id: draft.id,
    partners: partnerLinks.map((link) => link.personId),
    children: childLinks.map((link) => link.childId),
    partnerLinks,
    childLinks,
  };
}

function samePartnerLinks(left: PartnerLinkDraft[], right: PartnerLinkDraft[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const rightById = new Map(right.map((link) => [link.id, link]));
  return left.every((link) => {
    const entry = rightById.get(link.id);
    return entry !== undefined && link.personId === entry.personId && link.phrase === entry.phrase;
  });
}

function sameChildLinks(left: ChildLinkDraft[], right: ChildLinkDraft[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const rightById = new Map(right.map((link) => [link.id, link]));
  return left.every((link) => {
    const entry = rightById.get(link.id);
    return (
      entry !== undefined &&
      link.childId === entry.childId &&
      link.pedigree === entry.pedigree &&
      link.pedigreePhrase === entry.pedigreePhrase &&
      link.status === entry.status &&
      link.statusPhrase === entry.statusPhrase &&
      link.fatherRelation === entry.fatherRelation &&
      link.motherRelation === entry.motherRelation &&
      link.phrase === entry.phrase
    );
  });
}

/** True when the draft still equals the stored family (no external rewrite). */
export function familyDraftMatches(draft: FamilyDraft, family: FamilyRecord): boolean {
  const other = familyToDraft(family);
  return (
    draft.id === other.id &&
    samePartnerLinks(draft.partnerLinks, other.partnerLinks) &&
    sameChildLinks(draft.childLinks, other.childLinks)
  );
}
