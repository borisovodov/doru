import type {
  AddressRecord,
  CitationDetails,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  MediaLinkRecord,
  MediaRecord,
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
  GenealogyStats,
  UndoRedoState,
} from '@doru/domain';
import type { ProjectBinding, ProjectSummary, RecentProject } from '@doru/project';
import type { AgentStep, ChatSendResult, ChatSessionMeta, ChatTranscriptMessage, DoruModelState } from '@doru/ai';
import type { AiProviderInfo, AiSettingsState } from '@doru/features';
import type { MediaWithPath } from '@doru/ui/domain';

declare global {
  interface Window {
    doru: {
      readonly platform: string;
      getCurrentProject(): Promise<ProjectBinding | null>;
      onProjectBound(callback: (info: ProjectBinding) => void): () => void;
      openProjectDialog(): Promise<ProjectSummary | ProjectBinding | null>;
      openProjectPath(path: string): Promise<ProjectSummary | ProjectBinding | null>;
      createProjectDialog(): Promise<ProjectSummary | null>;
      saveProject(projectPath: string): Promise<ProjectBinding | null>;
      recentProjects(): Promise<RecentProject[]>;
      removeRecentProject(path: string): Promise<RecentProject[]>;
      listPersons(projectPath: string, search?: string): Promise<PersonRecord[]>;
      /** Every person and family in the tree (no pagination). */
      all(projectPath: string): Promise<{ persons: PersonRecord[]; families: FamilyRecord[] }>;
      treeStats(projectPath: string): Promise<GenealogyStats>;
      undo(projectPath: string): Promise<UndoRedoState>;
      redo(projectPath: string): Promise<UndoRedoState>;
      addPerson(projectPath: string, person: NewRecord<PersonRecord>): Promise<UndoRedoState>;
      updatePerson(
        projectPath: string,
        before: NewRecord<PersonRecord>,
        after: NewRecord<PersonRecord>,
      ): Promise<UndoRedoState>;
      deletePerson(projectPath: string, person: NewRecord<PersonRecord>): Promise<UndoRedoState>;
      addRelative(projectPath: string, intent: RelativeIntent, person: NewRecord<PersonRecord>): Promise<UndoRedoState>;
      linkRelative(projectPath: string, intent: RelativeIntent, relativeId: string): Promise<UndoRedoState>;
      exportGedcom(projectPath: string, format?: 'ged' | 'gdz'): Promise<{ path: string } | null>;
      sendChat(projectPath: string, sessionId: string, text: string): Promise<ChatSendResult>;
      cancelChat(projectPath: string, sessionId: string): void;
      onChatEvent(
        callback: (
          event: { sessionId: string } & ({ type: 'textDelta'; text: string } | { type: 'step'; step: AgentStep }),
        ) => void,
      ): () => void;
      listChatSessions(projectKey: string): Promise<ChatSessionMeta[]>;
      createChatSession(projectKey: string): Promise<ChatSessionMeta>;
      deleteChatSession(projectKey: string, id: string): Promise<void>;
      getChatTranscript(projectKey: string, id: string): Promise<ChatTranscriptMessage[]>;
      /** Persists every open editor before the window is allowed to close. */
      onFlushAutosaves(callback: () => Promise<boolean>): () => void;
      /** Marks this window as edited after its last successful close flush. */
      invalidateCloseFlush(): void;
      /** Blocks editing while a Save As transfer moves the project store. */
      onProjectTransfer(callback: (active: boolean) => void): () => void;
      /** Reports that the destination project binding has been installed. */
      acknowledgeProjectTransfer(): void;
      /** Fires when the project file changed on disk outside the app (agents, MCP clients). */
      onTreeExternalChange(callback: () => void): () => void;
      getThemeState(): Promise<{
        systemDark: boolean;
        theme: string;
        themes: Array<{ id: string; name: string }>;
      }>;
      setTheme(name: string): Promise<string>;
      openThemesFolder(): Promise<void>;
      getAbout(): Promise<{ version: string; systemLocale: string }>;
      copyText(text: string): Promise<void>;
      openLogs(): Promise<string>;
      log(level: 'debug' | 'info' | 'warn' | 'error', message: string, context?: Record<string, unknown>): void;
      getThemeCss(name: string, mode: 'dark' | 'light'): Promise<string>;
      onThemeSystemChanged(callback: (info: { systemDark: boolean }) => void): () => void;
      onThemeSettingsChanged(
        callback: (state: { systemDark: boolean; theme: string; themes: Array<{ id: string; name: string }> }) => void,
      ): () => void;
      /**
       * Executes a main-process window action from a menu entry (reload,
       * zoom, quit…). The in-window menu on Windows/Linux is the counterpart
       * of the native roles the macOS menu renders.
       */
      menuAction(action: string): Promise<void>;
      /** A native menu item was chosen; `commandId` runs through the CommandService. */
      onMenuCommand(callback: (commandId: string) => void): () => void;
      onAiSettingsChanged(callback: (state: AiSettingsState) => void): () => void;
      /** Opens a link from a chat reply in the system browser (http/https only). */
      openExternal(url: string): Promise<boolean>;
      listNotes(projectPath: string, targetType?: string, targetId?: string): Promise<NoteRecord[]>;
      personCounts(
        projectPath: string,
        personIds: string[],
      ): Promise<Record<string, { notes: number; sources: number; media: number }>>;
      addNote(projectPath: string, note: NewRecord<NoteRecord>): Promise<UndoRedoState>;
      updateNote(
        projectPath: string,
        before: NewRecord<NoteRecord>,
        after: NewRecord<NoteRecord>,
      ): Promise<UndoRedoState>;
      deleteNote(projectPath: string, note: NewRecord<NoteRecord>): Promise<UndoRedoState>;
      getFamilies(projectPath: string): Promise<FamilyRecord[]>;
      addFamily(projectPath: string, family: NewRecord<FamilyRecord>): Promise<UndoRedoState>;
      updateFamily(
        projectPath: string,
        before: NewRecord<FamilyRecord>,
        after: NewRecord<FamilyRecord>,
      ): Promise<UndoRedoState>;
      deleteFamily(projectPath: string, family: NewRecord<FamilyRecord>): Promise<UndoRedoState>;
      getContacts(projectPath: string, targetType: string, targetId: string): Promise<ContactRecord[]>;
      getAllContacts(projectPath: string): Promise<ContactRecord[]>;
      addContact(projectPath: string, contact: NewRecord<ContactRecord>): Promise<UndoRedoState>;
      deleteContact(projectPath: string, contact: NewRecord<ContactRecord>): Promise<UndoRedoState>;
      updateContact(
        projectPath: string,
        before: NewRecord<ContactRecord>,
        after: NewRecord<ContactRecord>,
      ): Promise<UndoRedoState>;
      getTasks(projectPath: string): Promise<TaskRecord[]>;
      getTasksFor(projectPath: string, targetType: string, targetId: string): Promise<TaskRecord[]>;
      addTask(projectPath: string, task: NewRecord<TaskRecord>): Promise<UndoRedoState>;
      updateTask(
        projectPath: string,
        before: NewRecord<TaskRecord>,
        after: NewRecord<TaskRecord>,
      ): Promise<UndoRedoState>;
      deleteTask(projectPath: string, task: NewRecord<TaskRecord>): Promise<UndoRedoState>;
      addTaskLink(projectPath: string, link: TaskTargetLink): Promise<UndoRedoState>;
      deleteTaskLink(projectPath: string, link: TaskTargetLink): Promise<UndoRedoState>;
      getSources(projectPath: string): Promise<SourceRecord[]>;
      addSource(
        projectPath: string,
        source: NewRecord<SourceRecord>,
        targetType?: string,
        targetId?: string,
        citation?: CitationDetails,
      ): Promise<UndoRedoState>;
      updateSource(
        projectPath: string,
        before: NewRecord<SourceRecord>,
        after: NewRecord<SourceRecord>,
      ): Promise<UndoRedoState>;
      deleteSource(projectPath: string, source: NewRecord<SourceRecord>): Promise<UndoRedoState>;
      updateCitation(
        projectPath: string,
        before: NewRecord<CitationRecord>,
        after: NewRecord<CitationRecord>,
      ): Promise<UndoRedoState>;
      getRepositories(projectPath: string): Promise<RepositoryRecord[]>;
      addRepository(projectPath: string, repository: NewRecord<RepositoryRecord>): Promise<UndoRedoState>;
      updateRepository(
        projectPath: string,
        before: NewRecord<RepositoryRecord>,
        after: NewRecord<RepositoryRecord>,
      ): Promise<UndoRedoState>;
      deleteRepository(projectPath: string, repository: NewRecord<RepositoryRecord>): Promise<UndoRedoState>;
      addAddress(projectPath: string, address: NewRecord<AddressRecord>): Promise<UndoRedoState>;
      updateAddress(
        projectPath: string,
        before: NewRecord<AddressRecord>,
        after: NewRecord<AddressRecord>,
      ): Promise<UndoRedoState>;
      deleteAddress(projectPath: string, address: NewRecord<AddressRecord>): Promise<UndoRedoState>;
      getAddress(projectPath: string, id: string): Promise<AddressRecord | undefined>;
      listAddresses(projectPath: string): Promise<AddressRecord[]>;
      getPlaces(projectPath: string): Promise<PlaceRecord[]>;
      addPlace(projectPath: string, place: NewRecord<PlaceRecord>): Promise<UndoRedoState>;
      updatePlace(
        projectPath: string,
        before: NewRecord<PlaceRecord>,
        after: NewRecord<PlaceRecord>,
      ): Promise<UndoRedoState>;
      deletePlace(projectPath: string, place: NewRecord<PlaceRecord>): Promise<UndoRedoState>;
      getFactsForPlace(projectPath: string, placeId: string): Promise<FactRecord[]>;
      attachSource(
        projectPath: string,
        sourceId: string,
        targetType: string,
        targetId: string,
        citation?: CitationDetails,
      ): Promise<UndoRedoState>;
      attachSourceToTargets(projectPath: string, sourceId: string, targets: TargetRef[]): Promise<UndoRedoState>;
      detachCitation(projectPath: string, citationId: string): Promise<UndoRedoState>;
      getCitations(projectPath: string, targetType: string, targetId: string): Promise<CitationRecord[]>;
      getAllCitations(projectPath: string): Promise<CitationRecord[]>;
      getFacts(projectPath: string, personId?: string, familyId?: string): Promise<FactRecord[]>;
      getAllFacts(projectPath: string): Promise<FactRecord[]>;
      addFact(projectPath: string, fact: FactRecord): Promise<UndoRedoState>;
      updateFact(projectPath: string, before: FactRecord, after: FactRecord): Promise<UndoRedoState>;
      updateFactWithPlace(
        projectPath: string,
        before: FactRecord,
        after: FactRecord,
        place: NewRecord<PlaceRecord>,
      ): Promise<UndoRedoState>;
      setFactPlace(
        projectPath: string,
        factId: string,
        placeId?: string,
        expectedPlaceId?: string,
      ): Promise<string | undefined>;
      deleteFact(projectPath: string, fact: FactRecord): Promise<UndoRedoState>;
      getMedia(projectPath: string, targetType: string, targetId: string): Promise<MediaWithPath[]>;
      getAllMedia(projectPath: string): Promise<MediaWithPath[]>;
      addMedia(projectPath: string, targetType: string, targetId: string): Promise<MediaWithPath[]>;
      addMediaUrl(projectPath: string, targetType: string, targetId: string, url: string): Promise<MediaWithPath>;
      addStandaloneMedia(projectPath: string): Promise<MediaWithPath[]>;
      addStandaloneMediaUrl(projectPath: string, url: string): Promise<MediaWithPath>;
      updateMedia(projectPath: string, before: NewMediaRecord, after: NewMediaRecord): Promise<UndoRedoState>;
      deleteMedia(projectPath: string, media: NewMediaRecord): Promise<UndoRedoState>;
      attachMedia(projectPath: string, link: NewMediaLinkRecord): Promise<UndoRedoState>;
      attachMediaToTargets(projectPath: string, mediaId: string, targets: TargetRef[]): Promise<UndoRedoState>;
      detachMedia(projectPath: string, link: NewMediaLinkRecord): Promise<UndoRedoState>;
      updateMediaLink(
        projectPath: string,
        before: NewRecord<MediaLinkRecord>,
        after: NewRecord<MediaLinkRecord>,
      ): Promise<UndoRedoState>;
      getAiSettings(): Promise<AiSettingsState>;
      getAiProviders(): Promise<AiProviderInfo[]>;
      setAiSettings(options: {
        provider?: string;
        baseUrl?: string;
        model?: string;
        reasoning?: string;
        apiKey?: string;
        clearKey?: boolean;
        acpCommand?: string;
        acpArgs?: string[];
      }): Promise<AiSettingsState>;
      testAiConnection(options?: {
        provider?: string;
        baseUrl?: string;
        apiKey?: string;
        model?: string;
      }): Promise<{ ok: boolean; error?: string }>;
      fetchAiModels(options?: {
        provider?: string;
        baseUrl?: string;
        apiKey?: string;
        model?: string;
      }): Promise<{ models: string[]; error?: string }>;
      getDoruModelState(): Promise<DoruModelState>;
      downloadDoruModel(): Promise<DoruModelState>;
      cancelDoruModelDownload(): Promise<DoruModelState>;
      deleteDoruModel(): Promise<DoruModelState>;
      onDoruModelState(callback: (state: DoruModelState) => void): () => void;
    };
  }
}
