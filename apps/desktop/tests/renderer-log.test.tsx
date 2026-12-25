import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorDetails } from '../src/renderer/src/error-details';
import { log } from '../src/renderer/src/log';

const originalDoru = window.doru;

describe('renderer log port', () => {
  let spy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    spy = vi.fn();
    window.doru = { log: spy } as unknown as typeof window.doru;
  });

  afterEach(() => {
    window.doru = originalDoru;
  });

  it('bounds long messages and oversized contexts before IPC', () => {
    log.error('x'.repeat(10_000), { stack: 'y'.repeat(40_000) });

    expect(spy).toHaveBeenCalledTimes(1);
    const [level, message, context] = spy.mock.calls[0] as [string, string, Record<string, unknown>];
    expect(level).toBe('error');
    expect(message.length).toBeLessThanOrEqual(4096);
    expect(message).toContain('[truncated]');
    expect(JSON.stringify(context).length).toBeLessThanOrEqual(16 * 1024);
    expect(JSON.stringify(context)).toContain('[truncated]');
  });

  it('passes small contexts unchanged and handles cyclic contexts', () => {
    log.warn('small', { error: 'boom' });
    expect(spy.mock.calls[0]?.[2]).toEqual({ error: 'boom' });

    const cyclic: Record<string, unknown> = {};
    cyclic['self'] = cyclic;
    log.error('cyclic', cyclic);
    expect(spy.mock.calls[1]?.[2]).toEqual({ detail: '[unserializable context]' });
  });

  it('normalizes non-Error values for error details', () => {
    expect(errorDetails(null)).toEqual({ name: 'Error', message: 'null' });
    expect(errorDetails('boom')).toEqual({ name: 'Error', message: 'boom' });
    expect(errorDetails(new TypeError('bad'))).toMatchObject({ name: 'TypeError', message: 'bad' });
    expect(errorDetails(Object.create(null))).toEqual({ name: 'Error', message: '[unprintable error]' });
    expect(errorDetails({ toString: 'bad' })).toEqual({ name: 'Error', message: '[unprintable error]' });
  });
});
