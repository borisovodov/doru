import { describe, expect, it } from 'vitest';
import type {
  AddressRecord,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  NewRecord,
  PersonRecord,
  PlaceRecord,
} from '@doru/domain';
import {
  addressLabel,
  citationLabel,
  compareCitationsByLabel,
  compareContactsByLabel,
  compareEntityLabels,
  compareFactsByLabel,
  compareFamiliesByLabel,
  compareMediaByLabel,
  compareNotesByLabel,
  comparePersonsByLabel,
  comparePlacesByLabel,
  compareRepositoriesByLabel,
  compareSourcesByLabel,
  compareTasksByLabel,
  contactKindLabel,
  contactLabel,
  disambiguateLabels,
  factLabel,
  factOwnerLabel,
  familyLabel,
  mediaLabel,
  personLabel,
  placeLabel,
  repositoryLabel,
  sourceLabel,
  taskLabel,
  taskOptionLabel,
} from '../src/domain/labels';

function person(id: string, names: NewRecord<PersonRecord>['names'] = []): NewRecord<PersonRecord> {
  return { id, sex: 'U', names, facts: [] };
}

const ivan = person('P1', [{ id: 'N1', givenName: 'Ivan', surname: 'Petrov' }]);
const anna = person('P2', [{ id: 'N2', givenName: 'Anna' }]);
const unnamed = person('P3', []);
const child = person('PC', [{ id: 'NC', givenName: 'Grace', surname: 'Hopper' }]);
const personById = new Map([
  [ivan.id, ivan],
  [anna.id, anna],
  [unnamed.id, unnamed],
  [child.id, child],
]);

