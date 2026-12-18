// Localization guard: fails when the nls layer is inconsistent.
//
// Checks:
//   1. Bundle parity — every key in the English bundle exists, is non-empty
//      and uses the same {n} placeholders in every other locale; no keys may
//      exist only in a non-English locale; no duplicate keys per file.
//   2. Key usage — every English key must be referenced from TypeScript or
//      TSX as a string literal; comments are ignored. Interpolated template
//      literals passed directly to nls.t are rejected because they bypass the
//      check. `--fix` prunes unused keys from every bundle (`npm run fix:nls`).
//   3. Hardcoded user-facing strings in UI code — literal JSX text and
//      literal `title` / `placeholder` / `alt` / `aria-label` attributes must
//      go through the nls layer. Main-process presentation calls (`show*`
//      helpers and Electron dialog calls) must not receive raw string
//      literals. Escape hatch: a `nls-ignore` comment on the same or previous
//      line; `nls-ignore-file` in the first lines of a file disables the file
//      entirely.
//
// Usage: node .github/scripts/check-nls.ts [--fix] (wired as `npm run check:nls`)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findHardcodedPresentationStrings, stripComments } from './nls-source.ts';

// The script lives in .github/scripts, two directories below the repo root.
const currentFile = fileURLToPath(import.meta.url);
const root = dirname(dirname(dirname(currentFile)));
const localesDir = join(root, 'packages', 'platform', 'src', 'nls', 'locales');
const uiDirs = [
  join(root, 'apps', 'desktop', 'src', 'renderer'),
  join(root, 'packages', 'workbench', 'src'),
  join(root, 'packages', 'features', 'src'),
  join(root, 'packages', 'ui', 'src'),
];

interface Finding {
  file: string;
  line: number;
  message: string;
}

const findings: Finding[] = [];

const report = (file: string, line: number, message: string): void => {
  findings.push({ file, line, message });
};

const SKIP_DIRS = new Set([
  '.git',
  '.vite',
  '.vitepress',
  'corpus-run',
  'coverage',
  'dist',
  'node_modules',
  'out',
  'playwright-report',
  'release',
  'test-results',
]);

function walk(dir: string): string[] {
  if (!existsSync(dir)) {
    return [];
  }
  const result: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) {
      continue;
    }
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...walk(path));
    } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
      result.push(path);
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// 1. Bundle parity
// ---------------------------------------------------------------------------

const locales = readdirSync(localesDir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.slice(0, -'.json'.length));

if (!locales.includes('en')) {
  console.error(`check-nls: no English bundle in ${localesDir}`);
  process.exit(1);
}

const bundles = new Map<string, Record<string, string>>();

for (const locale of locales) {
  const path = join(localesDir, `${locale}.json`);
  const raw = readFileSync(path, 'utf8');
  bundles.set(locale, JSON.parse(raw) as Record<string, string>);

  // Duplicate keys survive JSON.parse silently — detect them in the raw text.
  const seen = new Set<string>();
  for (const line of raw.split('\n')) {
    const match = /^\s*"([^"]+)"\s*:/.exec(line);
    if (!match) {
      continue;
    }
    const key = match[1] ?? '';
    if (seen.has(key)) {
      report(path, 0, `duplicate key "${key}"`);
    }
    seen.add(key);
  }
}

const en = bundles.get('en') ?? {};
const enKeys = new Set(Object.keys(en));

