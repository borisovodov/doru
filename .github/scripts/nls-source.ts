// A small lexer for the nls checks: drop comments while preserving the
// string, template and regex literals that may hold a MessageKey.

const REGEX_PREFIX_CHARS = new Set([
  '(',
  '[',
  '{',
  ',',
  ';',
  ':',
  '=',
  '!',
  '?',
  '&',
  '|',
  '+',
  '-',
  '*',
  '%',
  '^',
  '~',
]);

const REGEX_PREFIX_WORDS = new Set([
  'await',
  'case',
  'delete',
  'do',
  'else',
  'in',
  'instanceof',
  'new',
  'of',
  'return',
  'throw',
  'typeof',
  'void',
  'yield',
]);

/** Whether a `/` starts a regex literal rather than a division operator. */
function startsRegex(source: string, index: number): boolean {
  let cursor = index - 1;
  while (cursor >= 0 && /\s/.test(source[cursor] ?? '')) {
    cursor--;
  }
  if (cursor < 0) {
    return true;
  }
  const char = source[cursor] ?? '';
  if (char === '>' && source[cursor - 1] === '=') {
    return true;
  }
  if (REGEX_PREFIX_CHARS.has(char)) {
    return true;
  }
  if (!/[A-Za-z0-9_$]/.test(char)) {
    return false;
  }
  let start = cursor;
  while (start > 0 && /[A-Za-z0-9_$]/.test(source[start - 1] ?? '')) {
    start--;
  }
  return REGEX_PREFIX_WORDS.has(source.slice(start, cursor + 1));
}

/** Whether the `//` at `index` belongs to a URL scheme rather than a comment. */
function isUrlScheme(source: string, index: number): boolean {
  if (source[index - 1] !== ':') {
    return false;
  }
  let start = index - 2;
  while (start >= 0 && /[A-Za-z0-9+.-]/.test(source[start] ?? '')) {
    start--;
  }
  const scheme = source.slice(start + 1, index - 1).toLowerCase();
  return /^(?:https?|ftp|file|data|mailto|ssh|ws|wss|git(?:\+ssh|\+https)?)$/.test(scheme);
}

/**
 * Replaces `//` and block comments with spaces, preserving string, template
 * and regex literals and the line structure. A commented-out call must not
 * count as a key reference or trigger the dynamic-key check.
 */
export function stripComments(source: string): string {
  type State = 'code' | 'single' | 'double' | 'template' | 'regex' | 'line' | 'block';
  let state: State = 'code';
  let regexClass = false;
  let result = '';
  let index = 0;

  while (index < source.length) {
    const char = source[index] ?? '';
    const next = source[index + 1] ?? '';

    if (state === 'line') {
      if (char === '\n') {
        state = 'code';
        result += char;
      } else {
        result += ' ';
      }
      index++;
      continue;
    }

    if (state === 'block') {
      if (char === '*' && next === '/') {
        state = 'code';
        result += '  ';
        index += 2;
        continue;
      }
      result += char === '\n' ? '\n' : ' ';
      index++;
      continue;
    }

    if (state === 'single' || state === 'double' || state === 'template' || state === 'regex') {
      result += char;
      if (char === '\\') {
        const escaped = source.at(index + 1);
        if (escaped !== undefined) {
          result += escaped;
          index += 2;
          continue;
        }
      }
      if (state === 'regex') {
        if (char === '\n') {
          // A regex literal cannot span lines; recover from a division
          // operator that the prefix heuristic mistook for a regex.
          state = 'code';
          regexClass = false;
        } else if (char === '[') {
          regexClass = true;
        } else if (char === ']') {
          regexClass = false;
        } else if (char === '/' && !regexClass) {
          state = 'code';
        }
      } else if (
        (state === 'single' && char === "'") ||
        (state === 'double' && char === '"') ||
        (state === 'template' && char === '`')
      ) {
        state = 'code';
      }
      index++;
      continue;
    }

    if (char === "'") {
      state = 'single';
    } else if (char === '"') {
      state = 'double';
    } else if (char === '`') {
      state = 'template';
    } else if (char === '/' && next === '/' && !isUrlScheme(source, index)) {
      state = 'line';
      result += '  ';
      index += 2;
      continue;
    } else if (char === '/' && next === '*') {
      state = 'block';
      result += '  ';
      index += 2;
      continue;
    } else if (char === '/' && startsRegex(source, index)) {
      state = 'regex';
      regexClass = false;
    }
    result += char;
    index++;
  }

  return result;
}
