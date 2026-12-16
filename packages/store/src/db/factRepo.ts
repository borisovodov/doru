import type { DatabaseSync } from 'node:sqlite';
import type { TransactionScope } from './transaction';
import { compareDateSortKeys, dateSortKey, type DateValue, type FactRecord, type FactType } from '@doru/domain';
import { dateOwnerKey, type DateRepo, type DateReservations, type DateSlotReservation } from './dateRepo';

interface FactRow {
  id: string;
  person_id: string | null;
  family_id: string | null;
  event_family_id: string | null;
  adopted_by: string | null;
  adoption_phrase: string | null;
  type: string;
  value: string | null;
  negation: number;
  place_id: string | null;
  address_id: string | null;
  agency: string | null;
  religious_affiliation: string | null;
  cause: string | null;
  date_id: string | null;
  rowid: number;
}

const FACT_COLUMNS = `id, person_id, family_id, event_family_id, adopted_by, adoption_phrase,
  type, value, negation, place_id, address_id, agency,
  religious_affiliation, cause, date_id, rowid`;

type FactDateIds = Pick<FactRow, 'date_id'>;

function factDateIds(ids: FactDateIds | undefined): Array<string | null> {
  if (ids === undefined) {
    return [];
  }
  return [ids.date_id];
}

function factSlotReservation(
  factId: string,
  reservedDates: DateReservations | undefined,
): DateSlotReservation | undefined {
  return reservedDates === undefined
    ? undefined
    : { ownerKey: dateOwnerKey('fact', factId, 'date'), reserved: reservedDates };
}

/**
 * Facts (events and attributes) with exactly one owner — a person or a
 * family. Dates are value rows in the `date` table owned by the fact: they
 * are inserted/updated here and deleted together with the fact.
 */
