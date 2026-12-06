import { useMemo } from 'react';
import type { PlaceEditorApi } from '@doru/features';
import type { RefreshTree } from './types';
import type { useAttachmentMethods } from './useAttachmentMethods';

export function usePlaceEditorApi(
  projectPath: string | null | undefined,
  refreshTree: RefreshTree,
  attachmentMethods: ReturnType<typeof useAttachmentMethods>,
  patchFactPlace: (projectPath: string, factId: string, placeId: string | undefined) => void,
  patchFamilyMarriageStatusPlace: (projectPath: string, statusId: string, placeId: string | undefined) => void,
): PlaceEditorApi {
  const placeApi = useMemo<PlaceEditorApi>(
    () => ({
      ...attachmentMethods,
      getPlaces: () => (projectPath ? window.doru.getPlaces(projectPath) : Promise.resolve([])),
      addPlace: async (place) => {
        if (!projectPath) {
          return;
        }
        await window.doru.addPlace(projectPath, place);
        await refreshTree();
      },
      updatePlace: async (before, after) => {
        if (!projectPath) {
          return;
        }
        await window.doru.updatePlace(projectPath, before, after);
        await refreshTree();
      },
      deletePlace: async (place) => {
        if (!projectPath) {
          return;
        }
        await window.doru.deletePlace(projectPath, place);
        await refreshTree();
      },
      setFactPlace: async (factId, placeId, expectedPlaceId) => {
        if (!projectPath) {
          return undefined;
        }
        const actual = await window.doru.setFactPlace(projectPath, factId, placeId, expectedPlaceId);
        patchFactPlace(projectPath, factId, actual);
        await refreshTree().catch(() => undefined);
        return actual;
      },
      setFamilyMarriageStatusPlace: async (statusId, placeId, expectedPlaceId) => {
        if (!projectPath) {
          return undefined;
        }
        const actual = await window.doru.setFamilyMarriageStatusPlace(projectPath, statusId, placeId, expectedPlaceId);
        patchFamilyMarriageStatusPlace(projectPath, statusId, actual);
        await refreshTree().catch(() => undefined);
        return actual;
      },
    }),
    [projectPath, refreshTree, attachmentMethods, patchFactPlace, patchFamilyMarriageStatusPlace],
  );
  return placeApi;
}
