import { useMemo } from 'react';
import { BookOpenText } from 'lucide-react';
import { compareLabels, compareText, type CitationRecord, type SourceRecord } from '@doru/domain';
import { EntityRow, SideBarList } from '@doru/ui';
import './sidebar.css';

/**
 * The Sources sidebar: one card per source with its citation count.
 */
export function SidebarSources({
  sources,
  citations,
  onOpenSource,
  selectedId,
  photos,
}: {
  sources: SourceRecord[];
  citations: CitationRecord[];
  onOpenSource: (sourceId: string) => void;
  selectedId?: string | undefined;
  photos?: ReadonlyMap<string, string> | undefined;
}) {
  const counts = useMemo(() => {
    const bySource = new Map<string, number>();
    for (const citation of citations) {
      bySource.set(citation.sourceId, (bySource.get(citation.sourceId) ?? 0) + 1);
    }
    return bySource;
  }, [citations]);
  const sortedSources = useMemo(
    () =>
      [...sources].sort(
        (left, right) => compareLabels(left.title ?? '', right.title ?? '') || compareText(left.id, right.id),
      ),
    [sources],
  );

  return (
    <SideBarList>
      {sortedSources.map((source) => {
        const details = [source.author, source.publication].filter(
          (part): part is string => part !== undefined && part !== '',
        );
        const count = counts.get(source.id) ?? 0;
        const photo = photos?.get(source.id);
        return (
          <li key={source.id}>
            <EntityRow
              selected={source.id === selectedId}
              icon={<BookOpenText size={15} aria-hidden="true" />}
              {...(photo !== undefined ? { thumbnail: { src: photo, alt: '' } } : {})}
              title={source.title}
              subtitle={details.length > 0 ? details.join(' · ') : null}
              meta={count > 0 ? count : null}
              onClick={() => onOpenSource(source.id)}
            />
          </li>
        );
      })}
    </SideBarList>
  );
}
