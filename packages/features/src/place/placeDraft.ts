import type { NewRecord, PlaceRecord } from '@doru/domain';
import { PLACE_COORDINATES_VISIBLE } from '@doru/platform';

/** The editable form of a place: full text plus optional structured fields. */
export interface PlaceDraft {
  id: string;
  place: string;
  municipality: string;
  county: string;
  state: string;
  country: string;
  latitude: string;
  longitude: string;
}

export function emptyPlaceDraft(): PlaceDraft {
  return {
    id: crypto.randomUUID(),
    place: '',
    municipality: '',
    county: '',
    state: '',
    country: '',
    latitude: '',
    longitude: '',
  };
}

/** True when none of the five place text fields has content. */
export function placeDraftContentMissing(draft: PlaceDraft): boolean {
  return [draft.place, draft.municipality, draft.county, draft.state, draft.country].every(
    (value) => value.trim() === '',
  );
}

/** True when exactly one of the two coordinates is filled. */
export function placeDraftCoordinatesIncomplete(draft: PlaceDraft): boolean {
  return (draft.latitude.trim() === '') !== (draft.longitude.trim() === '');
}

/** True when a filled latitude is not a number in -90…90. */
export function placeDraftLatitudeInvalid(draft: PlaceDraft): boolean {
  return draft.latitude.trim() !== '' && parseCoordinate(draft.latitude, MIN_LATITUDE, MAX_LATITUDE) === undefined;
}

/** True when a filled longitude is not a number in -180…180. */
export function placeDraftLongitudeInvalid(draft: PlaceDraft): boolean {
  return draft.longitude.trim() !== '' && parseCoordinate(draft.longitude, MIN_LONGITUDE, MAX_LONGITUDE) === undefined;
}

/** True when either filled coordinate is unparseable or out of range. */
export function placeDraftCoordinatesInvalid(draft: PlaceDraft): boolean {
  return placeDraftLatitudeInvalid(draft) || placeDraftLongitudeInvalid(draft);
}

/** True when the draft can be written: it has content and, while the
 *  coordinates are editable, a valid coordinate pair. Hidden coordinates are
 *  never validated, so they cannot block saving an otherwise valid place. */
export function placeDraftValid(draft: PlaceDraft): boolean {
  if (placeDraftContentMissing(draft)) {
    return false;
  }
  return (
    !PLACE_COORDINATES_VISIBLE || (!placeDraftCoordinatesIncomplete(draft) && !placeDraftCoordinatesInvalid(draft))
  );
}

export function placeToDraft(place: NewRecord<PlaceRecord>): PlaceDraft {
  return {
    id: place.id,
    place: place.place,
    municipality: place.municipality ?? '',
    county: place.county ?? '',
    state: place.state ?? '',
    country: place.country ?? '',
    latitude: place.latitude !== undefined ? String(place.latitude) : '',
    longitude: place.longitude !== undefined ? String(place.longitude) : '',
  };
}

/** Builds the place record for a save; empty structured fields are dropped. */
export function placeDraftToRecord(draft: PlaceDraft): NewRecord<PlaceRecord> {
  const latitude = parseCoordinate(draft.latitude, MIN_LATITUDE, MAX_LATITUDE);
  const longitude = parseCoordinate(draft.longitude, MIN_LONGITUDE, MAX_LONGITUDE);
  return {
    id: draft.id,
    place: draft.place.trim(),
    ...(draft.municipality.trim() !== '' ? { municipality: draft.municipality.trim() } : {}),
    ...(draft.county.trim() !== '' ? { county: draft.county.trim() } : {}),
    ...(draft.state.trim() !== '' ? { state: draft.state.trim() } : {}),
    ...(draft.country.trim() !== '' ? { country: draft.country.trim() } : {}),
    // The coordinates are a pair: a partial or invalid pair is never written.
    ...(latitude !== undefined && longitude !== undefined ? { latitude, longitude } : {}),
  };
}

/**
 * Merges a refreshed stored place into a dirty draft: untouched fields take
 * the refreshed row, while user edits stay. The submitted and pending values
 * preserve an in-flight write until it is confirmed.
 */
export function mergePlaceDraft(
  draft: PlaceDraft,
  previous: NewRecord<PlaceRecord>,
  refreshed: NewRecord<PlaceRecord>,
  submitted?: PlaceDraft,
  pending?: PlaceDraft,
  pendingBaseline?: PlaceDraft,
): PlaceDraft {
  const previousDraft = placeToDraft(previous);
  const base = submitted ?? previousDraft;
  const next = placeToDraft(refreshed);
  const submissionBaseline = pendingBaseline ?? previousDraft;
  const scalar = <K extends keyof PlaceDraft>(key: K): PlaceDraft[K] => {
    // A field touched by an in-flight write keeps the current (possibly
    // reverted) value until the write is confirmed.
    if (pending !== undefined && JSON.stringify(pending[key]) !== JSON.stringify(submissionBaseline[key])) {
      return draft[key];
    }
    return draft[key] === base[key] ? next[key] : draft[key];
  };
  return {
    id: draft.id,
    place: scalar('place'),
    municipality: scalar('municipality'),
    county: scalar('county'),
    state: scalar('state'),
    country: scalar('country'),
    latitude: scalar('latitude'),
    longitude: scalar('longitude'),
  };
}

/** The joined display form of the draft: non-empty fields in fixed order. */
export function placeDraftName(draft: PlaceDraft): string {
  return [draft.place, draft.municipality, draft.county, draft.state, draft.country]
    .map((value) => value.trim())
    .filter((value) => value !== '')
    .join(', ');
}

/** True when the draft still equals the stored place (no external rewrite). */
export function placeDraftMatches(draft: PlaceDraft, place: NewRecord<PlaceRecord>): boolean {
  const other = placeToDraft(place);
  return (
    draft.id === other.id &&
    draft.place === other.place &&
    draft.municipality === other.municipality &&
    draft.county === other.county &&
    draft.state === other.state &&
    draft.country === other.country &&
    draft.latitude === other.latitude &&
    draft.longitude === other.longitude
  );
}

const MIN_LATITUDE = -90;
const MAX_LATITUDE = 90;
const MIN_LONGITUDE = -180;
const MAX_LONGITUDE = 180;

function parseCoordinate(value: string, min: number, max: number): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') {
    return undefined;
  }
  // The UI follows the OS locale, so accept both decimal separators.
  const number = Number(trimmed.replace(',', '.'));
  return Number.isFinite(number) && number >= min && number <= max ? number : undefined;
}
