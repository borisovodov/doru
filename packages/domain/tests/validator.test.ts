import { describe, expect, it } from 'vitest';
import { detectParentCycles, emptyDocument } from '../src';

const person = (id: string) => ({ id, names: [], sex: 'U' as const, facts: [], createdAt: 0, updatedAt: 0 });

describe('detectParentCycles', () => {
  it('finds a person who is their own ancestor', () => {
    const doc = emptyDocument();
    doc.persons.set('A', person('A'));
    doc.persons.set('B', person('B'));
    doc.families.set('F1', { id: 'F1', partners: ['B'], children: ['A'], createdAt: 0, updatedAt: 0 });
    doc.families.set('F2', { id: 'F2', partners: ['A'], children: ['B'], createdAt: 0, updatedAt: 0 });

    const issues = detectParentCycles(doc);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0]?.kind).toBe('person.cycle');
    expect(issues[0]?.ids).toContain('A');
  });

  it('reports nothing for an acyclic tree', () => {
    const doc = emptyDocument();
    doc.persons.set('A', person('A'));
    doc.persons.set('B', person('B'));
    doc.families.set('F1', { id: 'F1', partners: ['B'], children: ['A'], createdAt: 0, updatedAt: 0 });

    expect(detectParentCycles(doc)).toEqual([]);
  });
});
