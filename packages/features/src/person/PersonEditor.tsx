import { useEffect, useState, type FocusEventHandler, type ReactNode } from 'react';
import { BookOpenText, Focus, Image as ImageIcon, StickyNote } from 'lucide-react';
import { Avatar } from '@doru/ui';
import { Badge, Button, EditorPage, EntityViewCard, Field, IconButton, SectionCard, Select } from '@doru/ui';
import { PERSON_FAMILIES_VISIBLE } from '@doru/platform';
import { deathStatusOf, isEventFactType, isVisibleMedia } from '@doru/domain';
import type {
  NewRecord,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  NoteRecord,
  PersonRecord,
  PlaceRecord,
  Sex,
  SourceRecord,
} from '@doru/domain';
import { nls } from '../nls';
import '../sidebar/sidebar.css';
import { ContactsSection } from '@doru/ui/domain';
import { EventsSection, FactsSection } from '@doru/ui/domain';
import { FamilySection } from '@doru/ui/domain';
import { entityMissingLabel, entityUnnamedLabel, lifeSpan } from '@doru/ui/domain';
import { NotesSection } from '@doru/ui/domain';
import { CitationAttachments } from '../attachments/TargetAttachments';
import { MediaSection } from '../media/MediaSection';
import { NamesSection } from '@doru/ui/domain';
import { SourcesSection } from '@doru/ui/domain';
import { TasksSection } from '@doru/ui/domain';
import {
  defaultNameDraft,
  draftInitials,
  nameDraftDisplay,
  type FactAttachmentCounts,
  type PersonDraft,
} from '@doru/ui/domain';
import type { MediaTargetApi, MediaWithPath, PersonEditorApi } from './types';

export interface PersonEditorProps {
  draft: PersonDraft;
  persons: NewRecord<PersonRecord>[];
  places: NewRecord<PlaceRecord>[];
  factCounts: ReadonlyMap<string, FactAttachmentCounts>;
  onChange: (draft: PersonDraft) => void;
  onSave: () => void;
  onCancel?: (() => void) | undefined;
  api: PersonEditorApi;
  mediaApi: MediaTargetApi;
  onOpenMedia?: ((mediaId: string) => void) | undefined;
  onOpenFact?: ((factId: string) => void) | undefined;
  /** The person's main photo URL, when the media links provide one. */
  photo?: string | undefined;
  /** Whether this person is already the tree focus; hides the focus action. */
  isFocus?: boolean | undefined;
  /** Sets the tree focus on this person; omitted for unsaved persons. */
  onFocusPerson?: (() => void) | undefined;
  /** Inline notice rendered under the header (autosave failure). */
  notice?: ReactNode;
  /** Requests a save after a focused name-remove button disappears. */
  onNameRemoved?: (() => void) | undefined;
  /** Rendered after every section, for page-level actions such as Delete. */
  footer?: ReactNode;
  /** Autosave trigger from the tab; fires when a field loses focus. */
  onBlur?: FocusEventHandler<HTMLElement> | undefined;
}

/**
 * The person tab: a person card (avatar, name, life span, badges) above the
 * identity form and the family/events/facts/sources/media/notes sections.
 */
