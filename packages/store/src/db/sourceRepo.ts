import type { DatabaseSync } from 'node:sqlite';
import { isCitationQuality } from '@doru/domain';
import { stampStoredRecord, type CitationRecord, type NewRecord, type SourceRecord } from '@doru/domain';
import type { DateRepo } from './dateRepo';
import type { TransactionScope } from './transaction';

interface SourceRow {
  id: string;
  title: string | null;
  abbreviation: string | null;
  author: string | null;
  publication: string | null;
  publication_place: string | null;
  agency: string | null;
  repository_id: string | null;
  text: string | null;
  publication_date_id: string | null;
  created_at: number;
  updated_at: number;
}

interface CitationRow {
  id: string;
  source_id: string;
  target_type: string;
  target_id: string;
  page: string | null;
  text: string | null;
  quality: number | null;
  created_at: number;
  updated_at: number;
}

/**
 * Sources (with their text and single repository) and citations (with their
 * single source-extract text and timestamps).
 */
export class SourceRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly dates: DateRepo,
    private readonly transactions: TransactionScope,
  ) {}

  insertSource(source: NewRecord<SourceRecord>): void {
    const stamped = stampStoredRecord<SourceRecord>(source);
    this.transactions.run(() => {
      const publicationDateId =
        stamped.publicationDate !== undefined ? this.dates.create(stamped.publicationDate) : null;
      this.db
        .prepare(
          `INSERT INTO source (id, title, abbreviation, author, publication,
             publication_place, agency, repository_id, text,
             created_at, updated_at, publication_date_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(...sourceParams(stamped), publicationDateId);
    });
  }

  updateSource(source: NewRecord<SourceRecord>): void {
    this.transactions.run(() => {
      const current = this.db
        .prepare('SELECT publication_date_id, created_at, updated_at FROM source WHERE id = ?')
        .get(source.id) as { publication_date_id: string | null; created_at: number; updated_at: number } | undefined;
      if (current === undefined) {
        throw new Error(`source ${source.id} no longer exists`);
      }
      const stamped = stampStoredRecord<SourceRecord>(source, {
        createdAt: current.created_at,
        updatedAt: current.updated_at,
      });
      const prepared = this.dates.prepareSlots([current.publication_date_id], [source.publicationDate]);
      this.db
        .prepare(
          `UPDATE source SET title = ?, abbreviation = ?, author = ?, publication = ?,
             publication_place = ?, agency = ?, repository_id = ?, text = ?,
             created_at = ?, updated_at = ?, publication_date_id = ?
           WHERE id = ?`,
        )
        .run(...sourceParams(stamped).slice(1), prepared.ids[0] ?? null, stamped.id);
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

  /** Sources held at one repository, for the repository delete/undo snapshot. */
  listSourcesForRepository(repositoryId: string): Array<{ id: string; repositoryId: string }> {
    const rows = this.db
      .prepare('SELECT id, repository_id FROM source WHERE repository_id = ? ORDER BY id')
      .all(repositoryId) as unknown as { id: string; repository_id: string }[];
    return rows.map((row) => ({ id: row.id, repositoryId: row.repository_id }));
  }

  /** Reconnects a source to a repository after an undo, without overwriting a later move. */
  setSourceRepository(sourceId: string, repositoryId: string | undefined): void {
    this.db
      .prepare('UPDATE source SET repository_id = ? WHERE id = ? AND repository_id IS NULL')
      .run(repositoryId ?? null, sourceId);
  }

  addSourceCitation(sourceId: string, targetType: string, targetId: string): void {
    const now = Date.now();
    this.insertCitation({ id: crypto.randomUUID(), sourceId, targetType, targetId, createdAt: now, updatedAt: now });
  }

  insertCitation(citation: NewRecord<CitationRecord>): void {
    const stamped = stampStoredRecord<CitationRecord>(citation);
    this.transactions.run(() => {
      this.db
        .prepare(
          `INSERT INTO citation (id, source_id, target_type, target_id, page, text, quality, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(...citationParams(stamped));
    });
  }

  updateCitation(citation: NewRecord<CitationRecord>): void {
    this.transactions.run(() => {
      const current = this.db.prepare('SELECT created_at, updated_at FROM citation WHERE id = ?').get(citation.id) as
        | { created_at: number; updated_at: number }
        | undefined;
      if (current === undefined) {
        throw new Error(`citation ${citation.id} no longer exists`);
      }
      const stamped = stampStoredRecord<CitationRecord>(citation, {
        createdAt: current.created_at,
        updatedAt: current.updated_at,
      });
      this.db
        .prepare(
          `UPDATE citation SET source_id = ?, target_type = ?, target_id = ?, page = ?,
             text = ?, quality = ?, created_at = ?, updated_at = ?
           WHERE id = ?`,
        )
        .run(...citationParams(stamped).slice(1), stamped.id);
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

  private hydrate(row: SourceRow): SourceRecord {
    return {
      id: row.id,
      title: row.title ?? undefined,
      abbreviation: row.abbreviation ?? undefined,
      author: row.author ?? undefined,
      publication: row.publication ?? undefined,
      publicationDate: row.publication_date_id !== null ? this.dates.get(row.publication_date_id) : undefined,
      publicationPlace: row.publication_place ?? undefined,
      agency: row.agency ?? undefined,
      repositoryId: row.repository_id ?? undefined,
      text: row.text ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private hydrateCitation(row: CitationRow): CitationRecord {
    return {
      id: row.id,
      sourceId: row.source_id,
      targetType: row.target_type,
      targetId: row.target_id,
      page: row.page ?? undefined,
      text: row.text ?? undefined,
      quality: isCitationQuality(row.quality) ? row.quality : undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

const sourceSelect = `SELECT id, title, abbreviation, author, publication,
  publication_place, agency, repository_id, text,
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
    source.repositoryId ?? null,
    source.text ?? null,
    source.createdAt,
    source.updatedAt,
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
    citation.createdAt,
    citation.updatedAt,
  ];
}