describe('entity labels', () => {
  it('labels a person with the stored name, unnamed placeholder, or missing placeholder', () => {
    expect(personLabel(ivan)).toBe('Ivan Petrov');
    expect(personLabel(anna)).toBe('Anna');
    expect(personLabel(unnamed)).toBe('Unnamed person');
    expect(personLabel(person('P4', [{ id: 'N4', nickname: 'Vanya' }]))).toBe('Unnamed person');
    expect(personLabel(undefined)).toBe('Missing person');
    expect(personLabel(person('secret-uuid', []))).toBe('Unnamed person');
  });

  it('labels a family with partners, partner placeholders, child fallback, or placeholders', () => {
    expect(familyLabel({ partners: ['P1', 'P2'], children: [] }, personById)).toBe('Ivan Petrov & Anna');
    expect(familyLabel({ partners: ['P1', 'P3'], children: [] }, personById)).toBe('Ivan Petrov & Unnamed person');
    expect(familyLabel({ partners: ['P3', 'missing'], children: [] }, personById)).toBe('Unnamed family');
    expect(familyLabel({ partners: ['P1', 'missing'], children: [] }, personById)).toBe('Ivan Petrov & Missing person');
    expect(familyLabel({ partners: [], children: ['P2', 'P1'] }, personById)).toBe('Anna …');
    expect(familyLabel({ partners: [], children: ['P3', 'missing'] }, personById)).toBe('Unnamed family');
    expect(familyLabel({ partners: [], children: [] }, personById)).toBe('Unnamed family');
    expect(familyLabel(undefined, personById)).toBe('Missing family');
  });

  it('labels places, sources, repositories, media, tasks and addresses', () => {
    const emptyPlace: NewRecord<PlaceRecord> = { id: 'PL1', place: '' };
    expect(placeLabel({ id: 'PL2', place: 'Moscow', country: 'Russia' })).toBe('Moscow, Russia');
    expect(placeLabel(emptyPlace)).toBe('Unnamed place');
    expect(placeLabel(undefined)).toBe('Missing place');

    expect(sourceLabel({ title: 'Census' })).toBe('Census');
    expect(sourceLabel({ title: '' })).toBe('Untitled source');
    expect(sourceLabel(undefined)).toBe('Missing source');

    expect(repositoryLabel({ name: 'Archive' })).toBe('Archive');
    expect(repositoryLabel({ name: '' })).toBe('Unnamed repository');
    expect(repositoryLabel(undefined)).toBe('Missing repository');

    expect(mediaLabel({ title: 'Portrait' })).toBe('Portrait');
    expect(mediaLabel({ title: '' })).toBe('Untitled media');
    expect(mediaLabel(undefined)).toBe('Missing media');

    expect(taskLabel({ text: 'Find the register' })).toBe('Find the register');
    expect(taskLabel({ text: '' })).toBe('Untitled task');
    expect(taskLabel(undefined)).toBe('Missing task');
    expect(taskOptionLabel({ text: 'x'.repeat(61) })).toBe(`${'x'.repeat(60)}…`);

    const emptyAddress: NewRecord<AddressRecord> = { id: 'A1' };
    expect(addressLabel({ id: 'A2', city: 'Tula', country: 'Russia' })).toBe('Tula, Russia');
    expect(addressLabel(emptyAddress)).toBe('Unnamed address');
    expect(addressLabel(undefined)).toBe('Unnamed address');
  });

  it('labels citations by their source and never appends the target type', () => {
    const citation: NewRecord<CitationRecord> = {
      id: 'C1',
      sourceId: 'S1',
      targetType: 'person',
      targetId: 'P1',
    };
    const sources = new Map([
      ['S1', { id: 'S1', title: 'Parish register' }],
      ['S2', { id: 'S2' }],
    ]);
    expect(citationLabel(citation, sources)).toBe('Parish register');
    expect(citationLabel({ ...citation, sourceId: 'S2' }, sources)).toBe('Untitled source');
    expect(citationLabel({ ...citation, sourceId: 'missing' }, sources)).toBe('Missing citation');
    expect(citationLabel(undefined, sources)).toBe('Missing citation');
    expect(citationLabel(citation, sources)).not.toContain('person');
  });

  it('labels facts by type, value, date, owner and missing owner placeholders', () => {
    const fact: FactRecord = {
      id: 'F1',
      personId: 'P1',
      type: 'BIRT',
      value: 'Village',
      date: { kind: 'exact', component: { year: 1815 } },
    };
    const families = new Map<string, Pick<FamilyRecord, 'partners' | 'children'>>();
    expect(factOwnerLabel(fact, personById, families)).toBe('Ivan Petrov');
    expect(factOwnerLabel({ familyId: 'missing' }, personById, families)).toBe('Missing family');
    expect(factOwnerLabel({}, personById, families)).toBe('Missing fact');
    expect(factLabel(fact, personById, families)).toBe('Birth · Village · 1815 · Ivan Petrov');
    expect(factLabel(undefined, personById, families)).toBe('Missing fact');
  });

  it('builds contact labels from the localized kind and value', () => {
    const contact: Pick<ContactRecord, 'kind' | 'value'> = { kind: 'email', value: 'anna@example.org' };
    expect(contactLabel(contact)).toBe('Email anna@example.org');
    expect(contactLabel({ kind: 'matrix', value: '@anna:example.org' })).toBe('matrix @anna:example.org');
    expect(contactKindLabel('constructor')).toBe('constructor');
    expect(contactLabel({ kind: 'toString', value: '123' })).toBe('toString 123');
  });

  it('disambiguates duplicate labels with numeric suffixes and no ids', () => {
    const families = [
      { id: 'secret-1', partners: ['P1'], children: [] },
      { id: 'secret-2', partners: ['P1'], children: [] },
    ];
    expect(disambiguateLabels(families, ['Ivan Petrov', 'Ivan Petrov'], personById)).toEqual([
      'Ivan Petrov · 1',
      'Ivan Petrov · 2',
    ]);
  });
});

