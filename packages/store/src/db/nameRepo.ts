import type { DatabaseSync } from 'node:sqlite';
import type { PersonName } from '@doru/domain';
import { dateOwnerKey, type DateRepo, type DateReservations } from './dateRepo';
import type { TransactionScope } from './transaction';

interface NameRow {
  id: string;
  person_id: string;
  type: string | null;
  type_phrase: string | null;
  primary_flag: number;
  position: number;
  name_prefix: string | null;
  given_name: string | null;
  middle_name: string | null;
  surname_prefix: string | null;
  surname: string | null;
  name_suffix: string | null;
  nickname: string | null;
  call_name: string | null;
  patronymic: string | null;
  title: string | null;
  short_name: string | null;
  name_as_recorded: string | null;
  given_name_used: string | null;
  period_date_id: string | null;
}

/**
 * The single writer of person_name. Names are stored as one flat row per
 * name; the payload is never stored.
 */
export class NameRepo {
  private readonly insertName: ReturnType<DatabaseSync['prepare']>;

  constructor(
    private readonly db: DatabaseSync,
    private readonly dates: DateRepo,
    private readonly transactions: TransactionScope,
  ) {
    this.insertName = this.db.prepare(
      `INSERT INTO person_name (id, person_id, type, type_phrase, primary_flag, position, name_prefix,
         given_name, middle_name, surname_prefix, surname, name_suffix, nickname, call_name,
         patronymic, title, short_name, name_as_recorded, given_name_used, period_date_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
  }

  /**
   * Replaces every name of a person, wholesale: names are rewritten; date
   * rows no longer referenced are deleted.
   */
  replaceNamesForPerson(personId: string, names: PersonName[], aggregateReservations?: DateReservations): void {
    this.transactions.run(() => this.replaceNames(personId, names, aggregateReservations));
  }

  private replaceNames(personId: string, names: PersonName[], aggregateReservations?: DateReservations): void {
    const existingNames = this.listNamesForPerson(personId);
    const staleDates = existingNames.map((name) => name.date?.id);
    const reservedDates = new Map<string, string>(aggregateReservations);
    for (const name of existingNames) {
      if (name.date?.id !== undefined) {
        reservedDates.set(name.date.id, dateOwnerKey('person_name', name.id));
      }
    }
    this.db.prepare('DELETE FROM person_name WHERE person_id = ?').run(personId);
    this.dates.deleteMany(staleDates);

    names.forEach((name, position) => {
      this.writeName(personId, name, position, reservedDates);
    });
  }

  /** Deletes every name of a person and the dates those names owned. */
  deleteNamesForPerson(personId: string): void {
    this.transactions.run(() => {
      const names = this.listNamesForPerson(personId);
      const staleDates = names.map((name) => name.date?.id);
      this.db.prepare('DELETE FROM person_name WHERE person_id = ?').run(personId);
      this.dates.deleteMany(staleDates);
    });
  }

  /** Every name of one person: flat name rows in stored order. */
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
        `SELECT id, person_id, type, type_phrase, primary_flag, position, name_prefix, given_name,
           middle_name, surname_prefix, surname, name_suffix, nickname, call_name, patronymic,
           title, short_name, name_as_recorded, given_name_used, period_date_id
         FROM person_name WHERE person_id IN (${placeholders}) ORDER BY position`,
      )
      .all(...personIds) as unknown as NameRow[];
    if (rows.length === 0) {
      return byPerson;
    }
    const dates = this.dates.getMany(rows.map((row) => row.period_date_id));

    for (const row of rows) {
      const names = byPerson.get(row.person_id) ?? [];
      names.push(this.hydrate(row, dates));
      byPerson.set(row.person_id, names);
    }
    return byPerson;
  }

  private writeName(
    personId: string,
    name: PersonName,
    position: number,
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
      name.namePrefix ?? null,
      name.givenName ?? null,
      name.middleName ?? null,
      name.surnamePrefix ?? null,
      name.surname ?? null,
      name.nameSuffix ?? null,
      name.nickname ?? null,
      name.callName ?? null,
      name.patronymic ?? null,
      name.title ?? null,
      name.shortName ?? null,
      name.nameAsRecorded ?? null,
      name.givenNameUsed ?? null,
      periodDateId,
    );
  }

  private hydrate(row: NameRow, dates: Map<string, import('@doru/domain').DateValue>): PersonName {
    return {
      id: row.id,
      type: row.type ?? undefined,
      typePhrase: row.type_phrase ?? undefined,
      primary: row.primary_flag === 1 ? true : undefined,
      date: row.period_date_id !== null ? dates.get(row.period_date_id) : undefined,
      namePrefix: row.name_prefix ?? undefined,
      givenName: row.given_name ?? undefined,
      middleName: row.middle_name ?? undefined,
      surnamePrefix: row.surname_prefix ?? undefined,
      surname: row.surname ?? undefined,
      nameSuffix: row.name_suffix ?? undefined,
      nickname: row.nickname ?? undefined,
      callName: row.call_name ?? undefined,
      patronymic: row.patronymic ?? undefined,
      title: row.title ?? undefined,
      shortName: row.short_name ?? undefined,
      nameAsRecorded: row.name_as_recorded ?? undefined,
      givenNameUsed: row.given_name_used ?? undefined,
    };
  }
}
