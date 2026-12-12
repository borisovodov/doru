import type { DatabaseSync } from 'node:sqlite';
import type { PersonName } from '@doru/domain';
import { sortNames } from '@doru/domain';
import type { TransactionScope } from './transaction';

interface NameRow {
  id: string;
  person_id: string;
  type: string | null;
  name_prefix: string | null;
  given_name: string | null;
  middle_name: string | null;
  surname_prefix: string | null;
  surname: string | null;
  name_suffix: string | null;
  nickname: string | null;
  patronymic: string | null;
}

/**
 * The single writer of person_name. Names are stored as one flat row per
 * name; the payload is never stored. Names are an unordered set: reads
 * return them in the canonical order computed by `@doru/domain`, and writes
 * do not keep any order.
 */
export class NameRepo {
  private readonly insertName: ReturnType<DatabaseSync['prepare']>;

  constructor(
    private readonly db: DatabaseSync,
    private readonly transactions: TransactionScope,
  ) {
    this.insertName = this.db.prepare(
      `INSERT INTO person_name (id, person_id, type, name_prefix,
         given_name, middle_name, surname_prefix, surname, name_suffix, nickname,
         patronymic)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
  }

  /** Replaces every name of a person, wholesale. */
  replaceNamesForPerson(personId: string, names: PersonName[]): void {
    this.transactions.run(() => this.replaceNames(personId, names));
  }

  private replaceNames(personId: string, names: PersonName[]): void {
    this.db.prepare('DELETE FROM person_name WHERE person_id = ?').run(personId);
    for (const name of names) {
      this.writeName(personId, name);
    }
  }

  /** Deletes every name of a person. */
  deleteNamesForPerson(personId: string): void {
    this.transactions.run(() => {
      this.db.prepare('DELETE FROM person_name WHERE person_id = ?').run(personId);
    });
  }

  /** Every name of one person, in canonical order. */
  listNamesForPerson(personId: string): PersonName[] {
    return this.listNamesForMany([personId]).get(personId) ?? [];
  }

  /** Names of many persons in batched queries, grouped by person id and canonically ordered. */
  listNamesForMany(personIds: string[]): Map<string, PersonName[]> {
    const byPerson = new Map<string, PersonName[]>();
    const unique = [...new Set(personIds)];
    for (let index = 0; index < unique.length; index += 500) {
      const chunk = unique.slice(index, index + 500);
      const placeholders = chunk.map(() => '?').join(', ');
      const rows = this.db
        .prepare(
          `SELECT id, person_id, type, name_prefix, given_name,
             middle_name, surname_prefix, surname, name_suffix, nickname, patronymic
           FROM person_name WHERE person_id IN (${placeholders})`,
        )
        .all(...chunk) as unknown as NameRow[];
      for (const row of rows) {
        const names = byPerson.get(row.person_id) ?? [];
        names.push(this.hydrate(row));
        byPerson.set(row.person_id, names);
      }
    }
    for (const [personId, names] of byPerson) {
      byPerson.set(personId, sortNames(names));
    }
    return byPerson;
  }

  private writeName(personId: string, name: PersonName): void {
    this.insertName.run(
      name.id,
      personId,
      name.type ?? null,
      name.namePrefix ?? null,
      name.givenName ?? null,
      name.middleName ?? null,
      name.surnamePrefix ?? null,
      name.surname ?? null,
      name.nameSuffix ?? null,
      name.nickname ?? null,
      name.patronymic ?? null,
    );
  }

  private hydrate(row: NameRow): PersonName {
    return {
      id: row.id,
      type: row.type ?? undefined,
      namePrefix: row.name_prefix ?? undefined,
      givenName: row.given_name ?? undefined,
      middleName: row.middle_name ?? undefined,
      surnamePrefix: row.surname_prefix ?? undefined,
      surname: row.surname ?? undefined,
      nameSuffix: row.name_suffix ?? undefined,
      nickname: row.nickname ?? undefined,
      patronymic: row.patronymic ?? undefined,
    };
  }
}
