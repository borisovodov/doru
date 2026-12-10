import { IconButton } from '@doru/ui';
import { EmptyText } from '@doru/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Checkbox, Field, FieldGrid, InlineForm, Input, ReorderButtons, Select, SectionCard, Subcard } from '@doru/ui';
import { Paperclip, Plus, Trash2, Unlink, Users, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AddressRecord, FactRecord, FamilyRecord, PersonRecord, PlaceRecord, SourceRecord } from '@doru/domain';
import { nls } from '../nls';
import '../sidebar/sidebar.css';
import './FamilyEditor.css';
import { DateEditor, FactsSection, PlaceSection, displayName } from '@doru/ui/domain';
import { AttachmentsPanel } from '../attachments/AttachmentsPanel';
import { CitationAttachments } from '../attachments/TargetAttachments';
import { Button, EntityViewCard } from '@doru/ui';
import type { FamilyEditorApi } from '../person/types';
import {
  CHILD_STATUS_TYPES,
  PEDIGREE_TYPES,
  moveItem,
  emptyChildLinkDraft,
  emptyMarriageStatusDraft,
  emptyPartnerLinkDraft,
  type ChildLinkDraft,
  type FamilyDraft,
  type PartnerLinkDraft,
} from '@doru/ui/domain';

/**
 * The full family form: partner and child slots with their link details
 * (preferred partner, relationship date, pedigree, status, relations to
 * the parents), plus the family's facts. One save on the card writes the
 * whole family.
 */
