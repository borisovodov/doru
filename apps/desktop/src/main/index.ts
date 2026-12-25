import { BrowserWindow, app, nativeTheme, net, protocol } from 'electron';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RecentProjects } from '@doru/store';
import {
  flushWindowBeforeClose,
  forgetFlushedBeforeClose,
  hasFlushedBeforeClose,
  registerCloseGuardIpc,
} from './closeGuard';
import { watchSettings } from './settings';
import { registerChatIpc } from './ipc-chat';
import { registerLogsIpc } from './ipc-logs';
import { registerMenuIpc } from './ipc-menu';
import { registerProjectIpc } from './ipc-project';
import { broadcastAiSettingsChanged, registerSettingsIpc } from './ipc-settings';
import { registerLocalModelIpc } from './ipc-local-model';
import { stopDoruServer } from './doru-server';
import { registerThemeIpc } from './ipc-theme';
import { registerTreeIpc } from './ipc-tree';
import { log, loggerFor } from './log';
import { NodeFileSystem } from './filesystem';
import { openExternalPath, openProject } from './projects';
import { parseProtocolUrl } from './protocol-url';
import { closeAllRuntimes } from './runtime';
import { readSession } from './session';
import { pendingExternalPaths, projectWindows, recents } from './state';
import {
  ensureUserThemesDir,
  themeState,
  updateTitleBarOverlays,
  updateWindowBackgrounds,
  watchUserThemes,
} from './themes';
import { createWindow, iconPath, installMenu } from './windows';

// Observe uncaught exceptions without replacing Electron's own handler:
// monitor listeners run before uncaughtException and do not change the
// process survival or dialog behavior.
const mainLog = loggerFor('main');
process.on('uncaughtExceptionMonitor', (error, origin) => {
  mainLog.error('main: uncaught exception', { error, origin });
});
process.on('unhandledRejection', (reason) => {
  mainLog.error('main: unhandled rejection', { error: reason });
});
app.on('child-process-gone', (_event, details) => {
  mainLog.warn('child process gone', {
    type: details.type,
    serviceName: details.serviceName,
    reason: details.reason,
    exitCode: details.exitCode,
  });
});

// DORU_USER_DATA — the dev-run convention — wins over the default profile.
if (process.env['DORU_USER_DATA']) {
  app.setPath('userData', process.env['DORU_USER_DATA']);
}

registerProjectIpc();
registerTreeIpc();
registerChatIpc();
registerLogsIpc();
registerSettingsIpc();
registerLocalModelIpc();
registerThemeIpc();
registerMenuIpc();

protocol.registerSchemesAsPrivileged([{ scheme: 'doru-media', privileges: { secure: true, stream: true } }]);

function handleProtocolUrl(url: string): void {
  const projectPath = parseProtocolUrl(url);
  if (projectPath === null) {
    log.warn('malformed protocol url', url);
    return;
  }
  if (app.isReady()) {
    openExternalPath(projectPath);
  } else {
    pendingExternalPaths.push(projectPath);
  }
}

/**
 * Makes `setAsDefaultProtocolClient` work on Linux (Electron 44).
 *
 * Electron registers the scheme through g_app_info_set_as_default_for_type,
 * which identifies the app by the CHROME_DESKTOP environment variable — but
 * Electron never sets that variable itself (Chromium sets it only in its
 * ChromeBrowserMainParts, which Electron does not use). Without it the
 * registration silently does nothing and doru:// links never resolve.
 * The desktop entry is normally provided by the install channel (the
 * Homebrew cask writes org.doru.doru.desktop); for bare AppImage installs a
 * minimal entry is written here instead. The default-handler association is
 * then written to mimeapps.list directly — the file xdg-open consults —
 * instead of relying on GIO's desktop lookup. Flatpak registration happens
 * through the desktop entry exported to the host, so the sandbox is skipped.
 */
