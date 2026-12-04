import { useState, type ReactNode } from 'react';
import { EmptyText } from '../../atoms/feedback/EmptyText';
import { ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import type { AddressRecord, FactRecord, FamilyRecord, PersonRecord, PlaceRecord } from '@doru/core';
import { nls } from '../../nls';
import { DateEditor } from '../date/DateEditor';
import { PlaceField } from '../place/PlaceField';
import { Button } from '../../atoms/button/Button';
import { IconButton } from '../../atoms/icon-button/IconButton';
import { Input } from '../../atoms/form/Input';
import { Textarea } from '../../atoms/form/Textarea';
import { AttachmentRow, RowList } from '../../patterns/row-list/RowList';
import { SectionCard } from '../../patterns/section-card/SectionCard';
import { emptyDate, fromDateDraft, type DateDraft } from '../person/draft';
import { EVENT_TYPES } from './factDraft';
import { FactEditor } from './FactEditor';
import { formatDate } from '../format/format';
import './FactsSection.css';

/** The owner of the facts edited here: a person or a family. */
export type FactOwner = { personId: string; familyId?: undefined } | { familyId: string; personId?: undefined };

export function FactsSection({
  owner,
  events: facts,
  persons,
  families,
  places,
  addresses,
  refresh,
  onAddFact,
  onUpdateFact,
  onDeleteFact,
  renderAttachments,
  onAddAddress,
  onUpdateAddress,
  onDeleteAddress,
  renderAddressAttachments,
  renderAddressLineAttachments,
}: {
  owner: FactOwner;
  events: FactRecord[];
  persons: PersonRecord[];
  families: FamilyRecord[];
  places: PlaceRecord[];
  addresses: AddressRecord[];
  refresh: () => Promise<void>;
  onAddFact: (fact: FactRecord) => Promise<void>;
  onUpdateFact: (before: FactRecord, after: FactRecord) => Promise<void>;
  onDeleteFact: (fact: FactRecord) => Promise<void>;
  renderAttachments?: ((fact: FactRecord) => ReactNode) | undefined;
  onAddAddress?: ((address: AddressRecord) => Promise<AddressRecord>) | undefined;
  onUpdateAddress?: ((before: AddressRecord, after: AddressRecord) => Promise<AddressRecord>) | undefined;
  onDeleteAddress?: ((address: AddressRecord) => Promise<void>) | undefined;
  renderAddressAttachments?: ((addressId: string) => ReactNode) | undefined;
  renderAddressLineAttachments?: ((lineId: string) => ReactNode) | undefined;
}) {
  const [type, setType] = useState('');
  const [date, setDate] = useState<DateDraft>(() => emptyDate());
  const [place, setPlace] = useState('');
  const [description, setDescription] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const add = async () => {
    const trimmed = type.trim().toUpperCase();
    if (!trimmed) {
      return;
    }
    const fact: FactRecord = {
      id: crypto.randomUUID(),
      personId: owner.personId,
      familyId: owner.familyId,
      tag: trimmed,
      date: fromDateDraft(date),
      place: place.trim() || undefined,
      value: description.trim() || undefined,
    };
    await onAddFact(fact);
    setType('');
    setDate(emptyDate());
    setPlace('');
    setDescription('');
    await refresh();
  };

  const remove = async (fact: FactRecord) => {
    await onDeleteFact(fact);
    if (expandedId === fact.id) {
      setExpandedId(null);
    }
    await refresh();
  };

  const save = async (before: FactRecord, after: FactRecord) => {
    await onUpdateFact(before, after);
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
                  <span className="event-type">{fact.type ? `${fact.tag} · ${fact.type}` : fact.tag}</span>
                  <span className="event-date">
                    {fact.date ? formatDate(fact.date) : ''}
                    {fact.place ? ` — ${fact.place}` : ''}
                  </span>
                  {fact.value ? <span className="event-description">{fact.value}</span> : null}
                  {fact.negation === true && (
                    <span className="event-negation">{nls.t('features.tree.fact.negation')}</span>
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
                  addresses={addresses}
                  attachments={renderAttachments?.(fact)}
                  onAddAddress={onAddAddress}
                  onUpdateAddress={onUpdateAddress}
                  onDeleteAddress={onDeleteAddress}
                  renderAddressAttachments={renderAddressAttachments}
                  renderAddressLineAttachments={renderAddressLineAttachments}
                  onSave={(next) => save(fact, next)}
                  onCancel={() => setExpandedId(null)}
                  onDelete={(deleted) => remove(deleted)}
                />
              )}
            </AttachmentRow>
          ))}
        </RowList>
      )}
      <div className="events-add">
        <Input
          className="event-type-input"
          list="doru-event-types"
          placeholder={nls.t('features.tree.events.typeField')}
          value={type}
          onChange={(event) => setType(event.target.value)}
        />
        <datalist id="doru-event-types">
          {EVENT_TYPES.map((eventType) => (
            <option key={eventType} value={eventType} />
          ))}
        </datalist>
        <DateEditor label={nls.t('features.tree.events.dateField')} value={date} onChange={setDate} />
        <PlaceField
          label={nls.t('features.tree.field.place')}
          value={place}
          onChange={({ value }) => setPlace(value)}
        />
        <Textarea
          rows={2}
          placeholder={nls.t('features.tree.events.descriptionField')}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <Button variant="secondary" onClick={() => void add()}>
          {nls.t('features.tree.events.add')}
        </Button>
      </div>
    </SectionCard>
  );
}