export function FamilyEditor({
  draft,
  onChange,
  persons,
  families,
  sources,
  api,
  savedLinkIds,
  renderLinkAttachments,
  renderStatusAttachments,
  notice,
  onOpenSource,
  onOpenPlace,
  onRowsChanged,
}: {
  draft: FamilyDraft;
  savedLinkIds?: ReadonlySet<string> | undefined;
  renderLinkAttachments?: ((kind: 'partner' | 'child', linkId: string) => ReactNode) | undefined;
  renderStatusAttachments?: ((statusId: string) => ReactNode) | undefined;
  onChange: (draft: FamilyDraft) => void;
  persons: PersonRecord[];
  families: FamilyRecord[];
  sources: SourceRecord[];
  api: FamilyEditorApi;
  /** Inline notice rendered under the header (autosave failure). */
  notice?: ReactNode;
  onOpenSource: (sourceId: string) => void;
  onOpenPlace?: ((placeId: string) => void) | undefined;
  /** Requests a save after a focused row-remove button disappears. */
  onRowsChanged?: (() => void) | undefined;
}) {
  const [facts, setFacts] = useState<FactRecord[]>([]);
  const [places, setPlaces] = useState<PlaceRecord[]>([]);
  const [placesLoaded, setPlacesLoaded] = useState(false);
  const [placesError, setPlacesError] = useState(false);
  const placesRequestRef = useRef(0);
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [newPartnerId, setNewPartnerId] = useState('');
  const [newChildId, setNewChildId] = useState('');
  const [expandedLinkId, setExpandedLinkId] = useState<string | null>(null);
  const [expandedStatusId, setExpandedStatusId] = useState<string | null>(null);

  const set = (patch: Partial<FamilyDraft>) => onChange({ ...draft, ...patch });
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  /** Applies an async place selection to the current draft, not a stale one. */
  const patchStatusPlace = (statusId: string, placeId: string | undefined): boolean => {
    const current = draftRef.current;
    if (!current.marriageStatuses.some((status) => status.id === statusId)) {
      return false;
    }
    onChange({
      ...current,
      marriageStatuses: current.marriageStatuses.map((status) =>
        status.id === statusId ? { ...status, placeId: placeId ?? '' } : status,
      ),
    });
    return true;
  };

  const personById = useMemo(() => new Map(persons.map((person) => [person.id, person])), [persons]);
  const memberIds = new Set([
    ...draft.partnerLinks.map((link) => link.personId),
    ...draft.childLinks.map((link) => link.childId),
  ]);
  const candidates = persons.filter((person) => !memberIds.has(person.id));

  const refreshPlaces = useCallback(async () => {
    const request = ++placesRequestRef.current;
    setPlacesLoaded(false);
    setPlacesError(false);
    try {
      const loaded = await api.getPlaces();
      if (request !== placesRequestRef.current) {
        return;
      }
      setPlaces(loaded);
      setPlacesLoaded(true);
    } catch {
      if (request === placesRequestRef.current) {
        setPlacesError(true);
      }
    }
  }, [api]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- start a new external place-list request
    void refreshPlaces();
  }, [draft.id, persons, refreshPlaces]);

  useEffect(() => {
    let cancelled = false;
    void api.getFacts(undefined, draft.id).then((loaded) => {
      if (!cancelled) setFacts(loaded);
    });
    void api.getAddresses().then((loaded) => {
      if (!cancelled) setAddresses(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [draft.id, api, persons]);

  const refreshFacts = async () => {
    const loaded = await api.getFacts(undefined, draft.id);
    setFacts(loaded);
    return loaded;
  };

  const patchPartner = (index: number, values: Partial<PartnerLinkDraft>) =>
    set({ partnerLinks: draft.partnerLinks.map((link, i) => (i === index ? { ...link, ...values } : link)) });
  const removePartner = (index: number) => {
    set({ partnerLinks: draft.partnerLinks.filter((_, i) => i !== index) });
    onRowsChanged?.();
  };
  const addPartner = () => {
    if (newPartnerId === '' || draft.partnerLinks.length >= 2) {
      return;
    }
    set({ partnerLinks: [...draft.partnerLinks, emptyPartnerLinkDraft(newPartnerId)] });
    setNewPartnerId('');
    onRowsChanged?.();
  };

  const patchChild = (index: number, values: Partial<ChildLinkDraft>) =>
    set({ childLinks: draft.childLinks.map((link, i) => (i === index ? { ...link, ...values } : link)) });
  const removeChild = (index: number) => {
    set({ childLinks: draft.childLinks.filter((_, i) => i !== index) });
    onRowsChanged?.();
  };
  const addChild = () => {
    if (newChildId === '') {
      return;
    }
    set({ childLinks: [...draft.childLinks, emptyChildLinkDraft(newChildId)] });
    setNewChildId('');
    onRowsChanged?.();
  };

  const partnerNames = draft.partnerLinks
    .map((link) => displayName(personById.get(link.personId)))
    .filter((name) => name !== '?');
  const label = partnerNames.length > 0 ? partnerNames.join(' & ') : '—';

  return (
    <>
      <EntityViewCard
        media={<Users size={20} aria-hidden="true" />}
        title={label}
        subtitle={nls.t('features.sidebar.children', draft.childLinks.length)}
      />
      {notice}

      <SectionCard title={nls.t('features.tree.families.details')}>
        <Checkbox
          label={nls.t('features.tree.family.preferred')}
          checked={draft.preferred}
          onChange={(event) => set({ preferred: event.target.checked })}
        />
        <Checkbox
          label={nls.t('features.tree.family.sameSex')}
          checked={draft.sameSex}
          onChange={(event) => set({ sameSex: event.target.checked })}
        />
        <FieldGrid columns={2}>
          <Field label={nls.t('features.tree.family.unionKind')}>
            <Input value={draft.unionKind} onChange={(event) => set({ unionKind: event.target.value })} />
          </Field>
          <Field label={nls.t('features.tree.family.unionStatus')}>
            <Input value={draft.unionStatus} onChange={(event) => set({ unionStatus: event.target.value })} />
          </Field>
          <Field label={nls.t('features.tree.family.marriageBeginStatus')}>
            <Input
              value={draft.marriageBeginStatus}
              onChange={(event) => set({ marriageBeginStatus: event.target.value })}
            />
          </Field>
          <Field label={nls.t('features.tree.family.marriageEndStatus')}>
            <Input
              value={draft.marriageEndStatus}
              onChange={(event) => set({ marriageEndStatus: event.target.value })}
            />
          </Field>
        </FieldGrid>
        <h4>{nls.t('features.tree.family.witnesses')}</h4>
        {draft.witnesses.map((witness, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- witnesses are plain text rows
          <div className="family-link-head" key={index}>
            <Input
              value={witness}
              aria-label={nls.t('features.tree.family.witnesses')}
              onChange={(event) =>
                set({ witnesses: draft.witnesses.map((value, i) => (i === index ? event.target.value : value)) })
              }
            />
            <IconButton
              size="sm"
              label={nls.t('features.tree.family.removeWitness')}
              icon={<X size={13} aria-hidden="true" />}
              onClick={() => {
                set({ witnesses: draft.witnesses.filter((_, i) => i !== index) });
                onRowsChanged?.();
              }}
            />
          </div>
        ))}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            set({ witnesses: [...draft.witnesses, ''] });
            onRowsChanged?.();
          }}
        >
          <Plus size={13} aria-hidden="true" />
          {nls.t('features.tree.family.addWitness')}
        </Button>
      </SectionCard>

      <SectionCard title={nls.t('features.tree.family.marriageStatuses')}>
        {draft.marriageStatuses.map((status, index) => (
          <Subcard key={status.id}>
            <div className="family-link-head">
              <Input
                aria-label={nls.t('features.tree.family.marriageStatus')}
                placeholder={nls.t('features.tree.family.marriageStatus')}
                value={status.status}
                onChange={(event) =>
                  set({
                    marriageStatuses: draft.marriageStatuses.map((entry, i) =>
                      i === index ? { ...entry, status: event.target.value } : entry,
                    ),
                  })
                }
              />
              {renderStatusAttachments !== undefined && (
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.attachments.show')}
                  icon={<Paperclip size={13} aria-hidden="true" />}
                  onClick={() => setExpandedStatusId(expandedStatusId === status.id ? null : status.id)}
                />
              )}
              <IconButton
                size="sm"
                label={nls.t('features.tree.family.removeMarriageStatus')}
                icon={<Trash2 size={13} aria-hidden="true" />}
                onClick={() => {
                  set({ marriageStatuses: draft.marriageStatuses.filter((_, i) => i !== index) });
                  onRowsChanged?.();
                }}
              />
            </div>
            {expandedStatusId === status.id && renderStatusAttachments?.(status.id)}
            <DateEditor
              label={nls.t('features.tree.family.marriageStatusDate')}
              value={status.date}
              onChange={(date) =>
                set({
                  marriageStatuses: draft.marriageStatuses.map((entry, i) =>
                    i === index ? { ...entry, date } : entry,
                  ),
                })
              }
            />
            {status.status.trim() !== '' && (
              <PlaceSection
                label={nls.t('features.tree.field.place')}
                placeId={status.placeId === '' ? undefined : status.placeId}
                places={places}
                placesLoaded={placesLoaded}
                placesError={placesError}
                onRetryPlaces={() => void refreshPlaces()}
                api={{ addPlace: api.addPlace }}
                onSelect={(placeId) => {
                  if (patchStatusPlace(status.id, placeId)) {
                    onRowsChanged?.();
                  }
                }}
                onCreated={(place) =>
                  setPlaces((current) =>
                    current.some((entry) => entry.id === place.id) ? current : [...current, place],
                  )
                }
                onOpenPlace={onOpenPlace}
              />
            )}
          </Subcard>
        ))}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            set({ marriageStatuses: [...draft.marriageStatuses, emptyMarriageStatusDraft()] });
            onRowsChanged?.();
          }}
        >
          <Plus size={13} aria-hidden="true" />
          {nls.t('features.tree.family.addMarriageStatus')}
        </Button>
      </SectionCard>

      <SectionCard title={nls.t('features.tree.families.partners')}>
        {draft.partnerLinks.length === 0 && <EmptyText>{nls.t('features.tree.families.empty')}</EmptyText>}
        {draft.partnerLinks.map((link, index) => (
          <Subcard key={link.id}>
            <div className="family-link-head">
              <span className="family-link-name">{displayName(personById.get(link.personId))}</span>
              <Checkbox
                label={nls.t('features.tree.family.preferred')}
                checked={link.preferred}
                onChange={(event) => patchPartner(index, { preferred: event.target.checked })}
              />
              <ReorderButtons
                upLabel={nls.t('features.tree.reorder.up')}
                downLabel={nls.t('features.tree.reorder.down')}
                canMoveUp={index > 0}
                canMoveDown={index < draft.partnerLinks.length - 1}
                onMoveUp={() => set({ partnerLinks: moveItem(draft.partnerLinks, index, index - 1) })}
                onMoveDown={() => set({ partnerLinks: moveItem(draft.partnerLinks, index, index + 1) })}
              />
              {renderLinkAttachments !== undefined && savedLinkIds?.has(link.id) === true && (
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.attachments.show')}
                  icon={<Paperclip size={13} aria-hidden="true" />}
                  onClick={() => setExpandedLinkId(expandedLinkId === link.id ? null : link.id)}
                />
              )}
              <IconButton
                size="sm"
                label={nls.t('features.tree.family.removeMember')}
                icon={<Unlink size={13} aria-hidden="true" />}
                onClick={() => removePartner(index)}
              />
            </div>
            <DateEditor
              label={nls.t('features.tree.family.partnerDate')}
              value={link.date}
              onChange={(date) => patchPartner(index, { date })}
            />
            <FieldGrid columns={2}>
              <Field label={nls.t('features.tree.family.partnerPhrase')}>
                <Input value={link.phrase} onChange={(event) => patchPartner(index, { phrase: event.target.value })} />
              </Field>
              <Field label={nls.t('features.tree.family.partnerName')}>
                <Input value={link.name} onChange={(event) => patchPartner(index, { name: event.target.value })} />
              </Field>
              <Field label={nls.t('features.tree.family.civilStatus')}>
                <Input
                  value={link.civilStatus}
                  onChange={(event) => patchPartner(index, { civilStatus: event.target.value })}
                />
              </Field>
              <Field label={nls.t('features.tree.family.marriageNumber')}>
                <Input
                  value={link.marriageNumber}
                  onChange={(event) => patchPartner(index, { marriageNumber: event.target.value })}
                />
              </Field>
            </FieldGrid>
            {expandedLinkId === link.id && renderLinkAttachments?.('partner', link.id)}
          </Subcard>
        ))}
        <InlineForm>
          <Select
            value={newPartnerId}
            disabled={draft.partnerLinks.length >= 2}
            onChange={(event) => setNewPartnerId(event.target.value)}
          >
            <option value="">{nls.t('features.tree.family.addMember.none')}</option>
            {candidates.map((person) => (
              <option key={person.id} value={person.id}>
                {displayName(person)}
              </option>
            ))}
          </Select>
          <Button
            variant="secondary"
            disabled={newPartnerId === '' || draft.partnerLinks.length >= 2}
            onClick={addPartner}
          >
            <Plus size={13} aria-hidden="true" />
            {nls.t('features.tree.families.addPartner')}
          </Button>
        </InlineForm>
      </SectionCard>

      <SectionCard title={nls.t('features.tree.families.children')}>
        {draft.childLinks.length === 0 && <EmptyText>{nls.t('features.tree.families.empty')}</EmptyText>}
        {draft.childLinks.map((link, index) => (
          <Subcard key={link.id}>
            <div className="family-link-head">
              <span className="family-link-name">{displayName(personById.get(link.childId))}</span>
              <ReorderButtons
                upLabel={nls.t('features.tree.reorder.up')}
                downLabel={nls.t('features.tree.reorder.down')}
                canMoveUp={index > 0}
                canMoveDown={index < draft.childLinks.length - 1}
                onMoveUp={() => set({ childLinks: moveItem(draft.childLinks, index, index - 1) })}
                onMoveDown={() => set({ childLinks: moveItem(draft.childLinks, index, index + 1) })}
              />
              {renderLinkAttachments !== undefined && savedLinkIds?.has(link.id) === true && (
                <IconButton
                  size="sm"
                  label={nls.t('features.tree.attachments.show')}
                  icon={<Paperclip size={13} aria-hidden="true" />}
                  onClick={() => setExpandedLinkId(expandedLinkId === link.id ? null : link.id)}
                />
              )}
              <IconButton
                size="sm"
                label={nls.t('features.tree.family.removeMember')}
                icon={<Unlink size={13} aria-hidden="true" />}
                onClick={() => removeChild(index)}
              />
            </div>
            <FieldGrid columns={2}>
              <Field label={nls.t('features.tree.family.pedigree')}>
                <Select value={link.pedigree} onChange={(event) => patchChild(index, { pedigree: event.target.value })}>
                  <option value="">{nls.t('features.tree.family.pedigree.none')}</option>
                  {PEDIGREE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {nls.t(`features.tree.family.pedigree.${type}`)}
                    </option>
                  ))}
                  {!(PEDIGREE_TYPES as readonly string[]).includes(link.pedigree) && link.pedigree !== '' && (
                    <option value={link.pedigree}>{link.pedigree}</option>
                  )}
                </Select>
              </Field>
              <Field label={nls.t('features.tree.family.status')}>
                <Select value={link.status} onChange={(event) => patchChild(index, { status: event.target.value })}>
                  <option value="">{nls.t('features.tree.family.status.none')}</option>
                  {CHILD_STATUS_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {nls.t(`features.tree.family.status.${type}`)}
                    </option>
                  ))}
                  {!(CHILD_STATUS_TYPES as readonly string[]).includes(link.status) && link.status !== '' && (
                    <option value={link.status}>{link.status}</option>
                  )}
                </Select>
              </Field>
              <Field label={nls.t('features.tree.family.statusPhrase')}>
                <Input
                  value={link.statusPhrase}
                  onChange={(event) => patchChild(index, { statusPhrase: event.target.value })}
                />
              </Field>
              <Field label={nls.t('features.tree.family.fatherRelation')}>
                <Input
                  value={link.fatherRelation}
                  onChange={(event) => patchChild(index, { fatherRelation: event.target.value })}
                />
              </Field>
              <Field label={nls.t('features.tree.family.motherRelation')}>
                <Input
                  value={link.motherRelation}
                  onChange={(event) => patchChild(index, { motherRelation: event.target.value })}
                />
              </Field>
              <Field label={nls.t('features.tree.family.pedigreePhrase')}>
                <Input
                  value={link.pedigreePhrase}
                  onChange={(event) => patchChild(index, { pedigreePhrase: event.target.value })}
                />
              </Field>
              <Field label={nls.t('features.tree.family.multiplicity')}>
                <Input
                  value={link.multiplicity}
                  onChange={(event) => patchChild(index, { multiplicity: event.target.value })}
                />
              </Field>
            </FieldGrid>
            <Checkbox
              label={nls.t('features.tree.family.childPreferred')}
              checked={link.preferred}
              onChange={(event) => patchChild(index, { preferred: event.target.checked })}
            />
            {expandedLinkId === link.id && renderLinkAttachments?.('child', link.id)}
          </Subcard>
        ))}
        <InlineForm>
          <Select value={newChildId} onChange={(event) => setNewChildId(event.target.value)}>
            <option value="">{nls.t('features.tree.family.addMember.none')}</option>
            {candidates.map((person) => (
              <option key={person.id} value={person.id}>
                {displayName(person)}
              </option>
            ))}
          </Select>
          <Button variant="secondary" disabled={newChildId === ''} onClick={addChild}>
            <Plus size={13} aria-hidden="true" />
            {nls.t('features.tree.families.addChild')}
          </Button>
        </InlineForm>
      </SectionCard>

      <FactsSection
        owner={{ familyId: draft.id }}
        events={facts}
        persons={persons}
        families={families}
        places={places}
        placeApi={{ addPlace: api.addPlace, updateFactWithPlace: api.updateFactWithPlace }}
        placesLoaded={placesLoaded}
        placesError={placesError}
        onRetryPlaces={() => void refreshPlaces()}
        addresses={addresses}
        refresh={refreshFacts}
        onAddFact={api.addFact}
        onUpdateFact={api.updateFact}
        onDeleteFact={api.deleteFact}
        onPlaceCreated={(place) =>
          setPlaces((current) => (current.some((entry) => entry.id === place.id) ? current : [...current, place]))
        }
        onOpenPlace={onOpenPlace}
        onAddAddress={async (address) => {
          const created = await api.addAddress(address);
          setAddresses(await api.getAddresses());
          return created;
        }}
        onUpdateAddress={async (before, after) => {
          const updated = await api.updateAddress(before, after);
          setAddresses(await api.getAddresses());
          return updated;
        }}
        onDeleteAddress={api.deleteAddress}
        renderAddressAttachments={(addressId) => (
          <AttachmentsPanel
            targetType="address"
            targetId={addressId}
            api={api}
            sources={sources}
            onOpenSource={onOpenSource}
          />
        )}
        renderAttachments={(fact) => (
          <AttachmentsPanel
            targetType="fact"
            targetId={fact.id}
            api={api}
            sources={sources}
            onOpenSource={onOpenSource}
            sections={['notes', 'sources', 'media', 'contacts', 'tasks']}
            renderCitationAttachments={(citation) => (
              <CitationAttachments citation={citation} api={api} sources={sources} onOpenSource={onOpenSource} />
            )}
          />
        )}
      />
    </>
  );
}
