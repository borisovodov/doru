import type { CitationRecord, NewRecord } from '@doru/domain';
import { NotesSection } from '@doru/ui/domain';
import type { AttachmentsApi } from '../person/types';
import { nls } from '../nls';
import { useAttachments } from './useAttachments';

/** Notes on a citation. No sources here: citations → sources → citations
 * would recurse. */
export function CitationAttachments({ citation, api }: { citation: NewRecord<CitationRecord>; api: AttachmentsApi }) {
  const { notes, refresh } = useAttachments('citation', citation.id, api);
  return (
    <NotesSection
      title={nls.t('features.tree.citation.notes')}
      notes={notes}
      onAdd={async (text) => {
        await api.addNote({ id: crypto.randomUUID(), text, targetType: 'citation', targetId: citation.id });
        await refresh();
      }}
      onUpdate={async (before, after) => {
        await api.updateNote(before, after);
        await refresh();
      }}
      onDelete={async (note) => {
        await api.deleteNote(note);
        await refresh();
      }}
    />
  );
}
