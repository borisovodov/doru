// Baseline local-model eval scenarios.
import { formatDateValueText } from '@doru/domain';
import { SEEDS } from './eval-ai-seeds';
import {
  queryHasAny,
  querySex,
  getPersonOf,
  personAdd,
  relative,
  factAdd,
  queryFact,
  familyRelationUpdate,
  personNamed,
  findPersonId,
  familyWithChild,
  familyWithSpouse,
  sameText,
  personWithStructuredName,
  checkStructuredName,
} from './eval-ai-predicates';
import type { EvalScenario } from './eval-ai-types';

export const CORE_SCENARIOS: EvalScenario[] = [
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
];