describe('label sorting', () => {
  it('sorts persons by structured names with the placeholder participating, then id', () => {
    const people = [
      person('P-zulu', [{ id: 'Nz', givenName: 'Zoe', surname: 'Zulu' }]),
      person('P-unnamed-2', []),
      person('P-abramov', [{ id: 'Na', givenName: 'Boris', surname: 'Abramov' }]),
      person('P-unnamed-1', []),
    ];
    expect([...people].sort(comparePersonsByLabel).map((entry) => entry.id)).toEqual([
      'P-abramov',
      'P-unnamed-1',
      'P-unnamed-2',
      'P-zulu',
    ]);
  });

  it('sorts families by partner keys and child/family placeholder fallbacks, then id', () => {
    const families: Array<Pick<FamilyRecord, 'id' | 'partners' | 'children'>> = [
      { id: 'F-partner', partners: ['P1'], children: [] },
      { id: 'F-unnamed-partner', partners: ['P3'], children: [] },
      { id: 'F-none', partners: [], children: [] },
      { id: 'F-child', partners: [], children: [child.id] },
    ];
    expect(
      [...families].sort((left, right) => compareFamiliesByLabel(left, right, personById)).map((entry) => entry.id),
    ).toEqual(['F-child', 'F-partner', 'F-none', 'F-unnamed-partner']);
  });

  it('sorts tasks, media, places, sources and repositories by visible label, then id', () => {
    const tasks = [
      { id: 'T2', text: 'Zulu' },
      { id: 'T1', text: '' },
      { id: 'T3', text: 'Alpha' },
    ];
    expect([...tasks].sort(compareTasksByLabel).map((entry) => entry.id)).toEqual(['T3', 'T1', 'T2']);

    const media = [
      { id: 'M2', title: 'Zulu' },
      { id: 'M1', title: '' },
      { id: 'M3', title: 'Alpha' },
    ];
    expect([...media].sort(compareMediaByLabel).map((entry) => entry.id)).toEqual(['M3', 'M1', 'M2']);

    const places = [
      { id: 'PL2', place: 'Zulu' },
      { id: 'PL1', place: '' },
      { id: 'PL3', place: 'Alpha' },
    ];
    expect([...places].sort(comparePlacesByLabel).map((entry) => entry.id)).toEqual(['PL3', 'PL1', 'PL2']);

    const sources = [
      { id: 'S2', title: 'Zulu' },
      { id: 'S1', title: undefined },
      { id: 'S3', title: 'Alpha' },
    ];
    expect([...sources].sort(compareSourcesByLabel).map((entry) => entry.id)).toEqual(['S3', 'S1', 'S2']);

    const repositories = [
      { id: 'R2', name: 'Zulu' },
      { id: 'R1', name: '' },
      { id: 'R3', name: 'Alpha' },
    ];
    expect([...repositories].sort(compareRepositoriesByLabel).map((entry) => entry.id)).toEqual(['R3', 'R1', 'R2']);
  });

  it('sorts equal labels by raw id rather than collation', () => {
    const places = [
      { id: 'a1b01000', place: 'Moscow' },
      { id: 'a01b1000', place: 'Moscow' },
    ];
    expect([...places].sort(comparePlacesByLabel).map((entry) => entry.id)).toEqual(['a01b1000', 'a1b01000']);
  });

  it('sorts notes, contacts, citations and facts by their visible labels, then id', () => {
    const notes = [
      { id: 'N2', text: 'Zeta' },
      { id: 'N1', text: 'Alpha' },
    ];
    expect([...notes].sort(compareNotesByLabel).map((entry) => entry.id)).toEqual(['N1', 'N2']);

    const contacts = [
      { id: 'C2', kind: 'phone', value: '123' },
      { id: 'C1', kind: 'email', value: 'a@example.org' },
    ];
    expect([...contacts].sort(compareContactsByLabel).map((entry) => entry.id)).toEqual(['C1', 'C2']);

    const sources = new Map([
      ['S1', { id: 'S1', title: 'Zulu' }],
      ['S2', { id: 'S2', title: 'Alpha' }],
    ]);
    const citations = [
      { id: 'C2', sourceId: 'S1', targetType: 'person', targetId: 'P1' },
      { id: 'C1', sourceId: 'S2', targetType: 'person', targetId: 'P1' },
      { id: 'C3', sourceId: 'missing', targetType: 'person', targetId: 'P1' },
    ];
    expect(
      [...citations].sort((left, right) => compareCitationsByLabel(left, right, sources)).map((e) => e.id),
    ).toEqual(['C1', 'C3', 'C2']);

    const families = new Map<string, Pick<FamilyRecord, 'partners' | 'children'>>();
    const facts: FactRecord[] = [
      { id: 'F2', personId: 'P1', type: 'OCCU', value: 'Zulu' },
      { id: 'F1', personId: 'P1', type: 'BIRT', value: 'Alpha' },
    ];
    expect(
      [...facts].sort((left, right) => compareFactsByLabel(left, right, personById, families)).map((e) => e.id),
    ).toEqual(['F1', 'F2']);
  });

  it('compares generic labeled entities by label and id', () => {
    const items = [
      { id: 'b', label: 'Same' },
      { id: 'a', label: 'Same' },
      { id: 'c', label: 'Alpha' },
    ];
    expect(
      [...items].sort((left, right) => compareEntityLabels(left, right, (item) => item.label)).map((e) => e.id),
    ).toEqual(['c', 'a', 'b']);
  });
});
