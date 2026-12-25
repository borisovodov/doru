// Shared argument and state predicates for local-model eval scenarios.
import { personDisplayName, type PersonRecord } from '@doru/domain';
import type { RecordRepository } from '@doru/store/internal';

// --- argument predicates ----------------------------------------------------

export function queryHasAny(words: string[]): (args: Record<string, unknown>) => string | null {
  return (args) => {
    const query = args['query'];
    if (typeof query !== 'string' || query.trim() === '') {
      return `query_persons called without a usable query (got ${JSON.stringify(query)})`;
    }
    const lowered = query.toLowerCase();
    return words.some((word) => lowered.includes(word.toLowerCase()))
      ? null
      : `query_persons query "${query}" does not mention any of: ${words.join(', ')}`;
  };
}

export function querySex(sex: 'M' | 'F'): (args: Record<string, unknown>) => string | null {
  return (args) =>
    args['sex'] === sex ? null : `query_persons sex is ${JSON.stringify(args['sex'])}, expected "${sex}"`;
}

export function getPersonOf(personId: string): (args: Record<string, unknown>) => string | null {
  return (args) =>
    args['personId'] === personId
      ? null
      : `get_person personId is ${JSON.stringify(args['personId'])}, expected "${personId}"`;
}

export function personAdd(
  given: string,
  surname: string,
  sex: 'M' | 'F' | 'U',
): (args: Record<string, unknown>) => string | null {
  return (args) => {
    const names = args['names'] as Array<Record<string, unknown>> | undefined;
    const hasName = names?.some((name) => name['givenName'] === given && name['surname'] === surname);
    if (!hasName) {
      return `add_person names do not include ${given} ${surname}: ${JSON.stringify(names)}`;
    }
    return args['sex'] === sex ? null : `add_person sex is ${JSON.stringify(args['sex'])}, expected "${sex}"`;
  };
}

export function relative(
  relation: 'child' | 'spouse' | 'parent' | 'sibling',
  anchorId: string,
  sex: 'M' | 'F' | 'U',
): (args: Record<string, unknown>) => string | null {
  return (args) => {
    const person = args['person'] as Record<string, unknown> | undefined;
    if (args['relation'] !== relation) {
      return `add_relative relation is ${JSON.stringify(args['relation'])}, expected "${relation}"`;
    }
    if (args['anchorId'] !== anchorId) {
      return `add_relative anchorId is ${JSON.stringify(args['anchorId'])}, expected "${anchorId}"`;
    }
    return person?.['sex'] === sex
      ? null
      : `add_relative person sex is ${JSON.stringify(person?.['sex'])}, expected "${sex}"`;
  };
}

export function factAdd(
  ownerType: 'person' | 'family',
  ownerId: string,
  type: string,
): (args: Record<string, unknown>) => string | null {
  return (args) => {
    if (args['ownerType'] !== ownerType) {
      return `add_fact ownerType is ${JSON.stringify(args['ownerType'])}, expected "${ownerType}"`;
    }
    if (args['ownerId'] !== ownerId) {
      return `add_fact ownerId is ${JSON.stringify(args['ownerId'])}, expected "${ownerId}"`;
    }
    return args['type'] === type ? null : `add_fact type is ${JSON.stringify(args['type'])}, expected "${type}"`;
  };
}

export function queryFact(
  factType: string | undefined,
  expected: {
    sex?: 'M' | 'F';
    factValuePart?: string;
    dateBeforePart?: string;
    dateAfterPart?: string;
  } = {},
): (args: Record<string, unknown>) => string | null {
  const textArg = (args: Record<string, unknown>, key: string): string => {
    const value = args[key];
    return typeof value === 'string' ? value.toLowerCase() : '';
  };
  return (args) => {
    if (expected.sex !== undefined && args['sex'] !== expected.sex) {
      return `query_persons sex is ${JSON.stringify(args['sex'])}, expected "${expected.sex}"`;
    }
    const actualType = textArg(args, 'factType').toUpperCase();
    if (factType !== undefined) {
      if (actualType !== factType.toUpperCase()) {
        return `query_persons factType is ${JSON.stringify(args['factType'])}, expected "${factType}"`;
      }
    } else if (actualType !== '' && actualType !== 'BIRT') {
      return `query_persons factType is ${JSON.stringify(args['factType'])}, expected "BIRT" or omitted`;
    }
    if (expected.factValuePart !== undefined) {
      if (!textArg(args, 'factValue').includes(expected.factValuePart.toLowerCase())) {
        return `query_persons factValue is ${JSON.stringify(args['factValue'])}, expected to include "${expected.factValuePart}"`;
      }
    }
    if (expected.dateBeforePart !== undefined) {
      if (!textArg(args, 'dateBefore').includes(expected.dateBeforePart.toLowerCase())) {
        return `query_persons dateBefore is ${JSON.stringify(args['dateBefore'])}, expected to include "${expected.dateBeforePart}"`;
      }
    }
    if (expected.dateAfterPart !== undefined) {
      if (!textArg(args, 'dateAfter').includes(expected.dateAfterPart.toLowerCase())) {
        return `query_persons dateAfter is ${JSON.stringify(args['dateAfter'])}, expected to include "${expected.dateAfterPart}"`;
      }
    }
    return null;
  };
}

