import { useRef, useState } from 'react';
import { Input, useAutoFocusSelect } from '@doru/ui';
import { SectionCard } from '@doru/ui';
import { Field } from '@doru/ui';
import { Archive } from 'lucide-react';
import type { AddressRecord, RepositoryRecord, SourceRecord, TargetRef } from '@doru/core';
import { AttachmentsPanel, CitationAttachments, useAttachments } from '../attachments';
import { AutoSaveError } from '../autoSaveFeedback';
import { useEntityDelete } from '../entityDelete';
import { MediaSection } from '../media/MediaSection';
import { EntityTab } from '../sidebar';
import type { MediaTargetApi, RegistriesEditorApi } from '../person/types';
import type { MediaWithPath } from '@doru/ui/domain';
import {
  AddressSection,
  ContactsSection,
  NotesSection,
  SourcesSection,
  TargetPicker,
  TasksSection,
  addressDraftEmpty,
  addressDraftMatches,
  addressLabel,
} from '@doru/ui/domain';
import { nls } from '../nls';
import { Button, DangerZone, InlineError, useAutoSaveOnBlur } from '@doru/ui';
import { EntityViewCard } from '@doru/ui';
import { useRegistryAddress } from './useRegistryAddress';

export function RepositoryTab({
  entityId,
  repositories,
  addresses,
  api,
  sources,
  media,
  mediaApi,
  onOpenSource,
  onOpenMedia,
  onClose,
  onCreated,
}: {
  entityId: string;
  repositories: RepositoryRecord[];
  addresses: AddressRecord[];
  api: RegistriesEditorApi;
  sources: SourceRecord[];
  media: MediaWithPath[];
  mediaApi: MediaTargetApi;
  onOpenSource: (sourceId: string) => void;
  onOpenMedia: (mediaId: string) => void;
  onClose: () => void;
  onCreated: (realId: string) => void;
}) {
  const repositoryId = entityId;
  const isNew = repositoryId.startsWith('new:');
  const record = repositories.find((repository) => repository.id === repositoryId);
  if (!isNew && !record) {
    return <p className="person-missing">{nls.t('features.tree.repository.notFound')}</p>;
  }
  return (
    <RepositoryTabBody
      record={record}
      addresses={addresses}
      isNew={isNew}
      api={api}
      sources={sources}
      media={media}
      mediaApi={mediaApi}
      onOpenSource={onOpenSource}
      onOpenMedia={onOpenMedia}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
}

function RepositoryTabBody({
  record,
  addresses,
  isNew,
  api,
  sources,
  media,
  mediaApi,
  onOpenSource,
  onOpenMedia,
  onClose,
  onCreated,
}: {
  record: RepositoryRecord | undefined;
  addresses: AddressRecord[];
  isNew: boolean;
  api: RegistriesEditorApi;
  sources: SourceRecord[];
  media: MediaWithPath[];
  mediaApi: MediaTargetApi;
  onOpenSource: (sourceId: string) => void;
  onOpenMedia: (mediaId: string) => void;
  onClose: () => void;
  onCreated: (realId: string) => void;
}) {
  const base: RepositoryRecord = record ?? { id: crypto.randomUUID(), name: '' };
  const nameRef = useAutoFocusSelect<HTMLInputElement>(isNew);
  const [lastSaved, setLastSaved] = useState<RepositoryRecord | undefined>(record);
  const [name, setName] = useState(isNew ? nls.t('features.tree.repository.newRepository') : base.name);
  const {
    address,
    setAddress,
    addressBefore,
    pendingAddressId,
    addressLoadFailed,
    addressSaveFailed,
    retryLoad,
    saveAddress,
    deleteAddress,
    rollbackAddress,
    clearPendingAddress,
    clearAddressSaveFailure,
  } = useRegistryAddress(
    api,
    base.addressId,
    base.addressId === undefined
      ? undefined
      : JSON.stringify(addresses.find((entry) => entry.id === base.addressId) ?? null),
  );
  const addressText = addressBefore !== undefined ? addressLabel(addressBefore) : '';
  const targetId = (lastSaved ?? record)?.id;
  const {
    notes: repositoryNotes,
    citations: repositoryCitations,
    contacts,
    refresh: refreshAttachments,
  } = useAttachments('repository', targetId, api);

  const [saveError, setSaveError] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [linkPending, setLinkPending] = useState(false);
  const creatingRef = useRef(false);

  const save = async () => {
    const creating = isNew && lastSaved === undefined;
    if (creating) {
      if (creatingRef.current) {
        return;
      }
      creatingRef.current = true;
    }
    setSaveError(false);
    if (name.trim() === '') {
      if (creating) {
        creatingRef.current = false;
      }
      setSaveError(true);
      throw new Error('A repository name is required.');
    }
    try {
      const addressWasLinked = addressBefore !== undefined;
      const next: RepositoryRecord = { id: base.id, name: name.trim() };
      const addressId = await saveAddress();
      next.addressId = addressId;
      if (creating) {
        try {
          await api.addRepository(next);
        } catch (error) {
          if (!addressWasLinked && addressId !== undefined) {
            await rollbackAddress(addressId).catch(() => undefined);
          }
          throw error;
        }
        onCreated(next.id);
      } else {
        await api.updateRepository(lastSaved ?? base, next);
      }
      clearPendingAddress();
      clearAddressSaveFailure();
      setLastSaved(next);
    } catch (error) {
      setSaveError(true);
      throw error;
    } finally {
      if (creating) {
        creatingRef.current = false;
      }
    }
  };

  const persisted = lastSaved ?? record;
  const autoSave = useAutoSaveOnBlur({
    enabled: !isNew,
    isDirty: () => {
      if (persisted === undefined) {
        return false;
      }
      const addressDirty =
        addressBefore !== undefined ? !addressDraftMatches(address, addressBefore) : !addressDraftEmpty(address);
      return name.trim() !== persisted.name || addressDirty || pendingAddressId !== undefined;
    },
    save,
  });

  const remove = async () => {
    const target = lastSaved ?? base;
    if (pendingAddressId !== undefined) {
      await rollbackAddress(pendingAddressId);
    }
    await api.deleteRepository(target);
  };

  const deletion = useEntityDelete(autoSave, remove, onClose);

  const relatedSources = targetId !== undefined ? sources.filter((source) => source.repositoryId === targetId) : [];
  const relatedTargets: TargetRef[] = relatedSources.map((source) => ({
    targetType: 'source',
    targetId: source.id,
  }));

  const updateRelatedSources = (next: TargetRef[]) => {
    if (targetId === undefined || linkPending) {
      return;
    }
    const currentIds = new Set(relatedSources.map((source) => source.id));
    const nextIds = new Set(next.map((target) => target.targetId));
    const added = [...nextIds].filter((sourceId) => !currentIds.has(sourceId));
    const removed = [...currentIds].filter((sourceId) => !nextIds.has(sourceId));
    if (added.length === 0 && removed.length === 0) {
      return;
    }
    setLinkError(false);
    setLinkPending(true);
    void api
      .getSources()
      .then((latest) => {
        // Re-read sources right before the write so a concurrent title/author
        // edit is not reverted by this relation-only change.
        const sourceById = new Map((Array.isArray(latest) ? latest : sources).map((source) => [source.id, source]));
        const writes = [
          ...added.flatMap((sourceId) => {
            const source = sourceById.get(sourceId);
            return source === undefined ? [] : [api.updateSource(source, { ...source, repositoryId: targetId })];
          }),
          ...removed.flatMap((sourceId) => {
            const source = sourceById.get(sourceId);
            return source === undefined || source.repositoryId !== targetId
              ? []
              : [api.updateSource(source, { ...source, repositoryId: undefined })];
          }),
        ];
        return Promise.all(writes);
      })
      .catch(() => setLinkError(true))
      .finally(() => setLinkPending(false));
  };

  return (
    <EntityTab onBlur={autoSave.onBlur}>
      <EntityViewCard
        media={<Archive size={20} aria-hidden="true" />}
        title={name.trim() || (isNew ? nls.t('features.tree.repository.newRepository') : '—')}
        subtitle={addressText !== '' ? addressText : null}
        actions={
          isNew ? (
            <Button
              variant="primary"
              size="sm"
              data-autosave-skip="true"
              disabled={name.trim() === ''}
              onClick={() => void save().catch(() => undefined)}
            >
              {nls.t('features.tree.create')}
            </Button>
          ) : undefined
        }
      />
      <AutoSaveError failed={autoSave.failed} retryDisabled={autoSave.pendingDelete} onRetry={autoSave.retry} />
      {isNew && saveError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
      {deletion.failed ? <InlineError>{nls.t('features.tree.deleteFailed')}</InlineError> : null}

      <SectionCard title={nls.t('features.tree.details')}>
        <Field label={nls.t('features.tree.repository.name')}>
          <Input
            ref={nameRef}
            value={name}
            onChange={(event) => {
              setSaveError(false);
              setName(event.target.value);
            }}
          />
        </Field>
        <AddressSection
          address={address}
          addressId={addressBefore?.id}
          onChange={(next) => {
            setSaveError(false);
            setAddress(next);
          }}
          onDelete={() => void deleteAddress().catch(() => undefined)}
          renderAttachments={(lineId) => (
            <AttachmentsPanel
              targetType="address_line"
              targetId={lineId}
              api={api}
              sources={sources}
              onOpenSource={onOpenSource}
            />
          )}
          addressAttachments={
            addressBefore === undefined ? null : (
              <AttachmentsPanel targetType="address" targetId={addressBefore.id} api={api} sources={sources} />
            )
          }
        />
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
      {targetId !== undefined && (
        <>
          <SourcesSection
            targetType="repository"
            targetId={targetId}
            sources={sources}
            citations={repositoryCitations}
            refresh={refreshAttachments}
            onAddSource={api.addSource}
            onAttachSource={api.attachSource}
            onDetachCitation={api.detachCitation}
            onUpdateCitation={api.updateCitation}
            onOpenSource={onOpenSource}
            renderCitationAttachments={(citation) => (
              <CitationAttachments citation={citation} api={api} sources={sources} onOpenSource={onOpenSource} />
            )}
          />
          <NotesSection
            notes={repositoryNotes}
            onAdd={async (text) => {
              await api.addNote({ id: crypto.randomUUID(), text, targetType: 'repository', targetId });
              await refreshAttachments();
            }}
            onUpdate={async (before, after) => {
              await api.updateNote(before, after);
              await refreshAttachments();
            }}
            onDelete={async (note) => {
              await api.deleteNote(note);
              await refreshAttachments();
            }}
          />
          <ContactsSection
            targetType="repository"
            targetId={targetId}
            contacts={contacts}
            onAdd={async (contact) => {
              await api.addContact(contact);
              await refreshAttachments();
            }}
            onUpdate={async (before, after) => {
              await api.updateContact(before, after);
              await refreshAttachments();
            }}
            onDelete={async (contact) => {
              await api.deleteContact(contact);
              await refreshAttachments();
            }}
          />
          <MediaSection
            targetType="repository"
            targetId={targetId}
            media={media.filter((item) =>
              item.links?.some((link) => link.targetType === 'repository' && link.targetId === targetId),
            )}
            api={mediaApi}
            refresh={async () => undefined}
            onOpenMedia={onOpenMedia}
          />
          <TasksSection targetType="repository" targetId={targetId} api={api} />
          <SectionCard title={nls.t('features.tasks.target')}>
            <TargetPicker
              allowedTypes={['source']}
              value={relatedTargets}
              onChange={updateRelatedSources}
              disabled={linkPending}
              ariaLabel={nls.t('features.tasks.target')}
            />
            {linkError ? <InlineError>{nls.t('features.tree.autosaveFailed')}</InlineError> : null}
          </SectionCard>
        </>
      )}
      {(!isNew || lastSaved !== undefined) && (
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
      )}
    </EntityTab>
  );
}
