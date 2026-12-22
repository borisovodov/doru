import { describe, expect, it } from 'vitest';
import {
  GenealogyError,
  dateValueIssue,
  normalizeAddressInput,
  normalizeCitationQuality,
  normalizeDateValue,
  normalizeFactInput,
  normalizeFamilyInput,
  normalizeMediaInput,
  normalizeMediaLinkInput,
  normalizeNameType,
  normalizeNoteInput,
  normalizePersonInput,
  normalizePersonName,
  normalizePlaceInput,
  normalizeRemindAt,
  normalizeRepositoryInput,
  normalizeRequiredMultilineText,
  normalizeRequiredText,
  normalizeSex,
  normalizeTaskInput,
  normalizeText,
  normalizeMultilineText,
  normalizeRelation,
  placeCoordinatesIssue,
  parsePlaceCoordinateText,
} from '../src';

describe('text normalizers', () => {
  it('trims text and turns empty optional strings into undefined', () => {
    expect(normalizeText('  Ivan  ', 'name')).toBe('Ivan');
    expect(normalizeText('   ', 'name')).toBeUndefined();
    expect(normalizeText(undefined, 'name')).toBeUndefined();
    expect(() => normalizeText(42, 'name')).toThrow(GenealogyError);
  });

  it('normalizes line endings of multiline strings and keeps inner spaces', () => {
    expect(normalizeMultilineText('  a\r\nb\rc\n  d  ', 'text')).toBe('a\nb\nc\n  d');
    expect(normalizeMultilineText(' \r\n ', 'text')).toBeUndefined();
    expect(normalizeRequiredMultilineText('  line  ', 'text')).toBe('line');
  });

  it('raises required with the field name for empty required text', () => {
    try {
      normalizeRequiredText('   ', 'title');
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(GenealogyError);
      expect((error as GenealogyError).code).toBe('required');
      expect((error as GenealogyError).field).toBe('title');
    }
  });
});

describe('enumerations and scalar rules', () => {
  it('validates sex, name type, relation and citation quality', () => {
    expect(normalizeSex('M')).toBe('M');
    expect(() => normalizeSex('male')).toThrow(/sex must be one of/);
    expect(normalizeNameType(' birth ')).toBe('birth');
    expect(normalizeNameType('')).toBeUndefined();
    expect(() => normalizeNameType('other')).toThrow(/Name type must be one of/);
    expect(normalizeRelation('', 'relation')).toBeUndefined();
    expect(normalizeRelation('adopted', 'relation')).toBe('adopted');
    expect(() => normalizeRelation('adoptive', 'relation')).toThrow(/Invalid child relation/);
    expect(normalizeCitationQuality(3)).toBe(3);
    expect(normalizeCitationQuality(undefined)).toBeUndefined();
    expect(() => normalizeCitationQuality(4)).toThrow(/Citation quality must be one of/);
    expect(() => normalizeCitationQuality(1.5)).toThrow(/Citation quality must be one of/);
  });

  it('validates remindAt as a finite integer epoch instant', () => {
    expect(normalizeRemindAt(1_700_000_000_000)).toBe(1_700_000_000_000);
    expect(normalizeRemindAt(undefined)).toBeUndefined();
    expect(() => normalizeRemindAt(Number.NaN)).toThrow(/finite integer/);
    expect(() => normalizeRemindAt(Number.POSITIVE_INFINITY)).toThrow(/finite integer/);
    expect(() => normalizeRemindAt(1.5)).toThrow(/finite integer/);
    expect(() => normalizeRemindAt('2026-01-01')).toThrow(/finite integer/);
  });
});

describe('date structural validation', () => {
  it('returns invalid-date issues and normalizes valid values', () => {
    expect(dateValueIssue({ kind: 'exact', component: { year: 1900, month: 'FEB', day: 29 } })).toMatchObject({
      code: 'invalid-date',
    });
    expect(dateValueIssue({ kind: 'range', component: { year: 1900 } })).toBeUndefined();
    expect(dateValueIssue({ kind: 'exact', component: { year: 1900, month: 'FEB', day: 29 } })).toBeDefined();
    expect(() => normalizeDateValue({ kind: 'exact', component: { year: 1900, month: 'FEB', day: 30 } })).toThrow(
      GenealogyError,
    );
    try {
      normalizeDateValue({ kind: 'exact', component: { year: 1900, month: 'FEB', day: 30 } });
    } catch (error) {
      expect((error as GenealogyError).code).toBe('invalid-date');
    }
    expect(normalizeDateValue({ id: ' D1 ', kind: 'exact', component: { year: 1900 } })).toEqual({
      id: 'D1',
      kind: 'exact',
      component: { year: 1900 },
    });
    expect(normalizeDateValue(null)).toBeUndefined();
    expect(dateValueIssue(null)).toBeDefined();
  });
});

