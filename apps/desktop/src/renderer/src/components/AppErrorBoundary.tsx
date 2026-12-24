import { Component, type ReactNode } from 'react';
import { nls } from '@doru/workbench';
import { log } from '../log';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  failed: boolean;
}

/** Catches render errors, reports them through the log port and shows a safe fallback. */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  override state: AppErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: Error): void {
    log.error('renderer: render error', {
      name: error.name,
      message: error.message,
      ...(error.stack !== undefined ? { stack: error.stack } : {}),
    });
  }

  override render(): ReactNode {
    if (this.state.failed) {
      return <div role="alert">{nls.t('chat.errors.generic')}</div>;
    }
    return this.props.children;
  }
}
