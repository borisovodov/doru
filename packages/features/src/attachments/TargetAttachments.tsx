import type { CitationRecord, NewRecord, SourceRecord } from '@doru/domain';
import { AttachmentsPanel, type AttachmentsPanelApi } from './AttachmentsPanel';

/** Notes and other attachments on a citation. No sources here:
 * citations → sources → citations would recurse. */
export function CitationAttachments({
  citation,
  api,
  sources,
  onOpenSource,
}: {
  citation: NewRecord<CitationRecord>;
  api: AttachmentsPanelApi;
  sources: NewRecord<SourceRecord>[];
  onOpenSource?: ((sourceId: string) => void) | undefined;
}) {
  return (
    <AttachmentsPanel
      targetType="citation"
      targetId={citation.id}
      api={api}
      sources={sources}
      onOpenSource={onOpenSource}
      sections={['notes']}
    />
  );
}
