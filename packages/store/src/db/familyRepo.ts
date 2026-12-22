import type { DatabaseSync } from 'node:sqlite';
import {
  stampStoredRecord,
  type FamilyChildLink,
  type FamilyPartnerLink,
  type FamilyRecord,
  type NewRecord,
} from '@doru/domain';
import type { TransactionScope } from './transaction';

interface FamilyRow {
  id: string;
  created_at: number;
  updated_at: number;
}

interface PartnerRow {
  id: string;
  person_id: string;
}

interface ChildRow {
  id: string;
  child_id: string;
  parent1_relation: string | null;
  parent2_relation: string | null;
}

/**
 * Families and their partner/child link rows. Links are addressable rows
 * with their own ids; the flat `partners`/`children` arrays on the model are
 * projections of them. No row position is stored: the repository returns the
 * unordered link set and `RecordRepository` applies the derived display order.
 * Updates sync links by person id: a surviving link keeps its id, and the
 * link object is authoritative for its fields — an absent optional field
 * clears the stored value. The editors always send the full link, so changing
 * a relation persists.
 */
export class FamilyRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly transactions: TransactionScope,
  ) {}

  insertFamily(family: NewRecord<FamilyRecord>): void {
    const stamped = stampStoredRecord<FamilyRecord>(family);
    this.transactions.run(() => {
      this.db
        .prepare('INSERT INTO family (id, created_at, updated_at) VALUES (?, ?, ?)')
        .run(stamped.id, stamped.createdAt, stamped.updatedAt);
      this.replaceLinks(stamped, new Map(), new Map());
    });
  }

  updateFamily(family: NewRecord<FamilyRecord>): void {
    const stamped = stampStoredRecord<FamilyRecord>(family, this.getFamily(family.id));
    this.transactions.run(() => {
      this.db
        .prepare('UPDATE family SET created_at = ?, updated_at = ? WHERE id = ?')
        .run(stamped.createdAt, stamped.updatedAt, stamped.id);
      const existingPartners = this.listPartnerRows(stamped.id);
      const existingChildren = this.listChildRows(stamped.id);
      this.replaceLinks(
        stamped,
        new Map(existingPartners.map((row) => [row.person_id, row])),
        new Map(existingChildren.map((row) => [row.child_id, row])),
      );
    });
  }

  getFamily(id: string): FamilyRecord | undefined {
    const row = this.db.prepare('SELECT id, created_at, updated_at FROM family WHERE id = ?').get(id) as
      | FamilyRow
      | undefined;
    return row ? this.hydrate(row) : undefined;
  }

  /** Rekeys parent-slot relations when the derived partner order changes. */
  remapChildRelations(
    familyId: string,
    fromPartners: readonly string[],
    toPartners: readonly string[],
    childRelations?: ReadonlyMap<
      string,
      {
        byPerson: ReadonlyMap<string, string | null>;
        edited: readonly [boolean, boolean];
        unassignedEdits: readonly [boolean, boolean];
      }
    >,
  ): void {
    const sameOrder =
      fromPartners.length === toPartners.length &&
      fromPartners.every((personId, index) => personId === toPartners[index]);
    if (sameOrder) {
      return;
    }
    const rows = this.listChildRows(familyId);
    const update = this.db.prepare('UPDATE family_child SET parent1_relation = ?, parent2_relation = ? WHERE id = ?');
    for (const row of rows) {
      // Birth/birth carries no positional information; leaving it alone keeps
      // the default relations of a newly added child intact when a partner is
      // replaced in the same update. Mixed NULL/birth pairs still follow their
      // parent identities.
      if (row.parent1_relation === 'birth' && row.parent2_relation === 'birth') {
        continue;
      }
      const state = childRelations?.get(row.child_id);
      let parent1: string | null;
      let parent2: string | null;
      if (state !== undefined) {
        const resolveSlot = (slot: 0 | 1, value: string | null): string | null => {
          const person = toPartners[slot];
          if (person !== undefined && state.byPerson.has(person)) {
            return state.byPerson.get(person) ?? null;
          }
          // A relation explicitly selected in this save belongs to the slot
          // only when that slot had no destination parent at edit time. An
          // edit made for an assigned parent follows that parent by identity;
          // if it is no longer here, do not copy it into another slot.
          if (state.edited[slot]) {
            return state.unassignedEdits[slot] ? value : null;
          }
          // Only a genuinely unassigned slot keeps its inherited value. Once a
          // source partner occupied the slot, that value belongs to the parent
          // and must move (or clear) with them.
          if (value === null || fromPartners[slot] !== undefined) {
            return null;
          }
          return value;
        };
        parent1 = resolveSlot(0, row.parent1_relation);
        parent2 = resolveSlot(1, row.parent2_relation);
      } else {
        const relationFor = (personId: string | undefined, slot: 0 | 1): string | null => {
          if (personId !== undefined && personId === fromPartners[0]) {
            return row.parent1_relation;
          }
          if (personId !== undefined && personId === fromPartners[1]) {
            return row.parent2_relation;
          }
          // A partner that was absent from the slot keeps its relation; this
          // preserves the default/imported value for a not-yet-added parent.
          if (slot === 0 && fromPartners.length === 0) {
            return row.parent1_relation;
          }
          if (slot === 1 && fromPartners.length < 2) {
            return row.parent2_relation;
          }
          return null;
        };
        parent1 = relationFor(toPartners[0], 0);
        parent2 = relationFor(toPartners[1], 1);
      }
      if (parent1 !== row.parent1_relation || parent2 !== row.parent2_relation) {
        update.run(parent1, parent2, row.id);
      }
    }
  }

  /** Bumps the aggregate edit instant without rewriting partner or child links. */
  setUpdatedAt(id: string, updatedAt: number): void {
    this.db.prepare('UPDATE family SET updated_at = ? WHERE id = ?').run(updatedAt, id);
  }

  deleteFamily(id: string): boolean {
    return this.transactions.run(() => this.db.prepare('DELETE FROM family WHERE id = ?').run(id).changes > 0);
  }

  listFamilies(): FamilyRecord[] {
    const rows = this.db
      .prepare('SELECT id, created_at, updated_at FROM family ORDER BY created_at, id')
      .all() as unknown as FamilyRow[];
    return rows.map((row) => this.hydrate(row));
  }

  /** Every family the person belongs to, as a partner or a child. */
  listFamiliesForPerson(personId: string): FamilyRecord[] {
    const rows = this.db
      .prepare(
        `SELECT f.id, f.created_at, f.updated_at FROM family f
         WHERE EXISTS (SELECT 1 FROM family_partner p WHERE p.family_id = f.id AND p.person_id = ?)
            OR EXISTS (SELECT 1 FROM family_child c WHERE c.family_id = f.id AND c.child_id = ?)
         ORDER BY f.created_at, f.id`,
      )
      .all(personId, personId) as unknown as FamilyRow[];
    return rows.map((row) => this.hydrate(row));
  }

  countFamilies(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM family').get() as { n: number };
    return row.n;
  }

  /** Writes link rows: surviving links merge with the old rows, new ones are inserted, removed ones deleted. */
  private replaceLinks(
    family: FamilyRecord,
    existingPartners: Map<string, PartnerRow>,
    existingChildren: Map<string, ChildRow>,
  ): void {
    const partnerLinks = family.partnerLinks ?? derivedPartnerLinks(family);
    const childLinks = family.childLinks ?? derivedChildLinks(family);
    this.db.prepare('DELETE FROM family_partner WHERE family_id = ?').run(family.id);
    const insertPartner = this.db.prepare(
      `INSERT INTO family_partner (id, family_id, person_id)
       VALUES (?, ?, ?)`,
    );
    const personExists = this.db.prepare('SELECT 1 FROM person WHERE id = ?');
    for (const link of partnerLinks) {
      if (personExists.get(link.personId) === undefined) {
        continue;
      }
      const previous = existingPartners.get(link.personId);
      insertPartner.run(previous?.id ?? link.id, family.id, link.personId);
    }

    this.db.prepare('DELETE FROM family_child WHERE family_id = ?').run(family.id);
    const insertChild = this.db.prepare(
      `INSERT INTO family_child (id, family_id, child_id, parent1_relation, parent2_relation)
       VALUES (?, ?, ?, ?, ?)`,
    );
    for (const link of childLinks) {
      if (personExists.get(link.childId) === undefined) {
        continue;
      }
      const previous = existingChildren.get(link.childId);
      insertChild.run(
        previous?.id ?? link.id,
        family.id,
        link.childId,
        link.parent1Relation ?? null,
        link.parent2Relation ?? null,
      );
    }
  }

  private hydrate(row: FamilyRow): FamilyRecord {
    const partners = this.listPartnerRows(row.id);
    const children = this.listChildRows(row.id);
    return {
      id: row.id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      partners: partners.map((link) => link.person_id),
      children: children.map((link) => link.child_id),
      partnerLinks: partners.map((link) => ({
        id: link.id,
        personId: link.person_id,
      })),
      childLinks: children.map((link) => ({
        id: link.id,
        childId: link.child_id,
        parent1Relation: link.parent1_relation ?? undefined,
        parent2Relation: link.parent2_relation ?? undefined,
      })),
    };
  }

  private listPartnerRows(familyId: string): PartnerRow[] {
    return this.db
      .prepare('SELECT id, person_id FROM family_partner WHERE family_id = ? ORDER BY person_id')
      .all(familyId) as unknown as PartnerRow[];
  }

  private listChildRows(familyId: string): ChildRow[] {
    return this.db
      .prepare(
        `SELECT id, child_id, parent1_relation, parent2_relation
         FROM family_child WHERE family_id = ? ORDER BY child_id`,
      )
      .all(familyId) as unknown as ChildRow[];
  }
}

function derivedPartnerLinks(family: FamilyRecord): FamilyPartnerLink[] {
  return family.partners.map((personId) => ({
    id: crypto.randomUUID(),
    personId,
  }));
}

function derivedChildLinks(family: FamilyRecord): FamilyChildLink[] {
  return family.children.map((childId) => ({
    id: crypto.randomUUID(),
    childId,
    parent1Relation: 'birth',
    parent2Relation: 'birth',
  }));
}
