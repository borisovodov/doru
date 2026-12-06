import type { PlaceRecord } from '@doru/core';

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
  verified: boolean;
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
    verified: false,
  };
}

export function placeToDraft(place: PlaceRecord): PlaceDraft {
  return {
    id: place.id,
    place: place.place,
    municipality: place.municipality ?? '',
    county: place.county ?? '',
    state: place.state ?? '',
    country: place.country ?? '',
    latitude: place.latitude !== undefined ? String(place.latitude) : '',
    longitude: place.longitude !== undefined ? String(place.longitude) : '',
    verified: place.verified === true,
  };
}

/** Builds the place record for a save; empty structured fields are dropped. */
export function placeDraftToRecord(draft: PlaceDraft): PlaceRecord {
  return {
    id: draft.id,
    place: draft.place.trim(),
    ...(draft.municipality.trim() !== '' ? { municipality: draft.municipality.trim() } : {}),
    ...(draft.county.trim() !== '' ? { county: draft.county.trim() } : {}),
    ...(draft.state.trim() !== '' ? { state: draft.state.trim() } : {}),
    ...(draft.country.trim() !== '' ? { country: draft.country.trim() } : {}),
    ...(parseCoordinate(draft.latitude) !== undefined ? { latitude: parseCoordinate(draft.latitude) } : {}),
    ...(parseCoordinate(draft.longitude) !== undefined ? { longitude: parseCoordinate(draft.longitude) } : {}),
    verified: draft.verified || undefined,
  };
}

/**
 * Merges a refreshed stored place into a dirty draft: untouched fields take
 * the refreshed row, while user edits stay. The submitted and pending values
 * preserve an in-flight write until it is confirmed.
 */
export function mergePlaceDraft(
  draft: PlaceDraft,
  previous: PlaceRecord,
  refreshed: PlaceRecord,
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
    verified: scalar('verified'),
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
export function placeDraftMatches(draft: PlaceDraft, place: PlaceRecord): boolean {
  const other = placeToDraft(place);
  return (
    draft.id === other.id &&
    draft.place === other.place &&
    draft.municipality === other.municipality &&
    draft.county === other.county &&
    draft.state === other.state &&
    draft.country === other.country &&
    draft.latitude === other.latitude &&
    draft.longitude === other.longitude &&
    draft.verified === other.verified
  );
}

function parseCoordinate(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') {
    return undefined;
  }
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : undefined;
}
