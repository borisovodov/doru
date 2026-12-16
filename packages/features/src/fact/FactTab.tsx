import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import type {
  AddressRecord,
  FactRecord,
  FamilyRecord,
  NewRecord,
  PersonRecord,
  PlaceRecord,
  SourceRecord,
} from '@doru/domain';
import { displayName, factTypeLabel, familyLabel, formatDate } from '@doru/ui/domain';
import {
  AddressSection,
  FactFields,
  addressDraftEmpty,
  addressDraftMatches,
  factDraftMatches,
  factDraftToRecord,
  factRecordsEqual,
  factToDraft,
  mergeFactDraft,
  type FactDraft,
} from '@doru/ui/domain';
import { Button, DangerZone, EntityViewCard, InlineError, SectionCard, useAutoSaveOnBlur } from '@doru/ui';
import { AttachmentsPanel, CitationAttachments } from '../attachments';
import { AutoSaveError } from '../autoSaveFeedback';
import { useEntityDelete } from '../entityDelete';
import type { PersonEditorApi } from '../person/types';
import { EntityTab } from '../sidebar';
import { useRegistryAddress } from '../registries/useRegistryAddress';
import { nls } from '../nls';

/**
 * The full fact tab: every fact field plus the universal attachment sections.
 * Fields autosave on blur; attachments save themselves.
 */
export function FactTab({
  entityId,
  facts,
  persons,
  families,
  places,
  addresses,
  sources,
  api,
  onOpenPlace,
  onOpenSource,
  onOpenMedia,
  onClose,
}: {
  entityId: string;
  facts: FactRecord[];
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  places: NewRecord<PlaceRecord>[];
  addresses: NewRecord<AddressRecord>[];
  sources: NewRecord<SourceRecord>[];
  api: PersonEditorApi;
  onOpenPlace?: ((placeId: string) => void) | undefined;
  onOpenSource?: ((sourceId: string) => void) | undefined;
  onOpenMedia?: ((mediaId: string) => void) | undefined;
  onClose: () => void;
}) {
  const fact = facts.find((entry) => entry.id === entityId);
  if (fact === undefined) {
    return <p className="person-missing">{nls.t('features.tree.fact.notFound')}</p>;
  }
  return (
    <FactTabBody
      fact={fact}
      persons={persons}
      families={families}
      places={places}
      addresses={addresses}
      sources={sources}
      api={api}
      onOpenPlace={onOpenPlace}
      onOpenSource={onOpenSource}
      onOpenMedia={onOpenMedia}
      onClose={onClose}
    />
  );
}

