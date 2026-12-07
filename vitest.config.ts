import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**', 'apps/*/src/**'],
      // View components (.tsx) and the Electron process files (main and
      // preload import 'electron' and cannot run under vitest) are
      // exercised by the Playwright e2e suite; the unit-coverage gate
      // tracks the logic underneath them. The renderer HTML entry is not
      // executable logic, and the V8 remapper cannot parse it.
      exclude: ['**/*.tsx', '**/*.html', 'apps/desktop/src/main/**', 'apps/desktop/src/preload/**'],
      // `lcov` feeds Coveralls; the text and json-summary reporters stay for
      // local runs and the CI log.
      reporter: ['text', 'json-summary', 'lcov'],
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 80,
      },
    },
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: ['packages/*/tests/**/*.test.ts', 'apps/*/tests/**/*.test.ts', 'scripts/tests/**/*.test.ts'],
          // SQLite-backed tests open a real database per test; slow CI runners
          // (Windows) take tens of seconds per test once the suite runs the
          // whole model through them. 90s keeps a loaded runner from flaking
          // while still catching real hangs.
          testTimeout: 90_000,
        },
      },
      {
        test: {
          name: 'ui',
          environment: 'jsdom',
          include: ['packages/{ui,features,workbench}/tests/**/*.test.tsx', 'apps/desktop/tests/**/*.test.tsx'],
          setupFiles: ['./test/ui/setup.ts'],
          css: {
            modules: {
              classNameStrategy: 'non-scoped',
            },
          },
          testTimeout: 30_000,
        },
      },
    ],
  },
});
