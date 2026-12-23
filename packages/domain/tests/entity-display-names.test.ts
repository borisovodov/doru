import { describe, expect, it } from 'vitest';
import {
  addressDisplayName,
  citationDisplayName,
  familyDisplayNameParts,
  mediaDisplayName,
  personDisplayName,
  placeDisplayName,
  repositoryDisplayName,
  sourceDisplayName,
  taskDisplayName,
  type NewRecord,
  type PersonRecord,
} from '../src';

function person(id: string, names: NewRecord<PersonRecord>['names'] = []): NewRecord<PersonRecord> {
  return { id, sex: 'U', names, facts: [] };
}

describe('personDisplayName', () => {
  it('returns undefined for a missing record or an empty name list', () => {
    expect(personDisplayName(undefined)).toBeUndefined();
    expect(personDisplayName(person('P1', []))).toBeUndefined();
  });

  it('returns undefined when the default name has no display payload', () => {
    expect(personDisplayName(person('P1', [{ id: 'N1' }]))).toBeUndefined();
    expect(personDisplayName(person('P1', [{ id: 'N1', nickname: 'Vanya' }]))).toBeUndefined();
    expect(personDisplayName(person('P1', [{ id: 'N1', givenName: '   ' }]))).toBeUndefined();
  });

  it('returns the default name payload without an id fallback', () => {
    expect(
      personDisplayName(
        person('P1', [
          { id: 'N1', givenName: 'Maria', surname: 'Ivanova', type: 'birth' },
          { id: 'N2', givenName: 'Maria', surname: 'Petrova', type: 'married' },
        ]),
      ),
    ).toBe('Maria Ivanova');
    expect(personDisplayName(person('P1', [{ id: 'N1', givenName: 'Ivan' }]))).toBe('Ivan');
  });
});

describe('entity display extractors', () => {
  it('returns stored source, repository, media and task values as-is', () => {
    expect(sourceDisplayName({ title: '  Parish register  ' })).toBe('  Parish register  ');
    expect(sourceDisplayName({ title: '' })).toBeUndefined();
    expect(sourceDisplayName(undefined)).toBeUndefined();

    expect(repositoryDisplayName({ name: '  State archive  ' })).toBe('  State archive  ');
    expect(repositoryDisplayName({ name: '' })).toBeUndefined();
    expect(repositoryDisplayName(undefined)).toBeUndefined();

    expect(mediaDisplayName({ title: '  Portrait  ' })).toBe('  Portrait  ');
    expect(mediaDisplayName({ title: '' })).toBeUndefined();

    expect(taskDisplayName({ text: '  Check census  ' })).toBe('  Check census  ');
    expect(taskDisplayName({ text: '' })).toBeUndefined();
    expect(taskDisplayName(undefined)).toBeUndefined();
  });

  it('returns undefined for an empty or missing place', () => {
    expect(placeDisplayName(undefined)).toBeUndefined();
    expect(placeDisplayName({ id: 'PL1', place: '' })).toBeUndefined();
    expect(placeDisplayName({ id: 'PL1', place: 'Moscow', country: 'Russia' })).toBe('Moscow, Russia');
  });

  it('formats an address and returns undefined when it has no fields', () => {
    expect(addressDisplayName(undefined)).toBeUndefined();
    expect(addressDisplayName({ id: 'A1' })).toBeUndefined();
    expect(addressDisplayName({ id: 'A1', city: 'Tula', country: 'Russia' })).toBe('Tula, Russia');
  });

  it('uses the source title for a citation display name and undefined when either record is missing', () => {
    const citation = { id: 'C1', sourceId: 'S1', targetType: 'person', targetId: 'P1' };
    expect(citationDisplayName(citation, { title: 'Census' })).toBe('Census');
    expect(citationDisplayName(citation, { title: '' })).toBeUndefined();
    expect(citationDisplayName(citation, undefined)).toBeUndefined();
    expect(citationDisplayName(undefined, { title: 'Census' })).toBeUndefined();
  });
});

describe('familyDisplayNameParts', () => {
  it('reports partner presence, names and the first named child', () => {
    const ivan = person('P1', [{ id: 'N1', givenName: 'Ivan' }]);
    const unnamed = person('P2', []);
    const child = person('C1', [{ id: 'N2', givenName: 'Kolya' }]);
    const unnamedChild = person('C2', []);
    const byId = new Map<string, NewRecord<PersonRecord>>([
      [ivan.id, ivan],
      [unnamed.id, unnamed],
      [child.id, child],
      [unnamedChild.id, unnamedChild],
    ]);

    expect(familyDisplayNameParts({ partners: ['P1', 'P2', 'missing'], children: ['C2', 'C1'] }, byId)).toEqual({
      partners: [
        { personId: 'P1', present: true, name: 'Ivan' },
        { personId: 'P2', present: true, name: undefined },
        { personId: 'missing', present: false, name: undefined },
      ],
      childName: 'Kolya',
    });
  });
});
