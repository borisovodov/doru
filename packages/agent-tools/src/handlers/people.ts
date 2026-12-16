import type { FamilyTarget, NewRecord, PersonName, PersonRecord } from '@doru/domain';
import { nameHasContent, newPersonName, patchPersonName, personSummary, type NameFields } from '../present';
import type { Handler } from './types';

function namesFromInput(inputs: ReadonlyArray<NameFields & { id?: string | undefined }>): PersonName[] {
  const names = inputs.map((input) => newPersonName(input));
  if (names.length === 0 || !names.some((name) => nameHasContent(name))) {
    throw new Error('A person needs at least one name with a given name or surname');
  }
  return names;
}

export const personAdd: Handler<'person_add'> = (service, args) => {
  const names = namesFromInput(args.names);
  const person: NewRecord<PersonRecord> = {
    id: crypto.randomUUID(),
    sex: args.sex,
    names,
    facts: [],
  };
  service.addPerson(person);
  return {
    ok: true,
    id: person.id,
    person: personSummary(service.getPerson(person.id) ?? person, person.id),
  };
};

export const personUpdate: Handler<'person_update'> = (service, args) => {
  const current = service.getPerson(args.personId);
  if (current === undefined) {
    throw new Error(`Person not found: ${args.personId}`);
  }
  if (args.sex === undefined && args.names === undefined && args.removeNameIds === undefined) {
    throw new Error('person_update requires "sex", "names" or "removeNameIds" to change');
  }
  let names = current.names;
  if (args.names !== undefined || args.removeNameIds !== undefined) {
    const existingById = new Map(current.names.map((name) => [name.id, name]));
    const removeIds = new Set<string>();
    for (const id of args.removeNameIds ?? []) {
      if (removeIds.has(id)) {
        throw new Error(`Duplicate name id in removeNameIds: ${id}`);
      }
      if (!existingById.has(id)) {
        throw new Error(`Unknown name id "${id}" for person ${current.id}`);
      }
      removeIds.add(id);
    }
    const edited = new Map<string, PersonName>();
    const added: PersonName[] = [];
    const seenIds = new Set<string>();
    for (const input of args.names ?? []) {
      if (input.id !== undefined && input.id !== '') {
        if (removeIds.has(input.id)) {
          throw new Error(`Name id "${input.id}" cannot be edited and removed in the same call`);
        }
        if (seenIds.has(input.id)) {
          throw new Error(`Duplicate name id in person_update: ${input.id}`);
        }
        seenIds.add(input.id);
        const existing = existingById.get(input.id);
        if (existing === undefined) {
          throw new Error(`Unknown name id "${input.id}" for person ${current.id}; omit id to add a new name`);
        }
        edited.set(input.id, patchPersonName(existing, input));
      } else {
        const created = newPersonName(input);
        if (!nameHasContent(created)) {
          throw new Error('A new name needs a given name or surname');
        }
        added.push(created);
      }
    }
    names = [
      ...current.names.map((name) => edited.get(name.id) ?? name).filter((name) => !removeIds.has(name.id)),
      ...added,
    ];
    if (names.length === 0 || !names.some((name) => nameHasContent(name))) {
      throw new Error('A person must keep at least one name; add a replacement name in the same call');
    }
  }
  const requireName = args.names !== undefined || args.removeNameIds !== undefined;
  service.updatePerson(
    current,
    { ...current, sex: args.sex ?? current.sex, names },
    requireName ? { requireName: true } : {},
  );
  return {
    ok: true,
    id: current.id,
    person: personSummary(service.getPerson(current.id) ?? { ...current, names }, current.id),
  };
};

export const treeAddRelative: Handler<'tree_add_relative'> = (service, args) => {
  const hasPerson = args.person !== undefined;
  const hasRelativeId = args.relativeId !== undefined && args.relativeId !== '';
  if (hasPerson === hasRelativeId) {
    throw new Error(
      'tree_add_relative requires exactly one of "person" (new person) or "relativeId" (existing person)',
    );
  }
  if (service.getPerson(args.anchorId) === undefined) {
    throw new Error(`Person not found: ${args.anchorId}`);
  }
  const familyId = args.familyId?.trim();
  if (args.familyId !== undefined && familyId === '') {
    throw new Error('familyId must not be empty');
  }
  const target: FamilyTarget | undefined = familyId !== undefined ? { kind: 'family', familyId } : undefined;

  if (args.person !== undefined) {
    const input = args.person;
    const names = namesFromInput(input.names);
    const person: NewRecord<PersonRecord> = {
      id: crypto.randomUUID(),
      sex: input.sex,
      names,
      facts: [],
    };
    service.addRelative(args.relation, args.anchorId, person, target);
    const family = service
      .listFamiliesForPerson(person.id)
      .find((entry) =>
        args.relation === 'child' || args.relation === 'sibling'
          ? entry.children.includes(person.id)
          : entry.partners.includes(person.id),
      );
    return {
      ok: true,
      personId: person.id,
      ...(family !== undefined ? { familyId: family.id } : {}),
      person: personSummary(service.getPerson(person.id) ?? person, person.id),
    };
  }

  const relativeId = args.relativeId as string;
  const result = service.linkRelative(args.relation, args.anchorId, relativeId, target);
  return {
    ok: true,
    relativeId,
    familyId: result.familyId,
    person: personSummary(service.getPerson(relativeId), relativeId),
  };
};
