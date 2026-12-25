import type { DatabaseSync } from 'node:sqlite';
import { placeName, stampStoredRecord, type NewRecord, type PlaceRecord } from '@doru/domain';
import type { TransactionScope } from './transaction';

export interface PlaceTextEntry {
  id: string;
  /** The raw full-place field. */
  place: string;
  /** The joined display form of all non-empty place fields. */
  display: string;
}

interface PlaceRow {
  id: string;
  place: string;
  municipality: string | null;
  county: string | null;
  state: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: number;
  updated_at: number;
}

/** The single writer of the flat place table. */
export class PlaceRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly transactions: TransactionScope,
  ) {}

  insertPlace(place: NewRecord<PlaceRecord>): void {
    const stamped = stampStoredRecord<PlaceRecord>(place);
    this.db
      .prepare(
        `INSERT INTO place (id, place, municipality, county, state, country,
          latitude, longitude, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(place.id, ...placeValues(stamped));
  }

  updatePlace(place: NewRecord<PlaceRecord>): void {
    const stamped = stampStoredRecord<PlaceRecord>(place, this.getPlace(place.id));
    const changed = this.db
      .prepare(
        `UPDATE place SET place = ?, municipality = ?, county = ?, state = ?, country = ?,
          latitude = ?, longitude = ?, created_at = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(...placeValues(stamped), place.id).changes;
    if (changed === 0) {
      throw new Error(`place ${place.id} no longer exists`);
    }
  }

  getPlace(id: string): PlaceRecord | undefined {
    const row = this.db.prepare(`SELECT ${PLACE_COLUMNS} FROM place WHERE id = ?`).get(id) as PlaceRow | undefined;
    return row ? hydrate(row) : undefined;
  }

  listPlaces(): PlaceRecord[] {
    const rows = this.db.prepare(`SELECT ${PLACE_COLUMNS} FROM place ORDER BY id`).all() as unknown as PlaceRow[];
    return rows.map(hydrate);
  }

  listPlacesByIds(ids: readonly string[]): PlaceRecord[] {
    const unique = [...new Set(ids)];
    if (unique.length === 0) {
      return [];
    }
    const rows: PlaceRow[] = [];
    for (let index = 0; index < unique.length; index += 500) {
      const chunk = unique.slice(index, index + 500);
      const placeholders = chunk.map(() => '?').join(', ');
      rows.push(
        ...(this.db
          .prepare(`SELECT ${PLACE_COLUMNS} FROM place WHERE id IN (${placeholders}) ORDER BY id`)
          .all(...chunk) as unknown as PlaceRow[]),
      );
    }
    return rows.map(hydrate);
  }

  /**
   * Lightweight text projection for place-name lookup without hydrating full
   * place records (coordinates and timestamps are not needed for matching).
   */
  listPlaceTextEntries(): PlaceTextEntry[] {
    const rows = this.db
      .prepare(
        `SELECT id, place, municipality, county, state, country
           FROM place
          ORDER BY id`,
      )
      .all() as unknown as Array<{
      id: string;
      place: string;
      municipality: string | null;
      county: string | null;
      state: string | null;
      country: string | null;
    }>;
    return rows.map((row) => ({
      id: row.id,
      place: row.place,
      display: placeName({
        place: row.place,
        ...(row.municipality !== null ? { municipality: row.municipality } : {}),
        ...(row.county !== null ? { county: row.county } : {}),
        ...(row.state !== null ? { state: row.state } : {}),
        ...(row.country !== null ? { country: row.country } : {}),
      }),
    }));
  }

  deletePlace(id: string): boolean {
    // fact.place_id is ON DELETE SET NULL — facts detach automatically. The
    // op that deletes a place restores the link on undo.
    return this.transactions.run(() => this.db.prepare('DELETE FROM place WHERE id = ?').run(id).changes > 0);
  }
}

const PLACE_COLUMNS = `id, place, municipality, county, state, country, latitude, longitude,
  created_at, updated_at`;

function placeValues(place: PlaceRecord): Array<string | number | null> {
  return [
    place.place,
    place.municipality ?? null,
    place.county ?? null,
    place.state ?? null,
    place.country ?? null,
    place.latitude ?? null,
    place.longitude ?? null,
    place.createdAt,
    place.updatedAt,
  ];
}

function hydrate(row: PlaceRow): PlaceRecord {
  return {
    id: row.id,
    place: row.place,
    ...(row.municipality !== null ? { municipality: row.municipality } : {}),
    ...(row.county !== null ? { county: row.county } : {}),
    ...(row.state !== null ? { state: row.state } : {}),
    ...(row.country !== null ? { country: row.country } : {}),
    ...(row.latitude !== null ? { latitude: row.latitude } : {}),
    ...(row.longitude !== null ? { longitude: row.longitude } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
