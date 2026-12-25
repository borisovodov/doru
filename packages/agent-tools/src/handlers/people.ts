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

function sameNameText(value: string | undefined, other: string): boolean {
  const left = (value ?? '').trim().toLowerCase();
  return left !== '' && left === other.trim().toLowerCase();
}

function looksLikePatronymic(value: string): boolean {
  const text = value.trim();
  return /^[а-яё]{3,}(?:ович|евич|ёвич|ич)$/iu.test(text) || /^[а-яё]{3,}(?:овна|евна|ёвна|ична|инична)$/iu.test(text);
}

/**
 * Small models sometimes file a patronymic into nameSuffix, nickname or
 * middleName when creating a person. Move an obvious patronymic into its
 * field and drop an exact duplicate from the wrong field.
 */
function normalizeNewNameInput(raw: NameInput): NameInput {
  const input: NameInput = { ...raw };
  if ((input.patronymic ?? '').trim() === '') {
    for (const field of ['nameSuffix', 'nickname', 'middleName'] as const) {
      const value = input[field];
      if (value !== undefined && looksLikePatronymic(value)) {
        input.patronymic = value.trim();
        input[field] = '';
        break;
      }
    }
  }
  if (input.patronymic !== undefined && input.patronymic.trim() !== '') {
    for (const field of ['nameSuffix', 'nickname', 'middleName'] as const) {
      if (sameNameText(input[field], input.patronymic)) {
        input[field] = '';
      }
    }
  }
  return input;
}

/** Maps tool name fields to a fresh stored name; trimming/validation is the facade's job. */
function newNameRecord(raw: NameInput): PersonName {
  const input = normalizeNewNameInput(raw);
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

/**
 * Small models often mis-file a part when creating a name (a patronymic in
 * nameSuffix/nickname, a surname in middleName). When a later edit sets the
 * right field but omits the old wrong one, clear the duplicate so the name
 * has one copy of each part.
 */
function cleanNameEdits(
  service: Parameters<Handler<'update_person'>>[0],
  personId: string,
  inputs: Parameters<Handler<'update_person'>>[1]['names'],
) {
  if (inputs === undefined) {
    return undefined;
  }
  const existingById = new Map((service.getPerson(personId)?.names ?? []).map((name) => [name.id, name]));
  return inputs.map((input) => {
    const existing = existingById.get(input.id);
    if (existing === undefined) {
      return input;
    }
    const edit = { ...input };
    if (input.patronymic !== undefined && input.patronymic.trim() !== '') {
      if (input.nameSuffix === undefined && sameNameText(existing.nameSuffix, input.patronymic)) {
        edit.nameSuffix = '';
      }
      if (input.middleName === undefined && sameNameText(existing.middleName, input.patronymic)) {
        edit.middleName = '';
      }
      if (input.nickname === undefined && sameNameText(existing.nickname, input.patronymic)) {
        edit.nickname = '';
      }
    }
    if (input.surname !== undefined && input.surname.trim() !== '') {
      if (input.middleName === undefined && sameNameText(existing.middleName, input.surname)) {
        edit.middleName = '';
      }
      if (input.nameSuffix === undefined && sameNameText(existing.nameSuffix, input.surname)) {
        edit.nameSuffix = '';
      }
    }
    return edit;
  });
}

export const updatePerson: Handler<'update_person'> = (service, args, labels) => {
  const editedNames = cleanNameEdits(service, args.personId, args.names);
  const addedNames = args.addNames?.map(normalizeNewNameInput);
  const names = [...(editedNames ?? []), ...(addedNames ?? [])];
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
