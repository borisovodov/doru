import type { DatabaseSync } from 'node:sqlite';

/** Relations between persons: alias links. */
export class RelationRepo {
  constructor(private readonly db: DatabaseSync) {}

  insertAlias(id: string, personId: string, aliasId: string): void {
    this.db.prepare('INSERT INTO person_alias (id, person_id, alias_id) VALUES (?, ?, ?)').run(id, personId, aliasId);
  }

  deleteAlias(id: string): boolean {
    return this.db.prepare('DELETE FROM person_alias WHERE id = ?').run(id).changes > 0;
  }

  listAliasesFor(personId: string): Array<{ id: string; aliasId: string }> {
    const rows = this.db
      .prepare(
        `SELECT id, person_id, alias_id FROM person_alias
         WHERE person_id = ? OR alias_id = ?
         ORDER BY id`,
      )
      .all(personId, personId) as unknown as { id: string; person_id: string; alias_id: string }[];
    return rows.map((row) => ({
      id: row.id,
      // The link is symmetric for display: return the other person.
      aliasId: row.person_id === personId ? row.alias_id : row.person_id,
    }));
  }

  /** Exact direction of every alias link involving a person, for snapshots. */
  listAliasRowsFor(personId: string): Array<{ id: string; personId: string; aliasId: string }> {
    const rows = this.db
      .prepare(
        `SELECT id, person_id, alias_id FROM person_alias
         WHERE person_id = ? OR alias_id = ?
         ORDER BY id`,
      )
      .all(personId, personId) as unknown as { id: string; person_id: string; alias_id: string }[];
    return rows.map((row) => ({ id: row.id, personId: row.person_id, aliasId: row.alias_id }));
  }

  /** Deletes every alias link involving a person. */
  deleteAliasesForPerson(personId: string): void {
    this.db.prepare('DELETE FROM person_alias WHERE person_id = ? OR alias_id = ?').run(personId, personId);
  }
}
