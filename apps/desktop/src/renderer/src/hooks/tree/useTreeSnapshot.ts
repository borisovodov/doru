import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AddressRecord,
  CitationRecord,
  FactRecord,
  FamilyRecord,
  NoteRecord,
  PersonRecord,
  PlaceRecord,
  RepositoryRecord,
  SourceRecord,
  TaskRecord,
} from '@doru/domain';
import type { MediaWithPath } from '@doru/ui/domain';

export function useTreeSnapshot(projectPath: string | null | undefined) {
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [families, setFamilies] = useState<FamilyRecord[]>([]);
  const [facts, setFacts] = useState<FactRecord[]>([]);
  const [sources, setSources] = useState<SourceRecord[]>([]);
  const [media, setMedia] = useState<MediaWithPath[]>([]);
  const [citations, setCitations] = useState<CitationRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [places, setPlaces] = useState<PlaceRecord[]>([]);
  const [repositories, setRepositories] = useState<RepositoryRecord[]>([]);
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const requestRef = useRef(0);
  const publishedRef = useRef(0);
  const activeProjectPathRef = useRef(projectPath);
  useEffect(() => {
    activeProjectPathRef.current = projectPath;
  }, [projectPath]);

  const reloadTree = useCallback(async (path: string): Promise<boolean> => {
    const request = ++requestRef.current;
    const [
      data,
      allFacts,
      allSources,
      allMedia,
      allCitations,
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
    setPersons(data.persons);
    setFamilies(data.families);
    setFacts(allFacts);
    setSources(allSources);
    setMedia(allMedia);
    setCitations(allCitations);
    setNotes(allNotes);
    setPlaces(allPlaces);
    setRepositories(allRepositories);
    setAddresses(allAddresses);
    setTasks(allTasks);
    return true;
  }, []);

  useEffect(() => {
    if (!projectPath) {
      requestRef.current += 1;
      publishedRef.current = requestRef.current;
      setPersons([]);
      setFamilies([]);
      setFacts([]);
      setSources([]);
      setMedia([]);
      setCitations([]);
      setNotes([]);
      setPlaces([]);
      setRepositories([]);
      setAddresses([]);
      setTasks([]);
      return;
    }
    void reloadTree(projectPath);
  }, [projectPath, reloadTree]);

  // External writers (the in-app agent, ACP agents, MCP clients) mutate the
  // project file through their own connections; reload when the main process
  // reports a change so the tree stays in sync without manual reopening.
  useEffect(() => {
    if (!projectPath) {
      return;
    }
    return window.doru.onTreeExternalChange(() => {
      void reloadTree(projectPath);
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

  const patchFamilyMarriageStatusPlace = useCallback(
    (projectPath: string, statusId: string, placeId: string | undefined): void => {
      if (projectPath !== activeProjectPathRef.current) {
        return;
      }
      invalidateReload();
      setFamilies((current) =>
        current.map((family) => {
          if (!(family.marriageStatuses ?? []).some((status) => status.id === statusId)) {
            return family;
          }
          return {
            ...family,
            marriageStatuses: (family.marriageStatuses ?? []).map((status) =>
              status.id === statusId ? { ...status, placeId } : status,
            ),
          };
        }),
      );
    },
    [invalidateReload],
  );

  return {
    persons,
    families,
    facts,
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
    patchFamilyMarriageStatusPlace,
  };
}
