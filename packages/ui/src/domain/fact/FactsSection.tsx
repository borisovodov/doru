import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import { ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import type { AddressRecord, FactRecord, FactType, FamilyRecord, PersonRecord, PlaceRecord } from '@doru/domain';
import { factTypesForOwner } from '@doru/domain';
import { nls } from '../../nls';
import { placeName } from '@doru/domain';
import { DateEditor } from '../date/DateEditor';
import type { PlaceSectionApi } from '../place/PlaceSection';

export type FactsPlaceApi = PlaceSectionApi & {
  updateFactWithPlace: (before: FactRecord, after: FactRecord, place: PlaceRecord) => Promise<void>;
};
import { Button } from '../../atoms/button/Button';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Select } from '../../atoms/form/Select';
import { Textarea } from '../../atoms/form/Textarea';
import { AttachmentRow, RowList } from '../../patterns/row-list/RowList';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { emptyDate, fromDateDraft, type DateDraft } from '../person/draft';
import { factFromPreset, factPresetExists, type FactPreset } from './factDraft';
import { factTypeLabel } from './factTypeLabels';
import { FactEditor } from './FactEditor';
import { formatDate } from '../format/format';
import './FactsSection.css';

/** The owner of the facts edited here: a person or a family. */
export type FactOwner = { personId: string; familyId?: undefined } | { familyId: string; personId?: undefined };

const DEATH_PRESETS = [
  { label: 'features.tree.deathStatus.dead', type: 'DEAT' },
  { label: 'features.tree.deathStatus.alive', type: 'DEAT', negation: true, dateLess: true },
] as const;

