import type { FamilyChildLink, FamilyPartnerLink, FamilyRecord, NewRecord } from '@doru/domain';
import { normalizeRelation } from '@doru/domain';

/** An editable partner slot of a family. */
export interface PartnerLinkDraft {
  id: string;
  personId: string;
}

/** An editable child slot of a family. */
export interface ChildLinkDraft {
  id: string;
  childId: string;
  parent1Relation: string;
  parent2Relation: string;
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
    parent1Relation: 'birth',
    parent2Relation: 'birth',
  };
}

export function emptyFamilyDraft(): FamilyDraft {
  return {
    id: crypto.randomUUID(),
    partnerLinks: [],
    childLinks: [],
  };
}

export function familyToDraft(family: NewRecord<FamilyRecord>): FamilyDraft {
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
      parent1Relation: link.parent1Relation ?? '',
      parent2Relation: link.parent2Relation ?? '',
    })),
  };
}

/** Builds the family record for a save; empty slots (no person) are dropped. */
export function familyDraftToRecord(draft: FamilyDraft): NewRecord<FamilyRecord> {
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
      parent1Relation: normalizeRelation(link.parent1Relation, 'parent1Relation'),
      parent2Relation: normalizeRelation(link.parent2Relation, 'parent2Relation'),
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
      link.parent1Relation === entry.parent1Relation &&
      link.parent2Relation === entry.parent2Relation
    );
  });
}

/** True when the draft still equals the stored family (no external rewrite). */
export function familyDraftMatches(draft: FamilyDraft, family: NewRecord<FamilyRecord>): boolean {
  const other = familyToDraft(family);
  return (
    draft.id === other.id &&
    samePartnerLinks(draft.partnerLinks, other.partnerLinks) &&
    sameChildLinks(draft.childLinks, other.childLinks)
  );
}

/**
 * Rekeys draft child relations when the family's partner list changes so each
 * relation stays with its parent. A surviving partner keeps the relation from
 * their old slot; a newly added partner inherits a previously unassigned slot's
 * relation; a slot left without a parent clears its relation (empty string maps
 * to undefined on save).
 */
export function remapChildLinksForPartnerChange(
  childLinks: readonly ChildLinkDraft[],
  fromPartnerIds: readonly string[],
  toPartnerIds: readonly string[],
): ChildLinkDraft[] {
  const from = [fromPartnerIds[0], fromPartnerIds[1]] as const;
  const to = [toPartnerIds[0], toPartnerIds[1]] as const;
  const slots = [0, 1] as const;
  return childLinks.map((link) => {
    const relations = [link.parent1Relation, link.parent2Relation] as const;
    const next: [string, string] = ['', ''];
    const consumedOldSlots = new Set<number>();
    for (const slot of slots) {
      const personId = to[slot];
      if (personId === undefined) {
        continue;
      }
      const oldSlot = from[0] === personId ? 0 : from[1] === personId ? 1 : -1;
      if (oldSlot !== -1) {
        next[slot] = relations[oldSlot];
        consumedOldSlots.add(oldSlot);
      }
    }
    for (const slot of slots) {
      const personId = to[slot];
      const isSurvivor = personId !== undefined && (from[0] === personId || from[1] === personId);
      if (isSurvivor) {
        continue;
      }
      if (personId !== undefined) {
        const candidates = slots.filter((oldSlot) => from[oldSlot] === undefined && !consumedOldSlots.has(oldSlot));
        const chosen = candidates.includes(slot) ? slot : candidates[0];
        if (chosen !== undefined) {
          next[slot] = relations[chosen];
          consumedOldSlots.add(chosen);
        }
        continue;
      }
      if (from[slot] === undefined && !consumedOldSlots.has(slot)) {
        next[slot] = relations[slot];
        consumedOldSlots.add(slot);
      }
    }
    return { ...link, parent1Relation: next[0], parent2Relation: next[1] };
  });
}
