import type { FactRecord, PlaceRecord } from '@doru/domain';
import { foldCase, placeName } from '@doru/domain';
import { parseAgentDate } from '../dates';
import { factView, normalizeText } from '../present';
import type { Handler } from './types';

function placesById(service: { listPlaces(): PlaceRecord[] }): Map<string, PlaceRecord> {
  return new Map(service.listPlaces().map((place) => [place.id, place]));
}

function findPlace(service: { listPlaces(): PlaceRecord[] }, text: string): PlaceRecord | undefined {
  const needle = foldCase(text.replace(/\s+/g, ' ').trim());
  return service
    .listPlaces()
    .find(
      (place) =>
        foldCase(place.place.replace(/\s+/g, ' ').trim()) === needle ||
        foldCase(placeName(place).replace(/\s+/g, ' ').trim()) === needle,
    );
}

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
  const date = dateText !== undefined ? parseAgentDate(dateText) : undefined;
  const value = normalizeText(args.value);
  const agency = normalizeText(args.agency);
  const religiousAffiliation = normalizeText(args.religiousAffiliation);
  const cause = normalizeText(args.cause);
  const placeText = normalizeText(args.place);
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
  };
  if (placeText !== undefined) {
    const existing = findPlace(service, placeText);
    if (existing !== undefined) {
      fact.placeId = existing.id;
      service.addFact(fact);
    } else {
      const place: PlaceRecord = { id: crypto.randomUUID(), place: placeText };
      fact.placeId = place.id;
      service.addFactWithPlace(fact, place);
    }
  } else {
    service.addFact(fact);
  }
  const stored = service.getFact(fact.id) ?? fact;
  return { ok: true, fact: factView(stored, placesById(service)) };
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
      next.date = parseAgentDate(args.date);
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
  if (args.place !== undefined) {
    const placeText = normalizeText(args.place);
    if (placeText === undefined) {
      delete next.placeId;
      service.updateFact(current, next);
    } else {
      const existing = findPlace(service, placeText);
      if (existing !== undefined) {
        next.placeId = existing.id;
        service.updateFact(current, next);
      } else {
        const place: PlaceRecord = { id: crypto.randomUUID(), place: placeText };
        next.placeId = place.id;
        service.updateFactWithPlace(current, next, place);
      }
    }
  } else {
    service.updateFact(current, next);
  }
  const stored = service.getFact(current.id) ?? next;
  return { ok: true, fact: factView(stored, placesById(service)) };
};

export const factDelete: Handler<'fact_delete'> = (service, args) => {
  const fact = service.getFact(args.factId);
  if (fact === undefined) {
    throw new Error(`Fact not found: ${args.factId}`);
  }
  service.deleteFact(fact);
  return { ok: true, id: args.factId };
};
