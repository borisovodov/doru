import { describe, expect, it } from 'vitest';
import { formatLogMessage, isBoundedLogContext, MAX_LOG_CONTEXT_LENGTH } from '../src/main/log-format';

describe('formatLogMessage redaction', () => {
  it('redacts quoted credential values containing spaces, commas and escapes', () => {
    expect(formatLogMessage('password="my secret"')).toBe('password="[REDACTED]"');
    expect(formatLogMessage('password="my,secret"')).toBe('password="[REDACTED]"');
    expect(formatLogMessage('password="a\\"b c"')).toBe('password="[REDACTED]"');
    expect(formatLogMessage('{"password":"my secret"}')).toBe('{"password":"[REDACTED]"}');
    expect(formatLogMessage('password=simple')).toBe('password=[REDACTED]');
    expect(formatLogMessage('done', { password: 'my secret' })).toBe('done {"password":"[REDACTED]"}');
  });

  it('redacts quoted credentials truncated before the closing quote', () => {
    expect(formatLogMessage('password="my secret')).toBe('password="[REDACTED]"');
    expect(formatLogMessage('{"password":"my secret')).toContain('[REDACTED]');
    expect(formatLogMessage("token='abc,def")).not.toContain('abc,def');
  });

  it('redacts registered secrets with backslashes and quotes before JSON escaping', () => {
    const secrets = ['opaque\\credential', 'quoted"secret'];
    const error = new Error('failure opaque\\credential');
    const output = formatLogMessage('failed quoted"secret', { nested: { value: 'x quoted"secret y' }, error }, secrets);
    expect(output).toContain('[REDACTED]');
    expect(output).not.toContain('opaque');
    expect(output).not.toContain('quoted');
    expect(output).not.toContain('credential');

    const escapedDetail = JSON.stringify({ error: 'failure opaque\\credential' });
    const bounded = formatLogMessage('failed', { detail: escapedDetail }, secrets);
    expect(bounded).toContain('[REDACTED]');
    expect(bounded).not.toContain('opaque');
    expect(bounded).not.toContain('credential');
  });
});

describe('isBoundedLogContext', () => {
  it('accepts small nested objects and arrays', () => {
    expect(isBoundedLogContext({ name: 'Error', message: 'boom', stack: 'at x', list: [1, 'a'] })).toBe(true);
    expect(isBoundedLogContext({ a: 1, b: 2, c: 3 })).toBe(true);
  });

  it('rejects shared references, cycles and excessive size', () => {
    const shared = { value: 1 };
    expect(isBoundedLogContext({ a: shared, b: shared })).toBe(false);
    expect(isBoundedLogContext({ value: 1n })).toBe(false);
    const cyclic: Record<string, unknown> = {};
    cyclic['self'] = cyclic;
    expect(isBoundedLogContext(cyclic)).toBe(false);
    expect(isBoundedLogContext({ value: 'x'.repeat(MAX_LOG_CONTEXT_LENGTH) })).toBe(false);

    let deep: unknown = 'leaf';
    for (let index = 0; index < 10; index += 1) {
      deep = { next: deep };
    }
    expect(isBoundedLogContext(deep)).toBe(false);

    const wide: Record<string, number> = {};
    for (let index = 0; index < 300; index += 1) {
      wide[`key${index}`] = index;
    }
    expect(isBoundedLogContext(wide)).toBe(false);
  });
});
