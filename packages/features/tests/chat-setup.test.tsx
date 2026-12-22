import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { DoruModelState } from '@doru/ai';
import { ChatSetupPlaceholder } from '../src/chat';
import { nls } from '../src/nls';

function modelState(overrides: Partial<DoruModelState> = {}): DoruModelState {
  return {
    installed: false,
    downloading: false,
    outdated: false,
    totalBytes: 6_169_341_984,
    ramGb: 16,
    minRamGb: 16,
    license: 'Apache-2.0',
    licenseUrl: 'https://example.test/license',
    ...overrides,
  };
}

function renderSetup(model: DoruModelState | null, selectedProvider = 'doru') {
  const props = {
    selectedProvider,
    doruModel: model,
    onDownloadDoruModel: vi.fn(),
    onCancelDoruModelDownload: vi.fn(),
    onOpenSettings: vi.fn(),
  };
  const view = render(<ChatSetupPlaceholder {...props} />);
  return { ...view, props };
}

describe('ChatSetupPlaceholder', () => {
  it('offers the local download and the settings alternative', () => {
    const { props } = renderSetup(modelState());

    expect(screen.getByRole('region', { name: nls.t('chat.setup.title') })).toBeInTheDocument();
    const download = screen.getByRole('button', { name: nls.t('chat.setup.download') });
    const openSettings = screen.getByRole('button', { name: nls.t('chat.setup.openSettings') });
    expect(screen.getByText(nls.t('chat.setup.or'))).toBeInTheDocument();

    fireEvent.click(download);
    expect(props.onDownloadDoruModel).toHaveBeenCalledOnce();
    fireEvent.click(openSettings);
    expect(props.onOpenSettings).toHaveBeenCalledOnce();
  });

  it('replaces the actions with progress and cancel while downloading', () => {
    const { rerender, props } = renderSetup(modelState({ downloading: true, bytes: 100 }));

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nls.t('chat.setup.download') })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nls.t('chat.setup.openSettings') })).not.toBeInTheDocument();
    expect(screen.queryByText(nls.t('chat.setup.or'))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: nls.t('settings.ai.doruModel.cancel') }));
    expect(props.onCancelDoruModelDownload).toHaveBeenCalledOnce();

    // A cancelled or failed download restores the full setup form.
    rerender(<ChatSetupPlaceholder {...props} doruModel={modelState({ error: 'aborted' })} />);
    expect(screen.getByRole('button', { name: nls.t('chat.setup.download') })).toBeInTheDocument();
    expect(screen.getByText(nls.t('chat.setup.or'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.openSettings') })).toBeInTheDocument();
  });

  it('shows the download error alongside the restored actions', () => {
    renderSetup(modelState({ error: 'network' }));

    expect(screen.getByText(nls.t('settings.ai.doruModel.error.download'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.download') })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.openSettings') })).toBeInTheDocument();
  });

  it('keeps the settings alternative when the local model cannot run', () => {
    renderSetup(modelState({ ramGb: 8 }));

    expect(screen.getByRole('button', { name: nls.t('chat.setup.download') })).toBeDisabled();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.openSettings') })).toBeEnabled();
  });

  it('shows an update error for an outdated model and keeps retry available', () => {
    const { props } = renderSetup(modelState({ outdated: true, error: 'network' }));

    expect(screen.getByText(nls.t('settings.ai.doruModel.error.download'))).toBeInTheDocument();
    const update = screen.getByRole('button', { name: nls.t('settings.ai.doruModel.update') });
    fireEvent.click(update);
    expect(props.onDownloadDoruModel).toHaveBeenCalledOnce();
  });

  it('disables updating an outdated model below the RAM floor', () => {
    renderSetup(modelState({ outdated: true, ramGb: 8 }));

    expect(screen.getByRole('button', { name: nls.t('settings.ai.doruModel.update') })).toBeDisabled();
    expect(screen.getByText(nls.t('settings.ai.doruModel.tooWeak', '16'))).toBeInTheDocument();
  });

  it('shows only the Settings action when another provider is selected', () => {
    const { rerender, props } = renderSetup(modelState({ installed: true }), 'ollama');

    expect(screen.getByText(nls.t('chat.setup.selectedNotConfigured'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nls.t('chat.setup.download') })).not.toBeInTheDocument();
    expect(screen.queryByText(nls.t('chat.setup.or'))).not.toBeInTheDocument();
    const openSettings = screen.getByRole('button', { name: nls.t('chat.setup.openSettings') });
    fireEvent.click(openSettings);
    expect(props.onOpenSettings).toHaveBeenCalledOnce();

    // Dóru AI downloading for another provider does not leak into this state.
    rerender(
      <ChatSetupPlaceholder {...props} selectedProvider="ollama" doruModel={modelState({ downloading: true })} />,
    );
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.openSettings') })).toBeInTheDocument();
  });
});
