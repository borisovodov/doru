import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createMcpLogger } from '../src/mcp/log';

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'doru-mcp-log-'));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function capture() {
  const lines: string[] = [];
  return {
    lines,
    stderr: (line: string): void => {
      lines.push(line);
    },
  };
}

const FIXED_DATE = new Date(2026, 11, 24, 12, 34, 56, 789);

describe('createMcpLogger', () => {
  it('formats, redacts and truncates records into single lines', () => {
    withTempDir((dir) => {
      const file = join(dir, 'doru.log');
      const output = capture();
      const logger = createMcpLogger({
        env: { DORU_LOG_LEVEL: 'debug', DORU_LOG_FILE: file },
        stderr: output.stderr,
        now: () => FIXED_DATE,
      });

      logger.warn('tool failed Bearer sk-secret-token', {
        authorization: 'Authorization: Basic dXNlcjpwYXNz',
        url: 'http://example.test/?api_key=key-123&token=tok-456',
        line: '\u001b[31mred\u001b[0m\nnext',
        long: 'x'.repeat(20000),
      });

      expect(output.lines).toHaveLength(1);
      const line = output.lines[0] ?? '';
      expect(line).toMatch(/^\[2026-12-24 12:34:56\.789\] \[warn\] \[mcp\] /);
      expect(line).toContain('Bearer [REDACTED]');
      expect(line).not.toContain('sk-secret-token');
      expect(line).not.toContain('dXNlcjpwYXNz');
      expect(line).toContain('api_key=[REDACTED]');
      expect(line).toContain('token=[REDACTED]');
      expect(line).toContain('red next');
      expect(line).not.toContain('\u001b');
      expect(line).not.toContain('\n');
      expect(line).toContain('[truncated]');
      expect(line.length).toBeLessThan(20_000);
      expect(readFileSync(file, 'utf8')).toBe(`${line}\n`);
    });
  });

  it('filters by DORU_LOG_LEVEL and defaults to warn', () => {
    withTempDir((dir) => {
      const file = join(dir, 'doru.log');
      const output = capture();
      const defaultLogger = createMcpLogger({
        env: { DORU_LOG_FILE: file },
        stderr: output.stderr,
        now: () => FIXED_DATE,
      });
      defaultLogger.debug('debug hidden');
      defaultLogger.info('info hidden');
      defaultLogger.warn('warn visible');
      defaultLogger.error('error visible');

      const debugOutput = capture();
      const debugLogger = createMcpLogger({
        env: { DORU_LOG_LEVEL: 'debug' },
        stderr: debugOutput.stderr,
        now: () => FIXED_DATE,
      });
      debugLogger.debug('debug visible');

      const content = readFileSync(file, 'utf8');
      expect(content).toContain('warn visible');
      expect(content).toContain('error visible');
      expect(content).not.toContain('debug hidden');
      expect(content).not.toContain('info hidden');
      expect(output.lines.map((line) => line.split('] ')[3])).toEqual(['warn visible', 'error visible']);
      expect(debugOutput.lines).toHaveLength(1);
      expect(debugOutput.lines[0]).toContain('debug visible');
    });
  });

  it('appends to an existing log file without truncating it', () => {
    withTempDir((dir) => {
      const file = join(dir, 'doru.log');
      writeFileSync(file, 'existing line\n');
      const output = capture();
      const logger = createMcpLogger({
        env: { DORU_LOG_FILE: file },
        stderr: output.stderr,
        now: () => FIXED_DATE,
      });
      logger.error('appended error');
      const content = readFileSync(file, 'utf8');
      expect(content.startsWith('existing line\n')).toBe(true);
      expect(content).toContain('[error] [mcp] appended error');
      expect(content.trimEnd().split('\n')).toHaveLength(2);
    });
  });

  it('falls back to stderr and disables the file sink once when the file cannot be written', () => {
    withTempDir((dir) => {
      const missingFile = join(dir, 'missing-dir', 'doru.log');
      const output = capture();
      const logger = createMcpLogger({
        env: { DORU_LOG_FILE: missingFile },
        stderr: output.stderr,
        now: () => FIXED_DATE,
      });
      logger.warn('first warning');
      logger.warn('second warning');

      expect(output.lines.filter((line) => line.includes('first warning'))).toHaveLength(1);
      expect(output.lines.filter((line) => line.includes('second warning'))).toHaveLength(1);
      const notices = output.lines.filter((line) => line.includes('could not write log file'));
      expect(notices).toHaveLength(1);
      expect(notices[0]).toContain('[warn] [mcp]');
    });
  });

  it('keeps logging to stderr with no file sink when DORU_LOG_FILE is unset', () => {
    const output = capture();
    const logger = createMcpLogger({ env: {}, stderr: output.stderr, now: () => FIXED_DATE });
    logger.error('only stderr');
    expect(output.lines).toHaveLength(1);
    expect(output.lines[0]).toContain('[error] [mcp] only stderr');
  });
});
