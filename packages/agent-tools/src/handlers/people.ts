import type { FamilyTarget, NewRecord, PersonName, PersonRecord } from '@doru/domain';
import { NAME_FIELDS } from '@doru/domain';
import { personStateView } from '../present';
import type { Handler } from './types';

type NameInput = {
  id?: string | undefined;
  type?: string | undefined;
  namePrefix?: string | undefined;
  givenName?: string | undefined;
  middleName?: string | undefined;
  patronymic?: string | undefined;
  surnamePrefix?: string | undefined;
  surname?: string | undefined;
  nameSuffix?: string | undefined;
  nickname?: string | undefined;
};

/** Maps tool name fields to a fresh stored name; trimming/validation is the facade's job. */
function newNameRecord(input: NameInput): PersonName {
  const name: PersonName = { id: crypto.randomUUID() };
  if (input.type !== undefined) {
    name.type = input.type;
  }
  for (const field of NAME_FIELDS) {
    const value = input[field];
    if (value !== undefined) {
      name[field] = value;
    }
  }
  return name;
}

function newPersonRecord(input: {
  names?: readonly NameInput[] | undefined;
  sex: PersonRecord['sex'];
}): NewRecord<PersonRecord> {
  return {
    id: crypto.randomUUID(),
    sex: input.sex,
    names: (input.names ?? []).map(newNameRecord),
    facts: [],
  };
}

export const addPerson: Handler<'add_person'> = (service, args, labels) => {
  const person = newPersonRecord({ names: args.names, sex: args.sex });
  service.addPerson(person);
  return {
    ok: true,
    id: person.id,
    person: personStateView(service.getPerson(person.id) ?? person, person.id, labels),
  };
};

export const updatePerson: Handler<'update_person'> = (service, args, labels) => {
  const names = [...(args.names ?? []), ...(args.addNames ?? [])];
  const patch = {
    ...(args.sex !== undefined ? { sex: args.sex } : {}),
    ...(args.names !== undefined || args.addNames !== undefined ? { names } : {}),
    ...(args.removeNameIds !== undefined ? { removeNameIds: args.removeNameIds } : {}),
  };
  service.patchPerson(args.personId, patch);
  const person = service.getPerson(args.personId);
  return {
    ok: true,
    id: args.personId,
    person: personStateView(person, args.personId, labels),
  };
};

export const addRelative: Handler<'add_relative'> = (service, args, labels) => {
  const target: FamilyTarget | undefined =
    args.familyId !== undefined ? { kind: 'family', familyId: args.familyId } : undefined;

  if (args.person !== undefined) {
    const person = newPersonRecord({ names: args.person.names, sex: args.person.sex });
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
      anchorId: args.anchorId,
      relation: args.relation,
      personId: person.id,
      ...(family !== undefined ? { familyId: family.id } : {}),
      person: personStateView(service.getPerson(person.id) ?? person, person.id, labels),
    };
  }

  const relativeId = args.relativeId as string;
  const result = service.linkRelative(args.relation, args.anchorId, relativeId, target);
  return {
    ok: true,
    anchorId: args.anchorId,
    relation: args.relation,
    relativeId,
    familyId: result.familyId,
    person: personStateView(service.getPerson(relativeId), relativeId, labels),
  };
};
