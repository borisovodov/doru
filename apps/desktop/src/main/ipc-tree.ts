import { ipcMain } from 'electron';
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
 * The tree IPC surface: thin handlers that forward the renderer's calls to
 * the project's `TreeService`. No domain logic lives here.
 */
export function registerTreeIpc(): void {
  ipcMain.handle(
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

  ipcMain.handle('tree:all', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return {
      persons: runtime.service.listAllPersons(),
      families: runtime.service.listFamilies(),
    };
  });

  ipcMain.handle('tree:stats', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.stats();
  });

  ipcMain.handle('tree:undo', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.undo();
  });

  ipcMain.handle('tree:redo', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.redo();
  });

  ipcMain.handle(
    'tree:addPerson',
    async (_event, options: { projectPath: string; person: NewRecord<PersonRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addPerson(options.person);
    },
  );

  ipcMain.handle(
    'tree:updatePerson',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<PersonRecord>; after: NewRecord<PersonRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updatePerson(options.before, options.after);
    },
  );

  ipcMain.handle(
    'tree:deletePerson',
    async (_event, options: { projectPath: string; person: NewRecord<PersonRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deletePerson(options.person);
    },
  );

  ipcMain.handle(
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

  ipcMain.handle(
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

  ipcMain.handle(
    'tree:notes',
    async (_event, options: { projectPath: string; targetType?: string; targetId?: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      if (options.targetType !== undefined && options.targetId !== undefined) {
        return runtime.service.listNotesFor(options.targetType, options.targetId);
      }
      return runtime.service.listNotes();
    },
  );

  ipcMain.handle('tree:personCounts', async (_event, options: { projectPath: string; personIds: string[] }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.personCounts(options.personIds);
  });

  ipcMain.handle('tree:addNote', async (_event, options: { projectPath: string; note: NewRecord<NoteRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addNote(options.note);
  });

  ipcMain.handle(
    'tree:updateNote',
    async (_event, options: { projectPath: string; before: NewRecord<NoteRecord>; after: NewRecord<NoteRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateNote(options.before, options.after);
    },
  );

  ipcMain.handle('tree:deleteNote', async (_event, options: { projectPath: string; note: NewRecord<NoteRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deleteNote(options.note);
  });

  ipcMain.handle('tree:families', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listFamilies();
  });

  ipcMain.handle(
    'tree:addFamily',
    async (_event, options: { projectPath: string; family: NewRecord<FamilyRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addFamily(options.family);
    },
  );

  ipcMain.handle(
    'tree:updateFamily',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<FamilyRecord>; after: NewRecord<FamilyRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateFamily(options.before, options.after);
    },
  );

  ipcMain.handle(
    'tree:deleteFamily',
    async (_event, options: { projectPath: string; family: NewRecord<FamilyRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteFamily(options.family);
    },
  );

  ipcMain.handle(
    'tree:contacts',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listContactsFor(options.targetType, options.targetId);
    },
  );

  ipcMain.handle(
    'tree:addContact',
    async (_event, options: { projectPath: string; contact: NewRecord<ContactRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addContact(options.contact);
    },
  );

  ipcMain.handle(
    'tree:deleteContact',
    async (_event, options: { projectPath: string; contact: NewRecord<ContactRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteContact(options.contact);
    },
  );

  ipcMain.handle(
    'tree:updateContact',
    async (_event, options: { projectPath: string; before: ContactRecord; after: NewRecord<ContactRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateContact(options.before, options.after);
    },
  );

  ipcMain.handle('tree:sources', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listSources();
  });

  ipcMain.handle(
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

  ipcMain.handle(
    'tree:updateSource',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<SourceRecord>; after: NewRecord<SourceRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateSource(options.before, options.after);
    },
  );

  ipcMain.handle(
    'tree:deleteSource',
    async (_event, options: { projectPath: string; source: NewRecord<SourceRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteSource(options.source);
    },
  );

  ipcMain.handle(
    'tree:updateCitation',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<CitationRecord>; after: NewRecord<CitationRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateCitation(options.before, options.after);
    },
  );

  ipcMain.handle('tree:repositories', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listRepositories();
  });

  ipcMain.handle('tree:places', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listPlaces();
  });

  ipcMain.handle('tree:addPlace', async (_event, options: { projectPath: string; place: NewRecord<PlaceRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addPlace(options.place);
  });

  ipcMain.handle(
    'tree:updatePlace',
    async (_event, options: { projectPath: string; before: NewRecord<PlaceRecord>; after: NewRecord<PlaceRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updatePlace(options.before, options.after);
    },
  );

  ipcMain.handle(
    'tree:deletePlace',
    async (_event, options: { projectPath: string; place: NewRecord<PlaceRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deletePlace(options.place);
    },
  );

  ipcMain.handle('tree:factsForPlace', async (_event, options: { projectPath: string; placeId: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listFactsForPlace(options.placeId);
  });

  ipcMain.handle(
    'tree:addRepository',
    async (_event, options: { projectPath: string; repository: NewRecord<RepositoryRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addRepository(options.repository);
    },
  );

  ipcMain.handle(
    'tree:updateRepository',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<RepositoryRecord>; after: NewRecord<RepositoryRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateRepository(options.before, options.after);
    },
  );

  ipcMain.handle(
    'tree:deleteRepository',
    async (_event, options: { projectPath: string; repository: NewRecord<RepositoryRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteRepository(options.repository);
    },
  );

  ipcMain.handle('tree:addresses', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listAddresses();
  });

  ipcMain.handle(
    'tree:addAddress',
    async (_event, options: { projectPath: string; address: NewRecord<AddressRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.addAddress(options.address);
    },
  );

  ipcMain.handle(
    'tree:updateAddress',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<AddressRecord>; after: NewRecord<AddressRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateAddress(options.before, options.after);
    },
  );

  ipcMain.handle(
    'tree:deleteAddress',
    async (_event, options: { projectPath: string; address: NewRecord<AddressRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.deleteAddress(options.address);
    },
  );

  ipcMain.handle('tree:address', async (_event, options: { projectPath: string; id: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.getAddress(options.id);
  });

  ipcMain.handle(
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

  ipcMain.handle(
    'tree:attachSourceToTargets',
    async (_event, options: { projectPath: string; sourceId: string; targets: TargetRef[] }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.attachSourceToTargets(options.sourceId, options.targets);
    },
  );

  ipcMain.handle('tree:detachCitation', async (_event, options: { projectPath: string; citationId: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.detachCitation(options.citationId);
  });

  ipcMain.handle(
    'tree:citations',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listCitationRecordsFor(options.targetType, options.targetId);
    },
  );

  ipcMain.handle('tree:allCitations', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listAllCitations();
  });

  ipcMain.handle('tree:allContacts', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listAllContacts();
  });

  ipcMain.handle(
    'tree:facts',
    async (_event, options: { projectPath: string; personId?: string; familyId?: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listFactsFor(options.personId, options.familyId);
    },
  );

  ipcMain.handle('tree:allFacts', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listAllFacts();
  });

  ipcMain.handle('tree:addFact', async (_event, options: { projectPath: string; fact: FactRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addFact(options.fact);
  });

  ipcMain.handle(
    'tree:updateFact',
    async (_event, options: { projectPath: string; before: FactRecord; after: FactRecord }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateFact(options.before, options.after);
    },
  );

  ipcMain.handle(
    'tree:updateFactWithPlace',
    async (
      _event,
      options: { projectPath: string; before: FactRecord; after: FactRecord; place: NewRecord<PlaceRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateFactWithPlace(options.before, options.after, options.place);
    },
  );

  ipcMain.handle(
    'tree:setFactPlace',
    async (_event, options: { projectPath: string; factId: string; placeId?: string; expectedPlaceId?: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.setFactPlace(options.factId, options.placeId, options.expectedPlaceId);
    },
  );

  ipcMain.handle('tree:deleteFact', async (_event, options: { projectPath: string; fact: FactRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deleteFact(options.fact);
  });

  ipcMain.handle(
    'tree:mediaFor',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) =>
      listMediaForTarget(options.projectPath, options.targetType, options.targetId),
  );

  ipcMain.handle('tree:allMedia', async (_event, options: { projectPath: string }) =>
    listAllMedia(options.projectPath),
  );

  ipcMain.handle(
    'tree:addMedia',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) =>
      addMediaToTarget(options.projectPath, options.targetType, options.targetId),
  );

  ipcMain.handle('tree:addStandaloneMedia', async (_event, options: { projectPath: string }) =>
    addStandaloneMedia(options.projectPath),
  );

  ipcMain.handle(
    'tree:addMediaUrl',
    async (_event, options: { projectPath: string; targetType: string; targetId: string; url: string }) =>
      addMediaUrlToTarget(options.projectPath, options.targetType, options.targetId, options.url),
  );

  ipcMain.handle('tree:addStandaloneMediaUrl', async (_event, options: { projectPath: string; url: string }) =>
    addStandaloneMediaUrl(options.projectPath, options.url),
  );

  ipcMain.handle(
    'tree:updateMedia',
    async (_event, options: { projectPath: string; before: NewMediaRecord; after: NewMediaRecord }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateMedia(options.before, options.after);
    },
  );

  ipcMain.handle('tree:deleteMedia', async (_event, options: { projectPath: string; media: NewMediaRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    const current = runtime.service.getMedia(options.media.id) ?? options.media;
    const state = runtime.service.deleteMedia(current);
    await removeMediaFile(options.projectPath, current);
    return state;
  });

  ipcMain.handle('tree:attachMedia', async (_event, options: { projectPath: string; link: NewMediaLinkRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.attachMedia(options.link);
  });

  ipcMain.handle(
    'tree:attachMediaToTargets',
    async (_event, options: { projectPath: string; mediaId: string; targets: TargetRef[] }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.attachMediaToTargets(options.mediaId, options.targets);
    },
  );

  ipcMain.handle('tree:detachMedia', async (_event, options: { projectPath: string; link: NewMediaLinkRecord }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.detachMedia(options.link);
  });

  ipcMain.handle(
    'tree:updateMediaLink',
    async (
      _event,
      options: { projectPath: string; before: NewRecord<MediaLinkRecord>; after: NewRecord<MediaLinkRecord> },
    ) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateMediaLink(options.before, options.after);
    },
  );

  ipcMain.handle('tree:tasks', async (_event, options: { projectPath: string }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.listTasks();
  });

  ipcMain.handle(
    'tree:tasksFor',
    async (_event, options: { projectPath: string; targetType: string; targetId: string }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.listTasksFor(options.targetType, options.targetId);
    },
  );

  ipcMain.handle('tree:addTask', async (_event, options: { projectPath: string; task: NewRecord<TaskRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addTask(options.task);
  });

  ipcMain.handle('tree:addTaskLink', async (_event, options: { projectPath: string; link: TaskTargetLink }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.addTaskLink(options.link);
  });

  ipcMain.handle('tree:deleteTaskLink', async (_event, options: { projectPath: string; link: TaskTargetLink }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deleteTaskLink(options.link);
  });

  ipcMain.handle(
    'tree:updateTask',
    async (_event, options: { projectPath: string; before: NewRecord<TaskRecord>; after: NewRecord<TaskRecord> }) => {
      const { runtime } = await ensureRuntime(options.projectPath);
      return runtime.service.updateTask(options.before, options.after);
    },
  );

  ipcMain.handle('tree:deleteTask', async (_event, options: { projectPath: string; task: NewRecord<TaskRecord> }) => {
    const { runtime } = await ensureRuntime(options.projectPath);
    return runtime.service.deleteTask(options.task);
  });
}
