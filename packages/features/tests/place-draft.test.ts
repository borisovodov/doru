import { describe, expect, it } from 'vitest';
import type { PlaceRecord } from '@doru/core';
import {
  emptyPlaceDraft,
  mergePlaceDraft,
  placeDraftMatches,
  placeDraftName,
  placeDraftToRecord,
  placeToDraft,
} from '../src/place/placeDraft';

const place = (overrides: Partial<PlaceRecord> = {}): PlaceRecord => ({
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
      verified: false,
    });
  });
});

describe('placeToDraft / placeDraftToRecord', () => {
  it('round-trips every field', () => {
    const stored: PlaceRecord = {
      id: 'PL1',
      place: 'Golzow, Amt Brück',
      municipality: 'Golzow',
      county: 'Potsdam Mittelmark',
      state: 'Brandenburg',
      country: 'Deutschland',
      latitude: 52.28,
      longitude: 12.6,
      verified: true,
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
      verified: true,
    });
    expect(placeDraftToRecord(draft)).toEqual(stored);
  });

  it('trims fields, drops empty structured fields and parses coordinates', () => {
    const record = placeDraftToRecord({
      ...emptyPlaceDraft(),
      place: '  Tula  ',
      municipality: '  Tula  ',
      county: '   ',
      latitude: '54.19',
      longitude: 'abc',
    });
    expect(record).toEqual({
      id: expect.any(String),
      place: 'Tula',
      municipality: 'Tula',
      latitude: 54.19,
      verified: undefined,
    });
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
