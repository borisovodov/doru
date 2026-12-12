import type { FamilyChildLink, FamilyPartnerLink, FamilyRecord } from '@doru/domain';

/** An editable partner slot of a family. */
export interface PartnerLinkDraft {
  id: string;
  personId: string;
}

/** An editable child slot of a family. */
export interface ChildLinkDraft {
  id: string;
  childId: string;
  fatherRelation: string;
  motherRelation: string;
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
  };
}

export function emptyChildLinkDraft(childId = ''): ChildLinkDraft {
  return {
    id: crypto.randomUUID(),
    childId,
    fatherRelation: 'birth',
    motherRelation: 'birth',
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
    })),
    childLinks: childLinks.map((link) => ({
      id: link.id,
      childId: link.childId,
      fatherRelation: link.fatherRelation ?? '',
      motherRelation: link.motherRelation ?? '',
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
    }));
  const childLinks: FamilyChildLink[] = draft.childLinks
    .filter((link) => link.childId !== '')
    .map((link) => ({
      id: link.id,
      childId: link.childId,
      fatherRelation: link.fatherRelation.trim() || undefined,
      motherRelation: link.motherRelation.trim() || undefined,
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
    return entry !== undefined && link.personId === entry.personId;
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
      link.fatherRelation === entry.fatherRelation &&
      link.motherRelation === entry.motherRelation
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
