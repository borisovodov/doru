import { useMemo } from 'react';
import { Archive } from 'lucide-react';
import { compareLabels, compareText, type RepositoryRecord } from '@doru/domain';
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
  const sortedRepositories = useMemo(
    () =>
      [...repositories].sort((left, right) => compareLabels(left.name, right.name) || compareText(left.id, right.id)),
    [repositories],
  );
  if (repositories.length === 0) {
    return <SideBarEmpty>{nls.t('features.tree.repository.empty')}</SideBarEmpty>;
  }
  return (
    <SideBarList>
      {sortedRepositories.map((repository) => {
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
