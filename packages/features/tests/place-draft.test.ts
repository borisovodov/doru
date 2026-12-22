import { describe, expect, it } from 'vitest';
import type { PlaceRecord, NewRecord } from '@doru/domain';
import {
  emptyPlaceDraft,
  mergePlaceDraft,
  placeDraftContentMissing,
  placeDraftCoordinatesIncomplete,
  placeDraftCoordinatesInvalid,
  placeDraftMatches,
  placeDraftName,
  placeDraftToRecord,
  placeDraftValid,
  placeToDraft,
} from '../src/place/placeDraft';

const place = (overrides: Partial<PlaceRecord> = {}): NewRecord<PlaceRecord> => ({
  id: 'PL1',
  place: 'Tula',
  ...overrides,
});

describe('emptyPlaceDraft', () => {
  it('builds an empty draft with a fresh id', () => {
    const draft = emptyPlaceDraft();
    expect(draft.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(draft).toMatchObject({
      place: '',
      municipality: '',
      county: '',
      state: '',
      country: '',
      latitude: '',
      longitude: '',
    });
  });
});

describe('placeDraftValid', () => {
  it('requires at least one place text field', () => {
    const draft = emptyPlaceDraft();
    expect(placeDraftContentMissing(draft)).toBe(true);
    expect(placeDraftValid(draft)).toBe(false);
    expect(placeDraftValid({ ...draft, country: 'Russia' })).toBe(true);
  });

  it('ignores hidden coordinates instead of blocking the save', () => {
    // PLACE_COORDINATES_VISIBLE is off: hidden coordinate fields never block
    // saving, and the converter still never emits a partial/invalid pair.
    const draft = { ...emptyPlaceDraft(), place: 'Tula' };
    expect(placeDraftValid({ ...draft, latitude: '54.19' }, false)).toBe(true);
    expect(placeDraftValid({ ...draft, longitude: '37.6' }, false)).toBe(true);
    expect(placeDraftValid({ ...draft, latitude: '91', longitude: '37.6' }, false)).toBe(true);
    expect(placeDraftValid(draft, false)).toBe(true);
    expect(placeDraftToRecord({ ...draft, latitude: '91', longitude: '37.6' })).toEqual({
      id: draft.id,
      place: 'Tula',
    });
    expect(placeDraftToRecord({ ...draft, latitude: '54.19' })).toEqual({
      id: draft.id,
      place: 'Tula',
    });
  });

  it('validates complete coordinates when the coordinate fields are visible', () => {
    const draft = { ...emptyPlaceDraft(), place: 'Tula' };
    expect(placeDraftValid(draft, true)).toBe(true);
    expect(placeDraftValid({ ...draft, latitude: '54.19' }, true)).toBe(false);
    expect(placeDraftValid({ ...draft, longitude: '37.6' }, true)).toBe(false);
    expect(placeDraftValid({ ...draft, latitude: 'abc', longitude: '37.6' }, true)).toBe(false);
    expect(placeDraftValid({ ...draft, latitude: '91', longitude: '37.6' }, true)).toBe(false);
    expect(placeDraftValid({ ...draft, latitude: '54.19', longitude: '181' }, true)).toBe(false);
    expect(placeDraftValid({ ...draft, latitude: '54,19', longitude: '37,6' }, true)).toBe(true);
    expect(placeDraftValid({ ...draft, latitude: '90', longitude: '-180' }, true)).toBe(true);
    expect(placeDraftCoordinatesIncomplete({ ...draft, latitude: '54.19' })).toBe(true);
    expect(placeDraftCoordinatesInvalid({ ...draft, latitude: '91', longitude: '37.6' })).toBe(true);
  });

  it('accepts comma decimals', () => {
    const draft = { ...emptyPlaceDraft(), place: 'Tula', latitude: '54,19', longitude: '37,6' };
    expect(placeDraftCoordinatesInvalid(draft)).toBe(false);
    expect(placeDraftValid(draft)).toBe(true);
    expect(placeDraftToRecord(draft)).toEqual({
      id: draft.id,
      place: 'Tula',
      latitude: 54.19,
      longitude: 37.6,
    });
  });
});

describe('placeToDraft / placeDraftToRecord', () => {
  it('round-trips every field', () => {
    const stored: NewRecord<PlaceRecord> = {
      id: 'PL1',
      place: 'Golzow, Amt Brück',
      municipality: 'Golzow',
      county: 'Potsdam Mittelmark',
      state: 'Brandenburg',
      country: 'Deutschland',
      latitude: 52.28,
      longitude: 12.6,
    };
    const draft = placeToDraft(stored);
    expect(draft).toMatchObject({
      id: 'PL1',
      place: 'Golzow, Amt Brück',
      municipality: 'Golzow',
      county: 'Potsdam Mittelmark',
      state: 'Brandenburg',
      country: 'Deutschland',
      latitude: '52.28',
      longitude: '12.6',
    });
    expect(placeDraftToRecord(draft)).toEqual(stored);
  });

  it('keeps hidden coordinates through a text edit and rename', () => {
    const stored = place({ place: 'Moscow', latitude: 55.7558, longitude: 37.6173 });
    const renamed = { ...placeToDraft(stored), place: 'Moscow city', country: 'Russia' };
    expect(placeDraftToRecord(renamed)).toEqual({
      ...stored,
      place: 'Moscow city',
      country: 'Russia',
    });
  });

  it('creates a place without hidden coordinates and keeps a stored pair when only text changes', () => {
    const created = placeDraftToRecord({ ...emptyPlaceDraft(), place: 'Tula' });
    expect(created).toEqual({ id: expect.any(String), place: 'Tula' });
    expect(created).not.toHaveProperty('latitude');
    expect(created).not.toHaveProperty('longitude');

    const stored = place({ place: 'Moscow', latitude: 55.7558, longitude: 37.6173 });
    expect(placeDraftToRecord(placeToDraft(stored))).toEqual(stored);
  });

  it('trims fields, drops empty structured fields and parses coordinates', () => {
    const record = placeDraftToRecord({
      ...emptyPlaceDraft(),
      place: '  Tula  ',
      municipality: '  Tula  ',
      county: '   ',
      latitude: '54.19',
      longitude: '37.6173',
    });
    expect(record).toEqual({
      id: expect.any(String),
      place: 'Tula',
      municipality: 'Tula',
      latitude: 54.19,
      longitude: 37.6173,
    });
  });

  it('drops the pair when either coordinate is invalid or out of range', () => {
    const cases: Array<[string, string]> = [
      ['54.19', 'abc'],
      ['54,19x', '37.6173'],
      ['91', '37.6173'],
      ['54.19', '181'],
    ];
    for (const [latitude, longitude] of cases) {
      const record = placeDraftToRecord({
        ...emptyPlaceDraft(),
        place: 'Tula',
        latitude,
        longitude,
      });
      expect(record).toEqual({ id: expect.any(String), place: 'Tula' });
    }
  });

  it('merges refreshed scalar fields into a dirty draft', () => {
    const previous = place({ county: 'Old County' });
    const refreshed = place({ county: 'New County', country: 'Russia' });
    const draft = placeToDraft(previous);
    draft.place = 'Tula city';

    const merged = mergePlaceDraft(draft, previous, refreshed);

    expect(merged.place).toBe('Tula city');
    expect(merged.county).toBe('New County');
    expect(merged.country).toBe('Russia');
  });

  it('keeps a submitted edit until the write is confirmed', () => {
    const previous = place({ place: 'Tula' });
    const refreshed = place({ place: 'Tula Oblast' });
    const baseline = placeToDraft(previous);
    const submitted = placeToDraft(previous);
    submitted.place = 'Tula city';
    const reverted = placeToDraft(previous);

    const merged = mergePlaceDraft(reverted, previous, refreshed, undefined, submitted, baseline);

    expect(merged.place).toBe('Tula');
  });
});

describe('placeDraftName', () => {
  it('joins the non-empty fields in fixed order', () => {
    const draft = placeToDraft(
      place({
        place: 'Tula',
        municipality: 'Tula',
        county: 'Tula Oblast',
        state: '',
        country: 'Russia',
      }),
    );
    expect(placeDraftName(draft)).toBe('Tula, Tula, Tula Oblast, Russia');
  });
});

describe('placeDraftMatches', () => {
  it('matches a draft built from the place', () => {
    const stored = place({ country: 'Russia' });
    expect(placeDraftMatches(placeToDraft(stored), stored)).toBe(true);
  });

  it('detects text and coordinate changes', () => {
    const stored = place();
    const base = placeToDraft(stored);
    expect(placeDraftMatches({ ...base, latitude: '54.2' }, stored)).toBe(false);
    expect(placeDraftMatches({ ...base, place: 'Kaluga' }, stored)).toBe(false);
    expect(placeDraftMatches({ ...base, country: 'Russia' }, stored)).toBe(false);
  });
});
