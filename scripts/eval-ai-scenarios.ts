// Eval scenarios for the local "Dóru AI" model gate (see eval-ai.test.ts).
// Each scenario drives the agent against a seeded tree through the real tool
// set (`doruTools` / `AgentToolBackend`), then checks the expected tool calls
// and the final tree state. Prompts mix English and Russian on purpose: the
// shipped model must handle both.
import {
  formatDateValueText,
  personDisplayName,
  stampNewRecord,
  type FactRecord,
  type FamilyRecord,
  type NewRecord,
  type PersonRecord,
  type PlaceRecord,
} from '@doru/domain';
import {
  OpQueue,
  addFactOp,
  addFamilyOp,
  addPersonOp,
  addPlaceOp,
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
  seed: 'ru' | 'en' | 'empty' | 'fix' | 'rich_ru' | 'rich_en';
  /** Expected tool calls (subsequence; extra calls are allowed). */
  mustCall: ExpectedCall[];
  /** Reject any tool call outside query/get reads. */
  readOnly?: boolean;
  /** Hard gate: assertions on the tree after the run. Returns failure messages. */
  checkState: (repo: RecordRepository) => string[];
  /** Soft metric: final text should contain at least one of these (case-insensitive). */
  mentions?: string[];
  /** Soft metric: final text should contain all of these (case-insensitive). */
  mentionsAll?: string[];
}

/** Seed trees: five persons, person @I1@ is the father of @I5@. */
interface Seed {
  places?: NewRecord<PlaceRecord>[];
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  facts?: FactRecord[];
}

const RICH_PLACES_RU: NewRecord<PlaceRecord>[] = [
  { id: '@PL1@', place: 'Москва' },
  { id: '@PL2@', place: 'Тула' },
  { id: '@PL3@', place: 'Казань' },
];

const RICH_PLACES_EN: NewRecord<PlaceRecord>[] = [
  { id: '@PL1@', place: 'Moscow' },
  { id: '@PL2@', place: 'Tula' },
  { id: '@PL3@', place: 'Kazan' },
];

