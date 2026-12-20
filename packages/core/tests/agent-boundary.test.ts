import { describe, expect, it, vi } from 'vitest';
import type { PersonRecord, NewRecord } from '@doru/domain';
import { OpQueue } from '@doru/store';
import { ParentCycleError, TreeService } from '../src/service/tree';
import { cleanupRepo, makeRepo } from './helpers';

function makeService() {
  const fixture = makeRepo();
  const queue = new OpQueue();
  const service = new TreeService(fixture.repo, queue);
  return { fixture, service, queue };
}

const person = (id: string, overrides: Partial<PersonRecord> = {}): NewRecord<PersonRecord> => ({
  id,
  names: [{ id: `N${id}`, givenName: id }],
  sex: 'U',
  facts: [],
  ...overrides,
});

describe('agent boundary invariants', () => {
  it('validates the facts of a person on add and update', () => {
    const { fixture, service } = makeService();
    try {
      const valid: NewRecord<PersonRecord> = person('P1', {
        facts: [{ id: 'F1', personId: 'P1', type: 'BIRT' }],
      });
      expect(() =>
        service.addPerson(
          person('BAD', {
            facts: [{ id: 'F1', personId: 'BAD', type: 'MARR' }],
          }),
        ),
      ).toThrow('fact type MARR is not valid for person facts');
      expect(() =>
        service.addPerson(
          person('BAD', {
            facts: [{ id: 'F1', personId: 'OTHER', type: 'BIRT' }],
          }),
        ),
      ).toThrow('must belong to person BAD');
      expect(fixture.repo.getPerson('BAD')).toBeUndefined();

      service.addPerson(valid);
      const stored = fixture.repo.getPerson('P1')!;
      expect(() =>
        service.updatePerson(stored, {
          ...stored,
          facts: [...stored.facts, { id: 'F2', personId: 'P1', type: 'NOT_A_TAG' as never }],
        }),
      ).toThrow('fact type NOT_A_TAG is not valid for person facts');
      expect(() =>
        service.updatePerson(stored, {
          ...stored,
          facts: [...stored.facts, { id: 'F1', personId: 'P1', type: 'DEAT' }],
        }),
      ).toThrow('Duplicate fact id F1');
      expect(() =>
        service.updatePerson(stored, {
          ...stored,
          facts: [...stored.facts, { id: 'F2', personId: 'OTHER', type: 'DEAT' }],
        }),
      ).toThrow('must belong to person P1');
      expect(fixture.repo.getPerson('P1')?.facts).toEqual([expect.objectContaining({ id: 'F1', type: 'BIRT' })]);
      expect(service.undo().canUndo).toBe(false);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('refuses attachments and citations whose target does not exist', () => {
    const { fixture, service } = makeService();
    try {
      expect(() => service.addNote({ id: 'N1', text: 'orphan', targetType: 'person', targetId: 'missing' })).toThrow(
        'Target person missing does not exist.',
      );
      expect(() => service.addSource({ id: 'S1', title: 'Book' }, 'person', 'missing')).toThrow(
        'Target person missing does not exist.',
      );
      expect(() => service.addSource({ id: 'S2', title: 'Book' }, 'person')).toThrow(
        'A citation needs both targetType and targetId.',
      );
      expect(() =>
        service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'missing' }),
      ).toThrow('Target person missing does not exist.');
      expect(() => service.addTaskLink({ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'missing' })).toThrow(
        'Target person missing does not exist.',
      );
      expect(() =>
        service.addContact({ id: 'C1', targetType: 'person', targetId: 'missing', kind: 'email', value: 'a@b' }),
      ).toThrow('Target person missing does not exist.');
      expect(fixture.repo.listNotes()).toEqual([]);
      expect(fixture.repo.listSources()).toEqual([]);
      expect(fixture.repo.listMediaFor('person', 'missing')).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('links existing people as relatives with validation and undo', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'B', 'C', 'D', 'E', 'X', 'Y']) {
        service.addPerson(person(id));
      }

      const spouse = service.linkRelative('spouse', 'A', 'B');
      expect(spouse.familyId).toBeDefined();
      expect(fixture.repo.getFamily(spouse.familyId)?.partners).toEqual(expect.arrayContaining(['A', 'B']));
      expect(() => service.linkRelative('spouse', 'A', 'B')).toThrow('already partners in family');
      const child = service.linkRelative('child', 'A', 'C');
      expect(child.familyId).toBe(spouse.familyId);
      expect(fixture.repo.getFamily(child.familyId)?.children).toContain('C');

      // Undo removes the membership change without deleting the person.
      service.undo();
      expect(fixture.repo.getFamily(child.familyId)?.children).not.toContain('C');
      expect(fixture.repo.getPerson('C')).toBeDefined();

      service.linkRelative('spouse', 'C', 'B');
      service.linkRelative('child', 'A', 'C');
      expect(() => service.linkRelative('child', 'A', 'C')).toThrow('already a child in family');
      expect(() => service.linkRelative('spouse', 'A', 'A')).toThrow('as their own spouse');

      // A parent cycle is rejected and leaves the families unchanged.
      service.linkRelative('child', 'X', 'Y');
      expect(() => service.linkRelative('child', 'Y', 'X')).toThrow(ParentCycleError);

      // Linking an existing sibling creates a parent family when none exists.
      const sibling = service.linkRelative('sibling', 'D', 'E');
      expect(fixture.repo.getFamily(sibling.familyId)?.children).toEqual(expect.arrayContaining(['D', 'E']));
      service.undo();
      expect(fixture.repo.getFamily(sibling.familyId)).toBeUndefined();
      expect(fixture.repo.getPerson('D')).toBeDefined();
      expect(fixture.repo.getPerson('E')).toBeDefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('completes the parent family instead of duplicating an empty spouse union', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('Sasha'));
      service.addRelative('parent', 'Sasha', person('Mama'));
      service.addRelative('spouse', 'Mama', person('Papa'));
      expect(fixture.repo.listFamilies()).toHaveLength(2);

      const linked = service.linkRelative('parent', 'Sasha', 'Papa');
      const merged = fixture.repo.listFamilies();
      expect(merged).toHaveLength(1);
      expect(merged[0]?.partners).toEqual(expect.arrayContaining(['Mama', 'Papa']));
      expect(merged[0]?.children).toEqual(['Sasha']);
      expect(linked.familyId).toBe(merged[0]?.id);

      service.undo();
      const restored = fixture.repo.listFamilies();
      expect(restored).toHaveLength(2);
      expect(restored.find((family) => family.children.includes('Sasha'))?.partners).toEqual(['Mama']);
      expect(restored.find((family) => family.children.length === 0)?.partners).toEqual(
        expect.arrayContaining(['Mama', 'Papa']),
      );

      service.redo();
      expect(fixture.repo.listFamilies()).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('moves children into an existing spouse union with events and keeps other families', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('Sasha'));
      service.addPerson(person('Kid'));
      service.addRelative('parent', 'Sasha', person('Mama'));
      service.addRelative('spouse', 'Mama', person('Papa'));
      const pairFamily = fixture.repo.listFamilies().find((family) => family.partners.length === 2);
      expect(pairFamily).toBeDefined();
      service.addFact({ id: 'MARR1', familyId: pairFamily!.id, type: 'MARR' });
      service.linkRelative('child', 'Papa', 'Kid', { kind: 'family', familyId: pairFamily!.id });

      const linked = service.linkRelative('parent', 'Sasha', 'Papa');
      const families = fixture.repo.listFamilies();
      expect(linked.familyId).toBe(pairFamily!.id);
      expect(families).toHaveLength(1);
      expect(linked.familyId).toBe(families[0]?.id);
      expect(families[0]?.partners).toEqual(expect.arrayContaining(['Mama', 'Papa']));
      expect(families[0]?.children).toEqual(expect.arrayContaining(['Kid', 'Sasha']));
      expect(families[0]?.childLinks?.find((link) => link.childId === 'Sasha')).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      });
      expect(fixture.repo.listFactsForFamily(pairFamily!.id).map((fact) => fact.id)).toContain('MARR1');

      service.undo();
      const restored = fixture.repo.listFamilies();
      expect(restored).toHaveLength(2);
      expect(restored.find((family) => family.children.includes('Sasha'))?.partners).toEqual(['Mama']);
      expect(restored.find((family) => family.id === pairFamily!.id)?.children).toEqual(['Kid']);

      service.redo();
      expect(fixture.repo.listFamilies()).toHaveLength(1);
      expect(fixture.repo.getFamily(pairFamily!.id)?.children).toEqual(expect.arrayContaining(['Kid', 'Sasha']));
      expect(
        fixture.repo.getFamily(pairFamily!.id)?.childLinks?.find((link) => link.childId === 'Sasha'),
      ).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks parent-merge redo after the merged-away source family gained a note', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('Sasha'));
      service.addPerson(person('Kid'));
      service.addRelative('parent', 'Sasha', person('Mama'));
      service.addRelative('spouse', 'Mama', person('Papa'));
      const pairFamily = fixture.repo.listFamilies().find((family) => family.partners.length === 2);
      expect(pairFamily).toBeDefined();
      service.linkRelative('child', 'Papa', 'Kid', { kind: 'family', familyId: pairFamily!.id });
      service.linkRelative('parent', 'Sasha', 'Papa');

      service.undo();
      const restored = fixture.repo.listFamilies().find((family) => family.children.includes('Sasha'));
      expect(restored).toBeDefined();
      fixture.repo.insertNote({
        id: 'NOTE1',
        text: 'new evidence',
        targetType: 'family',
        targetId: restored!.id,
      });

      const redo = service.redo();
      expect(redo.redoBlocked).toBe(true);
      expect(fixture.repo.getFamily(restored!.id)).toBeDefined();
      expect(fixture.repo.getNote('NOTE1')?.text).toBe('new evidence');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects a parent link when the anchor is not a child of the target family', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['M', 'P', 'S', 'X']) {
        service.addPerson(person(id));
      }
      service.addFamily({ id: 'F1', partners: ['M'], children: ['S'] });
      service.addFamily({ id: 'F2', partners: ['M', 'P'], children: [] });

      expect(() => service.linkRelative('parent', 'X', 'P', { kind: 'family', familyId: 'F1' })).toThrow(
        'A parent can only be added to a family where the anchor is a child',
      );
      expect(fixture.repo.getFamily('F1')?.partners).toEqual(['M']);
      expect(fixture.repo.getFamily('F2')?.partners).toEqual(expect.arrayContaining(['M', 'P']));
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('redoes a person delete after undo restores a deleted family event reference', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('Parent'));
      service.addPerson(person('Child'));
      service.addFamily({
        id: 'F1',
        partners: ['Parent'],
        children: ['Child'],
        childLinks: [{ id: 'CL1', childId: 'Child', parent1Relation: 'birth' }],
      });
      const child = fixture.repo.getPerson('Child')!;
      service.updatePerson(child, {
        ...child,
        facts: [{ id: 'B1', personId: 'Child', type: 'BIRT', eventFamilyId: 'F1' }],
      });

      service.deletePerson(fixture.repo.getPerson('Child')!);
      expect(fixture.repo.getFamily('F1')).toBeUndefined();
      service.undo();
      expect(fixture.repo.getFamily('F1')).toBeDefined();
      expect(fixture.repo.getFact('B1')).toMatchObject({ eventFamilyId: 'F1' });

      const redo = service.redo();
      expect(redo.redoBlocked).toBeUndefined();
      expect(fixture.repo.getPerson('Child')).toBeUndefined();
      expect(fixture.repo.getFamily('F1')).toBeUndefined();
      expect(fixture.repo.getFact('B1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects a parent merge when an overlapping child has conflicting relations', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['M', 'P', 'D', 'C']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'T',
        partners: ['M'],
        children: ['D', 'C'],
        childLinks: [
          { id: 'LD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: 'LC', childId: 'C', parent1Relation: 'adopted', parent2Relation: 'birth' },
        ],
      });
      service.addFamily({
        id: 'F',
        partners: ['M', 'P'],
        children: ['C'],
        childLinks: [{ id: 'FC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });

      expect(() => service.linkRelative('parent', 'D', 'P', { kind: 'family', familyId: 'T' })).toThrow(
        /conflicting relation/,
      );
      expect(fixture.repo.getFamily('T')?.children).toEqual(expect.arrayContaining(['D', 'C']));
      expect(fixture.repo.getFamily('T')?.childLinks?.find((link) => link.childId === 'C')?.parent1Relation).toBe(
        'adopted',
      );
      expect(fixture.repo.getFamily('F')?.children).toEqual(['C']);
      expect(fixture.repo.getFamily('F')?.childLinks?.find((link) => link.childId === 'C')?.parent1Relation).toBe(
        'birth',
      );
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects a parent merge when the source second-parent relation conflicts', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['M', 'P', 'D', 'C']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'T',
        partners: ['M'],
        children: ['D', 'C'],
        childLinks: [
          { id: 'LD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: 'LC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'adopted' },
        ],
      });
      service.addFamily({
        id: 'F',
        partners: ['M', 'P'],
        children: ['C'],
        childLinks: [{ id: 'FC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });

      expect(() => service.linkRelative('parent', 'D', 'P', { kind: 'family', familyId: 'T' })).toThrow(
        /conflicting relation to parent P/,
      );
      expect(fixture.repo.getFamily('T')?.childLinks?.find((link) => link.childId === 'C')?.parent2Relation).toBe(
        'adopted',
      );
      expect(fixture.repo.getFamily('F')?.childLinks?.find((link) => link.childId === 'C')?.parent2Relation).toBe(
        'birth',
      );
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('carries the source second-parent relation into an overlapping child in the pair union', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['M', 'P', 'D', 'C']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'T',
        partners: ['M'],
        children: ['D', 'C'],
        childLinks: [
          { id: 'LD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: 'LC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'adopted' },
        ],
      });
      service.addFamily({
        id: 'F',
        partners: ['M', 'P'],
        children: ['C'],
        childLinks: [{ id: 'FC', childId: 'C', parent1Relation: 'birth' }],
      });

      const linked = service.linkRelative('parent', 'D', 'P', { kind: 'family', familyId: 'T' });
      expect(linked.familyId).toBe('F');
      const merged = fixture.repo.getFamily('F');
      const link = merged?.childLinks?.find((entry) => entry.childId === 'C');
      expect(merged?.partners.indexOf('P') === 0 ? link?.parent1Relation : link?.parent2Relation).toBe('adopted');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('carries an overlapping child relation into the pair union when the pair link has none', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['M', 'P', 'D', 'C']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'T',
        partners: ['M'],
        children: ['D', 'C'],
        childLinks: [
          { id: 'LD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: 'LC', childId: 'C', parent1Relation: 'adopted', parent2Relation: 'birth' },
        ],
      });
      service.addFamily({
        id: 'F',
        partners: ['M', 'P'],
        children: ['C'],
        childLinks: [{ id: 'FC', childId: 'C' }],
      });

      const linked = service.linkRelative('parent', 'D', 'P', { kind: 'family', familyId: 'T' });
      expect(linked.familyId).toBe('F');
      const merged = fixture.repo.getFamily('F');
      expect(merged?.children).toEqual(expect.arrayContaining(['C', 'D']));
      const link = merged?.childLinks?.find((entry) => entry.childId === 'C');
      expect(merged?.partners.indexOf('M') === 0 ? link?.parent1Relation : link?.parent2Relation).toBe('adopted');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps a family with its own facts when the empty spouse union is completed', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('Sasha'));
      service.addRelative('parent', 'Sasha', person('Mama'));
      const parentFamily = fixture.repo.listFamilies()[0]!;
      service.addFact({ id: 'MARR1', familyId: parentFamily.id, type: 'MARR' });
      service.addRelative('spouse', 'Mama', person('Papa'));

      const linked = service.linkRelative('parent', 'Sasha', 'Papa');
      expect(linked.familyId).toBe(parentFamily.id);
      const families = fixture.repo.listFamilies();
      expect(families).toHaveLength(1);
      expect(fixture.repo.getFamily(parentFamily.id)?.partners).toEqual(expect.arrayContaining(['Mama', 'Papa']));
      expect(fixture.repo.getFamily(parentFamily.id)?.children).toEqual(['Sasha']);
      expect(fixture.repo.listFactsForFamily(parentFamily.id).map((fact) => fact.id)).toContain('MARR1');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('searches persons by facts, values and date bounds', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(
        person('P1', {
          sex: 'M',
          facts: [
            {
              id: 'F1',
              personId: 'P1',
              type: 'BIRT',
              date: { kind: 'about', component: { year: 1840 } },
            },
            { id: 'F2', personId: 'P1', type: 'OCCU', value: 'School teacher' },
          ],
        }),
      );
      service.addPerson(
        person('P2', {
          sex: 'F',
          facts: [
            {
              id: 'F3',
              personId: 'P2',
              type: 'BIRT',
              date: { kind: 'exact', component: { year: 1850, month: 'JUN', day: 15 } },
            },
            {
              id: 'F4',
              personId: 'P2',
              type: 'DEAT',
              date: { kind: 'exact', component: { year: 1900 } },
            },
          ],
        }),
      );
      service.addPerson(
        person('P3', {
          sex: 'M',
          facts: [
            {
              id: 'F5',
              personId: 'P3',
              type: 'BIRT',
              date: {
                kind: 'range',
                component: { year: 1830 },
                end: { year: 1845 },
              },
            },
            { id: 'F6', personId: 'P3', type: 'OCCU', value: 'Farmer' },
          ],
        }),
      );
      service.addPerson(
        person('P4', {
          sex: 'F',
          facts: [
            {
              id: 'F7',
              personId: 'P4',
              type: 'BIRT',
              date: { kind: 'exact', component: { year: 1870 } },
            },
            { id: 'F8', personId: 'P4', type: 'DEAT', negation: true },
          ],
        }),
      );

      const before1850 = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', component: { year: 1850 } },
      });
      expect(before1850.matches.map((match) => match.person.id)).toEqual(['P3', 'P1']);
      expect(before1850.matches.map((match) => match.facts.map((fact) => fact.id))).toEqual([['F5'], ['F1']]);
      expect(before1850.hasMore).toBe(false);

      const after1850 = service.searchPersons({
        factType: 'BIRT',
        dateAfter: { kind: 'exact', component: { year: 1850 } },
      });
      expect(after1850.matches.map((match) => match.person.id)).toEqual(['P4']);

      const beforeFullDate = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', component: { year: 1850, month: 'JUN', day: 15 } },
      });
      expect(beforeFullDate.matches.map((match) => match.person.id)).toEqual(['P3', 'P1']);

      const teachers = service.searchPersons({ factType: 'OCCU', factValue: 'teacher' });
      expect(teachers.matches.map((match) => match.person.id)).toEqual(['P1']);

      const maleBirths = service.searchPersons({
        sex: 'M',
        factType: 'BIRT',
        dateBefore: { kind: 'exact', component: { year: 1850 } },
      });
      expect(maleBirths.matches.map((match) => match.person.id)).toEqual(['P3', 'P1']);

      const named = service.searchPersons({
        search: 'p3',
        factType: 'BIRT',
      });
      expect(named.matches.map((match) => match.person.id)).toEqual(['P3']);

      // Negated facts are not matched as positive evidence.
      const deaths = service.searchPersons({ factType: 'DEAT' });
      expect(deaths.matches.map((match) => match.person.id)).toEqual(['P2']);

      const page = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', component: { year: 1850 } },
        limit: 1,
      });
      expect(page.matches.map((match) => match.person.id)).toEqual(['P3']);
      expect(page.hasMore).toBe(true);

      const plain = service.searchPersons({ limit: 2 });
      expect(plain.matches.every((match) => match.facts.length === 0)).toBe(true);
      expect(plain.hasMore).toBe(true);

      service.addPerson(person('P5', { sex: 'M' }));
      service.addFact({
        id: 'JULIAN1',
        personId: 'P5',
        type: 'BIRT',
        date: {
          kind: 'range',
          calendar: 'julian',
          component: { year: 1850, month: 'JAN', day: 1 },
          end: { year: 1850, month: 'JAN', day: 1 },
        },
      });
      const julianAfter = service.searchPersons({
        factType: 'BIRT',
        dateAfter: { kind: 'exact', component: { year: 1850, month: 'JAN', day: 5 } },
      });
      expect(julianAfter.matches.map((match) => match.person.id)).toContain('P5');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges concurrent fact edits and clears metadata unsupported by the new type', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({
        id: 'FACT1',
        personId: 'P1',
        type: 'BIRT',
        date: { kind: 'exact', component: { year: 1890 } },
        agency: 'old',
      });
      const before = service.getFact('FACT1')!;
      fixture.repo.updateFact({ ...before, date: { kind: 'exact', component: { year: 1891 } } });
      service.updateFact(before, { ...before, agency: 'archive' });
      expect(service.getFact('FACT1')).toMatchObject({
        agency: 'archive',
        date: { component: { year: 1891 } },
      });

      service.addFact({
        id: 'ADOP1',
        personId: 'P1',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
        adoptionPhrase: 'custom',
      });
      const adoption = service.getFact('ADOP1')!;
      service.updateFact(adoption, {
        ...adoption,
        date: { kind: 'exact', component: { year: 1900 } },
      });
      expect(service.getFact('ADOP1')).toMatchObject({
        adoptedBy: 'HUSB',
        adoptionPhrase: 'custom',
        eventFamilyId: 'F1',
      });

      const beforeTypeChange = service.getFact('ADOP1')!;
      service.updateFact(beforeTypeChange, { ...beforeTypeChange, type: 'OCCU' });
      const changed = service.getFact('ADOP1')!;
      expect(changed.type).toBe('OCCU');
      expect(changed.adoptedBy).toBeUndefined();
      expect(changed.adoptionPhrase).toBeUndefined();
      expect(changed.eventFamilyId).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects a concurrent name removal that empties a person after merge', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(
        person('P1', {
          names: [
            { id: 'N1', givenName: 'Ivan' },
            { id: 'N2', givenName: 'Vanya' },
          ],
        }),
      );
      const before = service.getPerson('P1')!;
      service.updatePerson(before, { ...before, names: [before.names[1]!] }, { requireName: true });
      expect(service.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N2']);

      expect(() =>
        service.updatePerson(before, { ...before, names: [before.names[0]!] }, { requireName: true }),
      ).toThrow('must keep at least one name');
      expect(service.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N2']);

      const stored = service.getPerson('P1')!;
      service.updatePerson(
        stored,
        { ...stored, names: [{ id: 'N3', givenName: 'Replacement' }] },
        { requireName: true },
      );
      expect(service.getPerson('P1')?.names.map((name) => name.id)).toEqual(['N3']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores family-link attachments on undo and blocks stale link redo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addPerson(person('P2'));
      service.addPerson(person('P3'));
      service.addFamily({
        id: 'F1',
        partners: ['P1', 'P2'],
        children: ['P3'],
        childLinks: [{ id: 'CL3', childId: 'P3', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      fixture.repo.insertNote({ id: 'LINKNOTE', text: 'evidence', targetType: 'family_child', targetId: 'CL3' });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'P3', linkId: 'CL3' }] });
      expect(fixture.repo.getNote('LINKNOTE')).toBeUndefined();
      service.undo();
      expect(service.getFamily('F1')?.children).toContain('P3');
      expect(fixture.repo.getNote('LINKNOTE')?.text).toBe('evidence');

      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'P3', linkId: 'CL3' }] });
      service.undo();
      fixture.repo.deletePerson('P3');
      const redo = service.redo();
      expect(redo.redoBlocked).toBe(true);
      expect(service.getFamily('F1')?.children).not.toContain('P3');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('applies existing-family links to the live family and blocks redo when a person vanishes', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A'));
      service.addPerson(person('B'));
      service.addPerson(person('C'));
      service.addFamily({ id: 'F1', partners: ['A'], children: [] });
      const linked = service.linkRelative('child', 'A', 'B');
      expect(linked.familyId).toBe('F1');
      expect(service.getFamily('F1')?.children).toEqual(['B']);
      service.undo();
      fixture.repo.deletePerson('B');
      const redo = service.redo();
      expect(redo.redoBlocked).toBe(true);
      expect(service.getFamily('F1')?.children).toEqual([]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps parent identity by id across reorder and preserves concurrent removals', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A', { names: [{ id: 'NA', givenName: 'Ada' }], sex: 'F' }));
      service.addPerson(person('B', { names: [{ id: 'NB', givenName: 'Bea' }], sex: 'F' }));
      service.addPerson(person('C', { names: [{ id: 'NC', givenName: 'Child' }], sex: 'U' }));
      service.addPerson(person('D', { names: [{ id: 'ND', givenName: 'Other' }], sex: 'U' }));
      service.addPerson(person('E', { names: [{ id: 'NE', givenName: 'Extra' }], sex: 'U' }));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C', 'D'],
        childLinks: [
          { id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'step' },
          { id: 'CLD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' },
        ],
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'D', linkId: 'CLD' }] });
      const a = service.getPerson('A')!;
      service.updatePerson(a, { ...a, names: [{ id: 'NA', givenName: 'Zoe' }] });
      expect(service.getFamily('F1')?.partners).toEqual(['B', 'A']);
      service.updateFamilyMembers('F1', {
        childRelations: [
          { childId: 'C', parentId: 'A', relation: 'adopted' },
          { childId: 'C', parentId: 'B', relation: 'birth' },
        ],
      });
      const link = service.getFamily('F1')?.childLinks?.find((entry) => entry.childId === 'C');
      expect(service.getFamily('F1')?.partners).toEqual(['B', 'A']);
      expect(link).toMatchObject({ parent1Relation: 'birth', parent2Relation: 'adopted' });
      expect(service.getFamily('F1')?.children).toEqual(['C']);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('uses the bound calendar when expanding a bare-year search bound', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(
        person('J1850', {
          facts: [
            {
              id: 'F1',
              personId: 'J1850',
              type: 'BIRT',
              date: { kind: 'exact', calendar: 'julian', component: { year: 1850, month: 'DEC', day: 31 } },
            },
          ],
        }),
      );
      service.addPerson(
        person('J1849', {
          facts: [
            {
              id: 'F2',
              personId: 'J1849',
              type: 'BIRT',
              date: { kind: 'exact', calendar: 'julian', component: { year: 1849, month: 'DEC', day: 25 } },
            },
          ],
        }),
      );

      const after = service.searchPersons({
        factType: 'BIRT',
        dateAfter: { kind: 'exact', calendar: 'julian', component: { year: 1850 } },
      });
      expect(after.matches.map((match) => match.person.id)).not.toContain('J1850');

      const before = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', calendar: 'julian', component: { year: 1850 } },
      });
      expect(before.matches.map((match) => match.person.id)).toContain('J1849');
      expect(before.matches.map((match) => match.person.id)).not.toContain('J1850');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('keeps concurrent fact retargets while editing unrelated fields', () => {
    const { fixture, service } = makeService();
    try {
      const { repo } = fixture;
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F2', partners: ['P1'], children: [] });
      service.addFact({
        id: 'BIRT1',
        personId: 'P1',
        type: 'BIRT',
        eventFamilyId: 'F1',
        agency: 'old',
      });
      const draft = service.getFact('BIRT1')!;
      repo.updateFact({ ...draft, eventFamilyId: 'F2' });
      repo.deleteFamily('F1');

      service.updateFact(draft, { ...draft, agency: 'archive' });
      expect(service.getFact('BIRT1')).toMatchObject({ agency: 'archive', eventFamilyId: 'F2' });

      service.addFamily({ id: 'F3', partners: ['P1'], children: [] });
      service.addFamily({ id: 'F4', partners: ['P1'], children: [] });
      service.addFact({
        id: 'BIRT2',
        personId: 'P1',
        type: 'BIRT',
        eventFamilyId: 'F3',
      });
      const draftWithPlace = service.getFact('BIRT2')!;
      repo.updateFact({ ...draftWithPlace, eventFamilyId: 'F4' });
      repo.deleteFamily('F3');
      service.updateFactWithPlace(
        draftWithPlace,
        { ...draftWithPlace, agency: 'registry' },
        { id: 'PL1', place: 'Archive' },
      );
      expect(service.getFact('BIRT2')).toMatchObject({
        agency: 'registry',
        eventFamilyId: 'F4',
        placeId: 'PL1',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('clears adoption metadata when the merged fact has no event family', () => {
    const { fixture, service } = makeService();
    try {
      const { repo } = fixture;
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({ id: 'ADOP1', personId: 'P1', type: 'ADOP', eventFamilyId: 'F1' });
      const draft = service.getFact('ADOP1')!;
      repo.updateFact({
        ...service.getFact('ADOP1')!,
        eventFamilyId: 'F1',
        adoptedBy: 'BOTH',
        adoptionPhrase: 'both parents',
      });

      service.updateFact(draft, { ...draft, eventFamilyId: undefined });
      const cleared = service.getFact('ADOP1')!;
      expect(cleared.type).toBe('ADOP');
      expect(cleared.eventFamilyId).toBeUndefined();
      expect(cleared.adoptedBy).toBeUndefined();
      expect(cleared.adoptionPhrase).toBeUndefined();

      expect(() =>
        service.addFact({
          id: 'ADOP2',
          personId: 'P1',
          type: 'ADOP',
          adoptedBy: 'HUSB',
          adoptionPhrase: 'orphan marker',
        }),
      ).toThrow('adoptedBy is only valid for a person ADOP fact with an eventFamilyId');
      expect(service.getFact('ADOP2')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rejects relation edits for a legacy third partner unless removals move them into a slot', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['P1', 'P2', 'P3', 'C']) {
        service.addPerson(person(id, { names: [] }));
      }
      fixture.repo.insertFamily({
        id: 'F1',
        partners: ['P1', 'P2', 'P3'],
        children: ['C'],
        partnerLinks: [
          { id: 'PPL1', personId: 'P1' },
          { id: 'PPL2', personId: 'P2' },
          { id: 'PPL3', personId: 'P3' },
        ],
        childLinks: [{ id: 'CL', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      expect(service.getFamily('F1')?.partners).toEqual(['P1', 'P2', 'P3']);

      expect(() =>
        service.updateFamilyMembers('F1', {
          childRelations: [{ childId: 'C', parentId: 'P3', relation: 'adopted' }],
        }),
      ).toThrow('does not occupy a stored parent slot');

      service.updateFamilyMembers('F1', {
        removePartners: [{ personId: 'P1', linkId: 'PPL1' }],
        childRelations: [{ childId: 'C', parentId: 'P3', relation: 'adopted' }],
      });
      expect(service.getFamily('F1')?.partners).toEqual(['P2', 'P3']);
      expect(service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'C')).toMatchObject({
        id: 'CL',
        parent1Relation: 'birth',
        parent2Relation: 'adopted',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rechecks new-family members inside the linkRelative write transaction', () => {
    const { fixture, service, queue } = makeService();
    try {
      service.addPerson(person('A'));
      service.addPerson(person('B'));
      const topBefore = queue.peekUndo();
      const original = fixture.repo.transaction.bind(fixture.repo);
      let injected = false;
      const spy = vi.spyOn(fixture.repo, 'transaction').mockImplementation(<T>(fn: () => T): T => {
        if (!injected) {
          injected = true;
          fixture.repo.deletePerson('B');
        }
        return original(fn);
      });
      try {
        expect(() => service.linkRelative('spouse', 'A', 'B')).toThrow('Person not found: B');
      } finally {
        spy.mockRestore();
      }
      expect(fixture.repo.listFamilies()).toEqual([]);
      expect(queue.peekUndo()).toBe(topBefore);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('undoes targeted family edits onto the live family and preserves later members', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['B', 'C'],
        partnerLinks: [{ id: 'PLA', personId: 'A' }],
        childLinks: [
          { id: 'CLB', childId: 'B', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' },
        ],
      });
      fixture.repo.insertNote({
        id: 'CLNOTE',
        text: 'old evidence',
        targetType: 'family_child',
        targetId: 'CLC',
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CLC' }] });
      const other = new TreeService(fixture.repo, new OpQueue());
      other.linkRelative('child', 'A', 'D');

      service.undo();
      const family = service.getFamily('F1')!;
      expect(family.children).toEqual(expect.arrayContaining(['B', 'C', 'D']));
      expect(family.childLinks?.map((link) => link.childId)).toEqual(expect.arrayContaining(['B', 'C', 'D']));
      expect(family.childLinks?.find((link) => link.childId === 'C')?.id).toBe('CLC');
      expect(fixture.repo.getNote('CLNOTE')?.text).toBe('old evidence');

      service.linkRelative('child', 'A', 'E');
      other.linkRelative('child', 'A', 'F');
      service.undo();
      const afterLinkUndo = service.getFamily('F1')!;
      expect(afterLinkUndo.children).toContain('F');
      expect(afterLinkUndo.children).not.toContain('E');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks family undo when a removed member vanished and does not restore orphan attachments', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'C']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['C'],
        partnerLinks: [{ id: 'PLA', personId: 'A' }],
        childLinks: [{ id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      fixture.repo.insertNote({
        id: 'LINKNOTE',
        text: 'evidence',
        targetType: 'family_child',
        targetId: 'CLC',
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CLC' }] });
      expect(fixture.repo.getNote('LINKNOTE')).toBeUndefined();
      fixture.repo.deletePerson('C');

      const state = service.undo();
      expect(state.undoBlocked).toBe(true);
      expect(service.getFamily('F1')?.children).not.toContain('C');
      expect(fixture.repo.getNote('LINKNOTE')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks family undo when the family itself no longer exists', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'C']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['C'],
        partnerLinks: [{ id: 'PLA', personId: 'A' }],
        childLinks: [{ id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CLC' }] });
      fixture.repo.deleteFamily('F1');

      const state = service.undo();
      expect(state.undoBlocked).toBe(true);
      expect(service.getFamily('F1')).toBeUndefined();
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks family undo when a removed membership was relinked with a new id', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'C']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['C'],
        partnerLinks: [{ id: 'PLA', personId: 'A' }],
        childLinks: [{ id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      fixture.repo.insertNote({
        id: 'OLDNOTE',
        text: 'old evidence',
        targetType: 'family_child',
        targetId: 'CLC',
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CLC' }] });
      const other = new TreeService(fixture.repo, new OpQueue());
      other.linkRelative('child', 'A', 'C');
      const replacement = service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'C');
      expect(replacement?.id).not.toBe('CLC');
      fixture.repo.insertNote({
        id: 'NEWNOTE',
        text: 'fresh evidence',
        targetType: 'family_child',
        targetId: replacement!.id,
      });

      const state = service.undo();
      expect(state.undoBlocked).toBe(true);
      expect(service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'C')?.id).toBe(replacement?.id);
      expect(fixture.repo.getNote('OLDNOTE')).toBeUndefined();
      expect(fixture.repo.getNote('NEWNOTE')?.text).toBe('fresh evidence');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('filters partial Julian facts using calendar-aware endpoints', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(
        person('Y1850', {
          facts: [
            {
              id: 'F1',
              personId: 'Y1850',
              type: 'BIRT',
              date: { kind: 'exact', calendar: 'julian', component: { year: 1850 } },
            },
          ],
        }),
      );
      service.addPerson(
        person('Y1851', {
          facts: [
            {
              id: 'F2',
              personId: 'Y1851',
              type: 'BIRT',
              date: { kind: 'exact', calendar: 'julian', component: { year: 1851 } },
            },
          ],
        }),
      );
      service.addPerson(
        person('MAR1850', {
          facts: [
            {
              id: 'F3',
              personId: 'MAR1850',
              type: 'BIRT',
              date: { kind: 'exact', calendar: 'julian', component: { year: 1850, month: 'MAR' } },
            },
          ],
        }),
      );
      service.addPerson(
        person('APR1850', {
          facts: [
            {
              id: 'F4',
              personId: 'APR1850',
              type: 'BIRT',
              date: { kind: 'exact', calendar: 'julian', component: { year: 1850, month: 'APR' } },
            },
          ],
        }),
      );

      const before1850 = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', calendar: 'julian', component: { year: 1850 } },
      });
      expect(before1850.matches.map((match) => match.person.id)).not.toContain('Y1850');
      expect(before1850.matches.map((match) => match.person.id)).not.toContain('Y1851');

      const after1850 = service.searchPersons({
        factType: 'BIRT',
        dateAfter: { kind: 'exact', calendar: 'julian', component: { year: 1850 } },
      });
      expect(after1850.matches.map((match) => match.person.id)).toContain('Y1851');
      expect(after1850.matches.map((match) => match.person.id)).not.toContain('Y1850');

      const beforeMar = service.searchPersons({
        factType: 'BIRT',
        dateBefore: { kind: 'exact', calendar: 'julian', component: { year: 1850, month: 'MAR' } },
      });
      expect(beforeMar.matches.map((match) => match.person.id)).not.toContain('MAR1850');

      const afterMar = service.searchPersons({
        factType: 'BIRT',
        dateAfter: { kind: 'exact', calendar: 'julian', component: { year: 1850, month: 'MAR' } },
      });
      expect(afterMar.matches.map((match) => match.person.id)).toContain('APR1850');
      expect(afterMar.matches.map((match) => match.person.id)).not.toContain('MAR1850');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks family undo when another family owns the restored link id', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'B', 'C', 'D']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C'],
        partnerLinks: [
          { id: 'PLA', personId: 'A' },
          { id: 'PLB', personId: 'B' },
        ],
        childLinks: [{ id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      const other = new TreeService(fixture.repo, new OpQueue());

      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CLC' }] });
      other.addFamily({
        id: 'F2',
        partners: ['A'],
        children: ['D'],
        partnerLinks: [{ id: 'PLF2', personId: 'A' }],
        childLinks: [{ id: 'CLC', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      const childConflict = service.undo();
      expect(childConflict.undoBlocked).toBe(true);
      expect(service.getFamily('F1')?.children).not.toContain('C');
      expect(service.getFamily('F2')?.childLinks?.find((link) => link.id === 'CLC')?.childId).toBe('D');

      service.updateFamilyMembers('F1', { removePartners: [{ personId: 'B', linkId: 'PLB' }] });
      other.addFamily({
        id: 'F3',
        partners: ['B'],
        children: [],
        partnerLinks: [{ id: 'PLB', personId: 'B' }],
      });
      const partnerConflict = service.undo();
      expect(partnerConflict.undoBlocked).toBe(true);
      expect(service.getFamily('F1')?.partners).toEqual(['A']);
      expect(service.getFamily('F3')?.partnerLinks?.find((link) => link.id === 'PLB')?.personId).toBe('B');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks family undo when restoring a link would close a parent cycle', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'C']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['C'],
        partnerLinks: [{ id: 'PLA', personId: 'A' }],
        childLinks: [{ id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CLC' }] });
      const other = new TreeService(fixture.repo, new OpQueue());
      other.addFamily({
        id: 'F2',
        partners: ['C'],
        children: ['A'],
        partnerLinks: [{ id: 'PLC', personId: 'C' }],
        childLinks: [{ id: 'CLA', childId: 'A', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });

      const state = service.undo();
      expect(state.undoBlocked).toBe(true);
      expect(service.getFamily('F1')?.children).not.toContain('C');
      expect(service.getFamily('F2')?.children).toContain('A');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('merges family child relations by parent identity across live reorders', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A', { names: [{ id: 'NA', givenName: 'Ada' }] }));
      service.addPerson(person('B', { names: [{ id: 'NB', givenName: 'Bea' }] }));
      service.addPerson(person('C'));
      service.addPerson(person('D'));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C', 'D'],
        partnerLinks: [
          { id: 'PLA', personId: 'A' },
          { id: 'PLB', personId: 'B' },
        ],
        childLinks: [
          { id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'step' },
          { id: 'CLD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'adopted' },
        ],
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CLC' }] });
      const other = new TreeService(fixture.repo, new OpQueue());
      const a = other.getPerson('A')!;
      other.updatePerson(a, { ...a, names: [{ id: 'NA', givenName: 'Zara' }] });
      expect(service.getFamily('F1')?.partners).toEqual(['B', 'A']);
      expect(service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'D')).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: 'birth',
      });

      service.undo();
      const family = service.getFamily('F1')!;
      expect(family.partners).toEqual(['B', 'A']);
      expect(family.children).toEqual(expect.arrayContaining(['C', 'D']));
      expect(family.childLinks?.find((link) => link.childId === 'C')).toMatchObject({
        parent1Relation: 'step',
        parent2Relation: 'birth',
      });
      expect(family.childLinks?.find((link) => link.childId === 'D')).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: 'birth',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('restores persisted child relations after undoing a partner link', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A', { sex: 'F' }));
      service.addPerson(person('B', { sex: 'M' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['C'],
        partnerLinks: [{ id: 'PLA', personId: 'A' }],
        childLinks: [{ id: 'CLC', childId: 'C', parent1Relation: 'adopted' }],
      });
      service.linkRelative('spouse', 'A', 'B', { kind: 'family', familyId: 'F1' });
      expect(service.getFamily('F1')?.partners).toEqual(['B', 'A']);
      expect(service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'C')).toMatchObject({
        parent1Relation: undefined,
        parent2Relation: 'adopted',
      });

      service.undo();
      expect(service.getFamily('F1')?.partners).toEqual(['A']);
      expect(service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'C')).toMatchObject({
        parent1Relation: 'adopted',
        parent2Relation: undefined,
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks family undo when it would leave the family with no members', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'B', 'C', 'D']) {
        service.addPerson(person(id));
      }
      const other = new TreeService(fixture.repo, new OpQueue());
      service.addFamily({
        id: 'F1',
        partners: [],
        children: ['C'],
        childLinks: [{ id: 'CL1', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      service.linkRelative('parent', 'C', 'A', { kind: 'family', familyId: 'F1' });
      other.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CL1' }] });
      const partnerBlocked = service.undo();
      expect(partnerBlocked.undoBlocked).toBe(true);
      expect(service.getFamily('F1')?.partners).toEqual(['A']);
      expect(service.getFamily('F1')?.children).toEqual([]);

      service.addFamily({
        id: 'F2',
        partners: ['B'],
        children: [],
        partnerLinks: [{ id: 'PLB', personId: 'B' }],
      });
      service.linkRelative('child', 'B', 'D', { kind: 'family', familyId: 'F2' });
      other.updateFamilyMembers('F2', { removePartners: [{ personId: 'B', linkId: 'PLB' }] });
      const childBlocked = service.undo();
      expect(childBlocked.undoBlocked).toBe(true);
      expect(service.getFamily('F2')?.partners).toEqual([]);
      expect(service.getFamily('F2')?.children).toContain('D');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves later adoption edits when undoing an unrelated removal', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addPerson(person('D'));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['D'],
        partnerLinks: [
          { id: 'PLA', personId: 'A' },
          { id: 'PLB', personId: 'B' },
        ],
        childLinks: [{ id: 'CLD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'D', linkId: 'CLD' }] });
      const other = new TreeService(fixture.repo, new OpQueue());
      const current = other.getFact('ADOP1')!;
      other.updateFact(current, { ...current, adoptedBy: 'WIFE' });

      service.undo();
      expect(service.getFamily('F1')?.children).toContain('D');
      expect(service.getFact('ADOP1')?.adoptedBy).toBe('WIFE');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('remaps a later adoption edit when undo restores the partner order', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C'));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: ['C'],
        partnerLinks: [
          { id: 'PLA', personId: 'A' },
          { id: 'PLB', personId: 'B' },
        ],
        childLinks: [{ id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      service.addFact({
        id: 'ADOP1',
        personId: 'C',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      service.updateFamilyMembers('F1', { removePartners: [{ personId: 'A', linkId: 'PLA' }] });
      expect(service.getFact('ADOP1')?.adoptedBy).toBeUndefined();
      const other = new TreeService(fixture.repo, new OpQueue());
      const current = other.getFact('ADOP1')!;
      other.updateFact(current, { ...current, adoptedBy: 'WIFE' });

      service.undo();
      expect(service.getFamily('F1')?.partners).toEqual(['A', 'B']);
      expect(service.getFact('ADOP1')?.adoptedBy).toBe('WIFE');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('orders type-only and value-only fact searches by earliest matching date', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(
        person('A', {
          facts: [
            {
              id: 'F1',
              personId: 'A',
              type: 'BIRT',
              value: 'clerk',
              date: { kind: 'exact', component: { year: 1900 } },
            },
          ],
        }),
      );
      service.addPerson(
        person('Z', {
          facts: [
            {
              id: 'F2',
              personId: 'Z',
              type: 'BIRT',
              value: 'clerk',
              date: { kind: 'exact', component: { year: 1800 } },
            },
          ],
        }),
      );
      service.addPerson(
        person('M', {
          facts: [{ id: 'F3', personId: 'M', type: 'BIRT', value: 'clerk' }],
        }),
      );

      expect(service.searchPersons({ factType: 'BIRT' }).matches.map((match) => match.person.id)).toEqual([
        'Z',
        'A',
        'M',
      ]);
      expect(service.searchPersons({ factValue: 'clerk' }).matches.map((match) => match.person.id)).toEqual([
        'Z',
        'A',
        'M',
      ]);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('undoes only the fact fields changed by the edit and preserves later corrections', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('P1'));
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });
      service.addFact({ id: 'FM1', familyId: 'F1', type: 'MARR', value: 'old', agency: 'desk' });
      const before = service.getFact('FM1')!;
      service.updateFact(before, { ...before, value: 'desktop' });
      const other = new TreeService(fixture.repo, new OpQueue());
      const live = other.getFact('FM1')!;
      other.updateFact(live, { ...live, agency: 'helper' });
      expect(service.getFact('FM1')).toMatchObject({ value: 'desktop', agency: 'helper' });

      service.undo();
      expect(service.getFact('FM1')).toMatchObject({ value: 'old', agency: 'helper' });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('validates attachment targets inside the write transaction', () => {
    const { fixture, service, queue } = makeService();
    try {
      service.addPerson(person('P1'));
      const topBefore = queue.peekUndo();
      const expectRaceRejected = (call: () => void): void => {
        const original = fixture.repo.transaction.bind(fixture.repo);
        let injected = false;
        const spy = vi.spyOn(fixture.repo, 'transaction').mockImplementation(<T>(fn: () => T): T => {
          if (!injected) {
            injected = true;
            fixture.repo.deletePerson('P1');
          }
          return original(fn);
        });
        try {
          expect(call).toThrow('Target person P1 does not exist.');
        } finally {
          spy.mockRestore();
        }
      };

      expectRaceRejected(() => service.addNote({ id: 'N1', text: 'orphan', targetType: 'person', targetId: 'P1' }));
      expect(fixture.repo.listNotes()).toEqual([]);
      fixture.repo.insertPerson(person('P1'));
      expectRaceRejected(() => service.addSource({ id: 'S1', title: 'Book' }, 'person', 'P1'));
      expect(fixture.repo.listSources()).toEqual([]);
      fixture.repo.insertPerson(person('P1'));
      expectRaceRejected(() =>
        service.addMedia({ id: 'M1', path: 'media/a.jpg', targetType: 'person', targetId: 'P1' }),
      );
      expect(fixture.repo.listAllMedia()).toEqual([]);
      fixture.repo.insertPerson(person('P1'));
      expectRaceRejected(() =>
        service.addContact({ id: 'C1', targetType: 'person', targetId: 'P1', kind: 'email', value: 'a@b' }),
      );
      expect(fixture.repo.listContactsFor('person', 'P1')).toEqual([]);
      fixture.repo.insertPerson(person('P1'));
      expectRaceRejected(() =>
        service.addTask({
          id: 'T1',
          text: 'Check',
          targets: [{ id: 'TL1', taskId: 'T1', targetType: 'person', targetId: 'P1' }],
        }),
      );
      expect(fixture.repo.listTasks()).toEqual([]);
      expect(queue.peekUndo()).toBe(topBefore);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('rechecks spouse-pair uniqueness inside the new-union transaction and on redo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A'));
      service.addPerson(person('B'));
      const other = new TreeService(fixture.repo, new OpQueue());
      const original = fixture.repo.transaction.bind(fixture.repo);
      let injected = false;
      const spy = vi.spyOn(fixture.repo, 'transaction').mockImplementation(<T>(fn: () => T): T => {
        if (!injected) {
          injected = true;
          other.linkRelative('spouse', 'A', 'B');
        }
        return original(fn);
      });
      try {
        expect(() => service.linkRelative('spouse', 'A', 'B')).toThrow('already partners in family');
      } finally {
        spy.mockRestore();
      }
      expect(fixture.repo.listFamilies()).toHaveLength(1);

      service.addPerson(person('C'));
      service.addPerson(person('D'));
      const linked = service.linkRelative('spouse', 'C', 'D');
      service.undo();
      other.linkRelative('spouse', 'C', 'D');
      const state = service.redo();
      expect(state.redoBlocked).toBe(true);
      expect(service.getFamily(linked.familyId)).toBeUndefined();
      const pairs = fixture.repo
        .listFamilies()
        .filter((family) => family.partners.includes('C') && family.partners.includes('D'));
      expect(pairs).toHaveLength(1);
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks undo of a new union when another writer added a member', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A'));
      service.addPerson(person('B'));
      service.addPerson(person('C'));
      const linked = service.linkRelative('spouse', 'A', 'B');
      const other = new TreeService(fixture.repo, new OpQueue());
      other.linkRelative('child', 'A', 'C');

      const state = service.undo();
      expect(state.undoBlocked).toBe(true);
      const family = service.getFamily(linked.familyId);
      expect(family?.partners).toEqual(expect.arrayContaining(['A', 'B']));
      expect(family?.children).toContain('C');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves later edits to unassigned child relation slots on undo', () => {
    const { fixture, service } = makeService();
    try {
      for (const id of ['A', 'C', 'D']) {
        service.addPerson(person(id));
      }
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['C', 'D'],
        partnerLinks: [{ id: 'PLA', personId: 'A' }],
        childLinks: [
          { id: 'CLC', childId: 'C', parent1Relation: 'birth', parent2Relation: 'birth' },
          { id: 'CLD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' },
        ],
      });
      service.updateFamilyMembers('F1', { removeChildren: [{ childId: 'C', linkId: 'CLC' }] });
      const other = new TreeService(fixture.repo, new OpQueue());
      const current = other.getFamily('F1')!;
      other.updateFamily(current, {
        ...current,
        childLinks: current.childLinks?.map((link) =>
          link.childId === 'D' ? { ...link, parent2Relation: 'step' } : link,
        ),
      });
      expect(service.getFamily('F1')?.childLinks?.find((link) => link.childId === 'D')?.parent2Relation).toBe('step');

      service.undo();
      const family = service.getFamily('F1')!;
      expect(family.children).toEqual(expect.arrayContaining(['C', 'D']));
      expect(family.childLinks?.find((link) => link.childId === 'D')).toMatchObject({
        parent1Relation: 'birth',
        parent2Relation: 'step',
      });
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('blocks family undo when an edited unassigned relation slot changed later', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A'));
      service.addPerson(person('D'));
      service.addFamily({
        id: 'F1',
        partners: ['A'],
        children: ['D'],
        partnerLinks: [{ id: 'PLA', personId: 'A' }],
        childLinks: [{ id: 'CLD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'birth' }],
      });
      const before = service.getFamily('F1')!;
      service.updateFamily(before, {
        ...before,
        childLinks: [{ id: 'CLD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'step' }],
      });
      const other = new TreeService(fixture.repo, new OpQueue());
      const live = other.getFamily('F1')!;
      other.updateFamily(live, {
        ...live,
        childLinks: [{ id: 'CLD', childId: 'D', parent1Relation: 'birth', parent2Relation: 'foster' }],
      });

      const state = service.undo();
      expect(state.undoBlocked).toBe(true);
      expect(service.getFamily('F1')?.childLinks?.[0]?.parent2Relation).toBe('foster');
    } finally {
      cleanupRepo(fixture);
    }
  });

  it('preserves an adoption marker that now names a different live partner on undo', () => {
    const { fixture, service } = makeService();
    try {
      service.addPerson(person('A', { sex: 'M' }));
      service.addPerson(person('B', { sex: 'F' }));
      service.addPerson(person('C', { sex: 'M' }));
      service.addPerson(person('X'));
      service.addFamily({
        id: 'F1',
        partners: ['A', 'B'],
        children: [],
        partnerLinks: [
          { id: 'PLA', personId: 'A' },
          { id: 'PLB', personId: 'B' },
        ],
      });
      service.addFact({
        id: 'ADOP1',
        personId: 'X',
        type: 'ADOP',
        eventFamilyId: 'F1',
        adoptedBy: 'HUSB',
      });
      service.updateFamilyMembers('F1', { removePartners: [{ personId: 'B', linkId: 'PLB' }] });
      expect(service.getFact('ADOP1')?.adoptedBy).toBe('HUSB');

      const other = new TreeService(fixture.repo, new OpQueue());
      const currentFamily = other.getFamily('F1')!;
      other.updateFamily(currentFamily, {
        ...currentFamily,
        partners: ['C'],
        partnerLinks: [{ id: 'PLC', personId: 'C' }],
      });
      const currentFact = other.getFact('ADOP1')!;
      other.updateFact(currentFact, { ...currentFact, adoptedBy: 'HUSB' });
      expect(other.getFact('ADOP1')?.adoptedBy).toBe('HUSB');

      service.undo();
      const family = service.getFamily('F1')!;
      expect(family.partners).toEqual(['C', 'B']);
      expect(service.getFact('ADOP1')?.adoptedBy).toBe('HUSB');
    } finally {
      cleanupRepo(fixture);
    }
  });
});
