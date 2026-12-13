import { useState, type ReactNode } from 'react';
import type { AddressRecord, FactType, FamilyRecord, PersonRecord, PlaceRecord } from '@doru/domain';
import { defaultFactTypeForOwner, factTypesForOwner, isEventFactType, isFactTypeForOwner } from '@doru/domain';
import { nls } from '../../nls';
import { DateEditor } from '../date/DateEditor';
import { PlaceSection, type PlaceSectionApi } from '../place/PlaceSection';
import { Button } from '../../atoms/button/Button';
import { InlineError } from '../../atoms/feedback/InlineError';
import { Checkbox } from '../../atoms/form/Checkbox';
import { Field } from '../../atoms/field/Field';
import { FieldGrid } from '../../atoms/field-grid/FieldGrid';
import { cx } from '../../lib/cx';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import { ActionBar } from '../../patterns/action-bar/ActionBar';
import { familyLabel, formatAddress } from '../format/format';
import { AddressFields } from '../registries/AddressFields';
import {
  addressDraftEmpty,
  addressDraftToRecord,
  addressToDraft,
  emptyAddressDraft,
  type AddressDraft,
} from '../registries/address';
import { setFactType, type FactDraft } from './factDraft';
import { factTypeLabel } from './factTypeLabels';
import styles from './FactFields.module.css';

/**
 * The controlled full fact form used by the fact tab: every stored field plus
 * the address link. The tab owns the draft and autosave; this component only
 * renders the fields.
 */
