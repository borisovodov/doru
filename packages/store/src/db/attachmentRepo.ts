import type { DatabaseSync } from 'node:sqlite';
import { stampStoredRecord, type ContactRecord, type NewRecord } from '@doru/domain';

interface ContactRow {
  id: string;
  target_type: string;
  target_id: string;
  kind: string;
  value: string;
  created_at: number;
  updated_at: number;
}

function mapContact(row: ContactRow): ContactRecord {
  return {
    id: row.id,
    targetType: row.target_type,
    targetId: row.target_id,
    kind: row.kind,
    value: row.value,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * The universal attachment table: contacts, sharing the polymorphic
 * `(target_type, target_id)` shape.
 */
export class AttachmentRepo {
  constructor(private readonly db: DatabaseSync) {}

  // contacts ----------------------------------------------------------------

  insertContact(contact: NewRecord<ContactRecord>): void {
    const stamped = stampStoredRecord<ContactRecord>(contact);
    this.db
      .prepare(
        `INSERT INTO contact (id, target_type, target_id, kind, value, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        stamped.id,
        stamped.targetType,
        stamped.targetId,
        stamped.kind,
        stamped.value,
        stamped.createdAt,
        stamped.updatedAt,
      );
  }

  deleteContact(id: string): boolean {
    return this.db.prepare('DELETE FROM contact WHERE id = ?').run(id).changes > 0;
  }

  updateContact(contact: NewRecord<ContactRecord>): void {
    const current = this.db.prepare('SELECT created_at, updated_at FROM contact WHERE id = ?').get(contact.id) as
      | { created_at: number; updated_at: number }
      | undefined;
    const stamped = stampStoredRecord<ContactRecord>(
      contact,
      current === undefined ? undefined : { createdAt: current.created_at, updatedAt: current.updated_at },
    );
    this.db
      .prepare(
        `UPDATE contact SET target_type = ?, target_id = ?, kind = ?, value = ?,
           created_at = ?, updated_at = ? WHERE id = ?`,
      )
      .run(
        stamped.targetType,
        stamped.targetId,
        stamped.kind,
        stamped.value,
        stamped.createdAt,
        stamped.updatedAt,
        stamped.id,
      );
  }

  listContactsFor(targetType: string, targetId: string): ContactRecord[] {
    const rows = this.db
      .prepare(
        `SELECT id, target_type, target_id, kind, value, created_at, updated_at
         FROM contact WHERE target_type = ? AND target_id = ? ORDER BY id`,
      )
      .all(targetType, targetId) as unknown as ContactRow[];
    return rows.map(mapContact);
  }

  /** Every contact in the tree, for global badge counts. */
  listAllContacts(): ContactRecord[] {
    const rows = this.db
      .prepare('SELECT id, target_type, target_id, kind, value, created_at, updated_at FROM contact ORDER BY id')
      .all() as unknown as ContactRow[];
    return rows.map(mapContact);
  }

  // bulk cascade -------------------------------------------------------------

  /** Deletes the attachment rows that are not cleaned by their owning repo (identifiers, contacts). */
  deleteAllFor(targetType: string, targetId: string): void {
    this.db.prepare('DELETE FROM contact WHERE target_type = ? AND target_id = ?').run(targetType, targetId);
  }
}
