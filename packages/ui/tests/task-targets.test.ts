import { describe, expect, it } from 'vitest';
import { TASK_LINK_TARGET_TYPES } from '@doru/domain';
import {
  resolveTargetRecord,
  taskTargetLabel,
  TASK_TARGET_TYPES,
  type TargetData,
} from '../src/domain/task/taskTargets';

const data: TargetData = {
  persons: [
    {
      id: 'P1',
      names: [
        {
          id: 'N1',
          givenName: 'Ivan',
          surname: 'Petrov',
        },
      ],
      sex: 'M',
      facts: [],
    },
  ],
  families: [
    {
      id: 'F1',
      partners: [],
      children: [],
      partnerLinks: [{ id: 'FP1', personId: 'P1' }],
      childLinks: [{ id: 'FC1', childId: 'P1' }],
    },
  ],
  sources: [],
  places: [{ id: 'PL1', place: 'Moscow' }],
  repositories: [],
  facts: [{ id: 'FA1', personId: 'P1', type: 'BIRT', addressId: 'A1' }],
  citations: [],
  media: [],
  tasks: [],
};

describe('TASK_TARGET_TYPES', () => {
  it('re-exports the core task link policy', () => {
    expect(TASK_TARGET_TYPES).toBe(TASK_LINK_TARGET_TYPES);
  });

  it('offers sources but not other tasks, media links, or notes', () => {
    expect(TASK_TARGET_TYPES).toContain('source');
    expect(TASK_TARGET_TYPES).not.toContain('task');
    expect(TASK_TARGET_TYPES).not.toContain('media_link');
    expect(TASK_TARGET_TYPES).not.toContain('note');
    expect(TASK_TARGET_TYPES).toContain('person');
    expect(TASK_TARGET_TYPES).not.toContain('citation');
    expect(TASK_TARGET_TYPES).not.toContain('repository');
  });
});

describe('resolveTargetRecord', () => {
  it('opens tab targets as themselves', () => {
    expect(resolveTargetRecord({ targetType: 'person', targetId: 'P1' }, data)).toEqual({
      targetType: 'person',
      targetId: 'P1',
    });
    expect(resolveTargetRecord({ targetType: 'family', targetId: 'F1' }, data)).toEqual({
      targetType: 'family',
      targetId: 'F1',
    });
  });

  it('follows sub-record targets to their owner', () => {
    expect(resolveTargetRecord({ targetType: 'fact', targetId: 'FA1' }, data)).toEqual({
      targetType: 'person',
      targetId: 'P1',
    });
  });

  it('does not resolve removed target types', () => {
    expect(resolveTargetRecord({ targetType: 'address', targetId: 'A1' }, data)).toBeUndefined();
    expect(resolveTargetRecord({ targetType: 'name', targetId: 'N1' }, data)).toBeUndefined();
    expect(resolveTargetRecord({ targetType: 'family_partner', targetId: 'FP1' }, data)).toBeUndefined();
    expect(resolveTargetRecord({ targetType: 'family_child', targetId: 'FC1' }, data)).toBeUndefined();
  });

  it('falls back to the raw target pair while a target is unresolved', () => {
    expect(taskTargetLabel('person', 'missing', data)).toBe('person:missing');
  });
});
