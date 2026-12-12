// The nls checks run on source with comments removed. The Oxc parser knows
// TSX, JSX text, strings, templates and regex literals, so `//` inside a URL
// or a string is not mistaken for a comment.
import { parseSync } from 'oxc-parser';

/** Replaces comments with spaces while preserving line positions. */
export function stripComments(filename: string, source: string): string {
  const { comments } = parseSync(filename, source);
  let result = source;
  for (const comment of [...comments].reverse()) {
    const commented = source.slice(comment.start, comment.end).replace(/[^\n]/g, ' ');
    result = result.slice(0, comment.start) + commented + result.slice(comment.end);
  }
  return result;
}
