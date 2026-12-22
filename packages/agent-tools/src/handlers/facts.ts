import type { FactRecord } from '@doru/domain';
import { GenealogyError, normalizeText, parseDateValueText } from '@doru/domain';
import type { FactUpdatePatch } from '@doru/core';
import { factView } from '../present';
import type { Handler } from './types';

function parseToolDate(value: string | null | undefined): ReturnType<typeof parseDateValueText> | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  const text = normalizeText(value, 'date');
  if (text === undefined) {
    return null;
  }
  try {
    return parseDateValueText(text);
  } catch (error) {
    throw new GenealogyError(
      { code: 'invalid-date', field: 'date' },
      error instanceof Error ? error.message : String(error),
    );
  }
}

export const addFact: Handler<'add_fact'> = (service, args) => {
  const date = parseToolDate(args.date);
  const fact: FactRecord = {
    id: crypto.randomUUID(),
    ...(args.ownerType === 'person' ? { personId: args.ownerId } : { familyId: args.ownerId }),
    type: args.type as FactRecord['type'],
    ...(date !== undefined && date !== null ? { date } : {}),
    ...(args.value !== undefined ? { value: args.value } : {}),
    ...(args.negation === true ? { negation: true } : {}),
    ...(args.agency !== undefined ? { agency: args.agency } : {}),
    ...(args.religiousAffiliation !== undefined ? { religiousAffiliation: args.religiousAffiliation } : {}),
    ...(args.cause !== undefined ? { cause: args.cause } : {}),
    ...(args.eventFamilyId !== undefined ? { eventFamilyId: args.eventFamilyId } : {}),
    ...(args.adoptionPhrase !== undefined ? { adoptionPhrase: args.adoptionPhrase } : {}),
  };
  const binding =
    args.adoptedByPersonIds !== undefined
      ? { eventFamilyId: args.eventFamilyId, adopterIds: args.adoptedByPersonIds }
      : undefined;
  service.addFact(fact, binding);
  const stored = service.getFact(fact.id) ?? fact;
  return { ok: true, fact: factView(stored) };
};

export const updateFact: Handler<'update_fact'> = (service, args) => {
  const patch: FactUpdatePatch = {};
  if (args.type !== undefined) {
    patch.type = args.type;
  }
  if (args.date !== undefined) {
    patch.date = parseToolDate(args.date);
  }
  if (args.value !== undefined) {
    patch.value = args.value;
  }
  if (args.negation !== undefined) {
    patch.negation = args.negation;
  }
  if (args.agency !== undefined) {
    patch.agency = args.agency;
  }
  if (args.religiousAffiliation !== undefined) {
    patch.religiousAffiliation = args.religiousAffiliation;
  }
  if (args.cause !== undefined) {
    patch.cause = args.cause;
  }
  if (args.eventFamilyId !== undefined) {
    patch.eventFamilyId = args.eventFamilyId;
  }
  if (args.adoptedByPersonIds !== undefined) {
    patch.adoptedByPersonIds = args.adoptedByPersonIds;
  }
  if (args.adoptionPhrase !== undefined) {
    patch.adoptionPhrase = args.adoptionPhrase;
  }
  service.patchFact(args.factId, patch);
  const stored = service.getFact(args.factId);
  return { ok: true, fact: factView(stored ?? ({ id: args.factId } as FactRecord)) };
};

export const deleteFact: Handler<'delete_fact'> = (service, args) => {
  service.deleteFactById(args.factId);
  return { ok: true, id: args.factId };
};
