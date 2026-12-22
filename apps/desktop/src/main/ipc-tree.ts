import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import { GenealogyError } from '@doru/domain';
import { genealogyErrorMessageKey } from '@doru/platform';
import { nls } from './nls';
import type {
  AddressRecord,
  CitationDetails,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  MediaLinkRecord,
  NewMediaLinkRecord,
  NewMediaRecord,
  NewRecord,
  NoteRecord,
  PersonRecord,
  PlaceRecord,
  RelativeIntent,
  RepositoryRecord,
  SourceRecord,
  TargetRef,
  TaskRecord,
  TaskTargetLink,
} from '@doru/domain';
import {
  addMediaToTarget,
  addMediaUrlToTarget,
  addStandaloneMedia,
  addStandaloneMediaUrl,
  listAllMedia,
  listMediaForTarget,
  removeMediaFile,
} from './media';
import { ensureRuntime } from './runtime';

/**
 * Registers one tree IPC handler. Payloads are forwarded to the facade as
 * received; the facade validates them. Facade errors are mapped by code to
 * localized messages before crossing the IPC boundary.
 */
function handleTreeIpc(channel: string, listener: (event: IpcMainInvokeEvent, ...args: never[]) => unknown): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return await listener(event, ...(args as never[]));
    } catch (error) {
      if (error instanceof GenealogyError) {
        throw new Error(nls.t(genealogyErrorMessageKey(error.code)), { cause: error });
      }
      throw error;
    }
  });
}

/**
 * The tree IPC surface: thin handlers that forward the renderer's calls to
 * the project's `GenealogyService`. No domain logic lives here.
 */
