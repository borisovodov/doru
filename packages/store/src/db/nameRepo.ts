import type { DatabaseSync } from 'node:sqlite';
import type { NamePiece, PersonName } from '@doru/domain';
import { dateOwnerKey, type DateRepo, type DateReservations } from './dateRepo';
import type { TransactionScope } from './transaction';

interface NameRow {
  id: string;
  person_id: string;
  type: string | null;
  type_phrase: string | null;
  primary_flag: number;
  position: number;
  call_name: string | null;
  patronymic: string | null;
  title: string | null;
  short_name: string | null;
  name_as_recorded: string | null;
  given_name_used: string | null;
  period_date_id: string | null;
}

interface PieceRow {
  id: string;
  name_id: string;
  piece_kind: string;
  value: string;
}

/**
 * The single writer of person_name and name_piece. Names are stored as rows
 * plus GEDCOM piece rows; the payload is never stored.
 */
export class NameRepo {
  private readonly insertName: ReturnType<DatabaseSync['prepare']>;
  private readonly insertPiece: ReturnType<DatabaseSync['prepare']>;

  constructor(
    private readonly db: DatabaseSync,
    private readonly dates: DateRepo,
    private readonly transactions: TransactionScope,
  ) {
    this.insertName = this.db.prepare(
      `INSERT INTO person_name (id, person_id, type, type_phrase, primary_flag, position, call_name,
         patronymic, title, short_name, name_as_recorded, given_name_used, period_date_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    this.insertPiece = this.db.prepare(
      'INSERT INTO name_piece (id, name_id, piece_kind, value, position) VALUES (?, ?, ?, ?, ?)',
    );
  }

  /**
   * Replaces every name of a person, wholesale: names and their pieces are
   * rewritten; date rows no longer referenced are deleted.
   */
  replaceNamesForPerson(personId: string, names: PersonName[], aggregateReservations?: DateReservations): Set<string> {
    return this.transactions.run(() => this.replaceNames(personId, names, aggregateReservations));
  }

  private replaceNames(personId: string, names: PersonName[], aggregateReservations?: DateReservations): Set<string> {
    const existingNames = new Map<string, PersonName>();
    for (const name of this.listNamesForPerson(personId)) {
      existingNames.set(name.id, name);
    }
    const staleDates = [...existingNames.values()].map((name) => name.date?.id);
    const reservedDates = new Map<string, string>(aggregateReservations);
    for (const name of existingNames.values()) {
      if (name.date?.id !== undefined) {
        reservedDates.set(name.date.id, dateOwnerKey('person_name', name.id));
      }
    }
    this.db.prepare('DELETE FROM person_name WHERE person_id = ?').run(personId);
    this.dates.deleteMany(staleDates);

    const pieceIds = new Set<string>();
    names.forEach((name, position) => {
      this.writeName(personId, name, position, pieceIds, reservedDates);
    });
    return pieceIds;
  }

  /** Deletes every name of a person and the dates those names owned. */
  deleteNamesForPerson(personId: string): void {
    this.transactions.run(() => {
      const names = this.listNamesForPerson(personId);
      const staleDates = collectNameDates(names);
      this.db.prepare('DELETE FROM person_name WHERE person_id = ?').run(personId);
      this.dates.deleteMany(staleDates);
    });
  }

  /** Every name of one person: top-level names with their pieces. */
  listNamesForPerson(personId: string): PersonName[] {
    return this.listNamesForMany([personId]).get(personId) ?? [];
  }

  /** Names of many persons in one query, grouped by person id. */
  listNamesForMany(personIds: string[]): Map<string, PersonName[]> {
    const byPerson = new Map<string, PersonName[]>();
    if (personIds.length === 0) {
      return byPerson;
    }
    const placeholders = personIds.map(() => '?').join(', ');
    const rows = this.db
      .prepare(
        `SELECT id, person_id, type, type_phrase, primary_flag, position, call_name, patronymic,
           title, short_name, name_as_recorded, given_name_used, period_date_id
         FROM person_name WHERE person_id IN (${placeholders}) ORDER BY position`,
      )
      .all(...personIds) as unknown as NameRow[];
    if (rows.length === 0) {
      return byPerson;
    }
    const nameIds = rows.map((row) => row.id);
    const piecesByName = this.piecesForNames(nameIds);
    const dates = this.dates.getMany(rows.map((row) => row.period_date_id));

    for (const row of rows) {
      const names = byPerson.get(row.person_id) ?? [];
      names.push(this.hydrate(row, piecesByName, dates));
      byPerson.set(row.person_id, names);
    }
    return byPerson;
  }

  private writeName(
    personId: string,
    name: PersonName,
    position: number,
    pieceIds: Set<string>,
    reservedDates: ReadonlyMap<string, string>,
  ): void {
    const periodDateId =
      name.date !== undefined
        ? this.dates.create(name.date, {
            ownerKey: dateOwnerKey('person_name', name.id),
            reserved: reservedDates,
          })
        : null;
    this.insertName.run(
      name.id,
      personId,
      name.type ?? null,
      name.typePhrase ?? null,
      name.primary ? 1 : 0,
      position,
      name.callName ?? null,
      name.patronymic ?? null,
      name.title ?? null,
      name.shortName ?? null,
      name.nameAsRecorded ?? null,
      name.givenNameUsed ?? null,
      periodDateId,
    );
    name.pieces.forEach((piece, index) => {
      pieceIds.add(piece.id);
      this.insertPiece.run(piece.id, name.id, piece.kind, piece.value, index);
    });
  }

  private hydrate(
    row: NameRow,
    piecesByName: Map<string, NamePiece[]>,
    dates: Map<string, import('@doru/domain').DateValue>,
  ): PersonName {
    return {
      id: row.id,
      type: row.type ?? undefined,
      typePhrase: row.type_phrase ?? undefined,
      primary: row.primary_flag === 1 ? true : undefined,
      date: row.period_date_id !== null ? dates.get(row.period_date_id) : undefined,
      callName: row.call_name ?? undefined,
      patronymic: row.patronymic ?? undefined,
      title: row.title ?? undefined,
      shortName: row.short_name ?? undefined,
      nameAsRecorded: row.name_as_recorded ?? undefined,
      givenNameUsed: row.given_name_used ?? undefined,
      pieces: piecesByName.get(row.id) ?? [],
    };
  }

  private piecesForNames(nameIds: string[]): Map<string, NamePiece[]> {
    const byName = new Map<string, NamePiece[]>();
    if (nameIds.length === 0) {
      return byName;
    }
    const placeholders = nameIds.map(() => '?').join(', ');
    const rows = this.db
      .prepare(
        `SELECT id, name_id, piece_kind, value FROM name_piece WHERE name_id IN (${placeholders}) ORDER BY position`,
      )
      .all(...nameIds) as unknown as PieceRow[];
    for (const row of rows) {
      const pieces = byName.get(row.name_id) ?? [];
      pieces.push({
        id: row.id,
        kind: row.piece_kind as NamePiece['kind'],
        value: row.value,
        position: pieces.length,
      });
      byName.set(row.name_id, pieces);
    }
    return byName;
  }
}

/** The date ids of a person's names. */
function collectNameDates(names: PersonName[]): Array<string | undefined> {
  return names.map((name) => name.date?.id);
}
