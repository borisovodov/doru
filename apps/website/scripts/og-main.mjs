// Electron main for the marketing image renderer. Invoked by
// scripts/og-images.ts with a JSON list of targets: renders the design page
// for each variant at the target's 2x size via offscreen rendering.
import { app, BrowserWindow } from 'electron';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , htmlPath, outDir, specsJson] = process.argv;
const targets = JSON.parse(specsJson);

app.disableHardwareAcceleration();
// Keep the throwaway Electron profile out of ~/Library/Application Support
// and clear of the app's single-instance lock.
app.setPath('userData', join(outDir, 'user-data'));
mkdirSync(outDir, { recursive: true });

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout: ${label}`)), ms)),
  ]);
}

async function render(win, name, variant) {
  const url = `${pathToFileURL(htmlPath).href}?variant=${variant}`;
  await withTimeout(win.loadURL(url), 20000, `load ${name}`);
  // The wordmark is a self-hosted webfont; wait until it is in use before
  // capturing, then give layout a beat to settle.
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)');
  await new Promise((resolve) => setTimeout(resolve, 150));
  const image = await win.webContents.capturePage();
  writeFileSync(join(outDir, `${name}.png`), image.toPNG());
}

app.whenReady().then(async () => {
  const [first] = targets;
  // One window, resized per target: creating and destroying several
  // offscreen windows in a row fails to load the second page on macOS.
  const win = new BrowserWindow({
    width: first.width,
    height: first.height,
    useContentSize: true,
    show: false,
    frame: false,
    webPreferences: { offscreen: true },
  });
  try {
    for (const { name, variant, width, height } of targets) {
      win.setContentSize(width, height);
      await render(win, name, variant);
    }
    console.log(`og images rendered to ${outDir}`);
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