export function PersonEditor({
  draft,
  persons,
  places,
  factCounts,
  onChange,
  onSave,
  onCancel,
  api,
  mediaApi,
  onOpenMedia,
  onOpenFact,
  photo,
  isFocus = false,
  onFocusPerson,
  notice,
  onNameRemoved,
  footer,
  onBlur,
}: PersonEditorProps) {
  const [notes, setNotes] = useState<NewRecord<NoteRecord>[]>([]);
  const [families, setFamilies] = useState<NewRecord<FamilyRecord>[]>([]);
  const [sources, setSources] = useState<NewRecord<SourceRecord>[]>([]);
  const [citations, setCitations] = useState<NewRecord<CitationRecord>[]>([]);
  const [facts, setFacts] = useState<FactRecord[]>([]);
  /** The person id that the loaded `facts` belong to. */
  const [factsFor, setFactsFor] = useState<string | undefined>(undefined);
  const [media, setMedia] = useState<MediaWithPath[]>([]);
  const [contacts, setContacts] = useState<NewRecord<ContactRecord>[]>([]);

  const refreshFamilies = async () => {
    setFamilies(await api.getFamilies());
  };

  /** Reloads the universal contact list of the person. */
  const refreshContacts = async () => {
    setContacts(await api.getContacts('person', draft.id));
  };

  const refreshNotes = async () => {
    setNotes(await api.getNotes('person', draft.id));
  };

  const refreshCitations = async () => {
    setCitations(await api.getCitations('person', draft.id));
    setSources(await api.getSources());
  };

  const refreshFacts = async () => {
    const loaded = await api.getFacts(draft.id);
    setFacts(loaded);
    setFactsFor(draft.id);
    return loaded;
  };

  const refreshMedia = async () => {
    setMedia(await api.getMedia(draft.id));
  };

  useEffect(() => {
    if (draft.isNew) {
      return;
    }
    // Adopt the snapshot's facts immediately so an external fact change does
    // not wait for the reload below; the reload then confirms the list.
    const saved = persons.find((person) => person.id === draft.id);
    if (saved !== undefined) {
      setFacts(saved.facts);
      setFactsFor(draft.id);
    }
    let cancelled = false;
    void api.getNotes('person', draft.id).then((loadedNotes) => {
      if (!cancelled) {
        setNotes(loadedNotes);
      }
    });
    void api.getFamilies().then((loaded) => {
      if (!cancelled) setFamilies(loaded);
    });
    void Promise.all([api.getCitations('person', draft.id), api.getSources()]).then(
      ([loadedCitations, loadedSources]) => {
        if (!cancelled) {
          setCitations(loadedCitations);
          setSources(loadedSources);
        }
      },
    );
    void api.getFacts(draft.id).then((loaded) => {
      if (!cancelled) {
        setFacts(loaded);
        setFactsFor(draft.id);
      }
    });
    void api.getMedia(draft.id).then((loaded) => {
      if (!cancelled) setMedia(loaded);
    });
    void api.getContacts('person', draft.id).then((loadedContacts) => {
      if (!cancelled) {
        setContacts(loadedContacts);
      }
    });
    return () => {
      cancelled = true;
    };
    // oxlint-disable-next-line react/exhaustive-deps
  }, [draft.id, draft.isNew, persons]);

  const set = (patch: Partial<PersonDraft>) => onChange({ ...draft, ...patch });

  const savedPerson = persons.find((person) => person.id === draft.id);
  const name = nameDraftDisplay(defaultNameDraft(draft));
  const displayTitle =
    name !== ''
      ? name
      : draft.isNew
        ? nls.t('features.tree.person.newPerson')
        : savedPerson === undefined
          ? entityMissingLabel('person')
          : entityUnnamedLabel('person');
  // The editor's own fact list is fresher than the tree snapshot right after
  // a fact edit, and it stays usable when the snapshot reload fails.
  const headerPerson =
    savedPerson !== undefined
      ? { ...savedPerson, facts: factsFor === draft.id ? facts : savedPerson.facts }
      : undefined;
  const span = headerPerson !== undefined ? lifeSpan(headerPerson) : '';
  const deceased = headerPerson !== undefined && deathStatusOf(headerPerson) === 'dead';
  const badges = draft.isNew
    ? []
    : [
        { icon: StickyNote, count: notes.length, title: nls.t('features.tree.notes.title') },
        { icon: BookOpenText, count: citations.length, title: nls.t('features.tree.sources.title') },
        {
          icon: ImageIcon,
          count: media.filter(isVisibleMedia).length,
          title: nls.t('features.tree.media.title'),
        },
      ];
  const events = facts.filter((fact) => isEventFactType(fact.type));
  const attributes = facts.filter((fact) => !isEventFactType(fact.type));
  const factSectionProps = {
    owner: { personId: draft.id },
    refresh: refreshFacts,
    onAddFact: api.addFact,
    onUpdateFact: api.updateFact,
    onDeleteFact: api.deleteFact,
    onOpenFact,
    countsFor: (factId: string) => factCounts.get(factId),
  };

  return (
    <EditorPage label={nls.t('features.personEditor.title')} className="person-editor" onBlur={onBlur}>
      <EntityViewCard
        media={
          <Avatar
            initials={draftInitials(draft)}
            tone={draft.sex === 'M' ? 'male' : draft.sex === 'F' ? 'female' : 'neutral'}
            size="lg"
            shape="circle"
            {...(photo !== undefined ? { src: photo } : {})}
          />
        }
        title={displayTitle}
        subtitle={
          <>
            {deceased && <span className="person-view-cross">†</span>}
            {span}
          </>
        }
        badges={badges.map(({ icon: Icon, count, title }) =>
          count > 0 ? (
            <Badge key={title} icon={<Icon size={12} aria-hidden="true" />} title={`${title}: ${count}`}>
              {count}
            </Badge>
          ) : null,
        )}
        actions={
          draft.isNew ? (
            <>
              <Button variant="primary" size="sm" data-autosave-skip="true" onClick={onSave}>
                {nls.t('features.tree.create')}
              </Button>
              {onCancel && (
                <Button variant="secondary" size="sm" data-autosave-skip="true" onClick={onCancel}>
                  {nls.t('features.tree.back')}
                </Button>
              )}
            </>
          ) : !isFocus && onFocusPerson !== undefined ? (
            <IconButton
              size="sm"
              label={nls.t('tree.canvas.focusPerson')}
              icon={<Focus size={14} aria-hidden="true" />}
              onClick={onFocusPerson}
            />
          ) : undefined
        }
      />
      {notice}

      <SectionCard title={nls.t('features.tree.details')}>
        <NamesSection
          names={draft.names}
          autoFocusName={draft.isNew}
          onNameRemoved={onNameRemoved}
          onChange={(names) => set({ names, namesTouched: true })}
        />
        <Field label={nls.t('features.tree.field.sex')}>
          <Select value={draft.sex} onChange={(event) => set({ sex: event.target.value as Sex, sexTouched: true })}>
            <option value="F">{nls.t('features.tree.sex.F')}</option>
            <option value="M">{nls.t('features.tree.sex.M')}</option>
            <option value="U">{nls.t('features.tree.sex.U')}</option>
            <option value="X">{nls.t('features.tree.sex.X')}</option>
          </Select>
        </Field>
      </SectionCard>

      {!draft.isNew && (
        <>
          {PERSON_FAMILIES_VISIBLE && (
            <FamilySection
              personId={draft.id}
              persons={persons}
              families={families}
              places={places}
              refresh={refreshFamilies}
              onAddFamily={api.addFamily}
              onUpdateFamily={api.updateFamily}
              onDeleteFamily={api.deleteFamily}
              getFacts={api.getFacts}
              onAddFact={api.addFact}
              onDeleteFact={api.deleteFact}
            />
          )}
          <EventsSection {...factSectionProps} facts={events} />
          <FactsSection {...factSectionProps} facts={attributes} />
          <SourcesSection
            targetType="person"
            targetId={draft.id}
            sources={sources}
            citations={citations}
            refresh={refreshCitations}
            onAddSource={async (source, _targetType, targetId, citation) => {
              await api.addSource(source, 'person', targetId, citation);
            }}
            onAttachSource={async (sourceId, _targetType, targetId, citation) => {
              await api.attachSource(sourceId, 'person', targetId, citation);
            }}
            onDetachCitation={api.detachCitation}
            onUpdateCitation={api.updateCitation}
            onOpenSource={(sourceId) => api.openSource?.(sourceId)}
            renderCitationAttachments={(citation) => (
              <CitationAttachments
                citation={citation}
                api={api}
                sources={sources}
                onOpenSource={(sourceId) => api.openSource?.(sourceId)}
              />
            )}
          />
          <MediaSection
            targetType="person"
            targetId={draft.id}
            media={media}
            api={mediaApi}
            refresh={refreshMedia}
            onOpenMedia={onOpenMedia}
          />
          <NotesSection
            notes={notes}
            onAdd={async (text) => {
              await api.addNote({
                id: crypto.randomUUID(),
                text,
                targetType: 'person',
                targetId: draft.id,
              });
              await refreshNotes();
            }}
            onUpdate={async (before, after) => {
              await api.updateNote(before, after);
              await refreshNotes();
            }}
            onDelete={async (note) => {
              await api.deleteNote(note);
              await refreshNotes();
            }}
          />
          <ContactsSection
            targetType="person"
            targetId={draft.id}
            contacts={contacts}
            onAdd={async (contact) => {
              await api.addContact(contact);
              await refreshContacts();
            }}
            onUpdate={async (before, after) => {
              await api.updateContact(before, after);
              await refreshContacts();
            }}
            onDelete={async (contact) => {
              await api.deleteContact(contact);
              await refreshContacts();
            }}
          />
          <TasksSection targetType="person" targetId={draft.id} api={api} />
        </>
      )}
      {footer}
    </EditorPage>
  );
}