function FactTabBody({
  fact,
  persons,
  families,
  places,
  addresses,
  sources,
  api,
  onOpenPlace,
  onOpenSource,
  onOpenMedia,
  onClose,
}: {
  fact: FactRecord;
  persons: NewRecord<PersonRecord>[];
  families: NewRecord<FamilyRecord>[];
  places: NewRecord<PlaceRecord>[];
  addresses: NewRecord<AddressRecord>[];
  sources: NewRecord<SourceRecord>[];
  api: PersonEditorApi;
  onOpenPlace?: ((placeId: string) => void) | undefined;
  onOpenSource?: ((sourceId: string) => void) | undefined;
  onOpenMedia?: ((mediaId: string) => void) | undefined;
  onClose: () => void;
}) {
  const [draft, setDraftState] = useState<FactDraft>(() => factToDraft(fact));
  const draftRef = useRef(draft);
  const savedRef = useRef(fact);
  const previousFactRef = useRef(fact);
  const submittedRef = useRef<{ draft: FactDraft; before: FactRecord; after: FactRecord } | undefined>(undefined);
  const {
    address,
    setAddress,
    addressBefore,
    pendingAddressId,
    addressLoadFailed,
    addressSaveFailed,
    retryLoad,
    saveAddress,
    rollbackAddress,
    clearPendingAddress,
    clearAddressSaveFailure,
  } = useRegistryAddress(
    api,
    fact.addressId,
    fact.addressId === undefined
      ? undefined
      : JSON.stringify(addresses.find((entry) => entry.id === fact.addressId) ?? null),
  );

  const setDraft = useCallback((next: FactDraft | ((current: FactDraft) => FactDraft)) => {
    setDraftState((current) => {
      const value = typeof next === 'function' ? next(current) : next;
      draftRef.current = value;
      return value;
    });
  }, []);

  useEffect(() => {
    const previous = previousFactRef.current;
    if (fact === previous) {
      return;
    }
    previousFactRef.current = fact;
    savedRef.current = fact;
    const submission = submittedRef.current;
    const confirmed = submission !== undefined && factRecordsEqual(fact, submission.after);
    // A confirmed write becomes the new baseline, so a value the user changed
    // back while the request was in flight stays dirty and saves on the next
    // blur. An unconfirmed write keeps protecting its touched fields.
    setDraft((current) => {
      if (submission === undefined && factDraftMatches(current, previous)) {
        return factToDraft(fact);
      }
      return mergeFactDraft(
        current,
        confirmed ? submission.draft : factToDraft(previous),
        factToDraft(fact),
        confirmed ? undefined : submission?.draft,
        confirmed ? undefined : submission !== undefined ? factToDraft(submission.before) : undefined,
      );
    });
    if (confirmed) {
      submittedRef.current = undefined;
    }
  }, [fact, setDraft]);

  const save = async () => {
    const current = draftRef.current;
    const before = savedRef.current;
    const hadAddress = before.addressId !== undefined || addressBefore !== undefined;
    const addressId = await saveAddress();
    if (draftRef.current.addressId !== addressId) {
      setDraft((latest) => ({ ...latest, addressId }));
    }
    const after = factDraftToRecord({ ...current, addressId }, before);
    const submission = { draft: { ...current, addressId }, before, after };
    submittedRef.current = submission;
    try {
      if (current.newPlace !== undefined) {
        await api.updateFactWithPlace(before, after, current.newPlace);
      } else {
        await api.updateFact(before, after);
      }
    } catch (error) {
      if (submittedRef.current === submission) {
        submittedRef.current = undefined;
      }
      if (!hadAddress && addressId !== undefined) {
        await rollbackAddress(addressId).catch(() => undefined);
        setDraft((latest) => (latest.addressId === addressId ? { ...latest, addressId: undefined } : latest));
      }
      throw error;
    }
    savedRef.current = after;
    clearPendingAddress();
    clearAddressSaveFailure();
    if (current.newPlace !== undefined) {
      setDraft((latest) => (latest.newPlace === current.newPlace ? { ...latest, newPlace: undefined } : latest));
    }
  };

  const autoSave = useAutoSaveOnBlur({
    enabled: true,
    isDirty: () => {
      const addressDirty =
        addressBefore !== undefined ? !addressDraftMatches(address, addressBefore) : !addressDraftEmpty(address);
      return !factDraftMatches(draftRef.current, savedRef.current) || addressDirty || pendingAddressId !== undefined;
    },
    save,
  });

  const remove = async () => {
    if (pendingAddressId !== undefined) {
      await rollbackAddress(pendingAddressId);
    }
    await api.deleteFact(savedRef.current);
  };
  const deletion = useEntityDelete(autoSave, remove, onClose);

  const person = fact.personId !== undefined ? persons.find((entry) => entry.id === fact.personId) : undefined;
  const family = fact.familyId !== undefined ? families.find((entry) => entry.id === fact.familyId) : undefined;
  const personById = new Map(persons.map((entry) => [entry.id, entry]));
  const ownerName =
    person !== undefined ? displayName(person) : family !== undefined ? familyLabel(family, personById) : '';
  const subtitle = [ownerName, fact.date !== undefined ? formatDate(fact.date) : '']
    .filter((value) => value !== '')
    .join(' · ');
  const openSource = onOpenSource ?? (() => undefined);

  return (
    <EntityTab label={factTypeLabel(fact.type)} onBlur={autoSave.onBlur}>
      <EntityViewCard
        media={<FileText size={20} aria-hidden="true" />}
        title={factTypeLabel(fact.type)}
        subtitle={subtitle}
      />
      <AutoSaveError failed={autoSave.failed} retryDisabled={autoSave.pendingDelete} onRetry={autoSave.retry} />
      {deletion.failed ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}

      <SectionCard title={nls.t('features.tree.details')}>
        <FactFields
          draft={draft}
          onChange={setDraft}
          persons={persons}
          families={families}
          places={places}
          placeApi={{ addPlace: api.addPlace }}
          placesLoaded
          onOpenPlace={onOpenPlace}
          onSaveSoon={autoSave.saveSoon}
        />
        <AddressSection address={address} onChange={setAddress} />
        {addressLoadFailed ? (
          <InlineError>
            {nls.t('features.tree.address.loadFailed')}{' '}
            <Button variant="link" size="sm" onClick={retryLoad}>
              {nls.t('features.tree.retry')}
            </Button>
          </InlineError>
        ) : null}
        {addressSaveFailed && (
          <p className="side-registries-note" role="alert">
            {nls.t('features.tree.address.saveFailed')}
          </p>
        )}
      </SectionCard>

      <AttachmentsPanel
        targetType="fact"
        targetId={fact.id}
        api={api}
        sources={sources}
        onOpenSource={onOpenSource}
        onOpenMedia={onOpenMedia}
        sections={['notes', 'sources', 'media', 'contacts', 'tasks']}
        renderCitationAttachments={(citation) => (
          <CitationAttachments citation={citation} api={api} sources={sources} onOpenSource={openSource} />
        )}
      />

      <DangerZone>
        <Button
          variant="danger"
          size="sm"
          data-autosave-skip="true"
          disabled={deletion.deleting}
          onClick={deletion.deleteEntity}
        >
          {nls.t('features.tree.fact.delete')}
        </Button>
      </DangerZone>
    </EntityTab>
  );
}
