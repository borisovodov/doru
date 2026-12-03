import { Archive, User } from 'lucide-react';
import type { RepositoryRecord, SubmitterRecord } from '@doru/core';
import { EntityRow, SideBarEmpty, SideBarList } from '@doru/ui';
import { nls } from '../nls';
import './sidebar.css';

/** The repository list of the Sources sidebar; clicking opens the repository tab. */
export function RepositoryList({
  repositories,
  onOpenRepository,
  selectedId,
  photos,
}: {
  repositories: RepositoryRecord[];
  onOpenRepository: (repositoryId: string) => void;
  selectedId?: string | undefined;
  photos?: ReadonlyMap<string, string> | undefined;
}) {
  if (repositories.length === 0) {
    return <SideBarEmpty>{nls.t('features.tree.repository.empty')}</SideBarEmpty>;
  }
  return (
    <SideBarList>
      {repositories.map((repository) => {
        const photo = photos?.get(repository.id);
        return (
          <li key={repository.id}>
            <EntityRow
              selected={repository.id === selectedId}
              icon={<Archive size={15} aria-hidden="true" />}
              {...(photo !== undefined ? { thumbnail: { src: photo, alt: '' } } : {})}
              title={repository.name || '—'}
              onClick={() => onOpenRepository(repository.id)}
            />
          </li>
        );
      })}
    </SideBarList>
  );
}

/** The submitter list of the Sources sidebar; clicking opens the submitter tab. */
export function SubmitterList({
  submitters,
  onOpenSubmitter,
  selectedId,
  photos,
}: {
  submitters: SubmitterRecord[];
  onOpenSubmitter: (submitterId: string) => void;
  selectedId?: string | undefined;
  photos?: ReadonlyMap<string, string> | undefined;
}) {
  if (submitters.length === 0) {
    return <SideBarEmpty>{nls.t('features.tree.submitter.empty')}</SideBarEmpty>;
  }
  return (
    <SideBarList>
      {submitters.map((submitter) => {
        const photo = photos?.get(submitter.id);
        return (
          <li key={submitter.id}>
            <EntityRow
              selected={submitter.id === selectedId}
              icon={<User size={15} aria-hidden="true" />}
              {...(photo !== undefined ? { thumbnail: { src: photo, alt: '' } } : {})}
              title={submitter.name || '—'}
              onClick={() => onOpenSubmitter(submitter.id)}
            />
          </li>
        );
      })}
    </SideBarList>
  );
}
