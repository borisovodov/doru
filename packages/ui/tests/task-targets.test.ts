import { describe, expect, it } from 'vitest';
import { TASK_LINK_TARGET_TYPES } from '@doru/core/model';
import { resolveTargetRecord, TASK_TARGET_TYPES, type TargetData } from '../src/domain/task/taskTargets';

const data: TargetData = {
  persons: [
    {
      id: 'P1',
      names: [
        {
          id: 'N1',
          given: 'Ivan',
          surname: 'Petrov',
          parts: [{ id: 'NP1', kind: 'given', value: 'Ivan', position: 0 }],
        },
      ],
      sex: 'M',
      addressId: 'A1',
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
      marriageStatuses: [{ id: 'FMS1', status: 'married' }],
    },
  ],
  sources: [],
  places: [
    {
      id: 'PL1',
      names: [{ id: 'PN1', kind: 'official', position: 0, value: 'Moscow' }],
      hierarchy: [{ id: 'PH1', parentId: 'PL1', type: 'administrative' }],
    },
  ],
  repositories: [],
  facts: [{ id: 'FA1', personId: 'P1', tag: 'BIRT' }],
  citations: [],
  media: [],
  submitters: [],
  addresses: [{ id: 'A1', lines: [{ id: 'AL1', value: '3 Sadovaya Street' }] }],
  associations: [{ id: 'AS1', personId: 'P1', otherPersonId: 'P1' }],
  tasks: [],
};

describe('TASK_TARGET_TYPES', () => {
  it('re-exports the core task link policy', () => {
    expect(TASK_TARGET_TYPES).toBe(TASK_LINK_TARGET_TYPES);
  });

  it('offers sources but not other tasks, submitters, or notes', () => {
    expect(TASK_TARGET_TYPES).toContain('source');
    expect(TASK_TARGET_TYPES).not.toContain('task');
    expect(TASK_TARGET_TYPES).not.toContain('submitter');
    expect(TASK_TARGET_TYPES).not.toContain('media_link');
    expect(TASK_TARGET_TYPES).not.toContain('note');
    expect(TASK_TARGET_TYPES).toContain('person');
    expect(TASK_TARGET_TYPES).not.toContain('citation');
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
    expect(resolveTargetRecord({ targetType: 'name', targetId: 'N1' }, data)).toEqual({
      targetType: 'person',
      targetId: 'P1',
    });
    expect(resolveTargetRecord({ targetType: 'name_part', targetId: 'NP1' }, data)).toEqual({
      targetType: 'person',
      targetId: 'P1',
    });
    expect(resolveTargetRecord({ targetType: 'family_partner', targetId: 'FP1' }, data)).toEqual({
      targetType: 'family',
      targetId: 'F1',
    });
    expect(resolveTargetRecord({ targetType: 'family_child', targetId: 'FC1' }, data)).toEqual({
      targetType: 'family',
      targetId: 'F1',
    });
    expect(resolveTargetRecord({ targetType: 'family_marriage_status', targetId: 'FMS1' }, data)).toEqual({
      targetType: 'family',
      targetId: 'F1',
    });
    expect(resolveTargetRecord({ targetType: 'place_name', targetId: 'PN1' }, data)).toEqual({
      targetType: 'place',
      targetId: 'PL1',
    });
    expect(resolveTargetRecord({ targetType: 'place_hierarchy', targetId: 'PH1' }, data)).toEqual({
      targetType: 'place',
      targetId: 'PL1',
    });
    expect(resolveTargetRecord({ targetType: 'address', targetId: 'A1' }, data)).toEqual({
      targetType: 'person',
      targetId: 'P1',
    });
    expect(resolveTargetRecord({ targetType: 'address_line', targetId: 'AL1' }, data)).toEqual({
      targetType: 'person',
      targetId: 'P1',
    });
    expect(resolveTargetRecord({ targetType: 'association', targetId: 'AS1' }, data)).toEqual({
      targetType: 'person',
      targetId: 'P1',
    });
  });

  it('does not invent an owner for an unknown target', () => {
    expect(resolveTargetRecord({ targetType: 'name', targetId: 'missing' }, data)).toBeUndefined();
  });
});
