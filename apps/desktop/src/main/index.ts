import { BrowserWindow, app, nativeTheme, net, protocol } from 'electron';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { DoruMcpServer, TreeMcpBackend } from '@doru/agent-tools';
import { RecentProjects } from '@doru/store';
import {
  flushWindowBeforeClose,
  forgetFlushedBeforeClose,
  hasFlushedBeforeClose,
  registerCloseGuardIpc,
} from './closeGuard';
import { watchSettings } from './settings';
import { registerChatIpc } from './ipc-chat';
import { registerMenuIpc } from './ipc-menu';
import { registerProjectIpc } from './ipc-project';
import { broadcastAiSettingsChanged, registerSettingsIpc } from './ipc-settings';
import { registerLocalModelIpc } from './ipc-local-model';
import { stopDoruServer } from './doru-server';
import { registerThemeIpc } from './ipc-theme';
import { registerTreeIpc } from './ipc-tree';
import { log } from './log';
import { NodeFileSystem } from './filesystem';
import { openExternalPath, openProject } from './projects';
import { parseProtocolUrl } from './protocol-url';
import { closeAllRuntimes, ensureRuntime } from './runtime';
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

function parseMcpServerArg(argv: string[]): string | null {
  const index = argv.indexOf('--mcp-server');
  if (index === -1) {
    return null;
  }
  return argv[index + 1] ?? null;
}

// MCP server mode (`--mcp-server`) is a headless helper process that ACP
// agents and external MCP clients spawn next to the GUI. It must not fight
// the GUI over the single-instance lock, and it stays headless: no protocol
// registration, no menu, no dock icon, no windows. Because LaunchServices
// routes a user's app launch to any running instance of the bundle, the
// helper forwards activations, file opens and doru:// links to a fresh GUI
// instance instead of letting them die in the helper.
const mcpProject = parseMcpServerArg(process.argv);

// Packaged builds are LSUIElement (see electron-builder.yml): macOS never
// registers a Dock icon before the main process knows which mode it is in.
// Dev builds still run inside Electron's regular bundle, so the helper hides
// its icon as early as possible — `whenReady` is late enough for the icon to
// appear for a few frames.
if (mcpProject) {
  app.dock?.hide();
}

// The helper serves the tree over stdio only, so the GUI's userData holds
// nothing it needs — and sharing it has a real cost: Chromium profile files
// (the Local Storage leveldb lock, Network Persistent State, Trust Tokens)
// are exclusive per profile, so concurrent helpers serializing on one
// userData stall new instances for tens of seconds and blow MCP startup
// timeouts. Give every helper a private throwaway profile instead; the
// scratch dir is removed on clean exit and survives a crash (with doru.log)
// for post-mortem debugging. DORU_USER_DATA — the dev-run convention — wins.
let mcpScratchUserData: string | null = null;
if (process.env['DORU_USER_DATA']) {
  app.setPath('userData', process.env['DORU_USER_DATA']);
} else if (mcpProject) {
  mcpScratchUserData = mkdtempSync(join(tmpdir(), 'doru-mcp-'));
  app.setPath('userData', mcpScratchUserData);
}

/**
 * Removes the helper's throwaway userData profile. Runs on `will-quit` and
 * again on `exit`, but Chromium utility processes can recreate a few profile
 * files even after the main process is gone, so the detached reaper spawned
 * by the `exit` handler is what normally reclaims the directory.
 */
function removeMcpScratchUserData(): void {
  if (!mcpScratchUserData) {
    return;
  }
  try {
    rmSync(mcpScratchUserData, { recursive: true, force: true });
  } catch {
    // Best effort: stale scratch dirs are reclaimed by the OS temp cleanup
    // on its own schedule.
  }
}