describe('place coordinates', () => {
  it('accepts a complete valid pair or both absent', () => {
    expect(placeCoordinatesIssue(undefined, undefined)).toBeUndefined();
    expect(placeCoordinatesIssue(0, 0)).toBeUndefined();
    expect(placeCoordinatesIssue(90, -180)).toBeUndefined();
    expect(placeCoordinatesIssue(-90, 180)).toBeUndefined();
  });

  it('rejects partial, non-finite and out-of-range pairs', () => {
    expect(placeCoordinatesIssue(10, undefined)).toMatchObject({ code: 'invalid' });
    expect(placeCoordinatesIssue(undefined, 10)).toMatchObject({ code: 'invalid' });
    expect(placeCoordinatesIssue(90.1, 0)).toMatchObject({ code: 'invalid', field: 'latitude' });
    expect(placeCoordinatesIssue(-90.1, 0)).toMatchObject({ code: 'invalid', field: 'latitude' });
    expect(placeCoordinatesIssue(0, 180.1)).toMatchObject({ code: 'invalid', field: 'longitude' });
    expect(placeCoordinatesIssue(Number.NaN, 0)).toMatchObject({ code: 'invalid' });
    expect(placeCoordinatesIssue(0, Number.POSITIVE_INFINITY)).toMatchObject({ code: 'invalid' });
  });

  it('parses typed coordinates with a comma decimal separator', () => {
    expect(parsePlaceCoordinateText(' 54,19 ', 'latitude')).toBe(54.19);
    expect(parsePlaceCoordinateText(' -37.6 ', 'longitude')).toBe(-37.6);
    expect(parsePlaceCoordinateText('91', 'latitude')).toBeUndefined();
    expect(parsePlaceCoordinateText('', 'latitude')).toBeUndefined();
    expect(parsePlaceCoordinateText('abc', 'longitude')).toBeUndefined();
  });
});