export function FactFields({
  draft,
  onChange,
  persons,
  families,
  places,
  placeApi,
  placesLoaded,
  placesError,
  onRetryPlaces,
  addresses,
  onAddAddress,
  onUpdateAddress,
  onDeleteAddress,
  renderAddressAttachments,
  onOpenPlace,
  onSaveSoon,
}: {
  draft: FactDraft;
  onChange: (next: FactDraft | ((current: FactDraft) => FactDraft)) => void;
  persons: PersonRecord[];
  families: FamilyRecord[];
  places: PlaceRecord[];
  placeApi: PlaceSectionApi;
  placesLoaded?: boolean | undefined;
  placesError?: boolean | undefined;
  onRetryPlaces?: (() => void) | undefined;
  addresses: AddressRecord[];
  onAddAddress?: ((address: AddressRecord) => Promise<AddressRecord>) | undefined;
  onUpdateAddress?: ((before: AddressRecord, after: AddressRecord) => Promise<AddressRecord>) | undefined;
  onDeleteAddress?: ((address: AddressRecord) => Promise<void>) | undefined;
  renderAddressAttachments?: ((addressId: string) => ReactNode) | undefined;
  onOpenPlace?: ((placeId: string) => void) | undefined;
  /** Requests an immediate autosave after a link change that may not blur. */
  onSaveSoon?: (() => void) | undefined;
}) {
  const [addressDraft, setAddressDraft] = useState<AddressDraft | undefined>(undefined);
  const [addressError, setAddressError] = useState<'save' | 'delete' | undefined>(undefined);
  const [deletingAddress, setDeletingAddress] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const linkedAddress =
    draft.addressId === undefined ? undefined : addresses.find((address) => address.id === draft.addressId);

  const set = (patch: Partial<FactDraft>) => onChange((current) => ({ ...current, ...patch }));
  const ownerKind = draft.personId !== undefined ? 'person' : 'family';
  const ownerTypes = factTypesForOwner(ownerKind);
  const typeOptions =
    draft.type !== '' && draft.negation && isEventFactType(draft.type) && !ownerTypes.includes(draft.type)
      ? [draft.type, ...ownerTypes]
      : ownerTypes;
  const personById = new Map(persons.map((person) => [person.id, person]));

  const changeType = (type: FactType) => onChange((current) => setFactType(current, type));

  const saveAddressDraft = async () => {
    setAddressError(undefined);
    if (addressDraft === undefined) {
      return;
    }
    if (addressDraftEmpty(addressDraft)) {
      setAddressDraft(undefined);
      return;
    }
    const record = addressDraftToRecord(addressDraft);
    setSavingAddress(true);
    try {
      if (addressDraft.id !== undefined && onUpdateAddress !== undefined) {
        const before = addresses.find((address) => address.id === addressDraft.id);
        if (before !== undefined) {
          await onUpdateAddress(before, record);
        }
      } else if (onAddAddress !== undefined) {
        await onAddAddress(record);
      }
      onChange((current) => ({ ...current, addressId: record.id }));
      setAddressDraft(undefined);
      onSaveSoon?.();
    } catch {
      setAddressError('save');
    } finally {
      setSavingAddress(false);
    }
  };

  const deleteAddress = () => {
    if (linkedAddress === undefined || onDeleteAddress === undefined) {
      return;
    }
    setAddressError(undefined);
    setDeletingAddress(true);
    void onDeleteAddress(linkedAddress)
      .then(() => {
        setAddressDraft((current) => (current?.id === linkedAddress.id ? undefined : current));
        onChange((current) =>
          current.addressId === linkedAddress.id ? { ...current, addressId: undefined } : current,
        );
        onSaveSoon?.();
      })
      .catch(() => setAddressError('delete'))
      .finally(() => setDeletingAddress(false));
  };

  return (
    <>
      <div className={styles['kindRow']}>
        <Field className={cx(styles['kindField'])} label={nls.t('features.tree.fact.typeField')}>
          <Select value={draft.type} onChange={(event) => changeType(event.target.value as FactType)}>
            {draft.type === '' && <option value="">{nls.t('features.tree.fact.typePlaceholder')}</option>}
            {typeOptions.map((type) => (
              <option key={type} value={type}>
                {factTypeLabel(type)}
              </option>
            ))}
          </Select>
        </Field>
        {isEventFactType(draft.type) && (
          <Checkbox
            label={nls.t('features.tree.fact.negation')}
            checked={draft.negation}
            onChange={(event) => {
              if (!event.target.checked && !isFactTypeForOwner(draft.type, ownerKind)) {
                onChange((current) => ({
                  ...current,
                  negation: false,
                  type: defaultFactTypeForOwner(ownerKind),
                }));
                onSaveSoon?.();
                return;
              }
              set({ negation: event.target.checked });
              onSaveSoon?.();
            }}
          />
        )}
      </div>

      <Field label={nls.t('features.tree.fact.value')}>
        <Textarea rows={2} value={draft.value} onChange={(event) => set({ value: event.target.value })} />
      </Field>

      {['ADOP', 'BIRT', 'CHR'].includes(draft.type) && (
        <FieldGrid columns={2}>
          <Field label={nls.t('features.tree.fact.relatedFamily')}>
            <Select value={draft.relatedFamilyId} onChange={(event) => set({ relatedFamilyId: event.target.value })}>
              <option value="">{nls.t('features.tasks.none')}</option>
              {families.map((family) => (
                <option key={family.id} value={family.id}>
                  {familyLabel(family, personById)}
                </option>
              ))}
            </Select>
          </Field>
          {draft.type === 'ADOP' && (
            <>
              <Field label={nls.t('features.tree.fact.adoptedBy')}>
                <Select
                  value={draft.adoptedBy}
                  disabled={draft.relatedFamilyId === ''}
                  onChange={(event) => set({ adoptedBy: event.target.value })}
                >
                  <option value="">{nls.t('features.tasks.none')}</option>
                  <option value="HUSB">{nls.t('features.tree.fact.adoptedBy.husb')}</option>
                  <option value="WIFE">{nls.t('features.tree.fact.adoptedBy.wife')}</option>
                  <option value="BOTH">{nls.t('features.tree.fact.adoptedBy.both')}</option>
                </Select>
              </Field>
              <Field label={nls.t('features.tree.fact.adoptionPhrase')}>
                <Input
                  value={draft.adoptionPhrase}
                  disabled={draft.relatedFamilyId === ''}
                  onChange={(event) => set({ adoptionPhrase: event.target.value })}
                />
              </Field>
            </>
          )}
        </FieldGrid>
      )}

      <DateEditor label={nls.t('features.tree.fact.dateField')} value={draft.date} onChange={(date) => set({ date })} />
      <PlaceSection
        label={nls.t('features.tree.field.place')}
        placeId={draft.placeId}
        places={places}
        api={placeApi}
        placesLoaded={placesLoaded}
        placesError={placesError}
        onRetryPlaces={onRetryPlaces}
        onCreatePlace={(place) => {
          set({ newPlace: place, placeId: place.id });
          onSaveSoon?.();
        }}
        onSelect={(placeId) => {
          set({ placeId, newPlace: undefined });
          onSaveSoon?.();
        }}
        onOpenPlace={onOpenPlace}
      />
      {(linkedAddress !== undefined || onAddAddress !== undefined || onUpdateAddress !== undefined) && (
        <div className={styles['subsection']}>
          <h4 className={styles['subsectionTitle']}>{nls.t('features.tree.fact.addressLink')}</h4>
          {linkedAddress !== undefined && <p className={styles['addressSummary']}>{formatAddress(linkedAddress)}</p>}
          {(onAddAddress !== undefined || (linkedAddress !== undefined && onUpdateAddress !== undefined)) && (
            <ActionBar>
              {onAddAddress !== undefined && (
                <Button size="sm" variant="secondary" onClick={() => setAddressDraft(emptyAddressDraft())}>
                  {nls.t('features.tree.address.newAddress')}
                </Button>
              )}
              {linkedAddress !== undefined && onUpdateAddress !== undefined && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const address = addresses.find((entry) => entry.id === linkedAddress.id);
                    if (address !== undefined) {
                      setAddressDraft(addressToDraft(address));
                    }
                  }}
                >
                  {nls.t('features.tree.address.edit')}
                </Button>
              )}
            </ActionBar>
          )}
        </div>
      )}
      {addressDraft !== undefined && (
        <div className={styles['subsection']}>
          <AddressFields address={addressDraft} onChange={setAddressDraft} />
          {addressDraft.id !== undefined && renderAddressAttachments?.(addressDraft.id)}
          <ActionBar>
            <Button
              size="sm"
              variant="primary"
              disabled={savingAddress || deletingAddress}
              onClick={() => void saveAddressDraft()}
            >
              {nls.t('features.tree.save')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setAddressDraft(undefined)}>
              {nls.t('features.tree.fact.cancel')}
            </Button>
            {addressDraft.id !== undefined &&
              onDeleteAddress !== undefined &&
              linkedAddress !== undefined &&
              addressDraft.id === linkedAddress.id && (
                <Button size="sm" variant="danger" onClick={deleteAddress} disabled={deletingAddress || savingAddress}>
                  {nls.t('features.tree.address.delete')}
                </Button>
              )}
          </ActionBar>
          {addressError === 'save' ? (
            <InlineError>{nls.t('features.tree.address.saveError')}</InlineError>
          ) : addressError === 'delete' ? (
            <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError>
          ) : null}
        </div>
      )}
      <FieldGrid columns={2}>
        <Field label={nls.t('features.tree.fact.cause')}>
          <Input value={draft.cause} onChange={(event) => set({ cause: event.target.value })} />
        </Field>
        <Field label={nls.t('features.tree.fact.agency')}>
          <Input value={draft.agency} onChange={(event) => set({ agency: event.target.value })} />
        </Field>
        <Field label={nls.t('features.tree.fact.religiousAffiliation')}>
          <Input
            value={draft.religiousAffiliation}
            onChange={(event) => set({ religiousAffiliation: event.target.value })}
          />
        </Field>
      </FieldGrid>
    </>
  );
}
