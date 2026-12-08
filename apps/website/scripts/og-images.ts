// Renders the marketing preview images from og-image.html: the website's
// OpenGraph cards (public/og-icon.png, public/og-shot.png) and the GitHub
// social preview (assets/social-preview.png). The design is rendered at 2x
// for crisp text with the repo's Electron binary (offscreen), then
// downscaled with sips (macOS). Run: npm run og-images -w @doru/website
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const electronPath = require('electron') as string;

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const websiteRoot = join(scriptsDir, '..');
const repoRoot = join(scriptsDir, '..', '..', '..');
const publicDir = join(websiteRoot, 'public');

const b64 = (path: string): string => readFileSync(path).toString('base64');

const template = readFileSync(join(scriptsDir, 'og-image.html'), 'utf8')
  .replaceAll('__FONT_B64__', b64(join(publicDir, 'fonts', 'berkshire-swash-latin-400-normal.woff2')))
  .replaceAll('__ICON_B64__', b64(join(repoRoot, 'apps', 'desktop', 'build', 'Icon-512@1x.png')))
  .replaceAll('__SHOT_B64__', b64(join(publicDir, 'screenshot.png')));

// Each target is rendered at 2x and downscaled to the conventional size for
// its surface. The GitHub social preview is 1280x640 and lives at the repo
// root, next to the README screenshot, instead of in the website's public dir.
const targets = [
  { name: 'og-icon', variant: 'icon', width: 2400, height: 1260, outWidth: 1200, outDir: publicDir },
  { name: 'og-shot', variant: 'shot', width: 2400, height: 1260, outWidth: 1200, outDir: publicDir },
  {
    name: 'social-preview',
    variant: 'social',
    width: 2560,
    height: 1280,
    outWidth: 1280,
    outDir: join(repoRoot, 'assets'),
  },
] as const;

const tmp = mkdtempSync(join(tmpdir(), 'doru-og-'));
const htmlPath = join(tmp, 'design.html');
writeFileSync(htmlPath, template);

const specs = targets.map(({ name, variant, width, height }) => ({ name, variant, width, height }));
const exitCode = await new Promise<number | null>((resolve) => {
  const child = spawn(electronPath, [join(scriptsDir, 'og-main.mjs'), htmlPath, tmp, JSON.stringify(specs)], {
    stdio: 'inherit',
  });
  child.on('exit', (code) => resolve(code));
});
if (exitCode !== 0) {
  rmSync(tmp, { recursive: true, force: true });
  process.exit(exitCode ?? 1);
}

for (const target of targets) {
  const src = join(tmp, `${target.name}.png`);
  const dest = join(target.outDir, `${target.name}.png`);
  try {
    execFileSync('sips', ['--resampleWidth', String(target.outWidth), src, '--out', dest], {
      stdio: 'inherit',
    });
  } catch {
    // No sips outside macOS: keep the 2x render as-is.
    writeFileSync(dest, readFileSync(src));
  }
  console.log(`${dest} written`);
}
rmSync(tmp, { recursive: true, force: true });
