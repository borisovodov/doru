// Eval scenarios for the local "Dóru AI" model gate (see eval-ai.test.ts).
// Each scenario drives the agent against a seeded tree through the real tool
// set (`doruTools` / `AgentToolBackend`), then checks the expected tool calls
// and the final tree state. Prompts mix English and Russian on purpose: the
// shipped model must handle both.
import {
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
} from '@doru/store/internal';

/** Seed trees: five persons, person @I1@ is the father of @I5@. */
interface Seed {
  places?: NewRecord<PlaceRecord>[];
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  facts?: FactRecord[];
}

export const RICH_PLACES_RU: NewRecord<PlaceRecord>[] = [
  { id: '@PL1@', place: 'Москва' },
  { id: '@PL2@', place: 'Тула' },
  { id: '@PL3@', place: 'Казань' },
];

export const RICH_PLACES_EN: NewRecord<PlaceRecord>[] = [
  { id: '@PL1@', place: 'Moscow' },
  { id: '@PL2@', place: 'Tula' },
  { id: '@PL3@', place: 'Kazan' },
];

export const SEEDS: Record<'ru' | 'en' | 'fix' | 'rich_ru' | 'rich_en', Seed> = {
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