export function addRelativeExisting(
  relation: 'child' | 'spouse' | 'parent' | 'sibling',
  anchorId: string,
  relativeId: string,
): (args: Record<string, unknown>) => string | null {
  return (args) => {
    if (args['relation'] !== relation) {
      return `add_relative relation is ${JSON.stringify(args['relation'])}, expected "${relation}"`;
    }
    if (args['anchorId'] !== anchorId) {
      return `add_relative anchorId is ${JSON.stringify(args['anchorId'])}, expected "${anchorId}"`;
    }
    return args['relativeId'] === relativeId
      ? null
      : `add_relative relativeId is ${JSON.stringify(args['relativeId'])}, expected "${relativeId}"`;
  };
}

export function addRelativeSpousePair(left: string, right: string): (args: Record<string, unknown>) => string | null {
  return (args) => {
    if (args['relation'] !== 'spouse') {
      return `add_relative relation is ${JSON.stringify(args['relation'])}, expected "spouse"`;
    }
    const anchor = args['anchorId'];
    const relative = args['relativeId'];
    const pairOk = (anchor === left && relative === right) || (anchor === right && relative === left);
    return pairOk
      ? null
      : `add_relative linked ${JSON.stringify(anchor)} and ${JSON.stringify(relative)}, expected "${left}" and "${right}"`;
  };
}

export function factIdCheck(tool: string, factId: string): (args: Record<string, unknown>) => string | null {
  return (args) =>
    args['factId'] === factId ? null : `${tool} factId is ${JSON.stringify(args['factId'])}, expected "${factId}"`;
}

export function familyChildRemoved(
  familyId: string,
  childId: string,
  linkId: string,
): (args: Record<string, unknown>) => string | null {
  return (args) => {
    if (args['familyId'] !== familyId) {
      return `update_family familyId is ${JSON.stringify(args['familyId'])}, expected "${familyId}"`;
    }
    const removed = args['removeChildren'];
    if (!Array.isArray(removed)) {
      return `update_family removeChildren is ${JSON.stringify(removed)}, expected an array`;
    }
    const entry = (removed as Array<Record<string, unknown>>).find((item) => item['childId'] === childId);
    if (entry === undefined) {
      return `update_family removeChildren does not include child ${childId}`;
    }
    return entry['linkId'] === linkId
      ? null
      : `update_family linkId is ${JSON.stringify(entry['linkId'])}, expected "${linkId}"`;
  };
}

export function familyRelationUpdate(
  familyId: string,
  childId: string,
  parentId: string,
  relation: string,
): (args: Record<string, unknown>) => string | null {
  return (args) => {
    if (args['familyId'] !== familyId) {
      return `update_family familyId is ${JSON.stringify(args['familyId'])}, expected "${familyId}"`;
    }
    const relations = args['childRelations'];
    if (!Array.isArray(relations)) {
      return `update_family childRelations is ${JSON.stringify(relations)}, expected an array`;
    }
    const found = (relations as Array<Record<string, unknown>>).find(
      (entry) => entry['childId'] === childId && entry['parentId'] === parentId,
    );
    if (found === undefined) {
      return `update_family childRelations does not include child ${childId} and parent ${parentId}`;
    }
    return found['relation'] === relation
      ? null
      : `update_family relation is ${JSON.stringify(found['relation'])}, expected "${relation}"`;
  };
}

