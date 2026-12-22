import type { GenealogyDocument } from '../types';

export interface ValidationIssue {
  kind: string;
  message: string;
  ids: string[];
}

export function detectParentCycles(doc: GenealogyDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const done = new Set<string>();

  const parentsOf = (id: string): string[] => {
    const result: string[] = [];
    for (const family of doc.families.values()) {
      const children =
        family.childLinks !== undefined ? family.childLinks.map((entry) => entry.childId) : family.children;
      if (!children.includes(id)) {
        continue;
      }
      result.push(
        ...(family.partnerLinks !== undefined ? family.partnerLinks.map((entry) => entry.personId) : family.partners),
      );
    }
    return result;
  };

  const visit = (id: string, path: string[]): void => {
    const next = path.indexOf(id);
    if (next !== -1) {
      const cycle = [...path.slice(next), id];
      issues.push({
        kind: 'person.cycle',
        message: `Cycle detected: ${cycle.join(' -> ')}`,
        ids: cycle,
      });
      return;
    }
    if (done.has(id)) {
      return;
    }
    done.add(id);
    for (const parent of parentsOf(id)) {
      visit(parent, [...path, id]);
    }
  };

  for (const id of doc.persons.keys()) {
    visit(id, []);
  }
  return issues;
}
