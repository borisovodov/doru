import { describe, expect, it } from 'vitest';
import { stripComments } from '../../.github/scripts/nls-source.ts';

describe('stripComments', () => {
  it('removes line and block comments', () => {
    const stripped = stripComments("const key = 'chat.copy'; // chat.empty\n/* chat.empty */\n");
    expect(stripped).toContain("'chat.copy'");
    expect(stripped).not.toContain('chat.empty');
  });

  it('preserves strings, templates and regex literals', () => {
    const source = "const a = 'chat.copy'; const b = `chat.${kind}`; const r = /[\"']/;";
    expect(stripComments(source)).toBe(source);
  });

  it('does not let a regex literal swallow a following comment', () => {
    const stripped = stripComments('const r = /["]/; // chat.empty\n');
    expect(stripped).toContain('const r = /["]/;');
    expect(stripped).not.toContain('chat.empty');
  });

  it('does not treat division as a regex', () => {
    const stripped = stripComments('const x = a / b; // chat.empty\n');
    expect(stripped).not.toContain('chat.empty');
  });

  it('keeps JSX closing tags intact', () => {
    const stripped = stripComments('const view = <div></div>; // chat.empty\n');
    expect(stripped).toContain('<div></div>');
    expect(stripped).not.toContain('chat.empty');
  });

  it('preserves line count', () => {
    expect(stripComments('a\n// b\n/* c\nd */\ne').split('\n')).toHaveLength(5);
  });
});
