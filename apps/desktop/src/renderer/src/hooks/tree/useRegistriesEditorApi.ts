import { useMemo } from 'react';
import type { RegistriesEditorApi } from '@doru/features';
import type { RefreshTree } from './types';
import type { useAttachmentMethods } from './useAttachmentMethods';

/**
 * A committed write must not look failed when the subsequent tree reload is
 * transiently unavailable. Retry a few times with a short backoff; the op is
 * already in the undo stack and any later refresh can still catch up.
 */
async function refreshAfterWrite(refreshTree: RefreshTree): Promise<void> {
  for (const delay of [0, 200, 800]) {
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    try {
      await refreshTree();
      return;
    } catch {
      // Try the next delay.
    }
  }
}

export function useRegistriesEditorApi(
  projectPath: string | null | undefined,
  refreshTree: RefreshTree,
  attachmentMethods: ReturnType<typeof useAttachmentMethods>,
): RegistriesEditorApi {
  const registriesApi = useMemo<RegistriesEditorApi>(
    () => ({
      ...attachmentMethods,
      getRepositories: () => (projectPath ? window.doru.getRepositories(projectPath) : Promise.resolve([])),
      addRepository: async (repository) => {
        if (!projectPath) return;
        await window.doru.addRepository(projectPath, repository);
        await refreshTree();
      },
      updateRepository: async (before, after) => {
        if (!projectPath) return;
        await window.doru.updateRepository(projectPath, before, after);
        await refreshTree();
      },
      deleteRepository: async (repository) => {
        if (!projectPath) return;
        await window.doru.deleteRepository(projectPath, repository);
        await refreshTree();
      },
      updateSource: async (before, after) => {
        if (!projectPath) return;
        await window.doru.updateSource(projectPath, before, after);
        await refreshAfterWrite(refreshTree);
      },
      getSubmitters: () => (projectPath ? window.doru.getSubmitters(projectPath) : Promise.resolve([])),
      addSubmitter: async (submitter) => {
        if (!projectPath) return;
        await window.doru.addSubmitter(projectPath, submitter);
        await refreshTree();
      },
      updateSubmitter: async (before, after) => {
        if (!projectPath) return;
        await window.doru.updateSubmitter(projectPath, before, after);
        await refreshTree();
      },
      deleteSubmitter: async (submitter) => {
        if (!projectPath) return;
        await window.doru.deleteSubmitter(projectPath, submitter);
        await refreshTree();
      },
      addAddress: async (address) => {
        if (!projectPath) return;
        await window.doru.addAddress(projectPath, address);
        await refreshTree();
      },
      updateAddress: async (before, after) => {
        if (!projectPath) return;
        await window.doru.updateAddress(projectPath, before, after);
        await refreshTree();
      },
      deleteAddress: async (address) => {
        if (!projectPath) return;
        await window.doru.deleteAddress(projectPath, address);
        await refreshAfterWrite(refreshTree);
      },
      getAddress: (id) => (projectPath ? window.doru.getAddress(projectPath, id) : Promise.resolve(undefined)),
    }),
    [projectPath, refreshTree, attachmentMethods],
  );
  return registriesApi;
}
