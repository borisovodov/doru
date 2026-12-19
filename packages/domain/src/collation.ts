/**
 * Locale-aware, natural text ordering shared by the sidebar lists. The
 * collator follows the runtime's default locale (the OS locale in Electron),
 * handles Cyrillic and Latin alphabets, and `numeric` orders embedded numbers
 * naturally.
 */
const collator = new Intl.Collator(undefined, { numeric: true });

/** Compares two text values in locale-aware natural order. */
export function compareText(left: string, right: string): number {
  return collator.compare(left, right);
}

/**
 * Compares optional list labels: surrounding whitespace is ignored and an
 * empty label sorts after every non-empty one.
 */
export function compareLabels(left: string, right: string): number {
  const a = left.trim();
  const b = right.trim();
  if (a === '' || b === '') {
    return a === b ? 0 : a === '' ? 1 : -1;
  }
  return collator.compare(a, b);
}
