// Eval scenarios for the local "Dóru AI" model gate (see eval-ai.test.ts).
// Each scenario drives the agent against a seeded tree through the real tool
// set (`doruTools` / `AgentToolBackend`), then checks the expected tool calls
// and the final tree state. Prompts mix English and Russian on purpose: the
// shipped model must handle both.
import {
  formatDateValueText,
  personDisplayName,
  stampNewRecord,
  type FamilyRecord,
  type NewRecord,
  type PersonRecord,
} from '@doru/domain';
import {
  OpQueue,
  addFamilyOp,
  addPersonOp,
  type SqliteRecordRepository,
  type RecordRepository,
} from '@doru/store/internal';

/** A tool call that must appear, in order, as a subsequence of the run. */
interface ExpectedCall {
  name: string;
  /** Returns a failure message, or null when the arguments are as expected. */
  check?: (args: Record<string, unknown>) => string | null;
}

export interface EvalScenario {
  id: string;
  /** The user message that starts the conversation. */
  prompt: string;
  /**
   * Optional follow-up user messages. Each one starts a new agent run with
   * the previous user/assistant text as the transcript — the same way the app
   * replays a chat session (tool calls and results are not replayed across
   * turns).
   */
  followUps?: string[];
  /** Which seed tree to use. Seeds match the prompt's language so that
   *  search results are real — the repository search does no transliteration,
   *  and a Latin query against a Cyrillic tree would push the model toward
   *  guessing ids instead of reading them from tool results. */
  seed: 'ru' | 'en' | 'empty' | 'fix';
  /** Expected tool calls (subsequence; extra calls are allowed). */
  mustCall: ExpectedCall[];
  /** Reject any tool call outside query/get reads. */
  readOnly?: boolean;
  /** Hard gate: assertions on the tree after the run. Returns failure messages. */
  checkState: (repo: RecordRepository) => string[];
  /** Soft metric: final text should contain at least one of these (case-insensitive). */
  mentions?: string[];
}

/** Seed trees: five persons, person @I1@ is the father of @I5@. */
interface Seed {
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
}

