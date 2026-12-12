import { Button } from '../../atoms/button/Button';
import { InlineError } from '../../atoms/feedback/InlineError';
import { useState, type ReactNode } from 'react';
import type { AddressRecord, FactRecord, FactType, FamilyRecord, PersonRecord, PlaceRecord } from '@doru/domain';
import { defaultFactTypeForOwner, factTypesForOwner, isEventFactType, isFactTypeForOwner } from '@doru/domain';
import { nls } from '../../nls';
import { DateEditor } from '../date/DateEditor';
import { PlaceSection, type PlaceSectionApi } from '../place/PlaceSection';
import { Checkbox } from '../../atoms/form/Checkbox';
import { Field } from '../../atoms/field/Field';
import { Input } from '../../atoms/form/Input';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import { displayName, familyLabel, formatAddress } from '../format/format';
import { AddressFields } from '../registries/AddressFields';
import {
  addressDraftEmpty,
  addressDraftToRecord,
  addressToDraft,
  emptyAddressDraft,
  type AddressDraft,
} from '../registries/address';
import { factDraftToRecord, factOwnerRef, factToDraft, setFactOwner, type FactDraft } from './factDraft';
import { factTypeLabel } from './factTypeLabels';
import './FactEditor.css';

/**
 * The full fact form: kind and value, dates and the detail fields
 * (cause, agency, …). Used inline under an expanded event row in the events
 * section.
 */
