import type { DoruModelState } from '@doru/ai';
import { Button } from '@doru/ui';
import { nls } from '../nls';
import { PlaceholderView } from '../placeholder/PlaceholderView';
import { DoruModelSection } from '../settings/DoruModelSection';
import './ChatPanel.css';
import styles from './ChatSetupPlaceholder.module.css';

export interface ChatSetupPlaceholderProps {
  /** The provider currently selected in Settings. */
  selectedProvider: string;
  doruModel: DoruModelState | null;
  onDownloadDoruModel: () => void;
  onCancelDoruModelDownload: () => void;
  onOpenSettings: () => void;
}

/** Shown in the agent chat panel while no AI provider is configured. */
export function ChatSetupPlaceholder({
  selectedProvider,
  doruModel,
  onDownloadDoruModel,
  onCancelDoruModelDownload,
  onOpenSettings,
}: ChatSetupPlaceholderProps) {
  const doruSelected = selectedProvider === 'doru';
  const downloading = doruModel?.downloading === true;
  return (
    <div className="chat-setup">
      <PlaceholderView
        title={nls.t('chat.setup.title')}
        description={nls.t(doruSelected ? 'chat.setup.description' : 'chat.setup.selectedNotConfigured')}
      >
        <div className={styles['chatSetupActions']}>
          {doruSelected ? (
            <>
              <DoruModelSection
                model={doruModel}
                downloadLabel={nls.t('chat.setup.download')}
                onDownload={onDownloadDoruModel}
                onCancel={onCancelDoruModelDownload}
              />
              {!downloading ? (
                <>
                  <span className={styles['chatSetupOr']}>{nls.t('chat.setup.or')}</span>
                  <Button variant="secondary" onClick={onOpenSettings}>
                    {nls.t('chat.setup.openSettings')}
                  </Button>
                </>
              ) : null}
            </>
          ) : (
            <Button variant="primary" onClick={onOpenSettings}>
              {nls.t('chat.setup.openSettings')}
            </Button>
          )}
        </div>
      </PlaceholderView>
    </div>
  );
}
