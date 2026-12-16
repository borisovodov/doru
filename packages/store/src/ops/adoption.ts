import type { FactRecord, FamilyRecord, NewRecord } from '@doru/domain';
import type { MutationContext } from './op';

/** The partner ids in the family's stored link set, independent of display order. */
function familyPartnerIds(family: NewRecord<FamilyRecord>): string[] {
  return family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
}

/** The current derived partner order of a family, or undefined when it is gone. */
function livePartnerIds(ctx: MutationContext, familyId: string): string[] | undefined {
  const family = ctx.repo.getFamily(familyId);
  return family === undefined ? undefined : familyPartnerIds(family);
}

/** Every family in which the person currently occupies a partner slot. */
export function partnerFamilyIdsForPerson(ctx: MutationContext, personId: string): string[] {
  return ctx.repo
    .listFamiliesForPersonForGraph(personId)
    .filter((family) =>
      family.partnerLinks !== undefined
        ? family.partnerLinks.some((link) => link.personId === personId)
        : family.partners.includes(personId),
    )
    .map((family) => family.id);
}

/** Captures the current partner order of each existing family. */
export function capturePartnerOrders(ctx: MutationContext, familyIds: readonly string[]): Map<string, string[]> {
  const orders = new Map<string, string[]>();
  for (const familyId of familyIds) {
    const order = livePartnerIds(ctx, familyId);
    if (order !== undefined) {
      orders.set(familyId, order);
    }
  }
  return orders;
}

/** Remaps adoption markers after a mutation, using the orders captured before it. */
export function remapAdoptionsForFamilies(
  ctx: MutationContext,
  familyIds: readonly string[],
  fromOrders: ReadonlyMap<string, string[]>,
): void {
  for (const familyId of familyIds) {
    const from = fromOrders.get(familyId);
    const to = livePartnerIds(ctx, familyId);
    if (from !== undefined && to !== undefined) {
      remapAdoptionFacts(ctx, familyId, from, to);
      ctx.repo.remapChildRelations(familyId, from, to);
    }
  }
}

/** Rekeys child relations after an inverse, using the pre-mutation live order. */
export function remapChildRelationsForFamilies(
  ctx: MutationContext,
  familyIds: readonly string[],
  fromOrders: ReadonlyMap<string, string[]>,
): void {
  for (const familyId of familyIds) {
    const from = fromOrders.get(familyId);
    const to = livePartnerIds(ctx, familyId);
    if (from !== undefined && to !== undefined) {
      ctx.repo.remapChildRelations(familyId, from, to);
    }
  }
}

/** Families whose partner order a fact's owner change can affect. */
export function adoptionFamilyIdsForFacts(ctx: MutationContext, facts: readonly FactRecord[]): string[] {
  const ids = new Set<string>();
  for (const fact of facts) {
    if (fact.personId === undefined || fact.type !== 'BIRT') {
      continue;
    }
    for (const familyId of partnerFamilyIdsForPerson(ctx, fact.personId)) {
      ids.add(familyId);
    }
  }
  return [...ids];
}

/**
 * Translates an adoption marker from one partner order to another. A single
 * partner is the adopter for either supported single-parent marker, so such
 * a marker normalizes to HUSB instead of being cleared.
 */
export function remapAdoptionMarker(
  adoptedBy: NonNullable<FactRecord['adoptedBy']>,
  fromPartners: readonly string[],
  toPartners: readonly string[],
): NonNullable<FactRecord['adoptedBy']> | undefined {
  if (
    adoptedBy === 'BOTH' &&
    fromPartners.length === 1 &&
    toPartners.length === 1 &&
    fromPartners[0] === toPartners[0]
  ) {
    return 'BOTH';
  }
  return markerForAdopterIds(adopterIdsForMarker(adoptedBy, fromPartners), toPartners, adoptedBy === 'BOTH');
}

export interface AdoptionIdentity {
  factId: string;
  eventFamilyId: string;
  adopterIds: string[];
  /** The marker was BOTH, which is distinct even with one partner. */
  both: boolean;
  /** The marker this operation wrote, or undefined when it cleared it. */
  expectedAdoptedBy: FactRecord['adoptedBy'];
  /** Deleted facts are restored by their owning op and are not guarded. */
  guard: boolean;
  adoptionPhrase?: string | undefined;
}

/** Adoption identities captured before a mutation, for undo. */
export function adoptionIdentitiesForFamilies(ctx: MutationContext, familyIds: readonly string[]): AdoptionIdentity[] {
  const identities: AdoptionIdentity[] = [];
  for (const familyId of new Set(familyIds)) {
    const order = livePartnerIds(ctx, familyId);
    if (order === undefined) {
      continue;
    }
    for (const fact of ctx.repo.listFactsLinkedToFamily(familyId)) {
      if (fact.adoptedBy === undefined) {
        continue;
      }
      identities.push({
        factId: fact.id,
        eventFamilyId: familyId,
        adopterIds: adopterIdsForMarker(fact.adoptedBy, order),
        both: fact.adoptedBy === 'BOTH',
        expectedAdoptedBy: fact.adoptedBy,
        guard: true,
        adoptionPhrase: fact.adoptionPhrase,
      });
    }
  }
  return identities;
}