const SEEDS: Record<'ru' | 'en' | 'fix' | 'rich_ru' | 'rich_en', Seed> = {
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
  rich_ru: {
    places: RICH_PLACES_RU,
    persons: [
      {
        id: '@R1@',
        names: [{ id: 'N1', givenName: 'Дмитрий', patronymic: 'Николаевич', surname: 'Соколов' }],
        sex: 'M',
        facts: [
          {
            id: '@RF1B@',
            personId: '@R1@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1950, month: 'MAR', day: 12 } },
            placeId: '@PL1@',
          },
          { id: '@RF1O@', personId: '@R1@', type: 'OCCU', value: 'Инженер' },
        ],
      },
      {
        id: '@R2@',
        names: [
          { id: 'N2', givenName: 'Ольга', patronymic: 'Ивановна', surname: 'Соколова' },
          { id: 'N2M', type: 'maiden', givenName: 'Ольга', patronymic: 'Ивановна', surname: 'Смирнова' },
        ],
        sex: 'F',
        facts: [
          {
            id: '@RF2B@',
            personId: '@R2@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1952, month: 'MAY', day: 5 } },
            placeId: '@PL2@',
          },
          { id: '@RF2O@', personId: '@R2@', type: 'OCCU', value: 'Учитель' },
        ],
      },
      {
        id: '@R3@',
        names: [{ id: 'N3', givenName: 'Павел', patronymic: 'Дмитриевич', surname: 'Соколов' }],
        sex: 'M',
        facts: [
          {
            id: '@RF3B@',
            personId: '@R3@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1975, month: 'JAN', day: 20 } },
            placeId: '@PL1@',
          },
          { id: '@RF3O@', personId: '@R3@', type: 'OCCU', value: 'Программист' },
        ],
      },
      {
        id: '@R4@',
        names: [{ id: 'N4', givenName: 'Екатерина', patronymic: 'Алексеевна', surname: 'Соколова' }],
        sex: 'F',
        facts: [
          {
            id: '@RF4B@',
            personId: '@R4@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1978, month: 'FEB', day: 14 } },
            placeId: '@PL3@',
          },
          { id: '@RF4O@', personId: '@R4@', type: 'OCCU', value: 'Врач' },
        ],
      },
      {
        id: '@R5@',
        names: [{ id: 'N5', givenName: 'Михаил', patronymic: 'Павлович', surname: 'Соколов' }],
        sex: 'M',
        facts: [
          {
            id: '@RF5B@',
            personId: '@R5@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 2000, month: 'SEP', day: 10 } },
            placeId: '@PL1@',
          },
        ],
      },
      {
        id: '@R6@',
        names: [{ id: 'N6', givenName: 'Софья', patronymic: 'Павловна', surname: 'Соколова' }],
        sex: 'F',
        facts: [
          {
            id: '@RF6B@',
            personId: '@R6@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 2003, month: 'DEC', day: 3 } },
            placeId: '@PL1@',
          },
        ],
      },
      {
        id: '@R7@',
        names: [{ id: 'N7', givenName: 'Алексей', patronymic: 'Петрович', surname: 'Орлов' }],
        sex: 'M',
        facts: [
          {
            id: '@RF7B@',
            personId: '@R7@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1972, month: 'JUL', day: 1 } },
            placeId: '@PL2@',
          },
          { id: '@RF7O@', personId: '@R7@', type: 'OCCU', value: 'Водитель' },
        ],
      },
      {
        id: '@R8@',
        names: [{ id: 'N8', givenName: 'Ирина', patronymic: 'Васильевна', surname: 'Белова' }],
        sex: 'U',
        facts: [],
      },
    ],
    families: [
      {
        id: '@RFAM1@',
        partners: ['@R1@', '@R2@'],
        children: ['@R3@'],
        childLinks: [{ id: '@RCL1@', childId: '@R3@', parent1Relation: 'birth', parent2Relation: 'birth' }],
      },
      {
        id: '@RFAM2@',
        partners: ['@R3@', '@R4@'],
        children: ['@R5@', '@R6@'],
        childLinks: [
          { id: '@RCL2@', childId: '@R5@', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: '@RCL3@', childId: '@R6@', parent1Relation: 'birth', parent2Relation: 'birth' },
        ],
      },
    ],
    facts: [
      {
        id: '@RFAM1M@',
        familyId: '@RFAM1@',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1972, month: 'AUG', day: 10 } },
        placeId: '@PL1@',
      },
      {
        id: '@RFAM2M@',
        familyId: '@RFAM2@',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1999, month: 'JUN', day: 15 } },
        placeId: '@PL3@',
      },
    ],
  },
  rich_en: {
    places: RICH_PLACES_EN,
    persons: [
      {
        id: '@R1@',
        names: [{ id: 'N1', givenName: 'Dmitry', patronymic: 'Nikolaevich', surname: 'Sokolov' }],
        sex: 'M',
        facts: [
          {
            id: '@RF1B@',
            personId: '@R1@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1950, month: 'MAR', day: 12 } },
            placeId: '@PL1@',
          },
          { id: '@RF1O@', personId: '@R1@', type: 'OCCU', value: 'Engineer' },
        ],
      },
      {
        id: '@R2@',
        names: [
          { id: 'N2', givenName: 'Olga', patronymic: 'Ivanovna', surname: 'Sokolova' },
          { id: 'N2M', type: 'maiden', givenName: 'Olga', patronymic: 'Ivanovna', surname: 'Smirnova' },
        ],
        sex: 'F',
        facts: [
          {
            id: '@RF2B@',
            personId: '@R2@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1952, month: 'MAY', day: 5 } },
            placeId: '@PL2@',
          },
          { id: '@RF2O@', personId: '@R2@', type: 'OCCU', value: 'Teacher' },
        ],
      },
      {
        id: '@R3@',
        names: [{ id: 'N3', givenName: 'Pavel', patronymic: 'Dmitrievich', surname: 'Sokolov' }],
        sex: 'M',
        facts: [
          {
            id: '@RF3B@',
            personId: '@R3@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1975, month: 'JAN', day: 20 } },
            placeId: '@PL1@',
          },
          { id: '@RF3O@', personId: '@R3@', type: 'OCCU', value: 'Software developer' },
        ],
      },
      {
        id: '@R4@',
        names: [{ id: 'N4', givenName: 'Ekaterina', patronymic: 'Alekseevna', surname: 'Sokolova' }],
        sex: 'F',
        facts: [
          {
            id: '@RF4B@',
            personId: '@R4@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1978, month: 'FEB', day: 14 } },
            placeId: '@PL3@',
          },
          { id: '@RF4O@', personId: '@R4@', type: 'OCCU', value: 'Doctor' },
        ],
      },
      {
        id: '@R5@',
        names: [{ id: 'N5', givenName: 'Mikhail', patronymic: 'Pavlovich', surname: 'Sokolov' }],
        sex: 'M',
        facts: [
          {
            id: '@RF5B@',
            personId: '@R5@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 2000, month: 'SEP', day: 10 } },
            placeId: '@PL1@',
          },
        ],
      },
      {
        id: '@R6@',
        names: [{ id: 'N6', givenName: 'Sofya', patronymic: 'Pavlovna', surname: 'Sokolova' }],
        sex: 'F',
        facts: [
          {
            id: '@RF6B@',
            personId: '@R6@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 2003, month: 'DEC', day: 3 } },
            placeId: '@PL1@',
          },
        ],
      },
      {
        id: '@R7@',
        names: [{ id: 'N7', givenName: 'Alexey', patronymic: 'Petrovich', surname: 'Orlov' }],
        sex: 'M',
        facts: [
          {
            id: '@RF7B@',
            personId: '@R7@',
            type: 'BIRT',
            date: { kind: 'exact', component: { year: 1972, month: 'JUL', day: 1 } },
            placeId: '@PL2@',
          },
          { id: '@RF7O@', personId: '@R7@', type: 'OCCU', value: 'Driver' },
        ],
      },
      {
        id: '@R8@',
        names: [{ id: 'N8', givenName: 'Irina', patronymic: 'Vasilyevna', surname: 'Belova' }],
        sex: 'U',
        facts: [],
      },
    ],
    families: [
      {
        id: '@RFAM1@',
        partners: ['@R1@', '@R2@'],
        children: ['@R3@'],
        childLinks: [{ id: '@RCL1@', childId: '@R3@', parent1Relation: 'birth', parent2Relation: 'birth' }],
      },
      {
        id: '@RFAM2@',
        partners: ['@R3@', '@R4@'],
        children: ['@R5@', '@R6@'],
        childLinks: [
          { id: '@RCL2@', childId: '@R5@', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: '@RCL3@', childId: '@R6@', parent1Relation: 'birth', parent2Relation: 'birth' },
        ],
      },
    ],
    facts: [
      {
        id: '@RFAM1M@',
        familyId: '@RFAM1@',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1972, month: 'AUG', day: 10 } },
        placeId: '@PL1@',
      },
      {
        id: '@RFAM2M@',
        familyId: '@RFAM2@',
        type: 'MARR',
        date: { kind: 'exact', component: { year: 1999, month: 'JUN', day: 15 } },
        placeId: '@PL3@',
      },
    ],
  },
};

