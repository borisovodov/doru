import { describe, expect, it } from 'vitest';
import { TASK_LINK_TARGET_TYPES } from '@doru/domain';
import {
  resolveTargetRecord,
  taskTargetLabel,
  taskTargetOptions,
  targetOptionsForTypes,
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

  it('shows the localized missing placeholder for an unresolved target', () => {
    expect(taskTargetLabel('person', 'missing', data)).toBe('Missing person');
    expect(taskTargetLabel('family', 'missing', data)).toBe('Missing family');
    expect(taskTargetLabel('source', 'missing', data)).toBe('Missing source');
    expect(taskTargetLabel('citation', 'missing', data)).toBe('Missing citation');
    expect(taskTargetLabel('media', 'missing', data)).toBe('Missing media');
    expect(taskTargetLabel('place', 'missing', data)).toBe('Missing place');
    expect(taskTargetLabel('repository', 'missing', data)).toBe('Missing repository');
    expect(taskTargetLabel('task', 'missing', data)).toBe('Missing task');
    expect(taskTargetLabel('fact', 'missing', data)).toBe('Missing fact');
    expect(taskTargetLabel('person', 'P1', data)).not.toContain('P1');
  });
});

describe('taskTargetOptions labels and ordering', () => {
  const targets: TargetData = {
    persons: [
      { id: 'P2', names: [{ id: 'N2', givenName: 'Zoe' }], sex: 'F', facts: [] },
      { id: 'P1', names: [], sex: 'U', facts: [] },
      { id: 'P3', names: [{ id: 'N3', givenName: 'Ada' }], sex: 'F', facts: [] },
    ],
    families: [
      { id: 'F2', partners: ['P1'], children: [] },
      { id: 'F1', partners: ['P3'], children: [] },
    ],
    sources: [
      { id: 'S2', title: 'Zulu' },
      { id: 'S1', title: '' },
      { id: 'S3', title: 'Alpha' },
    ],
    places: [
      { id: 'PL2', place: 'Zulu' },
      { id: 'PL1', place: '' },
      { id: 'PL3', place: 'Alpha' },
    ],
    repositories: [
      { id: 'R2', name: 'Zulu' },
      { id: 'R1', name: '' },
      { id: 'R3', name: 'Alpha' },
    ],
    facts: [],
    citations: [
      { id: 'C2', sourceId: 'S2', targetType: 'person', targetId: 'P1' },
      { id: 'C1', sourceId: 'missing', targetType: 'person', targetId: 'P1' },
    ],
    media: [
      { id: 'M2', title: 'Zulu', path: 'media/z.jpg' },
      { id: 'M1', path: 'media/a.jpg' },
      { id: 'M3', title: 'Alpha', path: 'media/a.jpg' },
    ],
    tasks: [
      { id: 'T2', text: 'Zulu', targets: [] },
      { id: 'T1', text: '', targets: [] },
      { id: 'T3', text: 'Alpha', targets: [] },
    ],
  };

  it('labels media only by title, falling back to the untitled placeholder', () => {
    expect(taskTargetOptions('media', targets).map((option) => option.label)).toEqual([
      'Alpha',
      'Untitled media',
      'Zulu',
    ]);
  });

  it('labels citations by their source without the target type', () => {
    const options = taskTargetOptions('citation', targets);
    expect(options.find((option) => option.id === 'C2')?.label).toBe('Zulu');
    expect(options.find((option) => option.id === 'C1')?.label).toBe('Missing citation');
    expect(options.every((option) => !option.label.includes('person'))).toBe(true);
  });

  it('sorts each target type by its visible label and id', () => {
    expect(taskTargetOptions('person', targets).map((option) => option.id)).toEqual(['P3', 'P1', 'P2']);
    expect(taskTargetOptions('family', targets).map((option) => option.id)).toEqual(['F1', 'F2']);
    expect(taskTargetOptions('source', targets).map((option) => option.id)).toEqual(['S3', 'S1', 'S2']);
    expect(taskTargetOptions('place', targets).map((option) => option.id)).toEqual(['PL3', 'PL1', 'PL2']);
    expect(taskTargetOptions('repository', targets).map((option) => option.id)).toEqual(['R3', 'R1', 'R2']);
    expect(taskTargetOptions('task', targets).map((option) => option.id)).toEqual(['T3', 'T1', 'T2']);
    expect(targetOptionsForTypes(['source', 'task'], targets).map((option) => `${option.type}:${option.id}`)).toEqual([
      'source:S3',
      'source:S1',
      'source:S2',
      'task:T3',
      'task:T1',
      'task:T2',
    ]);
  });

  it('puts unnamed and missing placeholder labels into the person/family source labels', () => {
    expect(taskTargetOptions('person', targets).map((option) => option.label)).toEqual([
      'Ada',
      'Unnamed person',
      'Zoe',
    ]);
    expect(taskTargetOptions('person', targets).find((option) => option.id === 'P1')?.label).toBe('Unnamed person');
    expect(taskTargetLabel('family', 'F2', targets)).toBe('Unnamed family');
  });
});
