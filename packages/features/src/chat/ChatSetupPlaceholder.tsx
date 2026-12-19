import type { DoruModelState } from '@doru/ai';
import { Button } from '@doru/ui';
import { nls } from '../nls';
import { PlaceholderView } from '../placeholder/PlaceholderView';
import { DoruModelSection } from '../settings/DoruModelSection';
import './ChatPanel.css';

export interface ChatSetupPlaceholderProps {
  doruModel: DoruModelState | null;
  onDownloadDoruModel: () => void;
  onCancelDoruModelDownload: () => void;
  onUseDoruAi: () => void;
  onOpenSettings: () => void;
}

/** Shown in the agent chat panel while no AI provider is configured. */
export function ChatSetupPlaceholder({
  doruModel,
  onDownloadDoruModel,
  onCancelDoruModelDownload,
  onUseDoruAi,
  onOpenSettings,
}: ChatSetupPlaceholderProps) {
  const downloading = doruModel?.downloading === true;
  return (
    <div className="chat-setup">
      <PlaceholderView title={nls.t('chat.setup.title')} description={nls.t('chat.setup.description')}>
        <div className="chat-setup-actions">
          <DoruModelSection
            model={doruModel}
            downloadLabel={nls.t('chat.setup.download')}
            installedAction={{ label: nls.t('chat.setup.useDoru'), onClick: onUseDoruAi }}
            onDownload={onDownloadDoruModel}
            onCancel={onCancelDoruModelDownload}
          />
          {!downloading ? (
            <>
              <span className="chat-setup-or">{nls.t('chat.setup.or')}</span>
              <Button variant="secondary" onClick={onOpenSettings}>
                {nls.t('chat.setup.chooseAgent')}
              </Button>
            </>
          ) : null}
        </div>
      </PlaceholderView>
    </div>
  );
}
