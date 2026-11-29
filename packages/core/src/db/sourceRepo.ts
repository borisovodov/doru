import type { DatabaseSync } from 'node:sqlite';
import type { CitationRecord, SourceRecord } from '../model/types';
import type { DateRepo } from './dateRepo';
import type { TransactionScope } from './transaction';

interface SourceRow {
  id: string;
  title: string | null;
  abbreviation: string | null;
  author: string | null;
  publication: string | null;
  publication_place_text: string | null;
  agency: string | null;
  title_id: string | null;
  text: string | null;
  publication_date_id: string | null;
  created_at: number | null;
  updated_at: number | null;
}

interface CitationRow {
  id: string;
  source_id: string;
  target_type: string;
  target_id: string;
  page: string | null;
  text: string | null;
  quality: string | null;
  created_at: number | null;
  updated_at: number | null;
}

/**
 * Sources (with their text, repository links and call numbers) and citations
 * (with their single source-extract text and timestamps).
 */
export class SourceRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly dates: DateRepo,
    private readonly transactions: TransactionScope,
  ) {}

  insertSource(source: SourceRecord): void {
    this.transactions.run(() => {
      const publicationDateId = source.publicationDate !== undefined ? this.dates.create(source.publicationDate) : null;
      this.db
        .prepare(
          `INSERT INTO source (id, title, abbreviation, author, publication,
             publication_place_text, agency, title_id, text,
             created_at, updated_at, publication_date_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(...sourceParams(source), publicationDateId);
      this.replaceSourceDetails(source);
    });
  }

  updateSource(source: SourceRecord): void {
    this.transactions.run(() => {
      const current = this.db.prepare('SELECT publication_date_id FROM source WHERE id = ?').get(source.id) as
        | { publication_date_id: string | null }
        | undefined;
      if (current === undefined) {
        throw new Error(`source ${source.id} no longer exists`);
      }
      const prepared = this.dates.prepareSlots([current.publication_date_id], [source.publicationDate]);
      this.db
        .prepare(
          `UPDATE source SET title = ?, abbreviation = ?, author = ?, publication = ?,
             publication_place_text = ?, agency = ?, title_id = ?, text = ?,
             created_at = ?, updated_at = ?, publication_date_id = ?
           WHERE id = ?`,
        )
        .run(...sourceParams(source).slice(1), prepared.ids[0] ?? null, source.id);
      this.replaceSourceDetails(source);
      this.dates.deleteMany(prepared.obsolete);
    });
  }

  deleteSource(id: string): boolean {
    // Citation rows cascade with the source; the publication date is collected
    // before the delete and removed afterwards.
    return this.transactions.run(() => {
      const dates = this.db
        .prepare('SELECT publication_date_id AS date_id FROM source WHERE id = ?')
        .all(id) as unknown as Array<{ date_id: string | null }>;
      const changed = this.db.prepare('DELETE FROM source WHERE id = ?').run(id).changes > 0;
      if (changed) {
        this.dates.deleteMany(dates.map((row) => row.date_id));
      }
      return changed;
    });
  }

  getSource(id: string): SourceRecord | undefined {
    const row = this.db.prepare(`${sourceSelect} WHERE id = ?`).get(id) as SourceRow | undefined;
    return row ? this.hydrate(row) : undefined;
  }

  listSources(): SourceRecord[] {
    const rows = this.db.prepare(`${sourceSelect} ORDER BY id`).all() as unknown as SourceRow[];
    return rows.map((row) => this.hydrate(row));
  }

  /**
   * The source→repository links of one repository with their call numbers,
   * for the delete/undo snapshot. The FK cascade removes them with the
   * repository.
   */
  listSourceRepositoriesFor(repositoryId: string): Array<{
    id: string;
    sourceId: string;
    repositoryId: string;
    callNumbers: Array<{ id: string; value: string; medium?: string }>;
  }> {
    const rows = this.db
      .prepare('SELECT id, source_id, repository_id FROM source_repository WHERE repository_id = ? ORDER BY id')
      .all(repositoryId) as unknown as { id: string; source_id: string; repository_id: string }[];
    const callNumbers = this.db.prepare(
      'SELECT id, value, medium FROM call_number WHERE source_repository_id = ? ORDER BY id',
    );
    return rows.map((row) => {
      const numbers = callNumbers.all(row.id) as unknown as { id: string; value: string; medium: string | null }[];
      return {
        id: row.id,
        sourceId: row.source_id,
        repositoryId: row.repository_id,
        callNumbers: numbers.map((number) => ({
          id: number.id,
          value: number.value,
          ...(number.medium !== null ? { medium: number.medium } : {}),
        })),
      };
    });
  }

  /** Re-inserts a source→repository link and its call numbers after an undo. */
  restoreSourceRepository(link: {
    id: string;
    sourceId: string;
    repositoryId: string;
    callNumbers?: Array<{ id: string; value: string; medium?: string }>;
  }): void {
    this.db
      .prepare('INSERT INTO source_repository (id, source_id, repository_id) VALUES (?, ?, ?)')
      .run(link.id, link.sourceId, link.repositoryId);
    const insert = this.db.prepare(
      'INSERT INTO call_number (id, source_repository_id, value, medium) VALUES (?, ?, ?, ?)',
    );
    for (const callNumber of link.callNumbers ?? []) {
      insert.run(callNumber.id, link.id, callNumber.value, callNumber.medium ?? null);
    }
  }

  /** Sources citing a bibliographic title, for the title delete/undo snapshot. */
  listSourcesForTitle(titleId: string): Array<{ id: string; titleId: string }> {
    const rows = this.db
      .prepare('SELECT id, title_id FROM source WHERE title_id = ? ORDER BY id')
      .all(titleId) as unknown as { id: string; title_id: string }[];
    return rows.map((row) => ({ id: row.id, titleId: row.title_id }));
  }

  setSourceTitle(sourceId: string, titleId: string | undefined): void {
    this.db.prepare('UPDATE source SET title_id = ? WHERE id = ? AND title_id IS NULL').run(titleId ?? null, sourceId);
  }

  addSourceCitation(sourceId: string, targetType: string, targetId: string): void {
    const now = Date.now();
    this.insertCitation({ id: crypto.randomUUID(), sourceId, targetType, targetId, createdAt: now, updatedAt: now });
  }

  insertCitation(citation: CitationRecord): void {
    this.transactions.run(() => {
      this.db
        .prepare(
          `INSERT INTO citation (id, source_id, target_type, target_id, page, text, quality, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(...citationParams(citation));
    });
  }

  updateCitation(citation: CitationRecord): void {
    this.transactions.run(() => {
      const current = this.db.prepare('SELECT 1 FROM citation WHERE id = ?').get(citation.id);
      if (current === undefined) {
        throw new Error(`citation ${citation.id} no longer exists`);
      }
      this.db
        .prepare(
          `UPDATE citation SET source_id = ?, target_type = ?, target_id = ?, page = ?,
             text = ?, quality = ?, created_at = ?, updated_at = ?
           WHERE id = ?`,
        )
        .run(...citationParams(citation).slice(1), citation.id);
    });
  }

  deleteCitation(id: string): boolean {
    return this.transactions.run(() => this.db.prepare('DELETE FROM citation WHERE id = ?').run(id).changes > 0);
  }

  getCitation(id: string): CitationRecord | undefined {
    const row = this.db.prepare(`${citationSelect} WHERE id = ?`).get(id) as CitationRow | undefined;
    return row ? this.hydrateCitation(row) : undefined;
  }

  listCitationsFor(targetType: string, targetId: string): Array<{ id: string; source: SourceRecord }> {
    const rows = this.db
      .prepare(
        `SELECT c.id, s.id AS source_id
         FROM citation c JOIN source s ON s.id = c.source_id
         WHERE c.target_type = ? AND c.target_id = ? ORDER BY c.id`,
      )
      .all(targetType, targetId) as unknown as { id: string; source_id: string }[];
    return rows.flatMap((row) => {
      const source = this.getSource(row.source_id);
      return source === undefined ? [] : [{ id: row.id, source }];
    });
  }

  /** The full citation rows for a target, including page and quality. */
  listCitations(targetType: string, targetId: string): CitationRecord[] {
    const rows = this.db
      .prepare(`${citationSelect} WHERE target_type = ? AND target_id = ? ORDER BY id`)
      .all(targetType, targetId) as unknown as CitationRow[];
    return rows.map((row) => this.hydrateCitation(row));
  }

  /** Every citation in the tree. */
  listAllCitations(): CitationRecord[] {
    const rows = this.db.prepare(`${citationSelect} ORDER BY id`).all() as unknown as CitationRow[];
    return rows.map((row) => this.hydrateCitation(row));
  }

  /** Deletes every citation of the target. */
  deleteCitationsFor(targetType: string, targetId: string): void {
    this.transactions.run(() => {
      this.db.prepare('DELETE FROM citation WHERE target_type = ? AND target_id = ?').run(targetType, targetId);
    });
  }

  private replaceSourceDetails(source: SourceRecord): void {
    this.db.prepare('DELETE FROM source_repository WHERE source_id = ?').run(source.id);
    const insertRepository = this.db.prepare(
      'INSERT INTO source_repository (id, source_id, repository_id) VALUES (?, ?, ?)',
    );
    const insertCallNumber = this.db.prepare(
      'INSERT INTO call_number (id, source_repository_id, value, medium) VALUES (?, ?, ?, ?)',
    );
    for (const repository of source.repositories ?? []) {
      insertRepository.run(repository.id, source.id, repository.repositoryId);
      for (const callNumber of repository.callNumbers ?? []) {
        insertCallNumber.run(callNumber.id, repository.id, callNumber.value, callNumber.medium ?? null);
      }
    }
  }

  private hydrate(row: SourceRow): SourceRecord {
    const repositories = this.db
      .prepare('SELECT id, repository_id FROM source_repository WHERE source_id = ? ORDER BY id')
      .all(row.id) as unknown as { id: string; repository_id: string }[];

    const source: SourceRecord = {
      id: row.id,
      title: row.title ?? undefined,
      abbreviation: row.abbreviation ?? undefined,
      author: row.author ?? undefined,
      publication: row.publication ?? undefined,
      publicationDate: row.publication_date_id !== null ? this.dates.get(row.publication_date_id) : undefined,
      publicationPlace: row.publication_place_text ?? undefined,
      agency: row.agency ?? undefined,
      titleId: row.title_id ?? undefined,
      text: row.text ?? undefined,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    };
    if (repositories.length > 0) {
      source.repositories = repositories.map((repository) => {
        const callNumbers = this.db
          .prepare('SELECT id, value, medium FROM call_number WHERE source_repository_id = ? ORDER BY id')
          .all(repository.id) as unknown as { id: string; value: string; medium: string | null }[];
        return {
          id: repository.id,
          repositoryId: repository.repository_id,
          callNumbers: callNumbers.map((callNumber) => ({
            id: callNumber.id,
            value: callNumber.value,
            ...(callNumber.medium !== null ? { medium: callNumber.medium } : {}),
          })),
        };
      });
    }
    return source;
  }

  private hydrateCitation(row: CitationRow): CitationRecord {
    return {
      id: row.id,
      sourceId: row.source_id,
      targetType: row.target_type,
      targetId: row.target_id,
      page: row.page ?? undefined,
      text: row.text ?? undefined,
      quality: row.quality ?? undefined,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
    };
  }
}

const sourceSelect = `SELECT id, title, abbreviation, author, publication,
  publication_place_text, agency, title_id, text,
  created_at, updated_at, publication_date_id
  FROM source`;

const citationSelect = `SELECT id, source_id, target_type, target_id, page, text, quality,
  created_at, updated_at
  FROM citation`;

function sourceParams(source: SourceRecord): Array<string | number | null> {
  return [
    source.id,
    source.title ?? null,
    source.abbreviation ?? null,
    source.author ?? null,
    source.publication ?? null,
    source.publicationPlace ?? null,
    source.agency ?? null,
    source.titleId ?? null,
    source.text ?? null,
    source.createdAt ?? null,
    source.updatedAt ?? null,
  ];
}

function citationParams(citation: CitationRecord): Array<string | number | null> {
  return [
    citation.id,
    citation.sourceId,
    citation.targetType,
    citation.targetId,
    citation.page ?? null,
    citation.text ?? null,
    citation.quality ?? null,
    citation.createdAt ?? null,
    citation.updatedAt ?? null,
  ];
}
