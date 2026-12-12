import type { DatabaseSync } from 'node:sqlite';
import type { FamilyChildLink, FamilyPartnerLink, FamilyRecord } from '@doru/domain';
import type { TransactionScope } from './transaction';

interface FamilyRow {
  id: string;
  created_at: number | null;
  updated_at: number | null;
}

interface PartnerRow {
  id: string;
  person_id: string;
  phrase: string | null;
}

interface ChildRow {
  id: string;
  child_id: string;
  pedigree: string | null;
  pedigree_phrase: string | null;
  status: string | null;
  status_phrase: string | null;
  father_relation: string | null;
  mother_relation: string | null;
  phrase: string | null;
}

/**
 * Families and their partner/child link rows. Links are addressable rows
 * with their own ids; the flat `partners`/`children` arrays on the model are
 * projections of them. No row position is stored: the repository returns the
 * unordered link set and `TreeRepository` applies the derived display order.
 * Updates sync links by person id: a surviving link keeps its id, and the
 * link object is authoritative for its fields — an absent optional field
 * clears the stored value. The editors always send the full link, so clearing
 * a phrase, pedigree or status persists.
 */
export class FamilyRepo {
  constructor(
    private readonly db: DatabaseSync,
    private readonly transactions: TransactionScope,
  ) {}

  insertFamily(family: FamilyRecord): void {
    this.transactions.run(() => {
      this.db
        .prepare('INSERT INTO family (id, created_at, updated_at) VALUES (?, ?, ?)')
        .run(family.id, family.createdAt ?? null, family.updatedAt ?? null);
      this.replaceLinks(family, new Map(), new Map());
    });
  }

  updateFamily(family: FamilyRecord): void {
    this.transactions.run(() => {
      this.db
        .prepare('UPDATE family SET created_at = ?, updated_at = ? WHERE id = ?')
        .run(family.createdAt ?? null, family.updatedAt ?? null, family.id);
      const existingPartners = this.listPartnerRows(family.id);
      const existingChildren = this.listChildRows(family.id);
      this.replaceLinks(
        family,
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

  /** Rekeys father/mother relations when the derived partner order changes. */
  remapChildRelations(familyId: string, fromPartners: readonly string[], toPartners: readonly string[]): void {
    if (fromPartners.length === 0 && toPartners.length === 0) {
      return;
    }
    const rows = this.listChildRows(familyId);
    const update = this.db.prepare('UPDATE family_child SET father_relation = ?, mother_relation = ? WHERE id = ?');
    for (const row of rows) {
      if (row.father_relation === null && row.mother_relation === null) {
        continue;
      }
      const relationFor = (personId: string | undefined): string | null => {
        if (personId !== undefined && personId === fromPartners[0]) {
          return row.father_relation;
        }
        if (personId !== undefined && personId === fromPartners[1]) {
          return row.mother_relation;
        }
        return null;
      };
      const father = relationFor(toPartners[0]);
      const mother = relationFor(toPartners[1]);
      if (father !== row.father_relation || mother !== row.mother_relation) {
        update.run(father, mother, row.id);
      }
    }
  }

  /** Bumps the aggregate edit instant without rewriting partner or child links. */
  setUpdatedAt(id: string, updatedAt: number | undefined): void {
    this.db.prepare('UPDATE family SET updated_at = ? WHERE id = ?').run(updatedAt ?? null, id);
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
      `INSERT INTO family_partner (id, family_id, person_id, phrase)
       VALUES (?, ?, ?, ?)`,
    );
    const personExists = this.db.prepare('SELECT 1 FROM person WHERE id = ?');
    for (const link of partnerLinks) {
      if (personExists.get(link.personId) === undefined) {
        continue;
      }
      const previous = existingPartners.get(link.personId);
      insertPartner.run(previous?.id ?? link.id, family.id, link.personId, link.phrase ?? null);
    }

    this.db.prepare('DELETE FROM family_child WHERE family_id = ?').run(family.id);
    const insertChild = this.db.prepare(
      `INSERT INTO family_child (id, family_id, child_id, pedigree, pedigree_phrase, status,
        status_phrase, father_relation, mother_relation, phrase)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        link.pedigree ?? null,
        link.pedigreePhrase ?? null,
        link.status ?? null,
        link.statusPhrase ?? null,
        link.fatherRelation ?? null,
        link.motherRelation ?? null,
        link.phrase ?? null,
      );
    }
  }

  private hydrate(row: FamilyRow): FamilyRecord {
    const partners = this.listPartnerRows(row.id);
    const children = this.listChildRows(row.id);
    return {
      id: row.id,
      createdAt: row.created_at ?? undefined,
      updatedAt: row.updated_at ?? undefined,
      partners: partners.map((link) => link.person_id),
      children: children.filter((link) => link.status !== 'disproven').map((link) => link.child_id),
      partnerLinks: partners.map((link) => ({
        id: link.id,
        personId: link.person_id,
        phrase: link.phrase ?? undefined,
      })),
      childLinks: children.map((link) => ({
        id: link.id,
        childId: link.child_id,
        pedigree: link.pedigree ?? undefined,
        pedigreePhrase: link.pedigree_phrase ?? undefined,
        status: link.status ?? undefined,
        statusPhrase: link.status_phrase ?? undefined,
        fatherRelation: link.father_relation ?? undefined,
        motherRelation: link.mother_relation ?? undefined,
        phrase: link.phrase ?? undefined,
      })),
    };
  }

  private listPartnerRows(familyId: string): PartnerRow[] {
    return this.db
      .prepare('SELECT id, person_id, phrase FROM family_partner WHERE family_id = ? ORDER BY person_id')
      .all(familyId) as unknown as PartnerRow[];
  }

  private listChildRows(familyId: string): ChildRow[] {
    return this.db
      .prepare(
        `SELECT id, child_id, pedigree, pedigree_phrase, status, status_phrase,
           father_relation, mother_relation, phrase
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
  return family.children.map((childId) => ({ id: crypto.randomUUID(), childId }));
}
