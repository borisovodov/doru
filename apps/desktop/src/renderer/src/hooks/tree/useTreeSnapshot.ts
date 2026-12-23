import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AddressRecord,
  CitationRecord,
  ContactRecord,
  FactRecord,
  FamilyRecord,
  NoteRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  TaskRecord,
} from '@doru/domain';
import { isExternalMediaPath } from '@doru/domain';
import type { FactAttachmentCounts, MediaWithPath } from '@doru/ui/domain';

export function useTreeSnapshot(projectPath: string | null | undefined) {
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [families, setFamilies] = useState<FamilyRecord[]>([]);
  const [facts, setFacts] = useState<FactRecord[]>([]);
  const [sources, setSources] = useState<SourceRecord[]>([]);
  const [media, setMedia] = useState<MediaWithPath[]>([]);
  const [citations, setCitations] = useState<CitationRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [places, setPlaces] = useState<PlaceRecord[]>([]);
  const [repositories, setRepositories] = useState<RepositoryRecord[]>([]);
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loadedPath, setLoadedPath] = useState<string | null>(null);
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const requestRef = useRef(0);
  const publishedRef = useRef(0);
  const activeProjectPathRef = useRef(projectPath);
  useEffect(() => {
    activeProjectPathRef.current = projectPath;
  }, [projectPath]);

  const reloadTree = useCallback(async (path: string): Promise<boolean> => {
    const request = ++requestRef.current;
    try {
      const [
        data,
        allFacts,
        allSources,
        allMedia,
        allCitations,
        allContacts,
        allNotes,
        allPlaces,
        allRepositories,
        allAddresses,
        allTasks,
      ] = await Promise.all([
        window.doru.all(path),
        window.doru.getAllFacts(path),
        window.doru.getSources(path),
        window.doru.getAllMedia(path),
        window.doru.getAllCitations(path),
        window.doru.getAllContacts(path),
        window.doru.listNotes(path),
        window.doru.getPlaces(path),
        window.doru.getRepositories(path),
        window.doru.listAddresses(path),
        window.doru.getTasks(path),
      ]);
      if (path !== activeProjectPathRef.current || request < publishedRef.current) {
        return false;
      }
      publishedRef.current = request;
      setLoadedPath(path);
      setFailedPath(null);
      setPersons(data.persons);
      setFamilies(data.families);
      setFacts(allFacts);
      setSources(allSources);
      setMedia(allMedia);
      setCitations(allCitations);
      setContacts(allContacts);
      setNotes(allNotes);
      setPlaces(allPlaces);
      setRepositories(allRepositories);
      setAddresses(allAddresses);
      setTasks(allTasks);
      return true;
    } catch (error) {
      if (path === activeProjectPathRef.current && request === requestRef.current) {
        setFailedPath(path);
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    if (!projectPath) {
      requestRef.current += 1;
      publishedRef.current = requestRef.current;
      setLoadedPath(null);
      setFailedPath(null);
      setPersons([]);
      setFamilies([]);
      setFacts([]);
      setSources([]);
      setMedia([]);
      setCitations([]);
      setContacts([]);
      setNotes([]);
      setPlaces([]);
      setRepositories([]);
      setAddresses([]);
      setTasks([]);
      return;
    }
    void reloadTree(projectPath).catch(() => undefined);
  }, [projectPath, reloadTree]);

  // External writers (the in-app agent, ACP agents, MCP clients) mutate the
  // project file through their own connections; reload when the main process
  // reports a change so the tree stays in sync without manual reopening.
  useEffect(() => {
    if (!projectPath) {
      return;
    }
    return window.doru.onTreeExternalChange(() => {
      void reloadTree(projectPath).catch(() => undefined);
    });
  }, [projectPath, reloadTree]);

  const refreshTree = useCallback(async (): Promise<boolean> => {
    const activePath = activeProjectPathRef.current;
    if (activePath) {
      return reloadTree(activePath);
    }
    return false;
  }, [reloadTree]);

  /**
   * A reload that started before a link write may still read the old row and
   * publish it over the local patch. Bump both counters so it is treated as
   * stale; the caller follows up with a fresh reload.
   */
  const invalidateReload = useCallback((): void => {
    const request = ++requestRef.current;
    publishedRef.current = request;
  }, []);

  const patchFactPlace = useCallback(
    (projectPath: string, factId: string, placeId: string | undefined): void => {
      if (projectPath !== activeProjectPathRef.current) {
        return;
      }
      invalidateReload();
      const patch = (fact: FactRecord): FactRecord => (fact.id === factId ? { ...fact, placeId } : fact);
      setFacts((current) => current.map(patch));
      setPersons((current) =>
        current.map((person) =>
          person.facts.some((fact) => fact.id === factId) ? { ...person, facts: person.facts.map(patch) } : person,
        ),
      );
    },
    [invalidateReload],
  );

  const factCounts = useMemo(() => {
    const counts = new Map<string, FactAttachmentCounts>();
    const ensure = (factId: string): FactAttachmentCounts => {
      let entry = counts.get(factId);
      if (entry === undefined) {
        entry = { notes: 0, sources: 0, media: 0, contacts: 0, tasks: 0 };
        counts.set(factId, entry);
      }
      return entry;
    };
    for (const note of notes) {
      if (note.targetType === 'fact') {
        ensure(note.targetId).notes += 1;
      }
    }
    for (const citation of citations) {
      if (citation.targetType === 'fact') {
        ensure(citation.targetId).sources += 1;
      }
    }
    for (const contact of contacts) {
      if (contact.targetType === 'fact') {
        ensure(contact.targetId).contacts += 1;
      }
    }
    for (const item of media) {
      // MediaSection hides a project file whose resolved path is empty (for
      // example, a symlink that points outside the media directory) but keeps
      // external URLs. Count only what the fact tab actually shows.
      if (item.absolutePath === '' && !isExternalMediaPath(item.path)) {
        continue;
      }
      for (const link of item.links ?? []) {
        if (link.targetType === 'fact') {
          ensure(link.targetId).media += 1;
        }
      }
    }
    for (const task of tasks) {
      for (const target of task.targets) {
        if (target.targetType === 'fact') {
          ensure(target.targetId).tasks += 1;
        }
      }
    }
    return counts;
  }, [notes, citations, contacts, media, tasks]);

  const ready = projectPath !== null && loadedPath === projectPath;

  return {
    /** True once the snapshot for the active project has been published. */
    ready,
    /** True when the initial snapshot for the active project could not be loaded. */
    loadFailed: projectPath !== null && !ready && failedPath === projectPath,
    persons,
    families,
    facts,
    factCounts,
    sources,
    media,
    citations,
    notes,
    places,
    repositories,
    addresses,
    tasks,
    refreshTree,
    patchFactPlace,
  };
}