export function FactEditor({
  fact,
  persons,
  families,
  places,
  placeApi,
  placesLoaded,
  placesError,
  onRetryPlaces,
  addresses,
  attachments,
  onAddAddress,
  onUpdateAddress,
  onDeleteAddress,
  renderAddressAttachments,
  onPlaceCreated,
  onOpenPlace,
  onSave,
  onCancel,
  onDelete,
}: {
  fact: FactRecord;
  persons: PersonRecord[];
  families: FamilyRecord[];
  places: PlaceRecord[];
  placeApi: PlaceSectionApi;
  placesLoaded?: boolean | undefined;
  placesError?: boolean | undefined;
  onRetryPlaces?: (() => void) | undefined;
  addresses: AddressRecord[];
  attachments?: ReactNode;
  onAddAddress?: ((address: AddressRecord) => Promise<AddressRecord>) | undefined;
  onUpdateAddress?: ((before: AddressRecord, after: AddressRecord) => Promise<AddressRecord>) | undefined;
  onDeleteAddress?: ((address: AddressRecord) => Promise<void>) | undefined;
  renderAddressAttachments?: ((addressId: string) => ReactNode) | undefined;
  onPlaceCreated?: ((place: PlaceRecord) => void) | undefined;
  onOpenPlace?: ((placeId: string) => void) | undefined;
  onSave: (fact: FactRecord, newPlace?: PlaceRecord) => Promise<void>;
  onCancel: () => void;
  onDelete: (fact: FactRecord) => Promise<void>;
}) {
  const [draft, setDraft] = useState<FactDraft>(() => factToDraft(fact));
  const [addressDraft, setAddressDraft] = useState<AddressDraft | undefined>(undefined);
  const [addressError, setAddressError] = useState(false);
  const [deletingAddress, setDeletingAddress] = useState(false);
  const [saving, setSaving] = useState(false);
  const linkedAddress =
    draft.addressId === undefined ? undefined : addresses.find((address) => address.id === draft.addressId);

  const set = (patch: Partial<FactDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const ownerKind = draft.personId !== undefined ? 'person' : 'family';

  const setType = (type: FactType) =>
    setDraft((current) => {
      const eventFamilyType = type === 'ADOP' || type === 'BIRT' || type === 'CHR';
      return {
        ...current,
        type,
        negation: type === current.type && isEventFactType(type) ? current.negation : false,
        ...(eventFamilyType ? {} : { relatedFamilyId: '' }),
        ...(type === 'ADOP' ? {} : { adoptedBy: '', adoptionPhrase: '' }),
      };
    });

  const owner = factOwnerRef(draft);
  const ownerTypes = factTypesForOwner(ownerKind);
  const typeOptions =
    draft.type !== '' && draft.negation && isEventFactType(draft.type) && !ownerTypes.includes(draft.type)
      ? [draft.type, ...ownerTypes]
      : ownerTypes;
  const personById = new Map(persons.map((person) => [person.id, person]));
  const ownerOptions: Array<{ value: string; label: string }> = [];
  const seenOwners = new Set<string>();
  const pushPerson = (person: PersonRecord) => {
    const value = `person:${person.id}`;
    if (!seenOwners.has(value)) {
      seenOwners.add(value);
      ownerOptions.push({
        value,
        label: `${nls.t('features.tree.fact.owner.person')}: ${displayName(person)}`,
      });
    }
  };
  const pushFamily = (family: FamilyRecord) => {
    const value = `family:${family.id}`;
    if (!seenOwners.has(value)) {
      seenOwners.add(value);
      ownerOptions.push({
        value,
        label: `${nls.t('features.tree.fact.owner.family')}: ${familyLabel(family, personById)}`,
      });
    }
  };
  if (owner?.kind === 'family') {
    const current = families.find((family) => family.id === owner.id);
    if (current) {
      pushFamily(current);
    }
    persons.forEach(pushPerson);
  } else if (owner?.kind === 'person') {
    const current = persons.find((person) => person.id === owner.id);
    if (current) {
      pushPerson(current);
    }
    families.forEach(pushFamily);
  } else {
    persons.forEach(pushPerson);
    families.forEach(pushFamily);
  }
  const ownerValue = owner === undefined ? '' : `${owner.kind}:${owner.id}`;

  const save = async () => {
    if (deletingAddress) {
      return;
    }
    setSaving(true);
    try {
      const record = factDraftToRecord(draft, fact);
      if (draft.newPlace !== undefined) {
        await onSave(record, draft.newPlace);
      } else {
        await onSave(record);
      }
    } finally {
      setSaving(false);
    }
  };

  const saveAddressDraft = async () => {
    setAddressError(false);
    if (addressDraft === undefined) {
      return;
    }
    if (addressDraftEmpty(addressDraft)) {
      setAddressDraft(undefined);
      return;
    }
    const record = addressDraftToRecord(addressDraft);
    if (addressDraft.id !== undefined && onUpdateAddress !== undefined) {
      const before = addresses.find((address) => address.id === addressDraft.id);
      if (before !== undefined) {
        await onUpdateAddress(before, record);
      }
    } else if (onAddAddress !== undefined) {
      await onAddAddress(record);
    }
    setDraft((current) => ({ ...current, addressId: record.id }));
    setAddressDraft(undefined);
  };

  return (
    <div className="fact-editor">
      <label className="fact-field">
        {nls.t('features.tree.fact.owner')}
        <Select
          value={ownerValue}
          onChange={(event) => {
            const separator = event.target.value.indexOf(':');
            const kind = event.target.value.slice(0, separator);
            const id = event.target.value.slice(separator + 1);
            if (id !== '') {
              setDraft(setFactOwner(draft, { kind: kind === 'family' ? 'family' : 'person', id }));
            }
          }}
        >
          {ownerOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </label>
      <div className="fact-editor-row fact-kind-row">
        <label className="fact-field">
          {nls.t('features.tree.events.typeField')}
          <Select value={draft.type} onChange={(event) => setType(event.target.value as FactType)}>
            {draft.type === '' && <option value="">{nls.t('features.tree.fact.typePlaceholder')}</option>}
            {typeOptions.map((type) => (
              <option key={type} value={type}>
                {factTypeLabel(type)}
              </option>
            ))}
          </Select>
        </label>
        {isEventFactType(draft.type) && (
          <Checkbox
            label={nls.t('features.tree.fact.negation')}
            checked={draft.negation}
            onChange={(event) => {
              if (!event.target.checked && !isFactTypeForOwner(draft.type, ownerKind)) {
                setDraft((current) => ({
                  ...current,
                  negation: false,
                  type: defaultFactTypeForOwner(ownerKind),
                }));
                return;
              }
              set({ negation: event.target.checked });
            }}
          />
        )}
      </div>

      <label className="fact-field">
        {nls.t('features.tree.fact.value')}
        <Textarea rows={2} value={draft.value} onChange={(event) => set({ value: event.target.value })} />
      </label>

      {['ADOP', 'BIRT', 'CHR'].includes(draft.type) && (
        <div className="fact-editor-row">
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
        </div>
      )}

      <DateEditor
        label={nls.t('features.tree.events.dateField')}
        value={draft.date}
        onChange={(date) => set({ date })}
      />
      <PlaceSection
        label={nls.t('features.tree.field.place')}
        placeId={draft.placeId}
        places={places}
        api={placeApi}
        placesLoaded={placesLoaded}
        placesError={placesError}
        onRetryPlaces={onRetryPlaces}
        onCreatePlace={(place) => set({ newPlace: place, placeId: place.id })}
        onSelect={(placeId) => set({ placeId, newPlace: undefined })}
        onCreated={onPlaceCreated}
        onOpenPlace={onOpenPlace}
      />
      {(linkedAddress !== undefined || onAddAddress !== undefined || onUpdateAddress !== undefined) && (
        <div className="fact-subsection">
          <h4>{nls.t('features.tree.fact.addressLink')}</h4>
          {linkedAddress !== undefined && <p className="fact-address-summary">{formatAddress(linkedAddress)}</p>}
          {(onAddAddress !== undefined || (linkedAddress !== undefined && onUpdateAddress !== undefined)) && (
            <div className="fact-editor-row">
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
            </div>
          )}
        </div>
      )}
      {addressDraft !== undefined && (
        <div className="fact-subsection">
          <AddressFields address={addressDraft} onChange={setAddressDraft} />
          {addressDraft.id !== undefined && renderAddressAttachments?.(addressDraft.id)}
          <div className="fact-editor-row">
            <Button size="sm" variant="primary" onClick={() => void saveAddressDraft()}>
              {nls.t('features.tree.save')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setAddressDraft(undefined)}>
              {nls.t('features.tree.fact.cancel')}
            </Button>
            {addressDraft.id !== undefined &&
              onDeleteAddress !== undefined &&
              linkedAddress !== undefined &&
              addressDraft.id === linkedAddress.id && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setAddressError(false);
                    setDeletingAddress(true);
                    void onDeleteAddress(linkedAddress)
                      .then(() => {
                        setAddressDraft((current) => (current?.id === linkedAddress.id ? undefined : current));
                        setDraft((current) =>
                          current.addressId === linkedAddress.id ? { ...current, addressId: undefined } : current,
                        );
                      })
                      .catch(() => setAddressError(true))
                      .finally(() => setDeletingAddress(false));
                  }}
                  disabled={deletingAddress || saving}
                >
                  {nls.t('features.tree.address.delete')}
                </Button>
              )}
          </div>
          {addressError ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}
        </div>
      )}
      <div className="fact-details-grid">
        <label className="fact-field">
          {nls.t('features.tree.fact.cause')}
          <Input value={draft.cause} onChange={(event) => set({ cause: event.target.value })} />
        </label>
        <label className="fact-field">
          {nls.t('features.tree.fact.agency')}
          <Input value={draft.agency} onChange={(event) => set({ agency: event.target.value })} />
        </label>
        <label className="fact-field">
          {nls.t('features.tree.fact.religiousAffiliation')}
          <Input
            value={draft.religiousAffiliation}
            onChange={(event) => set({ religiousAffiliation: event.target.value })}
          />
        </label>
      </div>

      {attachments}

      <div className="fact-editor-actions">
        <Button variant="primary" disabled={saving || deletingAddress} onClick={() => void save()}>
          {nls.t('features.tree.save')}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {nls.t('features.tree.fact.cancel')}
        </Button>
        <Button variant="danger" onClick={() => void onDelete(fact)}>
          {nls.t('features.tree.fact.delete')}
        </Button>
      </div>
    </div>
  );
}
