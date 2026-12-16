import type { FactRecord } from '@doru/domain';
import { parseDateValueText } from '@doru/domain';
import { factView, normalizeText } from '../present';
import type { Handler } from './types';

function assertOwner(
  service: { getPerson(id: string): unknown; getFamily(id: string): unknown },
  ownerType: 'person' | 'family',
  ownerId: string,
): void {
  if (ownerType === 'person') {
    if (service.getPerson(ownerId) === undefined) {
      throw new Error(`Person not found: ${ownerId}`);
    }
  } else if (service.getFamily(ownerId) === undefined) {
    throw new Error(`Family not found: ${ownerId}`);
  }
}

export const factAdd: Handler<'fact_add'> = (service, args) => {
  assertOwner(service, args.ownerType, args.ownerId);
  const type = args.type.trim();
  if (type === '') {
    throw new Error('fact_add requires a non-empty "type"');
  }
  const dateText = normalizeText(args.date);
  const date = dateText !== undefined ? parseDateValueText(dateText) : undefined;
  const value = normalizeText(args.value);
  const agency = normalizeText(args.agency);
  const religiousAffiliation = normalizeText(args.religiousAffiliation);
  const cause = normalizeText(args.cause);
  const eventFamilyId = normalizeText(args.eventFamilyId);
  if (args.eventFamilyId !== undefined && eventFamilyId === undefined) {
    throw new Error('fact_add "eventFamilyId" must not be empty');
  }
  if (eventFamilyId !== undefined && service.getFamily(eventFamilyId) === undefined) {
    throw new Error(`Family not found: ${eventFamilyId}`);
  }
  const adoptionPhrase = normalizeText(args.adoptionPhrase);
  const fact: FactRecord = {
    id: crypto.randomUUID(),
    ...(args.ownerType === 'person' ? { personId: args.ownerId } : { familyId: args.ownerId }),
    type: type as FactRecord['type'],
    ...(date !== undefined ? { date } : {}),
    ...(value !== undefined ? { value } : {}),
    ...(args.negation === true ? { negation: true } : {}),
    ...(agency !== undefined ? { agency } : {}),
    ...(religiousAffiliation !== undefined ? { religiousAffiliation } : {}),
    ...(cause !== undefined ? { cause } : {}),
    ...(eventFamilyId !== undefined ? { eventFamilyId } : {}),
    ...(adoptionPhrase !== undefined ? { adoptionPhrase } : {}),
  };
  service.addFact(
    fact,
    args.adoptedByPersonIds !== undefined ? { eventFamilyId, adopterIds: args.adoptedByPersonIds } : undefined,
  );
  const stored = service.getFact(fact.id) ?? fact;
  return { ok: true, fact: factView(stored) };
};

export const factUpdate: Handler<'fact_update'> = (service, args) => {
  const current = service.getFact(args.factId);
  if (current === undefined) {
    throw new Error(`Fact not found: ${args.factId}`);
  }
  const next: FactRecord = { ...current };
  if (args.type !== undefined) {
    const type = args.type.trim();
    if (type === '') {
      throw new Error('fact_update "type" must not be empty');
    }
    next.type = type as FactRecord['type'];
  }
  if (args.date !== undefined) {
    if (args.date === null || normalizeText(args.date) === undefined) {
      delete next.date;
    } else {
      next.date = parseDateValueText(args.date);
    }
  }
  if (args.value !== undefined) {
    const value = normalizeText(args.value);
    if (value === undefined) {
      delete next.value;
    } else {
      next.value = value;
    }
  }
  if (args.negation !== undefined) {
    if (args.negation) {
      next.negation = true;
    } else {
      delete next.negation;
    }
  }
  if (args.agency !== undefined) {
    const value = normalizeText(args.agency);
    if (value === undefined) {
      delete next.agency;
    } else {
      next.agency = value;
    }
  }
  if (args.religiousAffiliation !== undefined) {
    const value = normalizeText(args.religiousAffiliation);
    if (value === undefined) {
      delete next.religiousAffiliation;
    } else {
      next.religiousAffiliation = value;
    }
  }
  if (args.cause !== undefined) {
    const value = normalizeText(args.cause);
    if (value === undefined) {
      delete next.cause;
    } else {
      next.cause = value;
    }
  }
  if (args.eventFamilyId !== undefined) {
    const value = normalizeText(args.eventFamilyId);
    if (value === undefined) {
      delete next.eventFamilyId;
    } else {
      if (service.getFamily(value) === undefined) {
        throw new Error(`Family not found: ${value}`);
      }
      next.eventFamilyId = value;
    }
    if (
      (args.adoptedByPersonIds === undefined || args.adoptedByPersonIds === null) &&
      value !== current.eventFamilyId
    ) {
      // The old slot marker and phrase belonged to the previous event family;
      // an explicit new family needs a fresh person-id binding to set an adopter.
      delete next.adoptedBy;
      delete next.adoptionPhrase;
    }
  }
  if (args.adoptedByPersonIds === null) {
    delete next.adoptedBy;
  }
  if (args.adoptionPhrase !== undefined) {
    const value = normalizeText(args.adoptionPhrase);
    if (value === undefined) {
      delete next.adoptionPhrase;
    } else {
      next.adoptionPhrase = value;
    }
  }
  service.updateFact(
    current,
    next,
    args.adoptedByPersonIds !== undefined && args.adoptedByPersonIds !== null
      ? { eventFamilyId: next.eventFamilyId, adopterIds: args.adoptedByPersonIds }
      : undefined,
  );
  const stored = service.getFact(current.id) ?? next;
  return { ok: true, fact: factView(stored) };
};

export const factDelete: Handler<'fact_delete'> = (service, args) => {
  const fact = service.getFact(args.factId);
  if (fact === undefined) {
    throw new Error(`Fact not found: ${args.factId}`);
  }
  service.deleteFact(fact);
  return { ok: true, id: args.factId };
};