/** Identity of one adoption fact at the current partner order. */
export function adoptionIdentityForFact(ctx: MutationContext, fact: FactRecord): AdoptionIdentity | undefined {
  if (fact.adoptedBy === undefined || fact.eventFamilyId === undefined) {
    return undefined;
  }
  const order = livePartnerIds(ctx, fact.eventFamilyId);
  if (order === undefined) {
    return undefined;
  }
  return {
    factId: fact.id,
    eventFamilyId: fact.eventFamilyId,
    adopterIds: adopterIdsForMarker(fact.adoptedBy, order),
    both: fact.adoptedBy === 'BOTH',
    expectedAdoptedBy: fact.adoptedBy,
    guard: true,
    adoptionPhrase: fact.adoptionPhrase,
  };
}

/** Restores captured adoption identities against the current family order. */
export function restoreAdoptionIdentities(ctx: MutationContext, identities: readonly AdoptionIdentity[]): void {
  for (const identity of identities) {
    const fact = ctx.repo.getFact(identity.factId);
    if (fact === undefined || fact.eventFamilyId !== identity.eventFamilyId) {
      continue;
    }
    const order = livePartnerIds(ctx, identity.eventFamilyId);
    if (order === undefined) {
      continue;
    }
    if (identity.guard && fact.adoptedBy !== identity.expectedAdoptedBy) {
      const currentAdopters = fact.adoptedBy === undefined ? [] : adopterIdsForMarker(fact.adoptedBy, order);
      if (sameAdopterIds(currentAdopters, identity.adopterIds)) {
        continue;
      }
      ctx.repo.setFactEventFamily(fact.id, {
        eventFamilyId: identity.eventFamilyId,
        adoptedBy: undefined,
        adoptionPhrase: fact.adoptionPhrase,
      });
      continue;
    }
    const adoptedBy = markerForAdopterIds(identity.adopterIds, order, identity.both);
    if (adoptedBy === fact.adoptedBy) {
      continue;
    }
    ctx.repo.setFactEventFamily(fact.id, {
      eventFamilyId: identity.eventFamilyId,
      adoptedBy,
      adoptionPhrase: fact.adoptionPhrase,
    });
  }
}

export function sameAdopterIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((personId) => right.includes(personId));
}

/** Updates the guard to the marker this operation actually wrote. */
export function recordAdoptionExpectations(ctx: MutationContext, identities: readonly AdoptionIdentity[]): void {
  for (const identity of identities) {
    const fact = ctx.repo.getFact(identity.factId);
    if (fact !== undefined && fact.eventFamilyId === identity.eventFamilyId) {
      identity.expectedAdoptedBy = fact.adoptedBy;
    }
  }
}

/** A fact deleted by the op is restored from its captured snapshot, not guarded. */
export function unguardAdoptionFact(identities: readonly AdoptionIdentity[], factId: string): void {
  for (const identity of identities) {
    if (identity.factId === factId) {
      identity.guard = false;
    }
  }
}

export function adopterIdsForMarker(
  adoptedBy: NonNullable<FactRecord['adoptedBy']>,
  partners: readonly string[],
): string[] {
  if (partners.length === 1) {
    return [partners[0] as string];
  }
  if (adoptedBy === 'BOTH') {
    return partners.slice(0, 2);
  }
  const index = adoptedBy === 'HUSB' ? 0 : 1;
  const personId = partners[index];
  return personId === undefined ? [] : [personId];
}

function markerForAdopterIds(
  adopterIds: readonly string[],
  partners: readonly string[],
  both = false,
): NonNullable<FactRecord['adoptedBy']> | undefined {
  if (partners.length === 1 && adopterIds.includes(partners[0] as string)) {
    return both ? 'BOTH' : 'HUSB';
  }
  const slots = new Set<'HUSB' | 'WIFE'>();
  for (const personId of adopterIds) {
    const index = partners.indexOf(personId);
    if (index === 0) {
      slots.add('HUSB');
    } else if (index === 1) {
      slots.add('WIFE');
    }
  }
  if (slots.size >= 2) {
    return 'BOTH';
  }
  return slots.values().next().value;
}

/** Rewrites every surviving adoption fact linked to the family. */
export function remapAdoptionFacts(
  ctx: MutationContext,
  familyId: string,
  fromPartners: readonly string[],
  toPartners: readonly string[],
): void {
  for (const fact of ctx.repo.listFactsLinkedToFamily(familyId)) {
    if (fact.adoptedBy === undefined) {
      continue;
    }
    const adoptedBy = remapAdoptionMarker(fact.adoptedBy, fromPartners, toPartners);
    if (adoptedBy === fact.adoptedBy) {
      continue;
    }
    ctx.repo.setFactEventFamily(fact.id, {
      eventFamilyId: fact.eventFamilyId,
      adoptedBy,
      adoptionPhrase: fact.adoptionPhrase,
    });
  }
}