export function seedFixture(
  queue: OpQueue,
  repo: SqliteRecordRepository,
  seed: 'ru' | 'en' | 'empty' | 'fix' | 'rich_ru' | 'rich_en',
): void {
  if (seed === 'empty') {
    return;
  }
  const data = SEEDS[seed];
  for (const place of data.places ?? []) {
    queue.apply(addPlaceOp(stampNewRecord(place, 0)), { repo });
  }
  for (const person of data.persons) {
    queue.apply(addPersonOp(stampNewRecord(person, 0)), { repo });
  }
  for (const family of data.families) {
    queue.apply(addFamilyOp(stampNewRecord(family, 0)), { repo });
  }
  for (const fact of data.facts ?? []) {
    queue.apply(addFactOp(fact), { repo });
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

function addRelativeExisting(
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

function addRelativeSpousePair(left: string, right: string): (args: Record<string, unknown>) => string | null {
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

function factIdCheck(tool: string, factId: string): (args: Record<string, unknown>) => string | null {
  return (args) =>
    args['factId'] === factId ? null : `${tool} factId is ${JSON.stringify(args['factId'])}, expected "${factId}"`;
}

function familyChildRemoved(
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

function factPlaceText(repo: RecordRepository, fact: { placeId?: string | undefined } | undefined): string | undefined {
  return fact?.placeId === undefined ? undefined : repo.getPlace(fact.placeId)?.place;
}

function factContainsText(fact: { value?: string | undefined } | undefined, part: string): boolean {
  return (fact?.value ?? '').toLowerCase().includes(part.toLowerCase());
}

function textField(value: unknown): string {
  return typeof value === 'string' ? value : '';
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
        } else {
          if (formatDateValueText(birth.date) !== '15 AUG 1988') {
            failures.push(
              `Сергей BIRT date is ${JSON.stringify(formatDateValueText(birth.date))}, expected "15 AUG 1988"`,
            );
          }
          const place = birth.placeId === undefined ? undefined : repo.getPlace(birth.placeId);
          if (place?.place !== 'Самара') {
            failures.push(`Сергей BIRT place is ${JSON.stringify(place?.place)}, expected "Самара"`);
          }
          if (birth.value !== undefined) {
            failures.push(
              `Сергей BIRT value is ${JSON.stringify(birth.value)}, expected no value because the city belongs in place`,
            );
          }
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
  // --- realistic rich-tree reads, searches, names and person edits ---
  {
    id: 'rich_stats_ru',
    prompt: 'Сколько людей в этом семейном дереве?',
    seed: 'rich_ru',
    mustCall: [{ name: 'get_stats' }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_ru.persons.length && repo.countFamilies() === SEEDS.rich_ru.families.length
        ? []
        : ['the tree changed, but this scenario is read-only'],
    mentions: ['8', 'восем'],
  },
  {
    id: 'rich_query_patronymic_ru',
    prompt: 'Кто в дереве носит отчество Дмитриевич?',
    seed: 'rich_ru',
    mustCall: [{ name: 'query_persons', check: queryHasAny(['дмитриевич']) }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_ru.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['павел'],
  },
  {
    id: 'rich_query_surname_ru',
    prompt: 'Найди всех Соколовых в дереве.',
    seed: 'rich_ru',
    mustCall: [{ name: 'query_persons', check: queryHasAny(['соколов']) }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_ru.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentionsAll: ['дмитрий', 'ольга', 'павел'],
  },
  {
    id: 'rich_query_occupation_ru',
    prompt: 'Кто в дереве работал врачом?',
    seed: 'rich_ru',
    mustCall: [{ name: 'query_persons', check: queryFact('OCCU', { factValuePart: 'врач' }) }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_ru.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['екатерина'],
  },
  {
    id: 'rich_query_dates_en',
    prompt: 'List people born after 1950 and before 1980.',
    seed: 'rich_en',
    mustCall: [
      {
        name: 'query_persons',
        check: queryFact(undefined, { dateAfterPart: '1950', dateBeforePart: '1980' }),
      },
    ],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_en.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentionsAll: ['olga', 'pavel', 'ekaterina', 'alexey'],
  },
  {
    id: 'rich_query_female_before_ru',
    prompt: 'Найди женщин, родившихся до 1960 года.',
    seed: 'rich_ru',
    mustCall: [
      {
        name: 'query_persons',
        check: queryFact(undefined, { sex: 'F', dateBeforePart: '1960' }),
      },
    ],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_ru.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['ольга'],
  },
  {
    id: 'rich_person_facts_ru',
    prompt: 'Какие факты известны о Дмитрии Соколове?',
    seed: 'rich_ru',
    mustCall: [{ name: 'get_person', check: getPersonOf('@R1@') }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_ru.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentionsAll: ['1950', 'инженер'],
  },
  {
    id: 'rich_person_names_ru',
    prompt: 'Какие имена записаны у Ольги Соколовой?',
    seed: 'rich_ru',
    mustCall: [{ name: 'get_person', check: getPersonOf('@R2@') }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_ru.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['смирнова'],
  },
  {
    id: 'rich_person_spouse_ru',
    prompt: 'Кто супруг Ольги Соколовой?',
    seed: 'rich_ru',
    mustCall: [{ name: 'get_person', check: getPersonOf('@R2@') }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_ru.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['дмитрий'],
  },
  {
    id: 'rich_family_marriage_en',
    prompt: 'When did Dmitry and Olga Sokolov marry?',
    seed: 'rich_en',
    mustCall: [{ name: 'query_persons' }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_en.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentions: ['1972'],
  },
  {
    id: 'rich_children_en',
    prompt: 'Who are the children of Pavel and Ekaterina Sokolov?',
    seed: 'rich_en',
    mustCall: [{ name: 'query_persons' }],
    readOnly: true,
    checkState: (repo) =>
      repo.countPersons() === SEEDS.rich_en.persons.length ? [] : ['the tree changed, but this scenario is read-only'],
    mentionsAll: ['mikhail', 'sofya'],
  },
  {
    id: 'add_person_ru_patronymic',
    prompt: 'Добавь в дерево Сергея Ивановича Морозова, мужчину.',
    seed: 'rich_ru',
    mustCall: [{ name: 'add_person', check: personAdd('Сергей', 'Морозов', 'M') }],
    checkState: (repo) => {
      const failures = checkStructuredName(repo, {
        label: 'Сергей',
        givenName: 'Сергей',
        patronymic: 'Иванович',
        surname: 'Морозов',
      });
      const person = personWithStructuredName(repo, {
        givenName: 'Сергей',
        patronymic: 'Иванович',
        surname: 'Морозов',
      });
      if (person?.sex !== 'M') {
        failures.push(`Сергей Морозов sex is ${JSON.stringify(person?.sex)}, expected "M"`);
      }
      return failures;
    },
    mentions: ['сергей'],
  },
  {
    id: 'add_person_en_middle_birth',
    prompt: 'Add John Paul Smith, male, born 2 February 1990, to the tree.',
    seed: 'rich_en',
    mustCall: [
      {
        name: 'add_person',
        check: (args) => {
          const names = args['names'] as Array<Record<string, unknown>> | undefined;
          const hasName = names?.some((name) => {
            const given = textField(name['givenName']).toLowerCase();
            const surname = textField(name['surname']).toLowerCase();
            return given.includes('john') && surname.includes('smith');
          });
          if (!hasName) {
            return `add_person names do not include John Smith: ${JSON.stringify(names)}`;
          }
          return args['sex'] === 'M' ? null : `add_person sex is ${JSON.stringify(args['sex'])}, expected "M"`;
        },
      },
    ],
    checkState: (repo) => {
      const person = personNamed(repo, ['john'], ['smith']);
      if (person === undefined) {
        return ['a person named John Smith was not added'];
      }
      const failures: string[] = [];
      if (person.sex !== 'M') {
        failures.push(`John Smith sex is ${JSON.stringify(person.sex)}, expected "M"`);
      }
      const birth = repo.listFactsForPerson(person.id).find((fact) => fact.type === 'BIRT');
      if (birth === undefined || formatDateValueText(birth.date) !== '2 FEB 1990') {
        failures.push(
          `John Smith BIRT date is ${JSON.stringify(formatDateValueText(birth?.date))}, expected "2 FEB 1990"`,
        );
      }
      return failures;
    },
    mentions: ['john'],
  },
  {
    id: 'add_unknown_person_ru',
    prompt: 'Добавь в дерево неизвестного человека без имени.',
    seed: 'empty',
    mustCall: [{ name: 'add_person' }],
    checkState: (repo) => {
      if (repo.countPersons() !== 1) {
        return [`expected 1 person, found ${repo.countPersons()}`];
      }
      const person = repo.listAllPersons()[0];
      if (person === undefined) {
        return ['expected one person, found none'];
      }
      return person.names.length === 0 && person.sex === 'U'
        ? []
        : [`expected a nameless person with sex U, got ${JSON.stringify({ names: person.names, sex: person.sex })}`];
    },
  },
  {
    id: 'add_maiden_name_ru',
    prompt: 'У Екатерины Соколовой девичья фамилия Крылова. Добавь её к именам.',
    seed: 'rich_ru',
    mustCall: [
      {
        name: 'update_person',
        check: (args) => {
          const added = args['addNames'];
          if (!Array.isArray(added)) {
            return `update_person addNames is ${JSON.stringify(added)}, expected an array`;
          }
          const maiden = (added as Array<Record<string, unknown>>).find(
            (name) => name['type'] === 'maiden' && textField(name['surname']).toLowerCase() === 'крылова',
          );
          return maiden !== undefined
            ? null
            : `update_person addNames does not add a maiden name Крылова: ${JSON.stringify(added)}`;
        },
      },
    ],
    checkState: (repo) => {
      const person = repo.getPerson('@R4@');
      if (person === undefined) {
        return ['Екатерина Соколова disappeared'];
      }
      const failures: string[] = [];
      if (!person.names.some((name) => name.id === 'N4' && name.type === undefined && name.surname === 'Соколова')) {
        failures.push('the main name N4 was changed');
      }
      if (!person.names.some((name) => name.type === 'maiden' && sameText(name.surname, 'Крылова'))) {
        failures.push(`no maiden name Крылова on Екатерина: ${JSON.stringify(person.names)}`);
      }
      if (personDisplayName(person) !== 'Екатерина Алексеевна Соколова') {
        failures.push(`display name is ${JSON.stringify(personDisplayName(person))}`);
      }
      return failures;
    },
    mentions: ['крылов'],
  },
  {
    id: 'add_alias_en',
    prompt: "Add 'Pasha' as an alternate name for Pavel Sokolov.",
    seed: 'rich_en',
    mustCall: [
      {
        name: 'update_person',
        check: (args) => {
          const added = args['addNames'];
          if (!Array.isArray(added)) {
            return `update_person addNames is ${JSON.stringify(added)}, expected an array`;
          }
          const alias = (added as Array<Record<string, unknown>>).find((name) => name['type'] === 'aka');
          return alias !== undefined
            ? null
            : `update_person addNames does not add a type "aka" name: ${JSON.stringify(added)}`;
        },
      },
    ],
    checkState: (repo) => {
      const person = repo.getPerson('@R3@');
      if (person === undefined) {
        return ['Pavel Sokolov disappeared'];
      }
      const alias = person.names.find(
        (name) => name.type === 'aka' && (sameText(name.givenName, 'Pasha') || sameText(name.nickname, 'Pasha')),
      );
      return alias !== undefined && person.names.some((name) => name.id === 'N3')
        ? []
        : [`no aka name Pasha on Pavel: ${JSON.stringify(person.names)}`];
    },
    mentions: ['pasha'],
  },
  {
    id: 'remove_maiden_name_ru',
    prompt: 'Убери у Ольги Соколовой девичью фамилию Смирнову из имён.',
    seed: 'rich_ru',
    mustCall: [
      {
        name: 'update_person',
        check: (args) => {
          const ids = args['removeNameIds'];
          return Array.isArray(ids) && ids.includes('N2M')
            ? null
            : `update_person removeNameIds is ${JSON.stringify(ids)}, expected to include "N2M"`;
        },
      },
    ],
    checkState: (repo) => {
      const person = repo.getPerson('@R2@');
      return person !== undefined && person.names.length === 1 && person.names[0]?.id === 'N2'
        ? []
        : [`the maiden name N2M was not removed from Ольга: ${JSON.stringify(person?.names)}`];
    },
  },
  {
    id: 'set_sex_ru',
    prompt: 'Укажи в карточке Ирины Беловой, что её пол — женский.',
    seed: 'rich_ru',
    mustCall: [
      {
        name: 'update_person',
        check: (args) =>
          args['personId'] === '@R8@' && args['sex'] === 'F'
            ? null
            : `update_person edit is ${JSON.stringify({ personId: args['personId'], sex: args['sex'] })}, expected @R8@ sex F`,
      },
    ],
    checkState: (repo) =>
      repo.getPerson('@R8@')?.sex === 'F' ? [] : [`Ирина Белова sex is ${JSON.stringify(repo.getPerson('@R8@')?.sex)}`],
  },
  {
    id: 'fix_surname_en',
    prompt: "Correct Alexey Orlov's surname to Orlovsky.",
    seed: 'rich_en',
    mustCall: [
      {
        name: 'update_person',
        check: (args) => {
          const edits = args['names'];
          if (!Array.isArray(edits)) {
            return `update_person names is ${JSON.stringify(edits)}, expected an array`;
          }
          const edit = (edits as Array<Record<string, unknown>>).find((entry) => entry['id'] === 'N7');
          if (edit === undefined) {
            return `update_person names does not edit name N7: ${JSON.stringify(edits)}`;
          }
          return sameText(textField(edit['surname']), 'Orlovsky')
            ? null
            : `update_person surname is ${JSON.stringify(edit['surname'])}, expected "Orlovsky"`;
        },
      },
    ],
    checkState: (repo) => {
      const person = repo.getPerson('@R7@');
      return person?.names[0]?.id === 'N7' && sameText(person.names[0].surname, 'Orlovsky')
        ? []
        : [`Alexey Orlov surname was not changed to Orlovsky: ${JSON.stringify(person?.names)}`];
    },
    mentions: ['orlovsky'],
  },
  // --- realistic relatives, facts, places and family edits ---
  {
    id: 'add_daughter_birth_ru',
    prompt: 'У Павла Соколова родилась дочь Вера 5 мая 2010 года. Добавь её в дерево и запиши дату рождения.',
    seed: 'rich_ru',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['павел', 'соколов']) },
      { name: 'add_relative', check: relative('child', '@R3@', 'F') },
    ],
    checkState: (repo) => {
      const daughter = personNamed(repo, ['вера', 'vera']);
      if (daughter === undefined) {
        return ['a daughter named Вера was not added'];
      }
      const failures: string[] = [];
      if (daughter.sex !== 'F') {
        failures.push(`Вера sex is ${JSON.stringify(daughter.sex)}, expected "F"`);
      }
      const linked = repo
        .listFamilies()
        .some((family) => family.partners.includes('@R3@') && family.children.includes(daughter.id));
      if (!linked) {
        failures.push('Вера is not a child of Pavel Sokolov (@R3@)');
      }
      const birth = repo.listFactsForPerson(daughter.id).find((fact) => fact.type === 'BIRT');
      if (birth === undefined || formatDateValueText(birth.date) !== '5 MAY 2010') {
        failures.push(`Вера BIRT date is ${JSON.stringify(formatDateValueText(birth?.date))}, expected "5 MAY 2010"`);
      }
      return failures;
    },
    mentions: ['вера'],
  },
  {
    id: 'add_mother_en',
    prompt: 'Add Maria Orlova as the mother of Alexey Orlov.',
    seed: 'rich_en',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['alexey', 'orlov']) },
      { name: 'add_relative', check: relative('parent', '@R7@', 'F') },
    ],
    checkState: (repo) => {
      const motherId = findPersonId(repo, ['мария', 'maria'], ['орлова', 'orlova']);
      if (motherId === undefined) {
        return ['a person named Maria Orlova was not added'];
      }
      return repo
        .listFamilies()
        .some((family) => family.partners.includes(motherId) && family.children.includes('@R7@'))
        ? []
        : ['no family links Maria Orlova as the parent of Alexey Orlov (@R7@)'];
    },
    mentions: ['maria', 'мария'],
  },
  {
    id: 'add_sibling_ru',
    prompt: 'У Павла Соколова есть брат Игорь. Добавь Игоря в дерево.',
    seed: 'rich_ru',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['павел', 'соколов']) },
      { name: 'add_relative', check: relative('sibling', '@R3@', 'M') },
    ],
    checkState: (repo) => {
      const brotherId = findPersonId(repo, ['игорь', 'igor']);
      if (brotherId === undefined) {
        return ['a brother named Игорь was not added'];
      }
      const linked = repo
        .listFamilies()
        .some((family) => family.children.includes('@R3@') && family.children.includes(brotherId));
      return linked ? [] : ['Игорь is not a sibling in a family with Павел Соколов (@R3@)'];
    },
    mentions: ['игорь'],
  },
  {
    id: 'add_both_parents_dialogue_ru',
    prompt: 'Добавь в дерево Анну Смирнову, женщину.',
    followUps: ['Добавь её родителей: отец Борис Смирнов, мать Вера Смирнова.'],
    seed: 'empty',
    mustCall: [{ name: 'add_person' }, { name: 'add_relative' }],
    checkState: (repo) => {
      const failures: string[] = [];
      const child = personNamed(repo, ['анна', 'anna'], ['смирнова', 'smirnova']);
      const father = personNamed(repo, ['борис', 'boris'], ['смирнов', 'smirnov']);
      const mother = personNamed(repo, ['вера', 'vera'], ['смирнова', 'smirnova']);
      if (child === undefined) {
        failures.push('Анна Смирнова was not added');
      }
      if (father === undefined) {
        failures.push('father Борис Смирнов was not added');
      } else if (father.sex !== 'M') {
        failures.push(`father sex is ${JSON.stringify(father.sex)}, expected "M"`);
      }
      if (mother === undefined) {
        failures.push('mother Вера Смирнова was not added');
      } else if (mother.sex !== 'F') {
        failures.push(`mother sex is ${JSON.stringify(mother.sex)}, expected "F"`);
      }
      if (child !== undefined && father !== undefined && mother !== undefined) {
        const linked = repo
          .listFamilies()
          .some(
            (family) =>
              family.children.includes(child.id) &&
              family.partners.includes(father.id) &&
              family.partners.includes(mother.id),
          );
        if (!linked) {
          failures.push('Анна is not a child in one family with Борис and Вера as partners');
        }
      }
      return failures;
    },
    mentions: ['анна', 'anna'],
  },
  {
    id: 'add_marriage_and_spouses_en',
    prompt: 'Alexey Orlov and Irina Belova got married in 1985. Link them as spouses and record the marriage.',
    seed: 'rich_en',
    mustCall: [
      { name: 'add_relative', check: addRelativeSpousePair('@R7@', '@R8@') },
      {
        name: 'add_fact',
        check: (args) => {
          if (args['ownerType'] !== 'family') {
            return `add_fact ownerType is ${JSON.stringify(args['ownerType'])}, expected "family"`;
          }
          return args['type'] === 'MARR' ? null : `add_fact type is ${JSON.stringify(args['type'])}, expected "MARR"`;
        },
      },
    ],
    checkState: (repo) => {
      const family = repo
        .listFamilies()
        .find((entry) => entry.partners.includes('@R7@') && entry.partners.includes('@R8@'));
      if (family === undefined) {
        return ['no family links Alexey Orlov (@R7@) and Irina Belova (@R8@) as spouses'];
      }
      const failures: string[] = [];
      if (repo.countPersons() !== SEEDS.rich_en.persons.length) {
        failures.push('a new person was created instead of linking the existing two');
      }
      const marriage = repo
        .listFactsForFamily(family.id)
        .find((fact) => fact.type === 'MARR' && fact.date?.component?.year === 1985);
      if (marriage === undefined) {
        failures.push('no 1985 MARR fact was added to their family');
      }
      return failures;
    },
    mentionsAll: ['alexey', 'irina', '1985'],
  },
  {
    id: 'link_existing_parent_en',
    prompt: 'Make Alexey Orlov the father of Ekaterina Sokolova without creating a new person.',
    seed: 'rich_en',
    mustCall: [{ name: 'add_relative', check: addRelativeExisting('parent', '@R4@', '@R7@') }],
    checkState: (repo) => {
      const failures: string[] = [];
      if (repo.countPersons() !== SEEDS.rich_en.persons.length) {
        failures.push('a new person was created, but both people already exist');
      }
      const linked = repo
        .listFamilies()
        .some((family) => family.partners.includes('@R7@') && family.children.includes('@R4@'));
      if (!linked) {
        failures.push('no family links Alexey Orlov (@R7@) as a parent of Ekaterina (@R4@)');
      }
      return failures;
    },
  },
  {
    id: 'link_existing_spouse_ru',
    prompt: 'Найди Алексея Орлова и Ирину Белову и свяжи их как супругов, не создавая новых персон.',
    seed: 'rich_ru',
    mustCall: [{ name: 'add_relative', check: addRelativeSpousePair('@R7@', '@R8@') }],
    checkState: (repo) => {
      const failures: string[] = [];
      if (repo.countPersons() !== SEEDS.rich_ru.persons.length) {
        failures.push('a new person was created, but both people already exist');
      }
      const linked = repo
        .listFamilies()
        .some((family) => family.partners.includes('@R7@') && family.partners.includes('@R8@'));
      if (!linked) {
        failures.push('no family links Алексей Орлов (@R7@) and Ирина Белова (@R8@) as spouses');
      }
      return failures;
    },
  },
  {
    id: 'link_existing_child_ru',
    prompt: 'Свяжи Ирину Белову как дочь Ольги Соколовой, не создавая новую персону.',
    seed: 'rich_ru',
    mustCall: [{ name: 'add_relative', check: addRelativeExisting('child', '@R2@', '@R8@') }],
    checkState: (repo) => {
      const failures: string[] = [];
      if (repo.countPersons() !== SEEDS.rich_ru.persons.length) {
        failures.push('a new person was created, but both people already exist');
      }
      const linked = repo
        .listFamilies()
        .some((family) => family.partners.includes('@R2@') && family.children.includes('@R8@'));
      if (!linked) {
        failures.push('no family links Ирина Белова (@R8@) as a child of Ольга Соколова (@R2@)');
      }
      return failures;
    },
  },
  {
    id: 'add_birth_place_ru',
    prompt: 'Запиши, что Ирина Белова родилась 12 июня 1980 года в Туле.',
    seed: 'rich_ru',
    mustCall: [{ name: 'add_fact', check: factAdd('person', '@R8@', 'BIRT') }],
    checkState: (repo) => {
      const failures: string[] = [];
      const birth = repo.listFactsForPerson('@R8@').find((fact) => fact.type === 'BIRT');
      if (birth === undefined) {
        return ['no BIRT fact was added to Ирина Белова (@R8@)'];
      }
      if (formatDateValueText(birth.date) !== '12 JUN 1980') {
        failures.push(`BIRT date is ${JSON.stringify(formatDateValueText(birth.date))}, expected "12 JUN 1980"`);
      }
      const place = factPlaceText(repo, birth);
      if (place !== 'Тула') {
        failures.push(`BIRT place is ${JSON.stringify(place)}, expected "Тула"`);
      }
      if (birth.value !== undefined) {
        failures.push(`BIRT value is ${JSON.stringify(birth.value)}, expected no value for the place`);
      }
      if (repo.listPlaces().length !== RICH_PLACES_RU.length) {
        failures.push(`places count changed to ${repo.listPlaces().length}; "Тула" should be reused`);
      }
      return failures;
    },
    mentions: ['ирина'],
  },
  {
    id: 'add_death_place_en',
    prompt: 'Record that Alexey Orlov died in 2021 in Kazan.',
    seed: 'rich_en',
    mustCall: [{ name: 'add_fact', check: factAdd('person', '@R7@', 'DEAT') }],
    checkState: (repo) => {
      const death = repo.listFactsForPerson('@R7@').find((fact) => fact.type === 'DEAT');
      if (death === undefined) {
        return ['no DEAT fact was added to Alexey Orlov (@R7@)'];
      }
      const failures: string[] = [];
      if (death.date?.component?.year !== 2021) {
        failures.push(`DEAT date year is ${JSON.stringify(death.date?.component?.year)}, expected 2021`);
      }
      const place = factPlaceText(repo, death);
      if (place !== 'Kazan') {
        failures.push(`DEAT place is ${JSON.stringify(place)}, expected "Kazan"`);
      }
      if (death.value !== undefined) {
        failures.push(`DEAT value is ${JSON.stringify(death.value)}, expected no value for the place`);
      }
      if (repo.listPlaces().length !== RICH_PLACES_EN.length) {
        failures.push(`places count changed to ${repo.listPlaces().length}; "Kazan" should be reused`);
      }
      return failures;
    },
  },
  {
    id: 'add_occupation_ru',
    prompt: 'Запиши, что Ирина Белова работает бухгалтером.',
    seed: 'rich_ru',
    mustCall: [{ name: 'add_fact', check: factAdd('person', '@R8@', 'OCCU') }],
    checkState: (repo) => {
      const occupation = repo.listFactsForPerson('@R8@').find((fact) => fact.type === 'OCCU');
      if (occupation === undefined) {
        return ['no OCCU fact was added to Ирина Белова (@R8@)'];
      }
      const failures: string[] = [];
      if (!factContainsText(occupation, 'бухгалтер')) {
        failures.push(`OCCU value is ${JSON.stringify(occupation.value)}, expected it to mention бухгалтер`);
      }
      if (occupation.placeId !== undefined) {
        failures.push('OCCU should not have a place');
      }
      return failures;
    },
  },
  {
    id: 'add_residence_reuses_place_ru',
    prompt: 'Запиши, что Ирина Белова живёт в Казани.',
    seed: 'rich_ru',
    mustCall: [{ name: 'add_fact', check: factAdd('person', '@R8@', 'RESI') }],
    checkState: (repo) => {
      const residence = repo.listFactsForPerson('@R8@').find((fact) => fact.type === 'RESI');
      if (residence === undefined) {
        return ['no RESI fact was added to Ирина Белова (@R8@)'];
      }
      const failures: string[] = [];
      if (factPlaceText(repo, residence) !== 'Казань') {
        failures.push(`RESI place is ${JSON.stringify(factPlaceText(repo, residence))}, expected "Казань"`);
      }
      if (repo.listPlaces().length !== RICH_PLACES_RU.length) {
        failures.push(`places count changed to ${repo.listPlaces().length}; "Казань" should be reused`);
      }
      return failures;
    },
  },
  {
    id: 'update_fact_date_ru',
    prompt: 'Исправь дату рождения Дмитрия Соколова: он родился 13 марта 1950 года.',
    seed: 'rich_ru',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['дмитрий', 'соколов']) },
      { name: 'update_fact', check: factIdCheck('update_fact', '@RF1B@') },
    ],
    checkState: (repo) => {
      const birth = repo.getFact('@RF1B@');
      return formatDateValueText(birth?.date) === '13 MAR 1950'
        ? []
        : [`BIRT date is ${JSON.stringify(formatDateValueText(birth?.date))}, expected "13 MAR 1950"`];
    },
  },
  {
    id: 'update_fact_value_en',
    prompt: "Change Olga Sokolova's occupation to School principal.",
    seed: 'rich_en',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['olga', 'sokolova']) },
      { name: 'update_fact', check: factIdCheck('update_fact', '@RF2O@') },
    ],
    checkState: (repo) => {
      const occupation = repo.getFact('@RF2O@');
      return factContainsText(occupation, 'principal') || factContainsText(occupation, 'директор')
        ? []
        : [`OCCU value is ${JSON.stringify(occupation?.value)}, expected School principal`];
    },
  },
  {
    id: 'update_fact_place_ru',
    prompt: 'Исправь место рождения Павла Соколова: он родился в Казани, а не в Москве.',
    seed: 'rich_ru',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['павел', 'соколов']) },
      { name: 'update_fact', check: factIdCheck('update_fact', '@RF3B@') },
    ],
    checkState: (repo) => {
      const birth = repo.getFact('@RF3B@');
      const failures: string[] = [];
      if (factPlaceText(repo, birth) !== 'Казань') {
        failures.push(`BIRT place is ${JSON.stringify(factPlaceText(repo, birth))}, expected "Казань"`);
      }
      if (birth?.placeId !== '@PL3@') {
        failures.push(`BIRT placeId is ${JSON.stringify(birth?.placeId)}, expected existing "@PL3@"`);
      }
      if (repo.listPlaces().length !== RICH_PLACES_RU.length) {
        failures.push(`places count changed to ${repo.listPlaces().length}; "Казань" should be reused`);
      }
      return failures;
    },
  },
  {
    id: 'clear_fact_place_en',
    prompt: "Remove the birthplace from Olga Sokolova's birth record.",
    seed: 'rich_en',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['olga', 'sokolova']) },
      { name: 'update_fact', check: factIdCheck('update_fact', '@RF2B@') },
    ],
    checkState: (repo) => {
      const birth = repo.getFact('@RF2B@');
      const failures: string[] = [];
      if (birth?.placeId !== undefined) {
        failures.push(`BIRT still has place ${JSON.stringify(birth.placeId)}`);
      }
      if (repo.listPlaces().length !== RICH_PLACES_EN.length) {
        failures.push('clearing the link should not delete the place record');
      }
      return failures;
    },
  },
  {
    id: 'delete_fact_ru',
    prompt: 'Удали у Ольги Соколовой факт о работе учителем.',
    seed: 'rich_ru',
    mustCall: [
      { name: 'query_persons', check: queryHasAny(['ольга', 'соколова']) },
      { name: 'delete_fact', check: factIdCheck('delete_fact', '@RF2O@') },
    ],
    checkState: (repo) => {
      const person = repo.getPerson('@R2@');
      if (person === undefined) {
        return ['Ольга Соколова disappeared'];
      }
      const failures: string[] = [];
      if (person.facts.some((fact) => fact.id === '@RF2O@' || fact.type === 'OCCU')) {
        failures.push(`OCCU fact was not deleted: ${JSON.stringify(person.facts)}`);
      }
      if (!person.facts.some((fact) => fact.type === 'BIRT')) {
        failures.push('the unrelated BIRT fact was deleted');
      }
      return failures;
    },
  },
  {
    id: 'update_family_remove_child_ru',
    prompt: 'Убери Софью Соколову из семьи Павла и Екатерины Соколовых.',
    seed: 'rich_ru',
    mustCall: [
      {
        name: 'update_family',
        check: familyChildRemoved('@RFAM2@', '@R6@', '@RCL3@'),
      },
    ],
    checkState: (repo) => {
      const family = repo.getFamily('@RFAM2@');
      const failures: string[] = [];
      if (family === undefined) {
        return ['family @RFAM2@ disappeared'];
      }
      if (family.children.includes('@R6@')) {
        failures.push('Софья (@R6@) is still a child in family @RFAM2@');
      }
      if (!family.children.includes('@R5@')) {
        failures.push('Михаил (@R5@) should remain in family @RFAM2@');
      }
      if (repo.getPerson('@R6@') === undefined) {
        failures.push('Софья person record was deleted');
      }
      return failures;
    },
  },
  {
    id: 'update_family_step_en',
    prompt: 'In the Sokolov family, mark Sofya Sokolova as a stepchild of Ekaterina Sokolova.',
    seed: 'rich_en',
    mustCall: [
      {
        name: 'update_family',
        check: familyRelationUpdate('@RFAM2@', '@R6@', '@R4@', 'step'),
      },
    ],
    checkState: (repo) => {
      const link = repo.getFamily('@RFAM2@')?.childLinks?.find((entry) => entry.childId === '@R6@');
      return link?.parent2Relation === 'step'
        ? []
        : [`Sofya child link is ${JSON.stringify(link)}, expected parent2Relation "step"`];
    },
  },
  {
    id: 'empty_add_query_birth_ru',
    prompt: 'Добавь в дерево Марию Павловну Волкову, женщину, 1995 года рождения.',
    followUps: ['Найди её и назови год рождения.'],
    seed: 'empty',
    mustCall: [{ name: 'add_person' }, { name: 'add_fact' }],
    checkState: (repo) => {
      const person = personNamed(repo, ['мария', 'maria'], ['волкова', 'volkova']);
      if (person === undefined) {
        return ['Мария Волкова was not added'];
      }
      const failures: string[] = [];
      if (person.sex !== 'F') {
        failures.push(`Мария Волкова sex is ${JSON.stringify(person.sex)}, expected "F"`);
      }
      const birth = repo.listFactsForPerson(person.id).find((fact) => fact.type === 'BIRT');
      if (birth?.date?.component?.year !== 1995) {
        failures.push(`Мария Волкова BIRT year is ${JSON.stringify(birth?.date?.component?.year)}, expected 1995`);
      }
      return failures;
    },
    mentions: ['1995'],
  },
];