function prepareLinuxProtocolRegistration(): void {
  if (process.platform !== 'linux' || process.env['FLATPAK_ID']) {
    return;
  }
  const dataHome = process.env['XDG_DATA_HOME'] ?? join(homedir(), '.local', 'share');
  const desktopFile = join(dataHome, 'applications', 'org.doru.doru.desktop');
  if (!existsSync(desktopFile)) {
    mkdirSync(dirname(desktopFile), { recursive: true });
    // In dev the executable is the Electron binary itself and needs the app
    // directory as an argument to launch anything.
    const devArg = process.defaultApp && process.argv[1] ? ` "${process.argv[1].replace(/"/g, '\\"')}"` : '';
    writeFileSync(
      desktopFile,
      [
        '[Desktop Entry]',
        'Name=Dóru',
        `Exec="${process.execPath}"${devArg} %U`,
        'Terminal=false',
        'Type=Application',
        'MimeType=x-scheme-handler/doru;',
        '',
      ].join('\n'),
    );
  }
  // Electron's registration reads CHROME_DESKTOP, which Electron never sets
  // itself — point it at the desktop entry explicitly.
  process.env['CHROME_DESKTOP'] = 'org.doru.doru.desktop';
  const configHome = process.env['XDG_CONFIG_HOME'] ?? join(homedir(), '.config');
  const mimeappsFile = join(configHome, 'mimeapps.list');
  const entry = 'x-scheme-handler/doru=org.doru.doru.desktop';
  const existing = existsSync(mimeappsFile) ? readFileSync(mimeappsFile, 'utf8') : '';
  const lines = existing.split('\n').filter((line) => {
    const trimmed = line.trim();
    return trimmed !== entry && !trimmed.startsWith('x-scheme-handler/doru=');
  });
  while (lines[lines.length - 1] === '') {
    lines.pop();
  }
  if (!lines.some((line) => line.trim() === '[Default Applications]')) {
    lines.push('[Default Applications]');
  }
  lines.push(entry);
  writeFileSync(mimeappsFile, `${lines.join('\n')}\n`);
  log.info('registered doru:// as the default scheme handler', { desktopFile, mimeappsFile });
}

function extractPathArgs(argv: string[]): string[] {
  return argv.slice(1).filter((arg) => !arg.startsWith('-') && arg !== '.');
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  // A running instance received the second-instance event with our argv and
  // opens the link/file itself. Register no startup or teardown hooks here:
  // Electron defers a pre-ready quit() until after the ready event, so
  // anything registered below would run in the quitting instance too — its
  // window-close teardown used to overwrite the running instance's
  // session.json with an empty session.
  app.quit();
} else {
  // The doru:// protocol scheme — keep in sync with executableName in
  // electron-builder.yml.
  prepareLinuxProtocolRegistration();
  if (process.defaultApp && process.argv[1]) {
    app.setAsDefaultProtocolClient('doru', process.execPath, [process.argv[1]]);
  } else {
    app.setAsDefaultProtocolClient('doru');
  }

  app.on('open-url', (event, url) => {
    event.preventDefault();
    handleProtocolUrl(url);
  });

  app.on('second-instance', (_event, argv) => {
    const target =
      BrowserWindow.getFocusedWindow() ??
      projectWindows.values().next().value ??
      BrowserWindow.getAllWindows()[0] ??
      null;
    if (target) {
      if (target.isMinimized()) {
        target.restore();
      }
      target.focus();
    }
    for (const path of extractPathArgs(argv)) {
      if (path.startsWith('doru://')) {
        handleProtocolUrl(path);
      } else {
        openExternalPath(path);
      }
    }
  });

  app.on('open-file', (event, path) => {
    event.preventDefault();
    if (app.isReady()) {
      openExternalPath(path);
    } else {
      pendingExternalPaths.push(path);
    }
  });
}

