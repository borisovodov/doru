import type { DatabaseSync } from 'node:sqlite';
import type { PlaceRecord } from '../model/types';
import type { TransactionScope } from './transaction';

interface PlaceRow {
  id: string;
  place: string;
  municipality: string | null;
  county: string | null;
  state: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  verified: number;
  created_at: number | null;
  updated_at: number | null;
}

/** The single writer of the flat place table. */
export class PlaceRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly transactions: TransactionScope,
  ) {}

  insertPlace(place: PlaceRecord): void {
    this.db
      .prepare(
        `INSERT INTO place (id, place, municipality, county, state, country,
          latitude, longitude, verified, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(place.id, ...placeValues(place));
  }

  updatePlace(place: PlaceRecord): void {
    const changed = this.db
      .prepare(
        `UPDATE place SET place = ?, municipality = ?, county = ?, state = ?, country = ?,
          latitude = ?, longitude = ?, verified = ?, created_at = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(...placeValues(place), place.id).changes;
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

  deletePlace(id: string): boolean {
    // fact.place_id is ON DELETE SET NULL — facts detach automatically. The
    // op that deletes a place restores the link on undo.
    return this.transactions.run(() => this.db.prepare('DELETE FROM place WHERE id = ?').run(id).changes > 0);
  }
}

const PLACE_COLUMNS = `id, place, municipality, county, state, country, latitude, longitude,
  verified, created_at, updated_at`;

function placeValues(place: PlaceRecord): Array<string | number | null> {
  return [
    place.place,
    place.municipality ?? null,
    place.county ?? null,
    place.state ?? null,
    place.country ?? null,
    place.latitude ?? null,
    place.longitude ?? null,
    place.verified ? 1 : 0,
    place.createdAt ?? null,
    place.updatedAt ?? null,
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
    ...(row.verified === 1 ? { verified: true } : {}),
    ...(row.created_at !== null ? { createdAt: row.created_at } : {}),
    ...(row.updated_at !== null ? { updatedAt: row.updated_at } : {}),
  };
}
