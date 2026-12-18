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
    totalBytes: 3_000_000_000,
    ramGb: 16,
    minRamGb: 8,
    license: 'Apache-2.0',
    licenseUrl: 'https://example.test/license',
    ...overrides,
  };
}

function renderSetup(model: DoruModelState | null) {
  const props = {
    doruModel: model,
    onDownloadDoruModel: vi.fn(),
    onCancelDoruModelDownload: vi.fn(),
    onUseDoruAi: vi.fn(),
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
    const choose = screen.getByRole('button', { name: nls.t('chat.setup.chooseAgent') });
    expect(screen.getByText(nls.t('chat.setup.or'))).toBeInTheDocument();

    fireEvent.click(download);
    expect(props.onDownloadDoruModel).toHaveBeenCalledOnce();
    fireEvent.click(choose);
    expect(props.onOpenSettings).toHaveBeenCalledOnce();
  });

  it('replaces the actions with progress and cancel while downloading', () => {
    const { rerender, props } = renderSetup(modelState({ downloading: true, bytes: 100 }));

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nls.t('chat.setup.download') })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: nls.t('chat.setup.chooseAgent') })).not.toBeInTheDocument();
    expect(screen.queryByText(nls.t('chat.setup.or'))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: nls.t('settings.ai.doruModel.cancel') }));
    expect(props.onCancelDoruModelDownload).toHaveBeenCalledOnce();

    // A cancelled or failed download restores the full setup form.
    rerender(<ChatSetupPlaceholder {...props} doruModel={modelState({ error: 'aborted' })} />);
    expect(screen.getByRole('button', { name: nls.t('chat.setup.download') })).toBeInTheDocument();
    expect(screen.getByText(nls.t('chat.setup.or'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.chooseAgent') })).toBeInTheDocument();
  });

  it('shows the download error alongside the restored actions', () => {
    renderSetup(modelState({ error: 'network' }));

    expect(screen.getByText(nls.t('settings.ai.doruModel.error.download'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.download') })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.chooseAgent') })).toBeInTheDocument();
  });

  it('offers to activate an already downloaded model', () => {
    const { props } = renderSetup(modelState({ installed: true }));

    fireEvent.click(screen.getByRole('button', { name: nls.t('chat.setup.useDoru') }));
    expect(props.onUseDoruAi).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.chooseAgent') })).toBeInTheDocument();
  });

  it('keeps the settings alternative when the local model cannot run', () => {
    renderSetup(modelState({ ramGb: 4 }));

    expect(screen.getByRole('button', { name: nls.t('chat.setup.download') })).toBeDisabled();
    expect(screen.getByRole('button', { name: nls.t('chat.setup.chooseAgent') })).toBeEnabled();
  });
});