export class FactRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly dates: DateRepo,
    private readonly transactions: TransactionScope,
  ) {}

  insertFact(fact: FactRecord, reservedDates?: DateReservations): void {
    this.transactions.run(() => this.insertFactRows(fact, reservedDates));
  }

  private insertFactRows(fact: FactRecord, reservedDates?: DateReservations): void {
    const dateId =
      fact.date !== undefined ? this.dates.create(fact.date, factSlotReservation(fact.id, reservedDates)) : null;
    this.db
      .prepare(
        `INSERT INTO fact (id, person_id, family_id, event_family_id, adopted_by, adoption_phrase,
           type, value, negation, place_id, address_id, agency,
           religious_affiliation, cause, date_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(fact.id, ...factValueParams(fact), dateId);
  }

  updateFact(fact: FactRecord, reservedDates?: DateReservations): void {
    this.transactions.run(() => this.updateFactRows(fact, reservedDates));
  }

  private updateFactRows(fact: FactRecord, reservedDates?: DateReservations): void {
    const current = this.db.prepare('SELECT date_id FROM fact WHERE id = ?').get(fact.id) as FactDateIds | undefined;
    if (current === undefined) {
      throw new Error(`fact ${fact.id} no longer exists`);
    }
    const prepared = this.dates.prepareSlots(
      [current.date_id],
      [fact.date],
      [factSlotReservation(fact.id, reservedDates)],
    );
    this.db
      .prepare(
        `UPDATE fact SET person_id = ?, family_id = ?, event_family_id = ?, adopted_by = ?,
           adoption_phrase = ?, type = ?, value = ?, negation = ?,
           place_id = ?, address_id = ?, agency = ?, religious_affiliation = ?, cause = ?,
           date_id = ?
         WHERE id = ?`,
      )
      .run(...factValueParams(fact), ...prepared.ids, fact.id);
    this.dates.deleteMany(prepared.obsolete);
  }

  setFactAddressId(factId: string, addressId: string | undefined): void {
    this.db
      .prepare('UPDATE fact SET address_id = ? WHERE id = ? AND address_id IS NULL')
      .run(addressId ?? null, factId);
  }

  getFact(id: string): FactRecord | undefined {
    const row = this.db.prepare(`SELECT ${FACT_COLUMNS} FROM fact WHERE id = ?`).get(id) as FactRow | undefined;
    return row === undefined ? undefined : this.hydrate([row])[0];
  }

  deleteFact(id: string): boolean {
    return this.transactions.run(() => {
      const current = this.db.prepare('SELECT date_id FROM fact WHERE id = ?').get(id) as FactDateIds | undefined;
      const changed = this.db.prepare('DELETE FROM fact WHERE id = ?').run(id).changes > 0;
      if (changed) {
        this.dates.deleteMany(factDateIds(current));
      }
      return changed;
    });
  }

  listFactsForPerson(personId: string): FactRecord[] {
    return this.queryFacts('person_id', personId);
  }

  listFactsForFamily(familyId: string): FactRecord[] {
    return this.queryFacts('family_id', familyId);
  }

  /** Facts that refer to a family through the event-level FAMC column. */
  listFactsLinkedToFamily(familyId: string): FactRecord[] {
    const rows = this.db
      .prepare(`SELECT ${FACT_COLUMNS} FROM fact WHERE event_family_id = ?`)
      .all(familyId) as unknown as FactRow[];
    const facts: FactRecord[] = [];
    // Hydrating in bounded batches keeps the parameter count below SQLite's
    // limit while touching each fact exactly once.
    for (let index = 0; index < rows.length; index += 400) {
      facts.push(...this.hydrate(rows.slice(index, index + 400)));
    }
    return facts;
  }

  /** Clears the deleted place from the current fact, preserving later edits. */
  clearFactPlaceId(factId: string, placeId: string): void {
    this.db.prepare('UPDATE fact SET place_id = NULL WHERE id = ? AND place_id = ?').run(factId, placeId);
  }

  /** Reconnects a fact to its place without rewriting other fields. */
  setFactPlaceId(factId: string, placeId: string | undefined): void {
    this.db.prepare('UPDATE fact SET place_id = ? WHERE id = ? AND place_id IS NULL').run(placeId ?? null, factId);
  }

  /** Changes only the place link, including moving between places. */
  updateFactPlaceId(factId: string, placeId: string | undefined): void {
    this.db.prepare('UPDATE fact SET place_id = ? WHERE id = ?').run(placeId ?? null, factId);
  }

  /** Fact ids that reference an address, for targeted delete/undo snapshots. */
  listFactIdsForAddress(addressId: string): string[] {
    const rows = this.db.prepare('SELECT id FROM fact WHERE address_id = ? ORDER BY id').all(addressId) as unknown as {
      id: string;
    }[];
    return rows.map((row) => row.id);
  }

  /** Facts that happened at the given place. */
  listFactsForPlace(placeId: string): FactRecord[] {
    const rows = this.db
      .prepare(`SELECT ${FACT_COLUMNS} FROM fact WHERE place_id = ?`)
      .all(placeId) as unknown as FactRow[];
    return this.hydrate(rows);
  }

  /** Deletes an owner's facts and the dates those facts owned. */
  deleteFactsForPerson(personId: string): void {
    this.deleteFactsForOwner('person_id', personId);
  }

  /** Deletes a family's facts and the dates those facts owned. */
  deleteFactsForFamily(familyId: string): void {
    this.deleteFactsForOwner('family_id', familyId);
  }

  private deleteFactsForOwner(column: 'person_id' | 'family_id', id: string): void {
    this.transactions.run(() => {
      const rows = this.db.prepare(`SELECT date_id FROM fact WHERE ${column} = ?`).all(id) as unknown as FactDateIds[];
      const changed = this.db.prepare(`DELETE FROM fact WHERE ${column} = ?`).run(id).changes;
      if (changed > 0) {
        this.dates.deleteMany(rows.flatMap(factDateIds));
      }
    });
  }

  /** Facts of many persons in one query, grouped by person id. */
  listFactsForPersons(personIds: string[]): Map<string, FactRecord[]> {
    const byPerson = new Map<string, FactRecord[]>();
    const unique = [...new Set(personIds)];
    const rows: FactRow[] = [];
    for (let index = 0; index < unique.length; index += 500) {
      const chunk = unique.slice(index, index + 500);
      const placeholders = chunk.map(() => '?').join(', ');
      const chunkRows = this.db
        .prepare(`SELECT ${FACT_COLUMNS} FROM fact WHERE person_id IN (${placeholders})`)
        .all(...chunk) as unknown as FactRow[];
      for (const row of chunkRows) {
        rows.push(row);
      }
    }
    const facts = this.hydrate(rows);
    for (const fact of facts) {
      if (fact.personId !== undefined) {
        const list = byPerson.get(fact.personId) ?? [];
        list.push(fact);
        byPerson.set(fact.personId, list);
      }
    }
    return byPerson;
  }

  /** Every fact in the tree, ordered by date. */
  listAllFacts(): FactRecord[] {
    const rows = this.db.prepare(`SELECT ${FACT_COLUMNS} FROM fact`).all() as unknown as FactRow[];
    return this.hydrate(rows);
  }

  /** Positive person facts (optionally one type), ordered by date, for fact search. */
  listPersonFactsForSearch(factType?: FactType): FactRecord[] {
    const params: string[] = [];
    let sql = `SELECT ${FACT_COLUMNS} FROM fact WHERE person_id IS NOT NULL AND negation = 0`;
    if (factType !== undefined) {
      sql += ' AND type = ?';
      params.push(factType);
    }
    const rows = this.db.prepare(sql).all(...params) as unknown as FactRow[];
    return this.hydrate(rows);
  }

  /** Facts owned by the given families, ordered by date. */
  listFactsForFamilies(familyIds: readonly string[]): FactRecord[] {
    const unique = [...new Set(familyIds)];
    if (unique.length === 0) {
      return [];
    }
    const rows: FactRow[] = [];
    for (let index = 0; index < unique.length; index += 500) {
      const chunk = unique.slice(index, index + 500);
      const placeholders = chunk.map(() => '?').join(', ');
      const chunkRows = this.db
        .prepare(`SELECT ${FACT_COLUMNS} FROM fact WHERE family_id IN (${placeholders})`)
        .all(...chunk) as unknown as FactRow[];
      for (const row of chunkRows) {
        rows.push(row);
      }
    }
    return this.hydrate(rows);
  }

  private queryFacts(column: 'person_id' | 'family_id', id: string): FactRecord[] {
    const rows = this.db
      .prepare(`SELECT ${FACT_COLUMNS} FROM fact WHERE ${column} = ?`)
      .all(id) as unknown as FactRow[];
    return this.hydrate(rows);
  }

  /**
   * Attaches each fact's date and orders by it. Date-only components compare
   * at their start; `BEF` sorts before the component and `AFT` after it;
   * unknown dates go last. Row id breaks ties.
   */
  private hydrate(rows: FactRow[]): FactRecord[] {
    const dates = this.dates.getMany(rows.map((row) => row.date_id));
    return rows
      .map((row) => ({
        fact: rowToFact(row, dates),
        rowid: row.rowid,
      }))
      .sort((a, b) => compareFactDates(a.fact, b.fact) || a.rowid - b.rowid)
      .map(({ fact }) => fact);
  }

  /** Sets the event-level FAMC fields after the families themselves are imported. */
  setFactEventFamily(factId: string, fields: Pick<FactRecord, 'eventFamilyId' | 'adoptedBy' | 'adoptionPhrase'>): void {
    this.db
      .prepare('UPDATE fact SET event_family_id = ?, adopted_by = ?, adoption_phrase = ? WHERE id = ?')
      .run(fields.eventFamilyId ?? null, fields.adoptedBy ?? null, fields.adoptionPhrase ?? null, factId);
  }

  /** Clears the event-level FAMC fields when their family is deleted. */
  clearFactEventFamily(familyId: string): void {
    this.db
      .prepare(
        `UPDATE fact SET event_family_id = NULL, adopted_by = NULL, adoption_phrase = NULL
         WHERE event_family_id = ?`,
      )
      .run(familyId);
  }

  // --- fact types -----------------------------------------------------------
}

function compareFactDates(left: FactRecord, right: FactRecord): number {
  return compareDateSortKeys(dateSortKey(left.date), dateSortKey(right.date));
}

function factValueParams(fact: FactRecord): Array<string | number | null> {
  return [
    fact.personId ?? null,
    fact.familyId ?? null,
    fact.eventFamilyId ?? null,
    fact.adoptedBy ?? null,
    fact.adoptionPhrase ?? null,
    fact.type,
    fact.value ?? null,
    fact.negation ? 1 : 0,
    fact.placeId ?? null,
    fact.addressId ?? null,
    fact.agency ?? null,
    fact.religiousAffiliation ?? null,
    fact.cause ?? null,
  ];
}

function rowToFact(row: FactRow, dates: Map<string, DateValue>): FactRecord {
  return {
    id: row.id,
    personId: row.person_id ?? undefined,
    familyId: row.family_id ?? undefined,
    eventFamilyId: row.event_family_id ?? undefined,
    adoptedBy:
      row.adopted_by === 'HUSB' || row.adopted_by === 'WIFE' || row.adopted_by === 'BOTH' ? row.adopted_by : undefined,
    adoptionPhrase: row.adoption_phrase ?? undefined,
    type: row.type as FactRecord['type'],
    value: row.value ?? undefined,
    negation: row.negation === 1 ? true : undefined,
    date: row.date_id !== null ? dates.get(row.date_id) : undefined,
    placeId: row.place_id ?? undefined,
    addressId: row.address_id ?? undefined,
    agency: row.agency ?? undefined,
    religiousAffiliation: row.religious_affiliation ?? undefined,
    cause: row.cause ?? undefined,
  };
}
