import { AddressFields } from './AddressFields';
import type { AddressDraft } from './address';
import styles from './AddressSection.module.css';

/**
 * The editable address block used by the repository and fact editors.
 * Addresses are private to their owner, so there is no picker: the fields
 * below always edit the owner's only address. Clearing every field removes
 * the stored address when it is saved.
 */
export function AddressSection({
  address,
  onChange,
  autoFocus = false,
}: {
  address: AddressDraft;
  onChange: (draft: AddressDraft) => void;
  autoFocus?: boolean | undefined;
}) {
  return (
    <div className={styles['section']}>
      <AddressFields address={address} onChange={onChange} autoFocus={autoFocus} />
    </div>
  );
}