// --- state predicates ---------------------------------------------------------

/**
 * Finds a person whose given name contains one of `givenAlts` and whose
 * surname contains one of `surnameAlts` (lowercase substring match; an empty
 * alternative matches anything). Russian and English spellings can both be
 * listed, since the model is free to pick either.
 */
export function personNamed(
  repo: RecordRepository,
  givenAlts: string[],
  surnameAlts: string[] = [''],
): PersonRecord | undefined {
  return repo.listAllPersons().find((person) =>
    person.names.some((name) => {
      const given = [name.givenName, name.middleName]
        .filter((value): value is string => value !== undefined)
        .join(' ')
        .toLowerCase();
      const surname = (name.surname ?? '').toLowerCase();
      return (
        givenAlts.some((alt) => given.includes(alt.toLowerCase())) &&
        surnameAlts.some((alt) => surname.includes(alt.toLowerCase()))
      );
    }),
  );
}

export function findPersonId(
  repo: RecordRepository,
  givenAlts: string[],
  surnameAlts: string[] = [''],
): string | undefined {
  return personNamed(repo, givenAlts, surnameAlts)?.id;
}

/** A family where `parentId` is a parent and a person matching the patterns is a child. */
export function familyWithChild(repo: RecordRepository, parentId: string, childGivenAlts: string[]): boolean {
  const childId = findPersonId(repo, childGivenAlts);
  if (childId === undefined) {
    return false;
  }
  return repo.listFamilies().some((family) => family.partners.includes(parentId) && family.children.includes(childId));
}

/** A family where `anchorId` and a person matching the patterns are both parents (spouse link). */
export function familyWithSpouse(repo: RecordRepository, anchorId: string, spouseGivenAlts: string[]): boolean {
  const spouseId = findPersonId(repo, spouseGivenAlts);
  if (spouseId === undefined) {
    return false;
  }
  return repo.listFamilies().some((family) => family.partners.includes(anchorId) && family.partners.includes(spouseId));
}

export function sameText(left: string | undefined, right: string): boolean {
  return (left ?? '').trim().toLowerCase() === right.trim().toLowerCase();
}

export function factPlaceText(
  repo: RecordRepository,
  fact: { placeId?: string | undefined } | undefined,
): string | undefined {
  return fact?.placeId === undefined ? undefined : repo.getPlace(fact.placeId)?.place;
}

export function factContainsText(fact: { value?: string | undefined } | undefined, part: string): boolean {
  return (fact?.value ?? '').toLowerCase().includes(part.toLowerCase());
}

export function textField(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** Finds a person with a structured name matching the requested fields. */
export function personWithStructuredName(
  repo: RecordRepository,
  expected: { givenName: string; patronymic?: string; surname?: string; type?: string },
): PersonRecord | undefined {
  return repo
    .listAllPersons()
    .find((person) =>
      person.names.some(
        (name) =>
          sameText(name.givenName, expected.givenName) &&
          (expected.patronymic === undefined || sameText(name.patronymic, expected.patronymic)) &&
          (expected.surname === undefined || sameText(name.surname, expected.surname)) &&
          (expected.type === undefined ? name.type === undefined : name.type === expected.type),
      ),
    );
}

/** Checks the displayed name order and that the structured parts are in the right fields. */
export function checkStructuredName(
  repo: RecordRepository,
  expected: { givenName: string; patronymic: string; surname: string; label: string },
  options: { type?: string } = {},
): string[] {
  const person = personWithStructuredName(repo, {
    givenName: expected.givenName,
    patronymic: expected.patronymic,
    surname: expected.surname,
    ...(options.type !== undefined ? { type: options.type } : {}),
  });
  if (person === undefined) {
    return [
      `${expected.label} does not have a ${options.type ?? 'untyped'} name with givenName="${expected.givenName}", patronymic="${expected.patronymic}", surname="${expected.surname}"`,
    ];
  }
  if (options.type === undefined) {
    const display = personDisplayName(person);
    if (display !== `${expected.givenName} ${expected.patronymic} ${expected.surname}`) {
      return [
        `${expected.label} displays as "${display ?? ''}", expected "${expected.givenName} ${expected.patronymic} ${expected.surname}"`,
      ];
    }
  }
  return [];
}

// --- scenarios -----------------------------------------------------------------
