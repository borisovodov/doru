import { useMemo } from 'react';
import type { FamilyEditorApi } from '@doru/features';
import type { RefreshTree } from './types';
import type { useAttachmentMethods } from './useAttachmentMethods';

export function useFamilyEditorApi(
  projectPath: string | null | undefined,
  refreshTree: RefreshTree,
  attachmentMethods: ReturnType<typeof useAttachmentMethods>,
): FamilyEditorApi {
  const familyApi = useMemo<FamilyEditorApi>(
    () => ({
      ...attachmentMethods,
      getFacts: (personId, familyId) =>
        projectPath ? window.doru.getFacts(projectPath, personId, familyId) : Promise.resolve([]),
      addFact: async (fact) => {
        if (!projectPath) {
          return;
        }
        await window.doru.addFact(projectPath, fact);
        await refreshTree();
      },
      updateFact: async (before, after) => {
        if (!projectPath) {
          return;
        }
        await window.doru.updateFact(projectPath, before, after);
        await refreshTree();
      },
      updateFactWithPlace: async (before, after, place) => {
        if (!projectPath) {
          return;
        }
        await window.doru.updateFactWithPlace(projectPath, before, after, place);
        await refreshTree().catch(() => undefined);
      },
      deleteFact: async (fact) => {
        if (!projectPath) {
          return;
        }
        await window.doru.deleteFact(projectPath, fact);
        await refreshTree();
      },
      getPlaces: () => (projectPath ? window.doru.getPlaces(projectPath) : Promise.resolve([])),
      addPlace: async (place) => {
        if (!projectPath) {
          return;
        }
        await window.doru.addPlace(projectPath, place);
        await refreshTree().catch(() => undefined);
      },
      getAddresses: () => (projectPath ? window.doru.listAddresses(projectPath) : Promise.resolve([])),
      addAddress: async (address) => {
        if (projectPath) {
          await window.doru.addAddress(projectPath, address);
          await refreshTree();
        }
        return address;
      },
      updateAddress: async (before, after) => {
        if (projectPath) {
          await window.doru.updateAddress(projectPath, before, after);
          await refreshTree();
        }
        return after;
      },
      deleteAddress: async (address) => {
        if (projectPath) {
          await window.doru.deleteAddress(projectPath, address);
          await refreshTree().catch(() => undefined);
        }
      },
      updateFamily: async (before, after) => {
        if (!projectPath) {
          return;
        }
        await window.doru.updateFamily(projectPath, before, after);
        await refreshTree();
      },
      deleteFamily: async (family) => {
        if (!projectPath) {
          return;
        }
        await window.doru.deleteFamily(projectPath, family);
        await refreshTree();
      },
    }),
    [projectPath, refreshTree, attachmentMethods],
  );
  return familyApi;
}