describe('entity normalizers', () => {
  it('normalizes names, drops empty rows and validates name types', () => {
    expect(normalizePersonName({ id: 'N1', givenName: '  Ivan ', surname: '   ' })).toEqual({
      id: 'N1',
      givenName: 'Ivan',
    });
    expect(normalizePersonName({ id: 'N1', givenName: '   ' })).toBeUndefined();
    expect(() => normalizePersonName({ id: 'N1', type: 'custom', givenName: 'Ivan' })).toThrow(
      /Name type must be one of/,
    );
  });

  it('drops a fully empty name row even when its id is blank', () => {
    expect(normalizePersonName({ id: '', givenName: '   ', surname: '' })).toBeUndefined();
    expect(() => normalizePersonName({ id: '', givenName: 'Ivan' })).toThrow(/id/);
  });

  it('allows a nameless person and rejects duplicate name ids', () => {
    expect(normalizePersonInput({ id: 'P1', sex: 'U', names: [], facts: [] })).toEqual({
      id: 'P1',
      sex: 'U',
      names: [],
      facts: [],
    });
    expect(() =>
      normalizePersonInput({
        id: 'P1',
        sex: 'U',
        names: [
          { id: 'N1', givenName: 'A' },
          { id: 'N1', givenName: 'B' },
        ],
        facts: [],
      }),
    ).toThrow(/Duplicate name id/);
  });

  it('validates place text and coordinates', () => {
    expect(normalizePlaceInput({ id: 'PL1', place: '  Tula  ', country: ' Russia ' })).toEqual({
      id: 'PL1',
      place: 'Tula',
      country: 'Russia',
    });
    expect(normalizePlaceInput({ id: 'PL1', place: '', country: 'Russia' })).toEqual({
      id: 'PL1',
      place: '',
      country: 'Russia',
    });
    expect(() => normalizePlaceInput({ id: 'PL1', place: '  ' })).toThrow(/place needs at least one/);
    expect(() => normalizePlaceInput({ id: 'PL1', place: 'Tula', latitude: 10 })).toThrow(/complete pair/);
    expect(() => normalizePlaceInput({ id: 'PL1', place: 'Tula', latitude: 91, longitude: 0 })).toThrow(
      /between -90 and 90/,
    );
  });

  it('normalizes facts and validates owner, type, negation and adoption fields', () => {
    expect(normalizeFactInput({ id: 'F1', personId: 'P1', type: 'OCCU', value: '  teacher  ', agency: '  ' })).toEqual({
      id: 'F1',
      personId: 'P1',
      type: 'OCCU',
      value: 'teacher',
    });
    expect(() => normalizeFactInput({ id: 'F1', type: 'BIRT' })).toThrow(/exactly one owner/);
    expect(() => normalizeFactInput({ id: 'F1', personId: 'P1', type: 'MARR' })).toThrow(/not valid for person/);
    expect(() => normalizeFactInput({ id: 'F1', personId: 'P1', type: 'OCCU', negation: true })).toThrow(
      /cannot carry a negation/,
    );
    expect(() => normalizeFactInput({ id: 'F1', personId: 'P1', type: 'ADOP', adoptedBy: 'HUSB' })).toThrow(
      /adoptedBy is only valid/,
    );
    expect(() => normalizeFactInput({ id: 'F1', personId: 'P1', type: 'BIRT', eventFamilyId: 'F1' })).not.toThrow();
    expect(() => normalizeFactInput({ id: 'F1', personId: 'P1', type: 'OCCU', eventFamilyId: 'F1' })).toThrow(
      /eventFamilyId is only valid/,
    );
  });

  it('normalizes family lists and rejects duplicate or over-limit partners', () => {
    expect(
      normalizeFamilyInput({
        id: 'F1',
        partners: ['P1'],
        children: ['C1'],
        childLinks: [{ id: 'L1', childId: 'C1', parent1Relation: ' adopted ', parent2Relation: '' }],
      }),
    ).toEqual({
      id: 'F1',
      partners: ['P1'],
      children: ['C1'],
      childLinks: [{ id: 'L1', childId: 'C1', parent1Relation: 'adopted' }],
    });
    expect(() => normalizeFamilyInput({ id: 'F1', partners: ['P1', 'P1'], children: [] })).toThrow(/Duplicate partner/);
    expect(() => normalizeFamilyInput({ id: 'F1', partners: ['P1', 'P2', 'P3'], children: [] })).toThrow(
      /two partners/,
    );
    expect(() =>
      normalizeFamilyInput({
        id: 'F1',
        partners: [],
        children: [],
        childLinks: [{ id: 'L1', childId: 'C1', parent1Relation: 'adoptive' }],
      }),
    ).toThrow(/Invalid child relation/);
  });

  it('requires repository name, note text and non-empty address', () => {
    expect(() => normalizeRepositoryInput({ id: 'R1', name: '  ' })).toThrow(/repository name is required/i);
    expect(() => normalizeNoteInput({ id: 'N1', text: ' \n ', targetType: 'person', targetId: 'P1' })).toThrow(
      /note needs text/i,
    );
    expect(() => normalizeAddressInput({ id: 'A1', city: '  ' })).toThrow(/at least one field/);
    expect(normalizeAddressInput({ id: 'A1', address: ' a\r\nb ', city: ' Tula ' })).toEqual({
      id: 'A1',
      address: 'a\nb',
      city: 'Tula',
    });
  });

  it('validates media path and dedupes task targets', () => {
    expect(() => normalizeMediaInput({ id: 'M1', path: '  ' })).toThrow(/path/i);
    expect(() => normalizeMediaInput({ id: 'M1', path: '../outside.jpg' })).toThrow(/Media path/);
    expect(normalizeMediaInput({ id: 'M1', path: ' https://example.com/a.avif ', title: '  ' })).toEqual({
      id: 'M1',
      path: 'https://example.com/a.avif',
    });
    expect(
      normalizeTaskInput({
        id: 'T1',
        text: 'Task',
        targets: [
          { id: 'L1', taskId: 'T1', targetType: 'person', targetId: 'P1' },
          { id: 'L2', taskId: 'T1', targetType: 'person', targetId: 'P1' },
        ],
      }).targets,
    ).toEqual([{ id: 'L1', taskId: 'T1', targetType: 'person', targetId: 'P1' }]);
  });

  it('validates media link crops, tasks and media paths', () => {
    expect(() =>
      normalizeMediaLinkInput({ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1', crop: { top: -1 } }),
    ).toThrow(/non-negative integer/);
    expect(() =>
      normalizeMediaLinkInput({ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1', crop: { top: 1.5 } }),
    ).toThrow(/non-negative integer/);
    expect(
      normalizeMediaLinkInput({ id: 'L1', mediaId: 'M1', targetType: 'person', targetId: 'P1', crop: { top: 1 } }),
    ).toMatchObject({ crop: { top: 1 } });
    expect(normalizeTaskInput({ id: 'T1', text: ' Task ', targets: [], status: 'weird', priority: 'weird' })).toEqual({
      id: 'T1',
      text: 'Task',
      targets: [],
      status: 'open',
      priority: 'medium',
    });
    expect(() => normalizeTaskInput({ id: 'T1', text: ' ', targets: [] })).toThrow(/task needs text/i);
    expect(() => normalizeTaskInput({ id: 'T1', text: 'Task', targets: [], remindAt: 1.5 })).toThrow(/finite integer/);
  });
});