process.on('exit', () => {
  removeMcpScratchUserData();
  // Chromium utility processes can recreate profile files after the main
  // process is gone, so the final pass is a detached node script that sweeps
  // the directory once the helpers have been killed (ELECTRON_RUN_AS_NODE
  // turns our own binary into a plain node runtime — no extra dependencies).
  if (mcpScratchUserData) {
    try {
      const script =
        `setTimeout(() => { try { require('fs').rmSync(${JSON.stringify(mcpScratchUserData)}, ` +
        `{ recursive: true, force: true }); } catch {} }, 3000);`;
      spawn(process.execPath, ['-e', script], {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        detached: true,
        stdio: 'ignore',
      }).unref();
    } catch {
      // Best effort: stale scratch dirs are reclaimed by the OS temp cleanup
      // on its own schedule.
    }
  }
});

/**
 * Spawns a GUI instance of the app, used by the MCP helper to forward a
 * user's launch. LaunchServices routes an app-icon click or a file open to
 * an already-running instance of the bundle — which can be a headless MCP
 * helper, and a helper that swallowed the event would leave the user with
 * no window. The helper holds no single-instance lock, so the spawned
 * instance either becomes the GUI or, when a GUI already runs, quits and
 * forwards its argv through the running instance's second-instance handler.
 */
function spawnGuiInstance(args: string[]): void {
  // In dev the executable is the Electron binary and needs the app
  // directory as an argument (the same convention as the Linux desktop
  // entry above).
  const devArgs = process.defaultApp && process.argv[1] ? [process.argv[1]] : [];
  try {
    spawn(process.execPath, [...devArgs, ...args], {
      detached: true,
      stdio: 'ignore',
    }).unref();
  } catch {
    log.warn('could not spawn a GUI instance for a forwarded launch');
  }
}

registerProjectIpc();
registerTreeIpc();
registerChatIpc();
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

const gotLock = mcpProject !== null || app.requestSingleInstanceLock();
if (!gotLock) {
  // A running instance received the second-instance event with our argv and
  // opens the link/file itself. Register no startup or teardown hooks here:
  // Electron defers a pre-ready quit() until after the ready event, so
  // anything registered below would run in the quitting instance too — its
  // window-close teardown used to overwrite the running instance's
  // session.json with an empty session.
  app.quit();
} else if (!mcpProject) {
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
  // A failed startup must not leave a zombie process: an MCP helper that
  // rejects here would otherwise hang forever (never serving stdio) and the
  // client would wait out its whole startup timeout.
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
    removeMcpScratchUserData();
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

async function startApp(): Promise<void> {
  if (mcpProject) {
    // Headless helper: open the tree, serve the shared toolset over stdio,
    // and stay out of everything GUI (no menu, no dock icon, no windows).
    // The dock icon is already hidden above, before `whenReady`.
    // LaunchServices (Dock icon, Launchpad, `open`, Finder file opens)
    // routes a user's launch to an already-running instance of the bundle —
    // which can be this headless helper. Forward activations, file opens
    // and doru:// links to a fresh GUI instance instead of swallowing them;
    // the GUI owns the single-instance lock, so repeated forwards collapse
    // into one focused window.
    app.on('activate', () => {
      spawnGuiInstance([]);
    });
    app.on('open-file', (event, path) => {
      event.preventDefault();
      spawnGuiInstance([path]);
    });
    app.on('open-url', (event, url) => {
      event.preventDefault();
      spawnGuiInstance([url]);
    });
    const { runtime } = await ensureRuntime(mcpProject);
    const backend = new TreeMcpBackend(runtime.service);
    const server = new DoruMcpServer(backend, app.getVersion());
    // The MCP SDK's stdio transport does not listen for stdin `end`, so a
    // client hangup would otherwise leave the helper running forever. A clean
    // quit removes the scratch userData profile in the will-quit handler.
    process.stdin.on('end', () => {
      app.quit();
    });
    await server.connect(new StdioServerTransport());
    log.info(`Dóru MCP server started for ${mcpProject}`);
    return;
  }

  // The packaged bundle is LSUIElement, so macOS starts every launch without
  // a Dock icon. A GUI launch restores the regular app policy; an MCP helper
  // stays an accessory app and never flashes in the Dock.
  if (process.platform === 'darwin') {
    app.setActivationPolicy('regular');
    void app.dock?.show();
  }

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
