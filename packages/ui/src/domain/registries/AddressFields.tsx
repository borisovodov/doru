import { nls } from '../../nls';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { Input } from '../../atoms/form/Input';
import { Textarea } from '../../atoms/form/Textarea';
import { Subcard } from '../../patterns/subcard/Subcard';
import { useAutoFocusSelect } from '../../lib/useAutoFocusSelect';
import type { AddressDraft } from './address';
import styles from './AddressFields.module.css';

/**
 * The address sub-form shared by the person, repository, submitter and fact
 * editors. The ADDR payload is one multiline text; city/state/postal/country
 * are optional structured pieces for indexing. There are no address-line rows
 * and no per-line attachments.
 */
export function AddressFields({
  address,
  onChange,
  autoFocus = false,
}: {
  address: AddressDraft;
  onChange: (draft: AddressDraft) => void;
  /** Focuses the address text when an owner creates a new address. */
  autoFocus?: boolean;
}) {
  const addressRef = useAutoFocusSelect<HTMLTextAreaElement>(autoFocus);
  const set = (patch: Partial<AddressDraft>) => onChange({ ...address, ...patch });

  return (
    <Subcard>
      <div className={styles['fields']}>
        <h4 className={styles['title']}>{nls.t('features.tree.address.title')}</h4>
        <Textarea
          ref={addressRef}
          aria-label={nls.t('features.tree.address.title')}
          rows={3}
          value={address.address}
          onChange={(event) => set({ address: event.target.value })}
        />
        <FieldGrid columns={2}>
          <Field label={nls.t('features.tree.address.city')}>
            <Input
              placeholder={nls.t('features.tree.address.city')}
              value={address.city}
              onChange={(event) => set({ city: event.target.value })}
            />
          </Field>
          <Field label={nls.t('features.tree.address.state')}>
            <Input
              placeholder={nls.t('features.tree.address.state')}
              value={address.state}
              onChange={(event) => set({ state: event.target.value })}
            />
          </Field>
          <Field label={nls.t('features.tree.address.postalCode')}>
            <Input
              placeholder={nls.t('features.tree.address.postalCode')}
              value={address.postalCode}
              onChange={(event) => set({ postalCode: event.target.value })}
            />
          </Field>
          <Field label={nls.t('features.tree.address.country')}>
            <Input
              placeholder={nls.t('features.tree.address.country')}
              value={address.country}
              onChange={(event) => set({ country: event.target.value })}
            />
          </Field>
        </FieldGrid>
      </div>
    </Subcard>
  );
}
