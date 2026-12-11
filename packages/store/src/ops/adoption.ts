import type { FactRecord, FamilyRecord } from '@doru/domain';
import type { MutationContext } from './op';

/** The partner ids in the family's stored link set, independent of display order. */
export function familyPartnerIds(family: FamilyRecord): string[] {
  return family.partnerLinks !== undefined ? family.partnerLinks.map((link) => link.personId) : family.partners;
}

/** The current derived partner order of a family, or undefined when it is gone. */
export function livePartnerIds(ctx: MutationContext, familyId: string): string[] | undefined {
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
    }
  }
}

/** Families whose partner order a fact's owner change can affect. */
export function adoptionFamilyIdsForFacts(ctx: MutationContext, facts: readonly FactRecord[]): string[] {
  const ids = new Set<string>();
  for (const fact of facts) {
    if (fact.personId === undefined || fact.tag !== 'BIRT') {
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
  let adopterIds: string[];
  if (fromPartners.length === 1 && adoptedBy !== 'BOTH') {
    adopterIds = [fromPartners[0] as string];
  } else if (adoptedBy === 'BOTH') {
    adopterIds = fromPartners.slice(0, 2);
  } else {
    const index = adoptedBy === 'HUSB' ? 0 : 1;
    const personId = fromPartners[index];
    adopterIds = personId === undefined ? [] : [personId];
  }

  if (toPartners.length === 1 && adopterIds.includes(toPartners[0] as string)) {
    return 'HUSB';
  }
  const slots = new Set<'HUSB' | 'WIFE'>();
  for (const personId of adopterIds) {
    const index = toPartners.indexOf(personId);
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