for (const locale of locales.filter((name) => name !== 'en')) {
  const bundle = bundles.get(locale) ?? {};
  const path = join(localesDir, `${locale}.json`);
  for (const key of enKeys) {
    const english = en[key] ?? '';
    const value = bundle[key];
    if (value === undefined) {
      report(path, 0, `missing translation for "${key}" (English: "${english}")`);
      continue;
    }
    if (value.trim() === '') {
      report(path, 0, `empty translation for "${key}" (English: "${english}")`);
      continue;
    }
    const englishSlots = [...(english.match(/\{\d+\}/g) ?? [])].sort();
    const localeSlots = [...(value.match(/\{\d+\}/g) ?? [])].sort();
    if (englishSlots.join() !== localeSlots.join()) {
      report(
        path,
        0,
        `placeholder mismatch for "${key}": English uses ${englishSlots.join(', ') || 'none'}, ` +
          `"${locale}" uses ${localeSlots.join(', ') || 'none'}`,
      );
    }
  }
  for (const key of Object.keys(bundle)) {
    if (!enKeys.has(key)) {
      report(path, 0, `key "${key}" is not present in the English bundle`);
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Unused and dynamic keys
// ---------------------------------------------------------------------------

const usageFiles = walk(root).filter(
  (file) => !file.endsWith('.d.ts') && file !== currentFile && !file.endsWith(join('src', 'notices', 'generated.ts')),
);
const usageSources = usageFiles.map((file) => ({
  file,
  content: stripComments(file, readFileSync(file, 'utf8')),
}));

// Template-built keys cannot be checked statically: reject them outright and
// point the author at a typed MessageKey map instead.
for (const { file, content } of usageSources) {
  for (const match of content.matchAll(/\bnls\.t\(\s*`[^`]*\$\{/g)) {
    const line = content.slice(0, match.index).split('\n').length;
    report(relative(root, file), line, 'dynamic nls key — use a static MessageKey map');
  }
}

const unusedKeys = [...enKeys].filter(
  (key) =>
    !usageSources.some(
      ({ content }) => content.includes(`'${key}'`) || content.includes(`"${key}"`) || content.includes(`\`${key}\``),
    ),
);

const enPath = join(localesDir, 'en.json');

if (unusedKeys.length > 0 && process.argv.includes('--fix')) {
  for (const locale of locales) {
    const bundle = bundles.get(locale) ?? {};
    for (const key of unusedKeys) {
      Reflect.deleteProperty(bundle, key);
    }
    writeFileSync(join(localesDir, `${locale}.json`), `${JSON.stringify(bundle, null, 2)}\n`);
  }
  console.log(`check-nls: removed ${unusedKeys.length} unused key(s) from ${locales.length} bundles`);
} else {
  for (const key of unusedKeys) {
    report(enPath, 0, `unused key "${key}" — run npm run fix:nls`);
  }
}

// ---------------------------------------------------------------------------
// 3. Hardcoded user-facing strings in UI code
// ---------------------------------------------------------------------------

const USER_FACING_ATTRS = ['title', 'placeholder', 'alt', 'aria-label'];
const hasLetters = (text: string): boolean => /\p{L}/u.test(text);

const files = [
  ...new Set(
    uiDirs.flatMap((dir) =>
      walk(dir).filter(
        (file) =>
          !file.endsWith('.d.ts') &&
          !file.includes('.test.') &&
          !file.includes('.spec.') &&
          !file.includes('.demo.') &&
          !file.endsWith(join('src', 'nls.ts')),
      ),
    ),
  ),
];

// A finding is cancelled by `nls-ignore` on the same line or the line before.
const isIgnored = (lines: string[], index: number): boolean =>
  lines[index]?.includes('nls-ignore') === true || lines[index - 1]?.includes('nls-ignore') === true;

for (const file of files) {
  const content = readFileSync(file, 'utf8');
  const lines = content.split('\n');
  if (lines.slice(0, 20).some((line) => line.includes('nls-ignore-file'))) {
    continue;
  }
  const display = relative(root, file);

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? '';

    // Literal user-facing attributes: title="…", placeholder='…', alt={"…"}.
    // Expressions ({name}, {nls.t(…)}) are not literals and stay unflagged.
    const attributePattern = new RegExp(
      `\\b(${USER_FACING_ATTRS.join('|')})\\s*=\\s*(?:"([^"]+)"|'([^']+)'|\\{["']\\s*([^"']+?)\\s*["']\\})`,
      'g',
    );
    for (const match of line.matchAll(attributePattern)) {
      const value = match[2] ?? match[3] ?? match[4] ?? '';
      if (hasLetters(value) && !isIgnored(lines, index)) {
        report(display, index + 1, `hardcoded ${match[1]}="${value}" — use nls.t('…')`);
      }
    }

    // Same-line JSX text: >text</ where the text has letters and no markup.
    // Requiring the closing `</` keeps generic code like `=> Promise<T>` out.
    const textPattern = />((?:[^<>{}]|\s)*?)<\//g;
    for (const match of line.matchAll(textPattern)) {
      const text = match[1] ?? '';
      if (hasLetters(text) && !isIgnored(lines, index)) {
        report(display, index + 1, `hardcoded JSX text "${text.trim()}" — use nls.t('…')`);
      }
    }
  }
}

// Main-process dialogs and message helpers take human-readable text too.
const mainFiles = walk(join(root, 'apps', 'desktop', 'src', 'main')).filter(
  (file) => !file.endsWith('.d.ts') && !file.includes('.test.') && !file.includes('.spec.'),
);
for (const file of mainFiles) {
  const content = readFileSync(file, 'utf8');
  const lines = content.split('\n');
  if (lines.slice(0, 20).some((line) => line.includes('nls-ignore-file'))) {
    continue;
  }
  const display = relative(root, file);
  for (const finding of findHardcodedPresentationStrings(file, content)) {
    if (!isIgnored(lines, finding.line - 1)) {
      report(display, finding.line, `hardcoded user-facing string "${finding.text}" — use nls.t('…')`);
    }
  }
}

// ---------------------------------------------------------------------------

if (findings.length > 0) {
  for (const { file, line, message } of findings) {
    console.error(`${line > 0 ? `${file}:${line}` : file}: ${message}`);
  }
  console.error(`check-nls: ${findings.length} problem(s)`);
  process.exit(1);
}
console.log('check-nls: ok');
