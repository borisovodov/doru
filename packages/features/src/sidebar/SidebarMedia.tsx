import { useMemo } from 'react';
import { FileImage } from 'lucide-react';
import { isImagePath, type NewMediaRecord, type NewRecord, type PersonRecord } from '@doru/domain';
import { compareMediaByLabel, mediaLabel, personLabel } from '@doru/ui/domain';
import { EntityRow, SideBarList } from '@doru/ui';
import './sidebar.css';

export type SidebarMediaItem = NewMediaRecord & {
  absolutePath: string;
};

/**
 * The Media sidebar: every media record with a thumbnail (for images) and
 * the owner person's name. Clicking opens the owner.
 */
export function SidebarMedia({
  media,
  persons,
  onOpenMedia,
  selectedId,
}: {
  media: SidebarMediaItem[];
  persons: NewRecord<PersonRecord>[];
  onOpenMedia: (mediaId: string) => void;
  selectedId?: string | undefined;
}) {
  const personById = useMemo(() => new Map(persons.map((person) => [person.id, person])), [persons]);
  const sortedMedia = useMemo(() => [...media].sort(compareMediaByLabel), [media]);

  return (
    <SideBarList>
      {sortedMedia.map((item) => {
        const owner =
          item.targetType === 'person' && item.targetId !== undefined
            ? personLabel(personById.get(item.targetId))
            : undefined;
        const image = item.absolutePath !== '' && isImagePath(item.path);
        return (
          <li key={item.id}>
            <EntityRow
              selected={item.id === selectedId}
              {...(image
                ? {
                    thumbnail: {
                      src: `doru-media://local/?path=${encodeURIComponent(item.absolutePath)}`,
                      // The title is already the row button name; the image is decorative.
                      alt: '',
                    },
                  }
                : { icon: <FileImage size={15} aria-hidden="true" /> })}
              title={mediaLabel(item)}
              subtitle={owner ?? null}
              onClick={() => onOpenMedia(item.id)}
            />
          </li>
        );
      })}
    </SideBarList>
  );
}
