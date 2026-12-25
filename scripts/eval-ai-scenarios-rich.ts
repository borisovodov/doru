// Realistic rich-tree local-model eval scenarios.
import { formatDateValueText, personDisplayName } from '@doru/domain';
import { RICH_PLACES_EN, RICH_PLACES_RU, SEEDS } from './eval-ai-seeds';
import {
  queryHasAny,
  getPersonOf,
  personAdd,
  relative,
  factAdd,
  queryFact,
  addRelativeExisting,
  addRelativeSpousePair,
  factIdCheck,
  familyChildRemoved,
  familyRelationUpdate,
  personNamed,
  findPersonId,
  sameText,
  factPlaceText,
  factContainsText,
  textField,
  personWithStructuredName,
  checkStructuredName,
} from './eval-ai-predicates';
import type { EvalScenario } from './eval-ai-types';

export const RICH_SCENARIOS: EvalScenario[] = [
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
            const given = `${textField(name['givenName'])} ${textField(name['middleName'])}`.toLowerCase();
            const surname = textField(name['surname']).toLowerCase();
            return given.includes('john') && given.includes('paul') && surname.includes('smith');
          });
          if (!hasName) {
            return `add_person names do not include John Paul Smith: ${JSON.stringify(names)}`;
          }
          return args['sex'] === 'M' ? null : `add_person sex is ${JSON.stringify(args['sex'])}, expected "M"`;
        },
      },
    ],
    checkState: (repo) => {
      const person = repo.listAllPersons().find((candidate) =>
        candidate.names.some((name) => {
          const given = `${name.givenName ?? ''} ${name.middleName ?? ''}`.toLowerCase();
          const surname = (name.surname ?? '').toLowerCase();
          return given.includes('john') && given.includes('paul') && surname.includes('smith');
        }),
      );
      if (person === undefined) {
        return ['a person named John Paul Smith was not added'];
      }
      const failures: string[] = [];
      if (person.sex !== 'M') {
        failures.push(`John Paul Smith sex is ${JSON.stringify(person.sex)}, expected "M"`);
      }
      const birth = repo.listFactsForPerson(person.id).find((fact) => fact.type === 'BIRT');
      if (birth === undefined || formatDateValueText(birth.date) !== '2 FEB 1990') {
        failures.push(
          `John Paul Smith BIRT date is ${JSON.stringify(formatDateValueText(birth?.date))}, expected "2 FEB 1990"`,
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
      if (birth === undefined) {
        return ['the birth fact @RF2B@ disappeared'];
      }
      const failures: string[] = [];
      if (birth.placeId !== undefined) {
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