if (gotLock) {
  registerCloseGuardIpc();
  void app
    .whenReady()
    .then(startApp)
    .catch((error: unknown) => {
      log.error('startup failed', error);
      app.exit(1);
    });

  app.on('will-quit', () => {
    closeAllRuntimes();
    void stopDoruServer();
  });

  let quitFlushPending = false;
  app.on('before-quit', (event) => {
    const windows = BrowserWindow.getAllWindows().filter((window) => !window.isDestroyed());
    if (windows.length === 0 || windows.every(hasFlushedBeforeClose)) {
      return;
    }
    event.preventDefault();
    if (quitFlushPending) {
      return;
    }
    quitFlushPending = true;
    void Promise.all(windows.map((window) => flushWindowBeforeClose(window))).then((results) => {
      quitFlushPending = false;
      if (results.every(Boolean)) {
        app.quit();
      } else {
        // A later quit must ask every window again; a successful flush from
        // this aborted attempt cannot authorize closing a window.
        forgetFlushedBeforeClose(windows);
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

const STAGED_MCP_PACKAGE = '{"type": "module"}\n';

function sameStagedFile(source: string, target: string): boolean {
  try {
    return statSync(source).size === statSync(target).size;
  } catch {
    return false;
  }
}

function replaceStagedFile(source: string, target: string): void {
  const temporary = `${target}.tmp-${process.pid}`;
  copyFileSync(source, temporary);
  renameSync(temporary, target);
}

function replaceStagedText(target: string, content: string): void {
  const temporary = `${target}.tmp-${process.pid}`;
  writeFileSync(temporary, content);
  renameSync(temporary, target);
}

/**
 * AppImage and Flatpak mount the app under a path that changes on every
 * launch (or is not a stable host path), so external MCP clients cannot
 * point at the entry inside app.asar. Stage the self-contained MCP bundle in
 * the stable user data directory on GUI startup.
 *
 * Chunks are published before mcp.js is atomically replaced, so a client
 * starting during an update sees either the old complete bundle or the new
 * complete bundle; stale chunks are removed on the next launch.
 */
function stageMcpEntry(): void {
  if (!process.env['APPIMAGE'] && !process.env['FLATPAK_ID']) {
    return;
  }
  try {
    const source = join(app.getAppPath(), 'out', 'main');
    const target = join(app.getPath('userData'), 'mcp');
    const sourceChunks = join(source, 'chunks');
    const targetChunks = join(target, 'chunks');
    mkdirSync(targetChunks, { recursive: true });

    const sourceMcp = join(source, 'mcp.js');
    const targetMcp = join(target, 'mcp.js');
    const chunkNames = readdirSync(sourceChunks);
    const currentChunks = new Set(chunkNames);
    let mcpMatches = false;
    try {
      mcpMatches = readFileSync(sourceMcp).equals(readFileSync(targetMcp));
    } catch {
      // Missing target: stage from scratch.
    }
    const missingChunks = chunkNames.filter(
      (name) => !sameStagedFile(join(sourceChunks, name), join(targetChunks, name)),
    );
    const packageTarget = join(target, 'package.json');
    let packageMatches = false;
    try {
      packageMatches = readFileSync(packageTarget, 'utf8') === STAGED_MCP_PACKAGE;
    } catch {
      // Missing target: write it below.
    }

    if (mcpMatches && missingChunks.length === 0 && packageMatches) {
      for (const name of readdirSync(targetChunks)) {
        if (!currentChunks.has(name)) {
          rmSync(join(targetChunks, name), { force: true });
        }
      }
      return;
    }

    for (const name of missingChunks) {
      replaceStagedFile(join(sourceChunks, name), join(targetChunks, name));
    }
    if (!packageMatches) {
      replaceStagedText(packageTarget, STAGED_MCP_PACKAGE);
    }
    if (!mcpMatches) {
      replaceStagedFile(sourceMcp, targetMcp);
    }
  } catch (error) {
    log.warn('could not stage the MCP entry', error);
  }
}

async function startApp(): Promise<void> {
  stageMcpEntry();
  ensureUserThemesDir();
  const fs = new NodeFileSystem();
  recents.current = new RecentProjects(fs, join(app.getPath('userData'), 'recent.json'));
  installMenu();

  if (process.platform === 'darwin' && app.dock && !app.isPackaged) {
    try {
      app.dock.setIcon(iconPath());
    } catch {
      log.warn('could not set the dock icon');
    }
  }

  protocol.handle('doru-media', (request) => {
    try {
      const url = new URL(request.url);
      const filePath = url.searchParams.get('path');
      if (!filePath) {
        return new Response('not found', { status: 404 });
      }
      return net.fetch(pathToFileURL(filePath).toString());
    } catch {
      return new Response('not found', { status: 404 });
    }
  });

  nativeTheme.on('updated', () => {
    updateTitleBarOverlays();
    updateWindowBackgrounds();
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send('theme:system-changed', { systemDark: nativeTheme.shouldUseDarkColors });
    }
  });
  // Settings.json edits and theme-file edits (drop/add/edit in the user
  // themes folder) both re-apply the theme live: window chrome plus the
  // renderer-side theme list and CSS.
  const onThemeChanged = (): void => {
    updateTitleBarOverlays();
    updateWindowBackgrounds();
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send('theme:settings-changed', themeState());
    }
  };
  watchSettings(() => {
    onThemeChanged();
    broadcastAiSettingsChanged();
  });
  watchUserThemes(onThemeChanged);

  const argvPaths = [...extractPathArgs(process.argv), ...pendingExternalPaths];
  if (argvPaths.length > 0) {
    for (const path of argvPaths) {
      if (path.startsWith('doru://')) {
        handleProtocolUrl(path);
      } else {
        openExternalPath(path);
      }
    }
  } else {
    const session = readSession();
    for (const path of session.paths) {
      await openProject({ path });
    }
    const activePath = session.activePath;
    if (activePath) {
      await openProject({ path: activePath });
      projectWindows.get(activePath)?.focus();
    }
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(null);
    }
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(null);
    }
  });
}