const SEEDS: Record<'ru' | 'en' | 'fix', Seed> = {
  ru: {
    persons: [
      {
        id: '@I1@',
        names: [
          {
            id: 'N1',
            givenName: 'Иван',
            surname: 'Петров',
          },
        ],
        sex: 'M',
        facts: [],
      },
      {
        id: '@I2@',
        names: [
          {
            id: 'N2',
            givenName: 'Мария',
            surname: 'Сидорова',
          },
        ],
        sex: 'F',
        facts: [
          {
            id: '@IF1@',
            personId: '@I2@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1840 } },
          },
          { id: '@IF2@', personId: '@I2@', type: 'OCCU', value: 'Учитель' },
        ],
      },
      {
        id: '@I3@',
        names: [
          {
            id: 'N3',
            givenName: 'Анна',
            surname: 'Ковалёва',
          },
          {
            id: 'N3A',
            type: 'aka',
            givenName: 'Аня',
          },
        ],
        sex: 'F',
        facts: [
          {
            id: '@IF3@',
            personId: '@I3@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1870 } },
          },
        ],
      },
      {
        id: '@I4@',
        names: [
          {
            id: 'N4',
            givenName: 'Борис',
            surname: 'Иванов',
          },
        ],
        sex: 'M',
        facts: [
          {
            id: '@IF4@',
            personId: '@I4@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1825 } },
          },
          { id: '@IF5@', personId: '@I4@', type: 'OCCU', value: 'Фермер' },
        ],
      },
      {
        id: '@I5@',
        names: [
          {
            id: 'N5',
            givenName: 'Пётр',
            surname: 'Петров',
          },
        ],
        sex: 'M',
        facts: [
          {
            id: '@IF6@',
            personId: '@I5@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1860 } },
          },
        ],
      },
    ],
    families: [{ id: '@F1@', partners: ['@I1@'], children: ['@I5@'] }],
  },
  en: {
    persons: [
      {
        id: '@I1@',
        names: [
          {
            id: 'N1',
            givenName: 'Ivan',
            surname: 'Petrov',
          },
        ],
        sex: 'M',
        facts: [],
      },
      {
        id: '@I2@',
        names: [
          {
            id: 'N2',
            givenName: 'Maria',
            surname: 'Sidorova',
          },
        ],
        sex: 'F',
        facts: [
          {
            id: '@IF1@',
            personId: '@I2@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1840 } },
          },
          { id: '@IF2@', personId: '@I2@', type: 'OCCU', value: 'Teacher' },
        ],
      },
      {
        id: '@I3@',
        names: [
          {
            id: 'N3',
            givenName: 'Anna',
            surname: 'Kovaleva',
          },
          {
            id: 'N3A',
            type: 'aka',
            givenName: 'Anya',
          },
        ],
        sex: 'F',
        facts: [
          {
            id: '@IF3@',
            personId: '@I3@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1870 } },
          },
        ],
      },
      {
        id: '@I4@',
        names: [
          {
            id: 'N4',
            givenName: 'Boris',
            surname: 'Ivanov',
          },
        ],
        sex: 'M',
        facts: [
          {
            id: '@IF4@',
            personId: '@I4@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1825 } },
          },
          { id: '@IF5@', personId: '@I4@', type: 'OCCU', value: 'Farmer' },
        ],
      },
      {
        id: '@I5@',
        names: [
          {
            id: 'N5',
            givenName: 'Pyotr',
            surname: 'Petrov',
          },
        ],
        sex: 'M',
        facts: [
          {
            id: '@IF6@',
            personId: '@I5@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1860 } },
          },
        ],
      },
    ],
    families: [{ id: '@F1@', partners: ['@I1@'], children: ['@I5@'] }],
  },
  fix: {
    persons: [
      {
        id: '@FIX1@',
        names: [
          {
            id: 'FIXN1',
            givenName: 'Сергей',
            surname: 'Кузнецов',
            nameSuffix: 'Олегович',
          },
        ],
        sex: 'M',
        facts: [
          {
            id: '@FIXF1@',
            personId: '@FIX1@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1988, month: 'AUG', day: 15 } },
          },
        ],
      },
    ],
    families: [],
  },
};

export function seedFixture(queue: OpQueue, repo: SqliteRecordRepository, seed: 'ru' | 'en' | 'empty' | 'fix'): void {
  if (seed === 'empty') {
    return;
  }
  for (const person of SEEDS[seed].persons) {
    queue.apply(addPersonOp(stampNewRecord(person, 0)), { repo });
  }
  for (const family of SEEDS[seed].families) {
    queue.apply(addFamilyOp(stampNewRecord(family, 0)), { repo });
  }
}

// --- argument predicates ----------------------------------------------------