export function FactsSection({
  owner,
  events: facts,
  persons,
  families,
  places,
  placeApi,
  placesLoaded,
  placesError,
  onRetryPlaces,
  addresses,
  refresh,
  onAddFact,
  onUpdateFact,
  onDeleteFact,
  onPlaceCreated,
  onOpenPlace,
  renderAttachments,
  onAddAddress,
  onUpdateAddress,
  onDeleteAddress,
  renderAddressAttachments,
}: {
  owner: FactOwner;
  events: FactRecord[];
  persons: PersonRecord[];
  families: FamilyRecord[];
  places: PlaceRecord[];
  placeApi: FactsPlaceApi;
  placesLoaded?: boolean | undefined;
  placesError?: boolean | undefined;
  onRetryPlaces?: (() => void) | undefined;
  addresses: AddressRecord[];
  refresh: () => Promise<FactRecord[]>;
  onAddFact: (fact: FactRecord) => Promise<void>;
  onUpdateFact: (before: FactRecord, after: FactRecord) => Promise<void>;
  onDeleteFact: (fact: FactRecord) => Promise<void>;
  onPlaceCreated?: ((place: PlaceRecord) => void) | undefined;
  onOpenPlace?: ((placeId: string) => void) | undefined;
  renderAttachments?: ((fact: FactRecord) => ReactNode) | undefined;
  onAddAddress?: ((address: AddressRecord) => Promise<AddressRecord>) | undefined;
  onUpdateAddress?: ((before: AddressRecord, after: AddressRecord) => Promise<AddressRecord>) | undefined;
  onDeleteAddress?: ((address: AddressRecord) => Promise<void>) | undefined;
  renderAddressAttachments?: ((addressId: string) => ReactNode) | undefined;
}) {
  const ownerKind = owner.personId !== undefined ? 'person' : 'family';
  const [type, setType] = useState<FactType | ''>('');
  const [date, setDate] = useState<DateDraft>(() => emptyDate());
  const [description, setDescription] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const presetPendingId = useRef<string | undefined>(undefined);
  const presetInserting = useRef(false);
  const placeLabel = (placeId: string | undefined): string => {
    const linked = placeId !== undefined ? places.find((place) => place.id === placeId) : undefined;
    return linked !== undefined ? ` — ${placeName(linked)}` : '';
  };

  const add = async () => {
    if (type === '') {
      return;
    }
    const fact: FactRecord = {
      id: crypto.randomUUID(),
      personId: owner.personId,
      familyId: owner.familyId,
      type,
      date: fromDateDraft(date),
      value: description.trim() || undefined,
    };
    await onAddFact(fact);
    setType('');
    setDate(emptyDate());
    setDescription('');
    await refresh();
  };

  useEffect(() => {
    const pendingId = presetPendingId.current;
    if (pendingId !== undefined && facts.some((fact) => fact.id === pendingId)) {
      presetPendingId.current = undefined;
    }
  }, [facts]);

  const addPreset = async (preset: FactPreset) => {
    // A second click must not race the insert: the fact may not be readable
    // yet, and releasing the guard here would allow a duplicate.
    if (presetInserting.current) {
      return;
    }
    const pendingId = presetPendingId.current;
    if (pendingId !== undefined) {
      // The insert finished but its read failed. Retry the authoritative
      // read; a successful read releases the guard whether the claim is
      // present or absent (the latter is the Undo case).
      await refresh();
      presetPendingId.current = undefined;
      return;
    }
    if (factPresetExists(facts, preset)) {
      return;
    }
    const fact = factFromPreset(owner, preset);
    presetPendingId.current = fact.id;
    presetInserting.current = true;
    try {
      await onAddFact(fact);
    } catch (error) {
      // The insert itself failed, so there is nothing to reconcile.
      presetPendingId.current = undefined;
      presetInserting.current = false;
      throw error;
    }
    presetInserting.current = false;
    // Keep the guard until an authoritative read confirms the write, or its
    // absence after Undo. A failed read keeps the guard for the next click.
    await refresh();
    presetPendingId.current = undefined;
  };

  const remove = async (fact: FactRecord) => {
    await onDeleteFact(fact);
    if (expandedId === fact.id) {
      setExpandedId(null);
    }
    await refresh();
  };

  const save = async (before: FactRecord, after: FactRecord, newPlace?: PlaceRecord) => {
    if (newPlace !== undefined) {
      await placeApi.updateFactWithPlace(before, after, newPlace);
      onPlaceCreated?.(newPlace);
    } else {
      await onUpdateFact(before, after);
    }
    setExpandedId(null);
    await refresh();
  };

  return (
    <SectionCard title={nls.t('features.tree.events.title')}>
      {facts.length === 0 ? (
        <EmptyText>{nls.t('features.tree.events.empty')}</EmptyText>
      ) : (
        <RowList>
          {facts.map((fact) => (
            <AttachmentRow
              key={fact.id}
              value={
                <div
                  className={`event-row${expandedId === fact.id ? ' expanded' : ''}`}
                  onClick={() => setExpandedId(expandedId === fact.id ? null : fact.id)}
                >
                  <span className="event-chevron" aria-hidden="true">
                    {expandedId === fact.id ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </span>
                  <span className="event-type">{factTypeLabel(fact.type)}</span>
                  <span className="event-date">
                    {fact.date ? formatDate(fact.date) : ''}
                    {placeLabel(fact.placeId)}
                  </span>
                  {fact.value ? <span className="event-description">{fact.value}</span> : null}
                  {fact.negation === true && (
                    <span className="event-negation">
                      {fact.type === 'DEAT' && fact.date === undefined
                        ? nls.t('features.tree.deathStatus.alive')
                        : nls.t('features.tree.fact.negation')}
                    </span>
                  )}
                </div>
              }
              actions={
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.events.remove')}
                  icon={<Trash2 size={14} aria-hidden="true" />}
                  onClick={() => void remove(fact)}
                />
              }
            >
              {expandedId === fact.id && (
                <FactEditor
                  fact={fact}
                  persons={persons}
                  families={families}
                  places={places}
                  placeApi={placeApi}
                  placesLoaded={placesLoaded}
                  placesError={placesError}
                  onRetryPlaces={onRetryPlaces}
                  addresses={addresses}
                  attachments={renderAttachments?.(fact)}
                  onPlaceCreated={onPlaceCreated}
                  onOpenPlace={onOpenPlace}
                  onAddAddress={onAddAddress}
                  onUpdateAddress={onUpdateAddress}
                  onDeleteAddress={onDeleteAddress}
                  renderAddressAttachments={renderAddressAttachments}
                  onSave={(next, newPlace) => save(fact, next, newPlace)}
                  onCancel={() => setExpandedId(null)}
                  onDelete={(deleted) => remove(deleted)}
                />
              )}
            </AttachmentRow>
          ))}
        </RowList>
      )}
      {owner.personId !== undefined && (
        <div className="events-presets">
          {DEATH_PRESETS.map((preset) => (
            <Button
              key={preset.label}
              variant="secondary"
              size="sm"
              disabled={factPresetExists(facts, preset)}
              onClick={() => void addPreset(preset)}
            >
              {nls.t(preset.label)}
            </Button>
          ))}
        </div>
      )}
      <div className="events-add">
        <Select
          aria-label={nls.t('features.tree.events.typeField')}
          value={type}
          onChange={(event) => setType(event.target.value as FactType | '')}
        >
          <option value="">{nls.t('features.tree.fact.typePlaceholder')}</option>
          {factTypesForOwner(ownerKind).map((factType) => (
            <option key={factType} value={factType}>
              {factTypeLabel(factType)}
            </option>
          ))}
        </Select>
        <DateEditor label={nls.t('features.tree.events.dateField')} value={date} onChange={setDate} />
        <Textarea
          rows={2}
          placeholder={nls.t('features.tree.events.descriptionField')}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <Button variant="secondary" disabled={type === ''} onClick={() => void add()}>
          {nls.t('features.tree.events.add')}
        </Button>
      </div>
    </SectionCard>
  );
}