export function registerTreeIpc(): void {
  handleTreeIpc(
    'tree:list',
    async (_event, options: { projectPath: string; search?: string; limit?: number; offset?: number }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listPersons({
        search: options.search,
        limit: options.limit ?? 100,
        offset: options.offset ?? 0,
      });
    },
  );

  handleTreeIpc('tree:all', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return {
      persons: runtime.service.listAllPersons(),
      families: runtime.service.listFamilies(),
    };
  });

  handleTreeIpc('tree:stats', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.stats();
  });

  handleTreeIpc('tree:undo', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.undo();
  });

  handleTreeIpc('tree:redo', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.redo();
  });

  handleTreeIpc('tree:addPerson', async (_event, options: { projectPath: string; person: NewRecord<PersonRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addPerson(options.person);
  });

  handleTreeIpc(
    'tree:updatePerson',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<PersonRecord>; after: NewRecord<PersonRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updatePerson(options.before, options.after);
    },
  );

  handleTreeIpc(
    'tree:deletePerson',
    async (_event, options: { projectPath: string; person: NewRecord<PersonRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deletePerson(options.person);
    },
  );

  handleTreeIpc(
    'tree:addRelative',
    async (
      _event,
      options: {
        projectPath: string;
        intent: RelativeIntent;
        person: NewRecord<PersonRecord>;
      },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addRelative(
        options.intent.relation,
        options.intent.anchorPersonId,
        options.person,
        options.intent.target,
      );
    },
  );

  handleTreeIpc(
    'tree:linkRelative',
    async (
      _event,
      options: {
        projectPath: string;
        intent: RelativeIntent;
        relativeId: string;
      },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.linkRelative(
        options.intent.relation,
        options.intent.anchorPersonId,
        options.relativeId,
        options.intent.target,
      ).state;
    },
  );

  handleTreeIpc(
    'tree:notes',
    async (_event, options: { projectPath: string; targetType?: string; targetId?: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      if (options.targetType !== undefined && options.targetId !== undefined) {
        return runtime.service.listNotesFor(options.targetType, options.targetId);
      }
      return runtime.service.listNotes();
    },
  );

  handleTreeIpc('tree:personCounts', async (_event, options: { projectPath: string; personIds: string[] }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.personCounts(options.personIds);
  });

  handleTreeIpc('tree:addNote', async (_event, options: { projectPath: string; note: NewRecord<NoteRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addNote(options.note);
  });

  handleTreeIpc(
    'tree:updateNote',
    async (_event, options: { projectPath: string; before: NewRecord<NoteRecord>; after: NewRecord<NoteRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateNote(options.before, options.after);
    },
  );

  handleTreeIpc('tree:deleteNote', async (_event, options: { projectPath: string; note: NewRecord<NoteRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deleteNote(options.note);
  });

  handleTreeIpc('tree:families', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listFamilies();
  });

  handleTreeIpc('tree:addFamily', async (_event, options: { projectPath: string; family: NewRecord<FamilyRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addFamily(options.family);
  });

  handleTreeIpc(
    'tree:updateFamily',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<FamilyRecord>; after: NewRecord<FamilyRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateFamily(options.before, options.after);
    },
  );

  handleTreeIpc(
    'tree:deleteFamily',
    async (_event, options: { projectPath: string; family: NewRecord<FamilyRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteFamily(options.family);
    },
  );

  handleTreeIpc(
    'tree:contacts',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listContactsFor(options.targetType, options.targetId);
    },
  );

  handleTreeIpc(
    'tree:addContact',
    async (_event, options: { projectPath: string; contact: NewRecord<ContactRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addContact(options.contact);
    },
  );

  handleTreeIpc(
    'tree:deleteContact',
    async (_event, options: { projectPath: string; contact: NewRecord<ContactRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteContact(options.contact);
    },
  );

  handleTreeIpc(
    'tree:updateContact',
    async (_event, options: { projectPath: string; before: ContactRecord; after: NewRecord<ContactRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateContact(options.before, options.after);
    },
  );

  handleTreeIpc('tree:sources', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listSources();
  });

  handleTreeIpc(
    'tree:addSource',
    async (
      _event,
      options: {
        projectPath: string;
        source: NewRecord<SourceRecord>;
        targetType?: string;
        targetId?: string;
        citation?: CitationDetails;
      },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addSource(options.source, options.targetType, options.targetId, options.citation);
    },
  );

  handleTreeIpc(
    'tree:updateSource',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<SourceRecord>; after: NewRecord<SourceRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateSource(options.before, options.after);
    },
  );

  handleTreeIpc(
    'tree:deleteSource',
    async (_event, options: { projectPath: string; source: NewRecord<SourceRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteSource(options.source);
    },
  );

  handleTreeIpc(
    'tree:updateCitation',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<CitationRecord>; after: NewRecord<CitationRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateCitation(options.before, options.after);
    },
  );

  handleTreeIpc('tree:repositories', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listRepositories();
  });

  handleTreeIpc('tree:places', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listPlaces();
  });

  handleTreeIpc('tree:addPlace', async (_event, options: { projectPath: string; place: NewRecord<PlaceRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addPlace(options.place);
  });

  handleTreeIpc(
    'tree:updatePlace',
    async (_event, options: { projectPath: string; before: NewRecord<PlaceRecord>; after: NewRecord<PlaceRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updatePlace(options.before, options.after);
    },
  );

  handleTreeIpc('tree:deletePlace', async (_event, options: { projectPath: string; place: NewRecord<PlaceRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deletePlace(options.place);
  });

  handleTreeIpc('tree:factsForPlace', async (_event, options: { projectPath: string; placeId: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listFactsForPlace(options.placeId);
  });

  handleTreeIpc(
    'tree:addRepository',
    async (_event, options: { projectPath: string; repository: NewRecord<RepositoryRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addRepository(options.repository);
    },
  );

  handleTreeIpc(
    'tree:updateRepository',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<RepositoryRecord>; after: NewRecord<RepositoryRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateRepository(options.before, options.after);
    },
  );

  handleTreeIpc(
    'tree:deleteRepository',
    async (_event, options: { projectPath: string; repository: NewRecord<RepositoryRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteRepository(options.repository);
    },
  );

  handleTreeIpc('tree:addresses', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listAddresses();
  });

  handleTreeIpc(
    'tree:addAddress',
    async (_event, options: { projectPath: string; address: NewRecord<AddressRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addAddress(options.address);
    },
  );

  handleTreeIpc(
    'tree:updateAddress',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<AddressRecord>; after: NewRecord<AddressRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateAddress(options.before, options.after);
    },
  );

  handleTreeIpc(
    'tree:deleteAddress',
    async (_event, options: { projectPath: string; address: NewRecord<AddressRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteAddress(options.address);
    },
  );

  handleTreeIpc('tree:address', async (_event, options: { projectPath: string; id: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.getAddress(options.id);
  });

  handleTreeIpc(
    'tree:attachSource',
    async (
      _event,
      options: {
        projectPath: string;
        sourceId: string;
        targetType: string;
        targetId: string;
        citation?: CitationDetails;
      },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.attachSource(options.sourceId, options.targetType, options.targetId, options.citation);
    },
  );

  handleTreeIpc(
    'tree:attachSourceToTargets',
    async (_event, options: { projectPath: string; sourceId: string; targets: TargetRef[] }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.attachSourceToTargets(options.sourceId, options.targets);
    },
  );

  handleTreeIpc('tree:detachCitation', async (_event, options: { projectPath: string; citationId: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.detachCitation(options.citationId);
  });

  handleTreeIpc(
    'tree:citations',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listCitationRecordsFor(options.targetType, options.targetId);
    },
  );

  handleTreeIpc('tree:allCitations', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listAllCitations();
  });

  handleTreeIpc('tree:allContacts', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listAllContacts();
  });

  handleTreeIpc(
    'tree:facts',
    async (_event, options: { projectPath: string; personId?: string; familyId?: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listFactsFor(options.personId, options.familyId);
    },
  );

  handleTreeIpc('tree:allFacts', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listAllFacts();
  });

  handleTreeIpc('tree:addFact', async (_event, options: { projectPath: string; fact: FactRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addFact(options.fact);
  });

  handleTreeIpc(
    'tree:updateFact',
    async (_event, options: { projectPath: string; before: FactRecord; after: FactRecord }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateFact(options.before, options.after);
    },
  );

  handleTreeIpc(
    'tree:updateFactWithPlace',
    async (
      _event,
      options: { projectPath: string; before: FactRecord; after: FactRecord; place: NewRecord<PlaceRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateFactWithPlace(options.before, options.after, options.place);
    },
  );

  handleTreeIpc(
    'tree:setFactPlace',
    async (_event, options: { projectPath: string; factId: string; placeId?: string; expectedPlaceId?: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.setFactPlace(options.factId, options.placeId, options.expectedPlaceId);
    },
  );

  handleTreeIpc('tree:deleteFact', async (_event, options: { projectPath: string; fact: FactRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deleteFact(options.fact);
  });

  handleTreeIpc(
    'tree:mediaFor',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) =>
      listMediaForTarget(options.projectPath, options.targetType, options.targetId),
  );

  handleTreeIpc('tree:allMedia', async (_event, options: { projectPath: string }) => listAllMedia(options.projectPath));

  handleTreeIpc(
    'tree:addMedia',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) =>
      addMediaToTarget(options.projectPath, options.targetType, options.targetId),
  );

  handleTreeIpc('tree:addStandaloneMedia', async (_event, options: { projectPath: string }) =>
    addStandaloneMedia(options.projectPath),
  );

  handleTreeIpc(
    'tree:addMediaUrl',
    async (_event, options: { projectPath: string; targetType: string; targetId: string; url: string }) =>
      addMediaUrlToTarget(options.projectPath, options.targetType, options.targetId, options.url),
  );

  handleTreeIpc('tree:addStandaloneMediaUrl', async (_event, options: { projectPath: string; url: string }) =>
    addStandaloneMediaUrl(options.projectPath, options.url),
  );

  handleTreeIpc(
    'tree:updateMedia',
    async (_event, options: { projectPath: string; before: NewMediaRecord; after: NewMediaRecord }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateMedia(options.before, options.after);
    },
  );

  handleTreeIpc('tree:deleteMedia', async (_event, options: { projectPath: string; media: NewMediaRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    const current = runtime.service.getMedia(options.media.id) ?? options.media;
    const state = runtime.service.deleteMedia(current);
    await removeMediaFile(options.projectPath, current);
    return state;
  });

  handleTreeIpc('tree:attachMedia', async (_event, options: { projectPath: string; link: NewMediaLinkRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.attachMedia(options.link);
  });

  handleTreeIpc(
    'tree:attachMediaToTargets',
    async (_event, options: { projectPath: string; mediaId: string; targets: TargetRef[] }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.attachMediaToTargets(options.mediaId, options.targets);
    },
  );

  handleTreeIpc('tree:detachMedia', async (_event, options: { projectPath: string; link: NewMediaLinkRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.detachMedia(options.link);
  });

  handleTreeIpc(
    'tree:updateMediaLink',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<MediaLinkRecord>; after: NewRecord<MediaLinkRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateMediaLink(options.before, options.after);
    },
  );

  handleTreeIpc('tree:tasks', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listTasks();
  });

  handleTreeIpc(
    'tree:tasksFor',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listTasksFor(options.targetType, options.targetId);
    },
  );

  handleTreeIpc('tree:addTask', async (_event, options: { projectPath: string; task: NewRecord<TaskRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addTask(options.task);
  });

  handleTreeIpc('tree:addTaskLink', async (_event, options: { projectPath: string; link: TaskTargetLink }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addTaskLink(options.link);
  });

  handleTreeIpc('tree:deleteTaskLink', async (_event, options: { projectPath: string; link: TaskTargetLink }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deleteTaskLink(options.link);
  });

  handleTreeIpc(
    'tree:updateTask',
    async (_event, options: { projectPath: string; before: NewRecord<TaskRecord>; after: NewRecord<TaskRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateTask(options.before, options.after);
    },
  );

  handleTreeIpc('tree:deleteTask', async (_event, options: { projectPath: string; task: NewRecord<TaskRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deleteTask(options.task);
  });
}
