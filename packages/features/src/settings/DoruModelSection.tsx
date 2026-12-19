import { X } from 'lucide-react';
import type { DoruModelError, DoruModelState } from '@doru/ai';
import type { MessageKey } from '@doru/platform';
import { Button, Hint, IconButton, InlineError, Progress } from '@doru/ui';
import { nls } from '../nls';
import './DoruModelSection.css';

export interface DoruModelSectionProps {
  model: DoruModelState | null;
  onDownload: () => void;
  onCancel: () => void;
  /** Label of the initial download action; settings uses the short default. */
  downloadLabel?: string;
  /**
   * Shown instead of the settings-only remove link when the model is installed.
   * The chat setup uses it to activate an already downloaded model.
   */
  installedAction?: {
    label: string;
    onClick: () => void;
  };
  onDelete?: () => void;
}

/** Localized message key for a download error; null when nothing to show. */
function doruModelErrorKey(error: DoruModelError | undefined): MessageKey | null {
  switch (error) {
    case 'http':
    case 'network':
      return 'settings.ai.doruModel.error.download';
    case 'size-mismatch':
      return 'settings.ai.doruModel.error.incomplete';
    case 'sha256-mismatch':
      return 'settings.ai.doruModel.error.integrity';
    case 'disk-space':
      return 'settings.ai.doruModel.error.diskSpace';
    default:
      return null;
  }
}

/**
 * The "Dóru AI" download controls: one download button, no model choice. The
 * machine's RAM decides whether the model is offered at all. Settings and the
 * chat setup share the same states; only the installed action differs.
 */
export function DoruModelSection(props: DoruModelSectionProps) {
  const model = props.model;
  if (model === null) {
    return <Hint>{nls.t('settings.ai.modelFetching')}</Hint>;
  }
  if (model.downloading) {
    return (
      <div className="doru-model-progress">
        <Progress value={model.bytes ?? 0} max={model.totalBytes} />
        <IconButton
          size="sm"
          label={nls.t('settings.ai.doruModel.cancel')}
          icon={<X size={12} aria-hidden="true" />}
          onClick={props.onCancel}
        />
      </div>
    );
  }
  if (model.installed) {
    if (props.installedAction) {
      return (
        <Button variant="primary" onClick={props.installedAction.onClick}>
          {props.installedAction.label}
        </Button>
      );
    }
    if (props.onDelete) {
      return (
        <Button variant="link" onClick={props.onDelete}>
          {nls.t('settings.ai.doruModel.delete')}
        </Button>
      );
    }
    return null;
  }
  if (model.outdated) {
    // A previous release's model: it keeps working offline, and the user is
    // nudged toward the current one without any forced re-download.
    return (
      <>
        <Hint>{nls.t('settings.ai.doruModel.updateAvailable')}</Hint>
        <Button variant="primary" onClick={props.onDownload}>
          {nls.t('settings.ai.doruModel.update')}
        </Button>
      </>
    );
  }
  const tooWeak = model.ramGb < model.minRamGb;
  const errorKey = doruModelErrorKey(model.error);
  return (
    <>
      {errorKey !== null ? <InlineError>{nls.t(errorKey)}</InlineError> : null}
      <Button variant="primary" disabled={tooWeak} onClick={props.onDownload}>
        {props.downloadLabel ?? nls.t('settings.ai.doruModel.install')}
      </Button>
      {tooWeak ? <Hint>{nls.t('settings.ai.doruModel.tooWeak', String(model.minRamGb))}</Hint> : null}
    </>
  );
}
