import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource/berkshire-swash';
import '@doru/ui/styles.css';
import { App } from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { errorDetails } from './error-details';
import { log } from './log';

window.addEventListener('error', (event) => {
  if (event.error === null && event.message === '') {
    return;
  }
  const details = errorDetails(event.error instanceof Error ? event.error : event.message);
  log.error('renderer: uncaught error', details);
});

window.addEventListener('unhandledrejection', (event) => {
  log.error('renderer: unhandled rejection', errorDetails(event.reason));
});

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element not found');
}

createRoot(container).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
