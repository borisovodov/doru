import type { DatabaseSync } from 'node:sqlite';
import { foldCase, stampStoredRecord, type NewRecord, type RecordTimestamps, type Sex } from '@doru/domain';
import type { TransactionScope } from './transaction';

export interface PersonQuery {
  search?: string | undefined;
  /** Only persons with this sex ('M', 'F' or 'U'). */
  sex?: Sex | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

/**
 * The identity row of a person: the person table only. Names live in
 * NameRepo, facts in FactRepo; the repository facade composes the full
 * aggregate.
 */
export interface PersonRow extends RecordTimestamps {
  id: string;
  sex: Sex;
}

interface PersonDbRow {
  id: string;
  sex: string;
  created_at: number;
  updated_at: number;
}

interface NameSearchRow {
  person_id: string;
  name_prefix: string | null;
  given_name: string | null;
  middle_name: string | null;
  patronymic: string | null;
  surname_prefix: string | null;
  surname: string | null;
  name_suffix: string | null;
  nickname: string | null;
}

export class PersonRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly transactions: TransactionScope,
  ) {}

  insertPerson(person: NewRecord<PersonRow>): void {
    const stamped = stampStoredRecord<PersonRow>(person);
    this.transactions.run(() => {
      this.db
        .prepare('INSERT INTO person (id, sex, created_at, updated_at) VALUES (?, ?, ?, ?)')
        .run(stamped.id, stamped.sex, stamped.createdAt, stamped.updatedAt);
    });
  }

  updatePerson(person: NewRecord<PersonRow>): void {
    const current = this.db.prepare('SELECT created_at, updated_at FROM person WHERE id = ?').get(person.id) as
      | { created_at: number; updated_at: number }
      | undefined;
    const stamped = stampStoredRecord<PersonRow>(
      person,
      current === undefined ? undefined : { createdAt: current.created_at, updatedAt: current.updated_at },
    );
    this.transactions.run(() => {
      this.db
        .prepare('UPDATE person SET sex = ?, created_at = ?, updated_at = ? WHERE id = ?')
        .run(stamped.sex, stamped.createdAt, stamped.updatedAt, stamped.id);
    });
  }

  /** Bumps the aggregate edit instant without rewriting names or facts. */
  setUpdatedAt(id: string, updatedAt: number): void {
    this.db.prepare('UPDATE person SET updated_at = ? WHERE id = ?').run(updatedAt, id);
  }

  getPerson(id: string): PersonRow | undefined {
    const row = this.db.prepare('SELECT id, sex, created_at, updated_at FROM person WHERE id = ?').get(id) as
      | PersonDbRow
      | undefined;
    return row ? toPerson(row) : undefined;
  }

  deletePerson(id: string): boolean {
    return this.transactions.run(() => this.db.prepare('DELETE FROM person WHERE id = ?').run(id).changes > 0);
  }

  /**
   * Persons matching the query, ordered by id. Search is a temporary
   * in-memory substring scan over the stored name fields: there is no search
   * index yet, and SQLite's lower() folds ASCII only, so the comparison runs
   * in JavaScript to keep every script case-insensitive.
   */
  /** Identity rows for the given ids, in the database's row order. */
  listByIds(ids: readonly string[]): PersonRow[] {
    const unique = [...new Set(ids)];
    if (unique.length === 0) {
      return [];
    }
    const rows: PersonDbRow[] = [];
    for (let index = 0; index < unique.length; index += 500) {
      const chunk = unique.slice(index, index + 500);
      const placeholders = chunk.map(() => '?').join(', ');
      rows.push(
        ...(this.db
          .prepare(`SELECT id, sex, created_at, updated_at FROM person WHERE id IN (${placeholders})`)
          .all(...chunk) as unknown as PersonDbRow[]),
      );
    }
    return rows.map(toPerson);
  }

  listPersons(query: PersonQuery = {}): PersonRow[] {
    const limit = query.limit ?? 100;
    const offset = query.offset ?? 0;
    const search = query.search?.trim();
    const terms = search ? search.split(/\s+/).filter((term) => term !== '') : [];
    if (terms.length > 0) {
      const haystacks = this.nameSearchText(query.sex);
      const matched = this.listPersonRows(query.sex).filter((row) => {
        const haystack = haystacks.get(row.id);
        return haystack !== undefined && terms.every((term) => haystack.includes(foldCase(term)));
      });
      return matched.slice(offset, offset + limit).map(toPerson);
    }
    const params: Array<string | number> = [];
    let sql = 'SELECT p.id, p.sex, p.created_at, p.updated_at FROM person p';
    if (query.sex) {
      sql += ' WHERE p.sex = ?';
      params.push(query.sex);
    }
    sql += ' ORDER BY p.id LIMIT ? OFFSET ?';
    const rows = this.db.prepare(sql).all(...params, limit, offset) as unknown as PersonDbRow[];
    return rows.map(toPerson);
  }

  /** Every person row in id order, optionally limited to one sex. */
  private listPersonRows(sex: Sex | undefined): PersonDbRow[] {
    const sql =
      'SELECT p.id, p.sex, p.created_at, p.updated_at FROM person p' +
      (sex ? ' WHERE p.sex = ?' : '') +
      ' ORDER BY p.id';
    const rows = this.db.prepare(sql).all(...(sex ? [sex] : [])) as unknown as PersonDbRow[];
    return rows;
  }

  /** Filters candidate person ids by sex and name terms without hydrating them. */
  filterIds(ids: readonly string[], query: PersonQuery = {}): string[] {
    const unique = [...new Set(ids)];
    if (unique.length === 0) {
      return [];
    }
    const rows: PersonDbRow[] = [];
    for (let index = 0; index < unique.length; index += 500) {
      const chunk = unique.slice(index, index + 500);
      const placeholders = chunk.map(() => '?').join(', ');
      const params: string[] = [...chunk];
      let sql = `SELECT id, sex, created_at, updated_at FROM person WHERE id IN (${placeholders})`;
      if (query.sex !== undefined) {
        sql += ' AND sex = ?';
        params.push(query.sex);
      }
      rows.push(...(this.db.prepare(sql).all(...params) as unknown as PersonDbRow[]));
    }
    rows.sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
    const search = query.search?.trim();
    const terms = search ? search.split(/\s+/).filter((term) => term !== '') : [];
    if (terms.length === 0) {
      return rows.map((row) => row.id);
    }
    const haystacks = this.nameSearchTextForIds(rows.map((row) => row.id));
    return rows
      .filter((row) => {
        const haystack = haystacks.get(row.id);
        return haystack !== undefined && terms.every((term) => haystack.includes(foldCase(term)));
      })
      .map((row) => row.id);
  }

  private nameSearchTextForIds(ids: readonly string[]): Map<string, string> {
    const rows: NameSearchRow[] = [];
    for (let index = 0; index < ids.length; index += 500) {
      const chunk = ids.slice(index, index + 500);
      const placeholders = chunk.map(() => '?').join(', ');
      rows.push(
        ...(this.db
          .prepare(
            `SELECT pn.person_id AS person_id, pn.name_prefix AS name_prefix, pn.given_name AS given_name,
               pn.middle_name AS middle_name, pn.patronymic AS patronymic,
               pn.surname_prefix AS surname_prefix, pn.surname AS surname,
               pn.name_suffix AS name_suffix, pn.nickname AS nickname
               FROM person_name pn
              WHERE pn.person_id IN (${placeholders})
              ORDER BY pn.person_id`,
          )
          .all(...chunk) as unknown as NameSearchRow[]),
      );
    }
    return nameHaystacks(rows);
  }

  /**
   * Lowercased concatenation of every structured name field per person,
   * across all names. Persons without names stay absent from the map.
   */
  private nameSearchText(sex: Sex | undefined): Map<string, string> {
    const rows = this.db
      .prepare(
        `SELECT pn.person_id AS person_id, pn.name_prefix AS name_prefix, pn.given_name AS given_name,
           pn.middle_name AS middle_name, pn.patronymic AS patronymic,
           pn.surname_prefix AS surname_prefix, pn.surname AS surname,
           pn.name_suffix AS name_suffix, pn.nickname AS nickname
           FROM person_name pn
           JOIN person p ON p.id = pn.person_id
           ${sex ? 'WHERE p.sex = ?' : ''}
          ORDER BY pn.person_id`,
      )
      .all(...(sex ? [sex] : [])) as unknown as NameSearchRow[];
    return nameHaystacks(rows);
  }

  listAllPersons(): PersonRow[] {
    const rows = this.db
      .prepare('SELECT id, sex, created_at, updated_at FROM person ORDER BY id')
      .all() as unknown as PersonDbRow[];
    return rows.map(toPerson);
  }

  countPersons(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM person').get() as { n: number };
    return row.n;
  }
}

function nameHaystacks(rows: readonly NameSearchRow[]): Map<string, string> {
  const valuesByPerson = new Map<string, string[]>();
  for (const row of rows) {
    const values = valuesByPerson.get(row.person_id) ?? [];
    values.push(
      ...[
        row.name_prefix,
        row.given_name,
        row.middle_name,
        row.patronymic,
        row.surname_prefix,
        row.surname,
        row.name_suffix,
        row.nickname,
      ].filter((value): value is string => value !== null),
    );
    valuesByPerson.set(row.person_id, values);
  }
  const textByPerson = new Map<string, string>();
  for (const [personId, values] of valuesByPerson) {
    textByPerson.set(personId, foldCase(values.join(' ')));
  }
  return textByPerson;
}

function toPerson(row: PersonDbRow): PersonRow {
  return {
    id: row.id,
    sex: row.sex as Sex,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