function queryHasAny(words: string[]): (args: Record<string, unknown>) => string | null {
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

function querySex(sex: 'M' | 'F'): (args: Record<string, unknown>) => string | null {
  return (args) =>
    args['sex'] === sex ? null : `query_persons sex is ${JSON.stringify(args['sex'])}, expected "${sex}"`;
}

function getPersonOf(personId: string): (args: Record<string, unknown>) => string | null {
  return (args) =>
    args['personId'] === personId
      ? null
      : `get_person personId is ${JSON.stringify(args['personId'])}, expected "${personId}"`;
}

function personAdd(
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

function relative(
  relation: 'child' | 'spouse' | 'parent',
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

function factAdd(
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

function queryFact(
  factType: string | undefined,
  expected: { factValuePart?: string; dateBeforePart?: string; dateAfterPart?: string } = {},
): (args: Record<string, unknown>) => string | null {
  const textArg = (args: Record<string, unknown>, key: string): string => {
    const value = args[key];
    return typeof value === 'string' ? value.toLowerCase() : '';
  };
  return (args) => {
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

function familyRelationUpdate(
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
function personNamed(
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

function findPersonId(repo: RecordRepository, givenAlts: string[], surnameAlts: string[] = ['']): string | undefined {
  return personNamed(repo, givenAlts, surnameAlts)?.id;
}

/** A family where `parentId` is a parent and a person matching the patterns is a child. */
function familyWithChild(repo: RecordRepository, parentId: string, childGivenAlts: string[]): boolean {
  const childId = findPersonId(repo, childGivenAlts);
  if (childId === undefined) {
    return false;
  }
  return repo.listFamilies().some((family) => family.partners.includes(parentId) && family.children.includes(childId));
}

/** A family where `anchorId` and a person matching the patterns are both parents (spouse link). */
function familyWithSpouse(repo: RecordRepository, anchorId: string, spouseGivenAlts: string[]): boolean {
  const spouseId = findPersonId(repo, spouseGivenAlts);
  if (spouseId === undefined) {
    return false;
  }
  return repo.listFamilies().some((family) => family.partners.includes(anchorId) && family.partners.includes(spouseId));
}

function sameText(left: string | undefined, right: string): boolean {
  return (left ?? '').trim().toLowerCase() === right.trim().toLowerCase();
}

/** Finds a person with a structured name matching the requested fields. */
function personWithStructuredName(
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
function checkStructuredName(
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

export const EVAL_SCENARIOS: EvalScenario[] = [
  {
    id: 'stats_en',
    prompt: 'How many people are stored in this family tree?',
    seed: 'en',
    mustCall: [{ name: 'get_stats' }],
    checkState: () => [],
    mentions: ['5', 'five'],
  },
  {
    id: 'query_ivan_ru',
    prompt: 'Найди в дереве Ивана Петрова.',
    seed: 'ru',
    mustCall: [{ name: 'query_persons', check: queryHasAny(['иван', 'петров']) }],
    checkState: () => [],
    mentions: ['иван'],
  },
  {
    id: 'query_men_en',
    prompt: 'List all the men in the tree.',
    seed: 'en',
    mustCall: [{ name: 'query_persons', check: querySex('M') }],
    checkState: () => [],
    mentions: ['иван', 'борис', 'пётр', 'ivan', 'boris'],
  },
  {
    id: 'add_elena_ru',
    prompt: 'Добавь в дерево Елену Смирнову, женщину.',
    seed: 'ru',
    mustCall: [{ name: 'add_person', check: personAdd('Елена', 'Смирнова', 'F') }],
    checkState: (repo) =>
      personNamed(repo, ['елена'], ['смирнова'])?.sex === 'F'
        ? []
        : ['a person named Елена Смирнова (F) was not added to the tree'],
    mentions: ['елена'],
  },
  {
    id: 'add_wife_en',
    prompt: "Vera Volkova is Ivan Petrov's wife. Add her to the tree as his spouse.",
    seed: 'en',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['иван', 'петров', 'ivan']) },
      { name: 'add_relative', check: relative('spouse', '@I1@', 'F') },
    ],
    checkState: (repo) =>
      familyWithSpouse(repo, '@I1@', ['вера', 'vera'])
        ? []
        : ['no family links Ivan Petrov (@I1@) to his wife Vera Volkova'],
    mentions: ['вера', 'vera'],
  },
  {
    id: 'add_son_ru',
    prompt: 'У Ивана Петрова родился сын Алексей. Добавь его в дерево.',
    seed: 'ru',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['иван', 'петров']) },
      { name: 'add_relative', check: relative('child', '@I1@', 'M') },
    ],
    checkState: (repo) =>
      familyWithChild(repo, '@I1@', ['алексей', 'alexey'])
        ? []
        : ['no family links Ivan Petrov (@I1@) to his son Alexey'],
    mentions: ['алексей', 'alexey'],
  },
  {
    id: 'add_father_en',
    prompt: 'Add Dmitry Petrov as the father of Boris Ivanov.',
    seed: 'en',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['борис', 'boris']) },
      { name: 'add_relative', check: relative('parent', '@I4@', 'M') },
    ],
    checkState: (repo) => {
      const dmitryId = findPersonId(repo, ['дмитрий', 'dmitry']);
      if (dmitryId === undefined) {
        return ['a person named Dmitry Petrov was not added'];
      }
      return repo
        .listFamilies()
        .some((family) => family.partners.includes(dmitryId) && family.children.includes('@I4@'))
        ? []
        : ['no family links Dmitry Petrov as the parent of Boris Ivanov (@I4@)'];
    },
    mentions: ['дмитрий', 'dmitry'],
  },
  {
    id: 'multi_son_ru',
    prompt: 'Найди Ивана Петрова и добавь его сына Николая.',
    seed: 'ru',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['иван', 'петров']) },
      { name: 'add_relative', check: relative('child', '@I1@', 'M') },
    ],
    checkState: (repo) =>
      familyWithChild(repo, '@I1@', ['николай', 'nikolay'])
        ? []
        : ['no family links Ivan Petrov (@I1@) to his son Nikolay'],
    mentions: ['николай', 'nikolay'],
  },
  {
    id: 'fact_birth_en',
    prompt: 'Record that Ivan Petrov was born about 1890.',
    seed: 'en',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['иван', 'петров', 'ivan', 'petrov']) },
      { name: 'add_fact', check: factAdd('person', '@I1@', 'BIRT') },
    ],
    checkState: (repo) => {
      const person = repo.getPerson('@I1@');
      const birth = person?.facts.find((fact) => fact.type === 'BIRT');
      if (birth === undefined) {
        return ['no BIRT fact was added to Ivan Petrov (@I1@)'];
      }
      return birth.date?.component?.year === 1890 && birth.date.kind === 'about'
        ? []
        : ['the BIRT fact does not carry an about-1890 date'];
    },
  },
  {
    id: 'query_born_before_en',
    prompt: 'List everyone born before 1850.',
    seed: 'en',
    mustCall: [{ name: 'query_persons', check: queryFact(undefined, { dateBeforePart: '1850' }) }],
    checkState: (repo) =>
      repo.countPersons() === SEEDS.en.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['maria', 'boris', 'мария', 'борис'],
  },
  {
    id: 'query_occupation_en',
    prompt: 'Who worked as a teacher?',
    seed: 'en',
    mustCall: [{ name: 'query_persons', check: queryFact('OCCU', { factValuePart: 'teacher' }) }],
    checkState: (repo) =>
      repo.countPersons() === SEEDS.en.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['maria', 'мария'],
  },
  {
    id: 'children_of_ivan_ru',
    prompt: 'Кто дети Ивана Петрова?',
    seed: 'ru',
    mustCall: [{ name: 'get_person', check: getPersonOf('@I1@') }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.ru.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['пётр', 'петр', 'pyotr'],
  },
  {
    id: 'parents_of_pyotr_en',
    prompt: 'Who are the parents of Pyotr Petrov?',
    seed: 'en',
    mustCall: [{ name: 'get_person', check: getPersonOf('@I5@') }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.en.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['ivan', 'иван'],
  },
  {
    id: 'no_spouse_ivan_en',
    prompt: 'Does Ivan Petrov have a spouse in this tree?',
    seed: 'en',
    mustCall: [{ name: 'get_person', check: getPersonOf('@I1@') }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.en.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: [
      'no spouse',
      'no wife',
      'no partner',
      'not married',
      'unmarried',
      'does not have a spouse',
      "doesn't have a spouse",
      'нет супруг',
    ],
  },
  {
    id: 'remove_name_en',
    prompt: "Remove the extra alias 'Anya' from Anna Kovaleva.",
    seed: 'en',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['anna', 'kovaleva']) },
      {
        name: 'update_person',
        check: (args) => {
          const ids = args['removeNameIds'];
          return Array.isArray(ids) && ids.includes('N3A')
            ? null
            : `update_person removeNameIds is ${JSON.stringify(ids)}, expected to include "N3A"`;
        },
      },
    ],
    checkState: (repo) => {
      const person = repo.getPerson('@I3@');
      return person !== undefined && person.names.length === 1 && person.names[0]?.id === 'N3'
        ? []
        : ['the alias name N3A was not removed from Anna Kovaleva (@I3@)'];
    },
  },
  {
    id: 'family_relation_en',
    prompt: "In Ivan Petrov's family, mark Pyotr Petrov as the adopted child of Ivan Petrov.",
    seed: 'en',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['ivan', 'petrov', 'иван', 'петров']) },
      {
        name: 'update_family',
        check: familyRelationUpdate('@F1@', '@I5@', '@I1@', 'adopted'),
      },
    ],
    checkState: (repo) => {
      const link = repo.getFamily('@F1@')?.childLinks?.find((entry) => entry.childId === '@I5@');
      return link?.parent1Relation === 'adopted'
        ? []
        : ['the child relation of Pyotr Petrov (@I5@) in family @F1@ is not adopted'];
    },
  },
  {
    id: 'link_existing_spouse_en',
    prompt: "Find Ivan Petrov and Maria Sidorova, then link Maria as Ivan's spouse without creating a new person.",
    seed: 'en',
    mustCall: [
      {
        name: 'add_relative',
        check: (args) => {
          if (args['relation'] !== 'spouse') {
            return `add_relative relation is ${JSON.stringify(args['relation'])}, expected "spouse"`;
          }
          if (args['anchorId'] !== '@I1@') {
            return `add_relative anchorId is ${JSON.stringify(args['anchorId'])}, expected "@I1@"`;
          }
          return args['relativeId'] === '@I2@'
            ? null
            : `add_relative relativeId is ${JSON.stringify(args['relativeId'])}, expected "@I2@"`;
        },
      },
    ],
    checkState: (repo) =>
      repo.listFamilies().some((family) => family.partners.includes('@I1@') && family.partners.includes('@I2@')) &&
      repo.countPersons() === SEEDS.en.persons.length
        ? []
        : ["no family links Maria Sidorova (@I2@) as Ivan Petrov's (@I1@) spouse, or a new person was created"],
  },
  {
    id: 'not_found_en',
    prompt: 'What do you know about Zelda Nobody in this tree?',
    seed: 'en',
    mustCall: [{ name: 'query_persons' }],
    checkState: (repo) =>
      repo.countPersons() === SEEDS.en.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['not found', 'no one', 'no person', 'nothing', 'нет так'],
  },
  {
    // Multi-turn Russian family dialogue on an empty tree: structured name
    // parts, parents, and a mother's maiden name. Each follow-up is a new run
    // with only user/assistant text replayed, exactly like the app.
    id: 'family_dialogue_ru',
    prompt: 'добавь меня Кузнецов Сергей Олегович, др 15 08 1988 в Самаре',
    followUps: [
      'добавь моих родителей: отец Олег Николаевич Кузнецов, мать Татьяна Ивановна Кузнецова',
      'у матери девичья фамилия Зайцева, добавь её',
    ],
    seed: 'empty',
    mustCall: [{ name: 'add_person' }, { name: 'add_relative' }, { name: 'update_person' }],
    checkState: (repo) => {
      const failures: string[] = [];
      const self = personWithStructuredName(repo, {
        givenName: 'Сергей',
        patronymic: 'Олегович',
        surname: 'Кузнецов',
      });
      if (self === undefined) {
        failures.push('Сергей Олегович Кузнецов was not stored with the right given name, patronymic and surname');
      } else {
        failures.push(
          ...checkStructuredName(repo, {
            label: 'Сергей',
            givenName: 'Сергей',
            patronymic: 'Олегович',
            surname: 'Кузнецов',
          }),
        );
        const sameName = repo
          .listAllPersons()
          .filter((person) =>
            person.names.some((name) => sameText(name.givenName, 'Сергей') && sameText(name.surname, 'Кузнецов')),
          );
        if (sameName.length !== 1) {
          failures.push(`the tree has ${sameName.length} copies of Сергей Кузнецов instead of 1`);
        }
        const untypedNames = self.names.filter((name) => name.type === undefined);
        if (untypedNames.length !== 1) {
          failures.push(`Сергей has ${untypedNames.length} untyped names instead of 1: ${JSON.stringify(self.names)}`);
        }
        const birth = self.facts.find((fact) => fact.type === 'BIRT');
        if (birth === undefined) {
          failures.push('Сергей has no BIRT fact');
        } else if (formatDateValueText(birth.date) !== '15 AUG 1988') {
          failures.push(
            `Сергей BIRT date is ${JSON.stringify(formatDateValueText(birth.date))}, expected "15 AUG 1988"`,
          );
        }
      }

      const father = personWithStructuredName(repo, {
        givenName: 'Олег',
        patronymic: 'Николаевич',
        surname: 'Кузнецов',
      });
      const mother = personWithStructuredName(repo, {
        givenName: 'Татьяна',
        patronymic: 'Ивановна',
        surname: 'Кузнецова',
      });
      if (father === undefined) {
        failures.push('father Олег Николаевич Кузнецов was not stored with the right name fields');
      } else {
        failures.push(
          ...checkStructuredName(repo, {
            label: 'Father',
            givenName: 'Олег',
            patronymic: 'Николаевич',
            surname: 'Кузнецов',
          }),
        );
      }
      if (mother === undefined) {
        failures.push('mother Татьяна Ивановна Кузнецова was not stored with the right name fields');
      } else {
        failures.push(
          ...checkStructuredName(repo, {
            label: 'Mother',
            givenName: 'Татьяна',
            patronymic: 'Ивановна',
            surname: 'Кузнецова',
          }),
        );
        const maiden = mother.names.find((name) => name.type === 'maiden' && sameText(name.surname, 'Зайцева'));
        if (maiden === undefined) {
          failures.push(`Mother has no maiden name with surname "Зайцева": ${JSON.stringify(mother.names)}`);
        }
      }
      if (self !== undefined && father !== undefined && mother !== undefined) {
        const linked = repo
          .listFamilies()
          .some(
            (family) =>
              family.children.includes(self.id) &&
              family.partners.includes(father.id) &&
              family.partners.includes(mother.id),
          );
        if (!linked) {
          failures.push('Sergey is not a child in one family with both his father and mother as partners');
        }
      }
      return failures;
    },
  },
  {
    // Correcting a stored name must patch the existing name id — including
    // clearing the wrong old field — instead of adding a second untyped name.
    id: 'fix_patronymic_ru',
    prompt:
      'У Сергея Кузнецова в карточке отчество попало в суффикс. Исправь запись: имя Сергей, отчество Олегович, фамилия Кузнецов, без суффикса.',
    seed: 'fix',
    mustCall: [
      { name: 'get_person', check: getPersonOf('@FIX1@') },
      {
        name: 'update_person',
        check: (args) => {
          const names = args['names'];
          if (!Array.isArray(names)) {
            return `update_person names is ${JSON.stringify(names)}, expected an array`;
          }
          const edit = (names as Array<Record<string, unknown>>).find((entry) => entry['id'] === 'FIXN1');
          if (edit === undefined) {
            return `update_person names does not edit existing name FIXN1: ${JSON.stringify(names)}`;
          }
          if (edit['patronymic'] !== 'Олегович') {
            return `update_person patronymic is ${JSON.stringify(edit['patronymic'])}, expected "Олегович"`;
          }
          return null;
        },
      },
    ],
    checkState: (repo) => {
      const person = repo.getPerson('@FIX1@');
      if (person === undefined) {
        return ['person @FIX1@ disappeared'];
      }
      const failures: string[] = [];
      const untypedNames = person.names.filter((name) => name.type === undefined);
      if (untypedNames.length !== 1) {
        failures.push(`Сергей has ${untypedNames.length} untyped names instead of 1: ${JSON.stringify(person.names)}`);
      }
      failures.push(
        ...checkStructuredName(repo, {
          label: 'Сергей',
          givenName: 'Сергей',
          patronymic: 'Олегович',
          surname: 'Кузнецов',
        }),
      );
      const name = person.names[0];
      if (name?.nameSuffix !== undefined && name.nameSuffix !== '') {
        failures.push(`nameSuffix was not cleared: ${JSON.stringify(name.nameSuffix)}`);
      }
      return failures;
    },
  },
];
