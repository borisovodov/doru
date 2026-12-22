import { describe, expect, it } from 'vitest';
import * as root from '../src/index';
import * as internal from '../src/internal';

describe('store entry boundary', () => {
  it('exposes only file-level classes and constants from the package root', () => {
    expect(typeof root.GenealogyStore).toBe('function');
    expect(typeof root.ProjectOpener).toBe('function');
    expect(typeof root.RecentProjects).toBe('function');
    expect('SqliteRecordRepository' in root).toBe(false);
    expect('OpQueue' in root).toBe(false);
    expect('addPersonOp' in root).toBe(false);
  });

  it('exposes repositories, ops and OpQueue only through the internal entry', () => {
    expect(typeof internal.SqliteRecordRepository).toBe('function');
    expect(typeof internal.OpQueue).toBe('function');
    expect(typeof internal.addPersonOp).toBe('function');
  });
});
