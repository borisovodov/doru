import type { DatabaseSync } from 'node:sqlite';
import { stampStoredRecord, type AddressRecord, type NewRecord } from '@doru/domain';

/** Addresses: one ADDR payload text plus the optional structured pieces. */
export class AddressRepo {
  constructor(private readonly db: DatabaseSync) {}

  insertAddress(address: NewRecord<AddressRecord>): void {
    const stamped = stampStoredRecord<AddressRecord>(address);
    this.db
      .prepare(
        'INSERT INTO address (id, address, city, state, postal_code, country, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        address.id,
        address.address ?? null,
        address.city ?? null,
        address.state ?? null,
        address.postalCode ?? null,
        address.country ?? null,
        stamped.createdAt,
        stamped.updatedAt,
      );
  }

  updateAddress(address: NewRecord<AddressRecord>): void {
    const stamped = stampStoredRecord<AddressRecord>(address, this.getAddress(address.id));
    const changes = this.db
      .prepare(
        'UPDATE address SET address = ?, city = ?, state = ?, postal_code = ?, country = ?, created_at = ?, updated_at = ? WHERE id = ?',
      )
      .run(
        address.address ?? null,
        address.city ?? null,
        address.state ?? null,
        address.postalCode ?? null,
        address.country ?? null,
        stamped.createdAt,
        stamped.updatedAt,
        address.id,
      ).changes;
    if (changes === 0) {
      throw new Error(`address ${address.id} no longer exists`);
    }
  }

  getAddress(id: string): AddressRecord | undefined {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM address WHERE id = ?`).get(id) as AddressRow | undefined;
    return row ? hydrate(row) : undefined;
  }

  listAddresses(): AddressRecord[] {
    const rows = this.db.prepare(`SELECT ${COLUMNS} FROM address ORDER BY id`).all() as unknown as AddressRow[];
    return rows.map(hydrate);
  }

  deleteAddress(id: string): boolean {
    return this.db.prepare('DELETE FROM address WHERE id = ?').run(id).changes > 0;
  }
}

const COLUMNS = 'id, address, city, state, postal_code, country, created_at, updated_at';

interface AddressRow {
  id: string;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  created_at: number;
  updated_at: number;
}

function hydrate(row: AddressRow): AddressRecord {
  const address: AddressRecord = {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (row.address !== null) {
    address.address = row.address;
  }
  if (row.city !== null) {
    address.city = row.city;
  }
  if (row.state !== null) {
    address.state = row.state;
  }
  if (row.postal_code !== null) {
    address.postalCode = row.postal_code;
  }
  if (row.country !== null) {
    address.country = row.country;
  }
  return address;
}
