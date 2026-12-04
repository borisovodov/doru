import type { ReactNode } from 'react';
import { nls } from '../../nls';
import { Button } from '../../atoms/button/Button';
import { AddressFields } from './AddressFields';
import type { AddressDraft } from './address';
import styles from './AddressSection.module.css';

/**
 * The editable address block of a person, repository, submitter or fact.
 * Addresses are private to their owner, so there is no picker: the fields
 * below always edit the owner's only address.
 */
export function AddressSection({
  address,
  addressId,
  onChange,
  onDelete,
  renderAttachments,
  addressAttachments,
  autoFocus = false,
}: {
  address: AddressDraft;
  /** The stored id; only an existing address can be deleted or carry attachments. */
  addressId?: string | undefined;
  onChange: (draft: AddressDraft) => void;
  onDelete?: (() => void) | undefined;
  renderAttachments?: ((lineId: string) => ReactNode) | undefined;
  /** Address-level attachment sections, rendered after the fields. */
  addressAttachments?: ReactNode;
  autoFocus?: boolean | undefined;
}) {
  return (
    <div className={styles['section']}>
      <AddressFields
        address={address}
        onChange={onChange}
        renderAttachments={renderAttachments}
        autoFocus={autoFocus}
      />
      {addressId !== undefined && addressAttachments}
      {addressId !== undefined && onDelete !== undefined && (
        <div className={styles['actions']}>
          <Button variant="danger" size="sm" data-autosave-skip="true" onClick={onDelete}>
            {nls.t('features.tree.address.delete')}
          </Button>
        </div>
      )}
    </div>
  );
}
