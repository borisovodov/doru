import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

/**
 * The main bundle inlines the workspace packages (they are excluded from
 * externalization), and their sources live outside the project tree, so
 * the dev watcher does not see edits there: a change in @doru/core,
 * @doru/store, @doru/agent-tools, @doru/gedcom, @doru/gedcom-mapping,
 * @doru/media or @doru/llama would leave the running main process stale.
 * Watch the workspace sources explicitly (both the real path and the
 * node_modules symlink form; the symlink resolution differs between builds).
 */
const MAIN_WATCH_INCLUDE = ['src/main/**', '../../packages/*/src/**', 'node_modules/@doru/*/src/**'];

export default defineConfig({
  main: {
    build: {
      externalizeDeps: {
        // Runtime dependencies of @doru/media, which is inlined below and no
        // longer a direct dependency of the app manifest.
        include: ['sharp', 'undici'],
        exclude: [
          '@doru/agent-tools',
          '@doru/chat-store',
          '@doru/core',
          '@doru/store',
          '@doru/domain',
          '@doru/project',
          '@doru/platform',
          '@doru/ai',
          '@doru/gedcom',
          '@doru/gedcom-mapping',
          '@doru/media',
          '@doru/llama',
        ],
      },
      watch: {
        include: MAIN_WATCH_INCLUDE,
      },
    },
  },
  preload: {
    build: {
      externalizeDeps: true,
    },
  },
  renderer: {
    plugins: [react()],
  },
});
