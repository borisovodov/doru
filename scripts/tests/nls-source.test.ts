import { describe, expect, it } from 'vitest';
import { stripComments } from '../../.github/scripts/nls-source.ts';

describe('stripComments', () => {
  it('removes line and block comments', () => {
    const stripped = stripComments('probe.ts', "const key = 'chat.copy'; // chat.empty\n/* chat.empty */\n");
    expect(stripped).toContain("'chat.copy'");
    expect(stripped).not.toContain('chat.empty');
  });

  it('preserves strings, templates and regex literals', () => {
    const source = "const a = 'chat.copy'; const b = `chat.${kind}`; const r = /[\"']/;";
    expect(stripComments('probe.ts', source)).toBe(source);
  });

  it('does not let a regex literal swallow a following comment', () => {
    const stripped = stripComments('probe.ts', 'const r = /["]/; // chat.empty\n');
    expect(stripped).toContain('const r = /["]/;');
    expect(stripped).not.toContain('chat.empty');
  });

  it('does not treat division as a regex', () => {
    const stripped = stripComments('probe.ts', 'const x = a / b; // chat.empty\n');
    expect(stripped).not.toContain('chat.empty');
  });

  it('strips a line comment that starts right after a colon', () => {
    const stripped = stripComments('probe.ts', "const labels = { first:// chat.copied\n  'value',\n};\n");
    expect(stripped).not.toContain('chat.copied');
    expect(stripped).toContain("'value'");
  });

  it('strips a colon comment even when the property is named like a URL scheme', () => {
    const stripped = stripComments('probe.ts', "const labels = { http:// chat.copied\n  'value',\n};\n");
    expect(stripped).not.toContain('chat.copied');
    expect(stripped).toContain("'value'");
  });

  it('keeps URLs in strings and JSX text', () => {
    const source = "const url = 'https://example.com'; // chat.copied\nconst link = <p>https://example.com</p>;\n";
    const stripped = stripComments('probe.tsx', source);
    expect(stripped).toContain("'https://example.com'");
    expect(stripped).toContain('<p>https://example.com</p>');
    expect(stripped).not.toContain('chat.copied');
  });

  it('keeps JSX closing tags intact', () => {
    const stripped = stripComments('probe.tsx', 'const view = <div></div>; // chat.empty\n');
    expect(stripped).toContain('<div></div>');
    expect(stripped).not.toContain('chat.empty');
  });

  it('preserves line count', () => {
    const source = 'const a = 1;\n// b\n/* c\nd */\nconst e = 2;';
    expect(stripComments('probe.ts', source).split('\n')).toHaveLength(5);
  });
});
