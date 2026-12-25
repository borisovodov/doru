import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { DoruMcpServer, AgentToolBackend, type Logger } from '@doru/agent-tools';
import { createGenealogyService } from '@doru/core';
import { LocalizationService } from '@doru/platform';
import { GenealogyStore, ProjectOpener, type ProjectLogger } from '@doru/store';
import desktopPackage from '../../package.json';
import { NodeFileSystem } from '../main/filesystem';
import { createMcpLogger } from './log';

const log = createMcpLogger();

function projectLogger(logger: Logger): ProjectLogger {
  return {
    info(message: string, ...args: unknown[]): void {
      if (args.length === 0) {
        logger.info(message);
        return;
      }
      if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null && !Array.isArray(args[0])) {
        logger.info(message, args[0] as Record<string, unknown>);
        return;
      }
      logger.info(message, { args });
    },
  };
}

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
    log.error('Usage: <doru> <path/to/out/main/mcp.js> <project.doru>');
    process.exit(1);
  }

  const opener = new ProjectOpener(
    new NodeFileSystem(),
    { open: (path) => GenealogyStore.open(path) },
    projectLogger(log),
  );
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
    const server = new DoruMcpServer(backend, desktopPackage.version, log);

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
  log.error('mcp: fatal error', { error });
  process.exit(1);
});
