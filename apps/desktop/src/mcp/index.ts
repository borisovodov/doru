import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { DoruMcpServer, AgentToolBackend } from '@doru/agent-tools';
import { createGenealogyService } from '@doru/core';
import { LocalizationService } from '@doru/platform';
import { GenealogyStore, ProjectOpener } from '@doru/store';
import desktopPackage from '../../package.json';
import { NodeFileSystem } from '../main/filesystem';

/**
 * Headless MCP server entry point.
 *
 * This runs as a plain Node process (the app's Electron binary with
 * `ELECTRON_RUN_AS_NODE=1`), not as the Electron main process: no Chromium,
 * no app profile, and working stdio on every platform. It only needs the
 * domain packages and the project file.
 */
async function main(): Promise<void> {
  const projectPath = process.argv[2];
  if (!projectPath) {
    console.error('Usage: <doru> <path/to/out/main/mcp.js> <project.doru>');
    process.exit(1);
  }

  const opener = new ProjectOpener(new NodeFileSystem(), { open: (path) => GenealogyStore.open(path) });
  const { store } = await opener.open(projectPath);
  try {
    const service = createGenealogyService(store);
    const nls = new LocalizationService(Intl.DateTimeFormat().resolvedOptions().locale);
    const backend = new AgentToolBackend(service, {
      person: {
        unnamed: nls.t('features.entity.person.unnamed'),
        missing: nls.t('features.entity.person.missing'),
      },
    });
    const server = new DoruMcpServer(backend, desktopPackage.version);

    let closing = false;
    const shutdown = (): void => {
      if (closing) {
        return;
      }
      closing = true;
      void server
        .close()
        .catch(() => {})
        .finally(() => {
          store.close();
          process.exit(0);
        });
    };

    // The MCP SDK's stdio transport does not watch stdin closing, so a
    // client hangup would otherwise leave the server running forever.
    process.stdin.once('end', shutdown);
    process.stdin.once('close', shutdown);
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);

    await server.connect(new StdioServerTransport());
  } catch (error) {
    store.close();
    throw error;
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exit(1);
});
