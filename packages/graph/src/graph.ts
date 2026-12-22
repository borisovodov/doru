import type { FactRecord, FamilyRecord, PersonRecord, NewRecord } from '@doru/domain';
import { compareFamilyChildren, compareFamilyPartners, compareFamilyUnions, parentFamilyRank } from '@doru/domain';

/** Fixed depth of the tree view, matching the previous canvas. */
export const FAMILY_TREE_GENERATIONS = 4;

export type FamilyTreeRole = 'focus' | 'ancestor' | 'descendant' | 'side';
export type FamilyTreeLine = 'paternal' | 'maternal' | null;
export type FamilyTreeSideKind = 'sibling' | 'spouse';
export type FamilyTreeUnionKind = 'ancestor' | 'descendant' | 'side';
export type FamilyTreeHiddenRelative = 'parents' | 'children' | 'siblings' | 'spouses';

const HIDDEN_RELATIVE_ORDER: readonly FamilyTreeHiddenRelative[] = ['parents', 'children', 'siblings', 'spouses'];

interface HiddenRelativeEntry {
  kind: FamilyTreeHiddenRelative;
  relatives: string[];
}

export interface PersonOccurrence {
  key: string;
  personId: string;
  role: FamilyTreeRole;
  generation: number;
  side: FamilyTreeLine;
  sideOfKey?: string | undefined;
  sideKind?: FamilyTreeSideKind | undefined;
  hiddenRelatives?: readonly FamilyTreeHiddenRelative[] | undefined;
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
  const deferredHiddenRelatives: Array<{
    node: PersonOccurrence;
    kind: FamilyTreeHiddenRelative;
    relatives: string[];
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
      const sibling = addSide(siblingId, siblingKey, node.key, 'sibling', node.generation, node.side);
      for (const entry of hiddenRelativesForSibling(
        siblingId,
        drawnParentFamilyIds,
        index,
        pairKeyByFamilyId,
        familyById,
        personById,
        path,
      )) {
        deferredHiddenRelatives.push({ node: sibling, ...entry });
      }
      keys.push(sibling.key);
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
      deferredHiddenRelatives.push({
        node,
        kind: 'siblings',
        relatives: [...new Set(hiddenParentFamilyChildren)],
      });
    }
    if (node.generation <= -generations) {
      // The next parent row is outside the chart, so partners and siblings in
      // the boundary parent families are advertised only if they stay unseen.
      const partners = [
        ...new Set(
          parentFamilies.flatMap((family) =>
            family.partners.filter((partnerId) => partnerId !== node.personId && personById.has(partnerId)),
          ),
        ),
      ];
      if (partners.length > 0) {
        deferredHiddenRelatives.push({ node, kind: 'parents', relatives: partners });
      }
      const siblings = [
        ...new Set(
          parentFamilies.flatMap((family) =>
            family.children.filter((siblingId) => siblingId !== node.personId && personById.has(siblingId)),
          ),
        ),
      ];
      if (siblings.length > 0) {
        deferredHiddenRelatives.push({ node, kind: 'siblings', relatives: siblings });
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
          deferredHiddenRelatives.push({ node, kind: 'children', relatives: hiddenChildren });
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
        const spouse = addSide(partnerId, spouseKey, node.key, 'spouse', node.generation, null);
        for (const entry of hiddenRelativesForSpouse(
          partnerId,
          family.id,
          index,
          pairKeyByFamilyId,
          personById,
          new Set(family.children),
          path,
        )) {
          deferredHiddenRelatives.push({ node: spouse, ...entry });
        }
        if (hiddenChildren.length > 0) {
          deferredHiddenRelatives.push({ node: spouse, kind: 'children', relatives: hiddenChildren });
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
        const spouse = addSide(partnerId, spouseKey, node.key, 'spouse', node.generation, null);
        for (const entry of hiddenRelativesForSpouse(
          partnerId,
          family.id,
          index,
          pairKeyByFamilyId,
          personById,
          new Set(family.children),
          path,
        )) {
          deferredHiddenRelatives.push({ node: spouse, ...entry });
        }
        if (hiddenChildren.length > 0) {
          deferredHiddenRelatives.push({ node: spouse, kind: 'children', relatives: hiddenChildren });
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
        deferredHiddenRelatives.push({ node, kind: 'children', relatives: [...new Set(hiddenChildren)] });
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
      deferredHiddenRelatives.push({ node, kind: 'children', relatives: [...new Set(hiddenPartnerFamilyChildren)] });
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
        const spouse = addSide(partnerId, spouseKey, node.key, 'spouse', node.generation, null);
        for (const entry of hiddenRelativesForSpouse(
          partnerId,
          family.id,
          index,
          pairKeyByFamilyId,
          personById,
          shownChildren,
          path,
        )) {
          deferredHiddenRelatives.push({ node: spouse, ...entry });
        }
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
        deferredHiddenRelatives.push({
          node: child,
          kind: 'siblings',
          relatives: [...new Set(representedFamilySiblings)],
        });
      }
      for (const family of nonRepresentedParentFamilies) {
        const partners = family.partners.filter((partnerId) => partnerId !== childId);
        if (partners.length > 0) {
          deferredHiddenRelatives.push({ node: child, kind: 'parents', relatives: partners });
        }
        const siblings = family.children.filter((siblingId) => siblingId !== childId);
        if (siblings.length > 0) {
          deferredHiddenRelatives.push({ node: child, kind: 'siblings', relatives: siblings });
        }
      }
    }
  };

  const focus = addDirect(focusId, 'focus', 'focus', 0, null);
  buildAncestors(focus, new Set([focusId]));
  buildDescendants(focus, new Set([focusId]));

  // Hidden relatives only warrant a hint when at least one of them is an
  // existing person that is not already shown on the canvas.
  const shownPersonIds = new Set([...nodes.values()].map((node) => node.personId));
  const hiddenKindsByNode = new Map<PersonOccurrence, Set<FamilyTreeHiddenRelative>>();
  for (const { node, kind, relatives } of deferredHiddenRelatives) {
    if (relatives.some((personId) => personById.has(personId) && !shownPersonIds.has(personId))) {
      const kinds = hiddenKindsByNode.get(node) ?? new Set<FamilyTreeHiddenRelative>();
      kinds.add(kind);
      hiddenKindsByNode.set(node, kinds);
    }
  }
  for (const [node, kinds] of hiddenKindsByNode) {
    const ordered = HIDDEN_RELATIVE_ORDER.filter((kind) => kinds.has(kind));
    if (ordered.length > 0) {
      node.hiddenRelatives = ordered;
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

function hiddenRelativesForSibling(
  siblingId: string,
  drawnParentFamilyIds: ReadonlySet<string>,
  index: Index,
  pairKeyByFamilyId: ReadonlyMap<string, string>,
  familyById: ReadonlyMap<string, NewRecord<FamilyRecord>>,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
  path: ReadonlySet<string>,
): HiddenRelativeEntry[] {
  const entries: HiddenRelativeEntry[] = [];
  const spousePartners = new Set<string>();
  const spouseChildren = new Set<string>();
  for (const family of index.byPartner.get(siblingId) ?? []) {
    for (const partnerId of family.partners) {
      if (partnerId !== siblingId && personById.has(partnerId) && !path.has(partnerId)) {
        spousePartners.add(partnerId);
      }
    }
    for (const childId of family.children) {
      if (childId !== siblingId && personById.has(childId) && !path.has(childId)) {
        spouseChildren.add(childId);
      }
    }
  }
  if (spousePartners.size > 0) {
    entries.push({ kind: 'spouses', relatives: [...spousePartners] });
  }
  if (spouseChildren.size > 0) {
    entries.push({ kind: 'children', relatives: [...spouseChildren] });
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
  const parentPartners = new Set<string>();
  const siblings = new Set<string>();
  for (const family of index.byChild.get(siblingId) ?? []) {
    if (drawnParentFamilyIds.has(family.id)) {
      continue;
    }
    const key = pairKeyByFamilyId.get(family.id);
    const duplicate = key !== undefined && drawnKeys.has(key);
    if (!duplicate) {
      for (const partnerId of family.partners) {
        if (partnerId !== siblingId && personById.has(partnerId) && !path.has(partnerId)) {
          parentPartners.add(partnerId);
        }
      }
    }
    for (const childId of family.children) {
      if (childId === siblingId || !personById.has(childId) || path.has(childId)) {
        continue;
      }
      if (duplicate && drawnChildIds.has(childId)) {
        continue;
      }
      siblings.add(childId);
    }
  }
  if (parentPartners.size > 0) {
    entries.push({ kind: 'parents', relatives: [...parentPartners] });
  }
  if (siblings.size > 0) {
    entries.push({ kind: 'siblings', relatives: [...siblings] });
  }
  return entries;
}

function hiddenRelativesForSpouse(
  spouseId: string,
  shownFamilyId: string,
  index: Index,
  pairKeyByFamilyId: ReadonlyMap<string, string>,
  personById: ReadonlyMap<string, NewRecord<PersonRecord>>,
  representedChildIds: ReadonlySet<string>,
  path: ReadonlySet<string>,
): HiddenRelativeEntry[] {
  const entries: HiddenRelativeEntry[] = [];
  const parents = new Set<string>();
  const siblings = new Set<string>();
  for (const family of index.byChild.get(spouseId) ?? []) {
    for (const partnerId of family.partners) {
      if (partnerId !== spouseId && personById.has(partnerId) && !path.has(partnerId)) {
        parents.add(partnerId);
      }
    }
    for (const childId of family.children) {
      if (childId !== spouseId && personById.has(childId) && !path.has(childId)) {
        siblings.add(childId);
      }
    }
  }
  if (parents.size > 0) {
    entries.push({ kind: 'parents', relatives: [...parents] });
  }
  if (siblings.size > 0) {
    entries.push({ kind: 'siblings', relatives: [...siblings] });
  }

  const spousePartners = new Set<string>();
  const children = new Set<string>();
  const shownKey = pairKeyByFamilyId.get(shownFamilyId);
  for (const family of index.byPartner.get(spouseId) ?? []) {
    if (family.id === shownFamilyId) {
      continue;
    }
    const key = pairKeyByFamilyId.get(family.id);
    const duplicate = shownKey !== undefined && key === shownKey;
    if (!duplicate) {
      for (const partnerId of family.partners) {
        if (partnerId !== spouseId && personById.has(partnerId) && !path.has(partnerId)) {
          spousePartners.add(partnerId);
        }
      }
    }
    for (const childId of family.children) {
      if (!personById.has(childId) || path.has(childId)) {
        continue;
      }
      if (duplicate && representedChildIds.has(childId)) {
        continue;
      }
      children.add(childId);
    }
  }
  if (spousePartners.size > 0) {
    entries.push({ kind: 'spouses', relatives: [...spousePartners] });
  }
  if (children.size > 0) {
    entries.push({ kind: 'children', relatives: [...children] });
  }
  return entries;
}
