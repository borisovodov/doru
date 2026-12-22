import type { FactRecord, FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { compareFamilyChildren, compareFamilyPartners, compareFamilyUnions, parentFamilyRank } from '@doru/domain';

/** Fixed depth of the tree view, matching the previous canvas. */
export const FAMILY_TREE_GENERATIONS = 4;

export type FamilyTreeRole = 'focus' | 'ancestor' | 'descendant' | 'side';
export type FamilyTreeLine = 'paternal' | 'maternal' | null;
export type FamilyTreeSideKind = 'sibling' | 'spouse';
export type FamilyTreeUnionKind = 'ancestor' | 'descendant' | 'side';

export interface PersonOccurrence {
  key: string;
  personId: string;
  role: FamilyTreeRole;
  generation: number;
  side: FamilyTreeLine;
  sideOfKey?: string | undefined;
  sideKind?: FamilyTreeSideKind | undefined;
  hasHiddenRelatives?: boolean | undefined;
  parentUnionKeys: string[];
  partnerUnionKeys: string[];
}

export interface UnionOccurrence {
  key: string;
  familyId: string;
  kind: FamilyTreeUnionKind;
  partnerKeys: string[];
  childKeys: string[];
}

export interface TreeGraph {
  focusKey: string;
  persons: PersonOccurrence[];
  unions: UnionOccurrence[];
}

interface Index {
  byChild: Map<string, NewRecord<FamilyRecord>[]>;
  byPartner: Map<string, NewRecord<FamilyRecord>[]>;
}

/**
 * Builds the card/union view around `focusId`.
 *
 * The direct trunk goes four generations up and four down. For every direct
 * person, siblings and spouses are added as side cards. Side cards never
 * recurse: they only carry a hint when they have hidden relatives.
 *
 * A person is represented by one card even when they are a child in several
 * families; all parent families connect to that card through separate buses.
 */
export function buildTreeGraph(
  focusId: string,
  persons: readonly NewRecord<PersonRecord>[],
  families: readonly NewRecord<FamilyRecord>[],
  generations: number = FAMILY_TREE_GENERATIONS,
  facts: readonly FactRecord[] = [],
): TreeGraph | null {
  const personById = new Map(persons.map((person) => [person.id, person]));
  if (!personById.has(focusId)) {
    return null;
  }
  const factsByFamily = indexFamilyFacts(facts);
  const index = indexFamilies(families);
  const familyById = new Map(families.map((family) => [family.id, family]));
  const pairKeyByFamilyId = new Map<string, string>();
  for (const family of families) {
    const partnerIds = family.partners.filter((id) => personById.has(id));
    if (partnerIds.length === 2) {
      pairKeyByFamilyId.set(family.id, [...partnerIds].sort().join('\u0000'));
    }
  }
  const compareCanonicalFamily = (
    left: NewRecord<FamilyRecord>,
    right: NewRecord<FamilyRecord>,
    childId: string | undefined,
  ): number => {
    const rankDifference =
      childId === undefined ? 0 : parentFamilyRank(left, childId) - parentFamilyRank(right, childId);
    return rankDifference || compareFamilyContent(left, right, personById, factsByFamily);
  };
  const uniquePairFamilies = (
    list: readonly NewRecord<FamilyRecord>[],
    childId?: string,
  ): NewRecord<FamilyRecord>[] => {
    const canonicalByKey = new Map<string, NewRecord<FamilyRecord>>();
    for (const family of list) {
      const key = pairKeyByFamilyId.get(family.id);
      if (key === undefined) {
        continue;
      }
      const current = canonicalByKey.get(key);
      if (current === undefined || compareCanonicalFamily(family, current, childId) < 0) {
        canonicalByKey.set(key, family);
      }
    }
    const seen = new Set<string>();
    const unique: NewRecord<FamilyRecord>[] = [];
    for (const family of list) {
      const key = pairKeyByFamilyId.get(family.id);
      if (key === undefined) {
        unique.push(family);
        continue;
      }
      if (seen.has(key) || canonicalByKey.get(key) !== family) {
        continue;
      }
      seen.add(key);
      unique.push(family);
    }
    return unique;
  };
  const nodes = new Map<string, PersonOccurrence>();
  const unions = new Map<string, UnionOccurrence>();
  const deferredHiddenRelatives: Array<{ node: PersonOccurrence; relatives: string[] }> = [];
  const hiddenDescendantFamilies: Array<{
    child: PersonOccurrence;
    childId: string;
    families: NewRecord<FamilyRecord>[];
  }> = [];

  const addDirect = (
    personId: string,
    key: string,
    role: FamilyTreeRole,
    generation: number,
    side: FamilyTreeLine,
  ): PersonOccurrence => {
    const existing = nodes.get(key);
    if (existing) {
      return existing;
    }
    const node: PersonOccurrence = {
      key,
      personId,
      role,
      generation,
      side,
      parentUnionKeys: [],
      partnerUnionKeys: [],
    };
    nodes.set(key, node);
    return node;
  };

  const addSide = (
    personId: string,
    key: string,
    sideOfKey: string,
    sideKind: FamilyTreeSideKind,
    generation: number,
    side: FamilyTreeLine,
    hidden: boolean,
  ): PersonOccurrence => {
    const existing = nodes.get(key);
    if (existing) {
      return existing;
    }
    const node: PersonOccurrence = {
      key,
      personId,
      role: 'side',
      generation,
      side,
      sideOfKey,
      sideKind,
      hasHiddenRelatives: hidden,
      parentUnionKeys: [],
      partnerUnionKeys: [],
    };
    nodes.set(key, node);
    return node;
  };

  const addUnion = (union: UnionOccurrence): void => {
    if (!unions.has(union.key)) {
      unions.set(union.key, union);
    }
  };

  // One occurrence per direct anchor: a sibling shared by several of the
  // anchor's parent families is the same side card in every union.
  const addSiblingSideCards = (
    node: PersonOccurrence,
    family: NewRecord<FamilyRecord>,
    drawnParentFamilyIds: ReadonlySet<string>,
    path: Set<string>,
  ): string[] => {
    const keys: string[] = [];
    const siblingIds = orderChildren(family.children, personById).filter(
      (id) => id !== node.personId && personById.has(id) && !path.has(id),
    );
    for (const siblingId of siblingIds) {
      const siblingKey = `${node.key}/sibling:${siblingId}`;
      const hidden = hasHiddenRelativesForSibling(
        siblingId,
        drawnParentFamilyIds,
        index,
        pairKeyByFamilyId,
        familyById,
        personById,
        path,
      );
      keys.push(addSide(siblingId, siblingKey, node.key, 'sibling', node.generation, node.side, hidden).key);
    }
    return keys;
  };

  const buildAncestors = (node: PersonOccurrence, path: Set<string>): void => {
    const allParentFamilies = orderParentFamilies(index.byChild.get(node.personId) ?? [], node.personId, factsByFamily);
    const parentFamilies = uniquePairFamilies(allParentFamilies, node.personId);
    const shownParentFamilies = new Set(parentFamilies);
    const shownChildren = new Set(parentFamilies.flatMap((family) => family.children));
    const hiddenParentFamilyChildren = allParentFamilies
      .filter((family) => !shownParentFamilies.has(family))
      .flatMap((family) =>
        family.children.filter(
          (childId) =>
            childId !== node.personId && personById.has(childId) && !path.has(childId) && !shownChildren.has(childId),
        ),
      );
    if (hiddenParentFamilyChildren.length > 0) {
      deferredHiddenRelatives.push({ node, relatives: [...new Set(hiddenParentFamilyChildren)] });
    }
    if (node.generation <= -generations) {
      // The next parent row is outside the chart, so partners and siblings in
      // the boundary parent families are advertised only if they stay unseen.
      const relatives = [
        ...new Set(
          parentFamilies.flatMap((family) => [
            ...family.partners.filter((partnerId) => partnerId !== node.personId && personById.has(partnerId)),
            ...family.children.filter((siblingId) => siblingId !== node.personId && personById.has(siblingId)),
          ]),
        ),
      ];
      if (relatives.length > 0) {
        deferredHiddenRelatives.push({ node, relatives });
      }
      return;
    }
    const drawnParentFamilyIds = new Set(parentFamilies.map((family) => family.id));
    for (const family of parentFamilies) {
      const partnerIds = orderPartners(
        family.partners.filter((id) => id !== node.personId && personById.has(id)),
        personById,
      );
      const unionKey = `${node.key}/parents:${family.id}`;
      const partnerKeys: string[] = [];
      for (const partnerId of partnerIds) {
        const partnerKey = `${unionKey}/p:${partnerId}`;
        const partnerLine = lineFor(partnerId, node.side, personById);
        const partner = addDirect(partnerId, partnerKey, 'ancestor', node.generation - 1, partnerLine);
        partnerKeys.push(partner.key);
        if (!path.has(partnerId)) {
          buildAncestors(partner, new Set(path).add(partnerId));
          addAncestorSideSpouses(partner, family, path);
        }
      }

      const childKeys: string[] = [node.key, ...addSiblingSideCards(node, family, drawnParentFamilyIds, path)];
      // A parentless family with only this child has no relationship to show;
      // drawing its virtual parent bus would leave a dangling stem above the card.
      if (partnerKeys.length === 0 && childKeys.length < 2) {
        continue;
      }

      addUnion({
        key: unionKey,
        familyId: family.id,
        kind: 'ancestor',
        partnerKeys,
        childKeys,
      });
      node.parentUnionKeys.push(unionKey);
    }
  };

  const addAncestorSideSpouses = (
    node: PersonOccurrence,
    currentFamily: NewRecord<FamilyRecord>,
    path: Set<string>,
  ): void => {
    const currentPartners = new Set(currentFamily.partners);
    const shownChildrenByKey = new Map<string, Set<string>>();
    const currentKey = pairKeyByFamilyId.get(currentFamily.id);
    if (currentKey !== undefined) {
      shownChildrenByKey.set(currentKey, new Set(currentFamily.children));
    }
    // Exclude the current family and families connecting to the direct child
    // before canonical selection, so an excluded canonical record cannot
    // reorder the side unions that remain eligible.
    const eligibleFamilies = orderPartnerFamilies(index.byPartner.get(node.personId) ?? [], factsByFamily).filter(
      (family) => family.id !== currentFamily.id && !family.children.some((childId) => path.has(childId)),
    );
    const canonicalIds = new Set(uniquePairFamilies(eligibleFamilies).map((family) => family.id));
    const partnerFamilies = [
      ...eligibleFamilies.filter((family) => canonicalIds.has(family.id)),
      ...eligibleFamilies.filter((family) => !canonicalIds.has(family.id)),
    ];
    for (const family of partnerFamilies) {
      const partners = orderPartners(
        family.partners.filter((id) => id !== node.personId && personById.has(id)),
        personById,
      );
      if (partners.length === 0) {
        continue;
      }
      const partnerKey = pairKeyByFamilyId.get(family.id);
      const duplicateOfCurrent = partners.every((partnerId) => currentPartners.has(partnerId));
      const duplicateOfShown = partnerKey !== undefined && shownChildrenByKey.has(partnerKey);
      // A duplicate union record for the same pair must not add a second
      // spouse card beside a partner who is already in the shown union.
      if (duplicateOfCurrent || duplicateOfShown) {
        const represented = partnerKey === undefined ? undefined : shownChildrenByKey.get(partnerKey);
        const hiddenChildren = family.children.filter(
          (childId) => personById.has(childId) && !path.has(childId) && !(represented?.has(childId) ?? false),
        );
        if (hiddenChildren.length > 0) {
          deferredHiddenRelatives.push({ node, relatives: hiddenChildren });
        }
        continue;
      }
      if (partnerKey !== undefined) {
        shownChildrenByKey.set(partnerKey, new Set(family.children));
      }
      const unionKey = `${node.key}/side-union:${family.id}`;
      const partnerKeys = [node.key];
      for (const partnerId of partners) {
        const spouseKey = `${unionKey}/sp:${partnerId}`;
        // Children of this side union are not expanded on the canvas, so the
        // spouse card advertises any that stay unseen.
        const hiddenChildren = family.children.filter((childId) => personById.has(childId));
        const spouse = addSide(
          partnerId,
          spouseKey,
          node.key,
          'spouse',
          node.generation,
          null,
          hasHiddenRelativesForSpouse(
            partnerId,
            family.id,
            index,
            pairKeyByFamilyId,
            personById,
            new Set(family.children),
            path,
          ),
        );
        if (hiddenChildren.length > 0) {
          deferredHiddenRelatives.push({ node: spouse, relatives: hiddenChildren });
        }
        partnerKeys.push(spouseKey);
      }
      addUnion({
        key: unionKey,
        familyId: family.id,
        kind: 'side',
        partnerKeys,
        childKeys: [],
      });
      node.partnerUnionKeys.push(unionKey);
    }
  };

  const addDescendantBoundarySpouses = (node: PersonOccurrence, path: Set<string>): void => {
    const partnerFamilies = uniquePairFamilies(
      orderPartnerFamilies(index.byPartner.get(node.personId) ?? [], factsByFamily),
    );
    for (const family of partnerFamilies) {
      const partners = orderPartners(
        family.partners.filter((id) => id !== node.personId && personById.has(id)),
        personById,
      );
      if (partners.length === 0) {
        continue;
      }
      const unionKey = `${node.key}/side-union:${family.id}`;
      const partnerKeys = [node.key];
      // The next child row is outside the chart, so the spouse card advertises
      // any children that stay unseen.
      const hiddenChildren = family.children.filter((childId) => personById.has(childId));
      for (const partnerId of partners) {
        const spouseKey = `${node.key}/spouse:${family.id}/${partnerId}`;
        const spouse = addSide(
          partnerId,
          spouseKey,
          node.key,
          'spouse',
          node.generation,
          null,
          hasHiddenRelativesForSpouse(
            partnerId,
            family.id,
            index,
            pairKeyByFamilyId,
            personById,
            new Set(family.children),
            path,
          ),
        );
        if (hiddenChildren.length > 0) {
          deferredHiddenRelatives.push({ node: spouse, relatives: hiddenChildren });
        }
        partnerKeys.push(spouseKey);
      }
      addUnion({
        key: unionKey,
        familyId: family.id,
        kind: 'side',
        partnerKeys,
        childKeys: [],
      });
      node.partnerUnionKeys.push(unionKey);
    }
  };

  const buildDescendants = (node: PersonOccurrence, path: Set<string>): void => {
    if (node.generation >= generations) {
      addDescendantBoundarySpouses(node, path);
      const hiddenChildren = (index.byPartner.get(node.personId) ?? []).flatMap((family) =>
        family.children.filter((childId) => personById.has(childId) && !path.has(childId)),
      );
      if (hiddenChildren.length > 0) {
        deferredHiddenRelatives.push({ node, relatives: [...new Set(hiddenChildren)] });
      }
      // Siblings from the boundary person's other parent families are added by
      // the parent's child loop, once every shown parent union is known.
      return;
    }
    const allPartnerFamilies = orderPartnerFamilies(index.byPartner.get(node.personId) ?? [], factsByFamily);
    const partnerFamilies = uniquePairFamilies(allPartnerFamilies);
    const shownPartnerFamilies = new Set(partnerFamilies);
    const shownChildren = new Set(partnerFamilies.flatMap((family) => family.children));
    const hiddenPartnerFamilyChildren = allPartnerFamilies
      .filter((family) => !shownPartnerFamilies.has(family))
      .flatMap((family) =>
        family.children.filter(
          (childId) => personById.has(childId) && !path.has(childId) && !shownChildren.has(childId),
        ),
      );
    if (hiddenPartnerFamilyChildren.length > 0) {
      deferredHiddenRelatives.push({ node, relatives: [...new Set(hiddenPartnerFamilyChildren)] });
    }
    // One card per child even when the child belongs to several unions of this
    // person; every one of those unions connects to the same card.
    const childOccurrences = new Map<string, PersonOccurrence>();
    const shownParentFamilies = new Map<string, Set<string>>();
    for (const family of partnerFamilies) {
      const unionKey = `${node.key}/union:${family.id}`;
      const partnerKeys = [node.key];
      const partners = orderPartners(
        family.partners.filter((id) => id !== node.personId && personById.has(id)),
        personById,
      );
      for (const partnerId of partners) {
        const spouseKey = `${node.key}/spouse:${family.id}/${partnerId}`;
        addSide(
          partnerId,
          spouseKey,
          node.key,
          'spouse',
          node.generation,
          null,
          hasHiddenRelativesForSpouse(partnerId, family.id, index, pairKeyByFamilyId, personById, shownChildren, path),
        );
        partnerKeys.push(spouseKey);
      }

      const childKeys: string[] = [];
      for (const childId of orderChildren(family.children, personById)) {
        if (!personById.has(childId) || path.has(childId)) {
          continue;
        }
        let child = childOccurrences.get(childId);
        if (child === undefined) {
          const childKey = `${node.key}/child:${childId}`;
          child = addDirect(childId, childKey, 'descendant', node.generation + 1, null);
          childOccurrences.set(childId, child);
          buildDescendants(child, new Set(path).add(childId));
        }
        childKeys.push(child.key);
        if (!child.parentUnionKeys.includes(unionKey)) {
          child.parentUnionKeys.push(unionKey);
        }
        const shown = shownParentFamilies.get(childId) ?? new Set<string>();
        shown.add(family.id);
        shownParentFamilies.set(childId, shown);
      }

      addUnion({
        key: unionKey,
        familyId: family.id,
        kind: 'descendant',
        partnerKeys,
        childKeys,
      });
      node.partnerUnionKeys.push(unionKey);
    }
    for (const [childId, child] of childOccurrences) {
      const shown = shownParentFamilies.get(childId) ?? new Set<string>();
      const shownKeys = new Set<string>();
      for (const familyId of shown) {
        const key = pairKeyByFamilyId.get(familyId);
        if (key !== undefined) {
          shownKeys.add(key);
        }
      }
      const representedParentFamily = (family: NewRecord<FamilyRecord>): boolean => {
        if (shown.has(family.id)) {
          return true;
        }
        const key = pairKeyByFamilyId.get(family.id);
        return key !== undefined && shownKeys.has(key);
      };
      const childParentFamilies = orderParentFamilies(index.byChild.get(childId) ?? [], childId, factsByFamily);
      const nonRepresentedParentFamilies = childParentFamilies.filter((entry) => !representedParentFamily(entry));
      const drawnChildIds = new Set<string>(childOccurrences.keys());
      const representedFamilySiblings = childParentFamilies
        .filter((family) => representedParentFamily(family))
        .flatMap((family) =>
          family.children.filter(
            (siblingId) =>
              siblingId !== childId &&
              personById.has(siblingId) &&
              !path.has(siblingId) &&
              !drawnChildIds.has(siblingId),
          ),
        );
      if (representedFamilySiblings.length > 0) {
        deferredHiddenRelatives.push({ node: child, relatives: [...new Set(representedFamilySiblings)] });
      }
      child.hasHiddenRelatives = child.hasHiddenRelatives === true;
      if (nonRepresentedParentFamilies.length > 0) {
        hiddenDescendantFamilies.push({ child, childId, families: nonRepresentedParentFamilies });
      }
    }
  };

  const focus = addDirect(focusId, 'focus', 'focus', 0, null);
  buildAncestors(focus, new Set([focusId]));
  buildDescendants(focus, new Set([focusId]));

  // Hidden relatives only warrant a hint when at least one of them is an
  // existing person that is not already shown on the canvas.
  const shownPersonIds = new Set([...nodes.values()].map((node) => node.personId));
  for (const { node, relatives } of deferredHiddenRelatives) {
    if (relatives.some((personId) => !shownPersonIds.has(personId))) {
      node.hasHiddenRelatives = true;
    }
  }
  for (const { child, childId, families } of hiddenDescendantFamilies) {
    const hasHiddenPerson = families.some((family) =>
      [...family.partners, ...family.children].some(
        (personId) => personId !== childId && personById.has(personId) && !shownPersonIds.has(personId),
      ),
    );
    if (hasHiddenPerson) {
      child.hasHiddenRelatives = true;
    }
  }

  return {
    focusKey: focus.key,
    persons: [...nodes.values()],
    unions: [...unions.values()],
  };
}

function indexFamilies(families: readonly NewRecord<FamilyRecord>[]): Index {
  const sorted = [...families].sort((a, b) => a.id.localeCompare(b.id));
  const byChild = new Map<string, NewRecord<FamilyRecord>[]>();
  const byPartner = new Map<string, NewRecord<FamilyRecord>[]>();
  for (const family of sorted) {
    for (const childId of family.children) {
      const list = byChild.get(childId) ?? [];
      list.push(family);
      byChild.set(childId, list);
    }
    for (const partnerId of family.partners) {
      const list = byPartner.get(partnerId) ?? [];
      list.push(family);
      byPartner.set(partnerId, list);
    }
  }
  return { byChild, byPartner };
}

function indexFamilyFacts(facts: readonly FactRecord[]): Map<string, FactRecord[]> {
  const byFamily = new Map<string, FactRecord[]>();
  for (const fact of facts) {
    if (fact.familyId === undefined) {
      continue;
    }
    const list = byFamily.get(fact.familyId) ?? [];
    list.push(fact);
    byFamily.set(fact.familyId, list);
  }
  return byFamily;
}

function compareFamilyContent(
  left: NewRecord<FamilyRecord>,
  right: NewRecord<FamilyRecord>,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
  factsByFamily: ReadonlyMap<string, readonly FactRecord[]>,
): number {
  const existingChildren = (family: NewRecord<FamilyRecord>): number =>
    new Set(family.children.filter((childId) => personById.has(childId))).size;
  const factCount = (family: NewRecord<FamilyRecord>): number => factsByFamily.get(family.id)?.length ?? 0;
  return (
    existingChildren(right) - existingChildren(left) ||
    factCount(right) - factCount(left) ||
    compareFamilyUnions(left, right, factsByFamily)
  );
}

function orderParentFamilies(
  families: readonly NewRecord<FamilyRecord>[],
  childId: string,
  factsByFamily: ReadonlyMap<string, readonly FactRecord[]>,
): NewRecord<FamilyRecord>[] {
  return [...families].sort(
    (a, b) => parentFamilyRank(a, childId) - parentFamilyRank(b, childId) || compareFamilyUnions(a, b, factsByFamily),
  );
}

function orderPartnerFamilies(
  families: readonly NewRecord<FamilyRecord>[],
  factsByFamily: ReadonlyMap<string, readonly FactRecord[]>,
): NewRecord<FamilyRecord>[] {
  return [...families].sort((a, b) => compareFamilyUnions(a, b, factsByFamily));
}

function orderPartners(ids: string[], personById: ReadonlyMap<string, NewRecord<PersonRecord>>): string[] {
  return [...ids].sort((a, b) => compareFamilyPartners({ id: a, personId: a }, { id: b, personId: b }, personById));
}

function orderChildren(ids: string[], personById: ReadonlyMap<string, NewRecord<PersonRecord>>): string[] {
  return [...ids].sort((a, b) => compareFamilyChildren({ id: a, childId: a }, { id: b, childId: b }, personById));
}

function lineFor(
  personId: string,
  inherited: FamilyTreeLine,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
): FamilyTreeLine {
  if (inherited !== null) {
    return inherited;
  }
  const sex = personById.get(personId)?.sex;
  return sex === 'M' ? 'paternal' : sex === 'F' ? 'maternal' : null;
}

function hasHiddenRelativesForSibling(
  siblingId: string,
  drawnParentFamilyIds: ReadonlySet<string>,
  index: Index,
  pairKeyByFamilyId: ReadonlyMap<string, string>,
  familyById: ReadonlyMap<string, NewRecord<FamilyRecord>>,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
  path: ReadonlySet<string>,
): boolean {
  if ((index.byPartner.get(siblingId)?.length ?? 0) > 0) {
    return true;
  }
  const drawnKeys = new Set<string>();
  const drawnChildIds = new Set<string>();
  for (const familyId of drawnParentFamilyIds) {
    const family = familyById.get(familyId);
    if (family === undefined) {
      continue;
    }
    for (const childId of family.children) {
      drawnChildIds.add(childId);
    }
    const key = pairKeyByFamilyId.get(familyId);
    if (key !== undefined) {
      drawnKeys.add(key);
    }
  }
  return (index.byChild.get(siblingId) ?? []).some((family) => {
    if (drawnParentFamilyIds.has(family.id)) {
      return false;
    }
    const key = pairKeyByFamilyId.get(family.id);
    if (key === undefined || !drawnKeys.has(key)) {
      return true;
    }
    return family.children.some(
      (childId) =>
        childId !== siblingId && personById.has(childId) && !path.has(childId) && !drawnChildIds.has(childId),
    );
  });
}

function hasHiddenRelativesForSpouse(
  spouseId: string,
  shownFamilyId: string,
  index: Index,
  pairKeyByFamilyId: ReadonlyMap<string, string>,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
  representedChildIds: ReadonlySet<string>,
  path: ReadonlySet<string>,
): boolean {
  if ((index.byChild.get(spouseId)?.length ?? 0) > 0) {
    return true;
  }
  const shownKey = pairKeyByFamilyId.get(shownFamilyId);
  return (index.byPartner.get(spouseId) ?? []).some((family) => {
    if (family.id === shownFamilyId) {
      return false;
    }
    const key = pairKeyByFamilyId.get(family.id);
    if (shownKey === undefined || key !== shownKey) {
      return true;
    }
    return family.children.some(
      (childId) => personById.has(childId) && !path.has(childId) && !representedChildIds.has(childId),
    );
  });
}
