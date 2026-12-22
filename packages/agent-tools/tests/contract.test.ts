import { describe, expect, it } from 'vitest';
import { GenealogyError } from '@doru/domain';
import { AgentToolBackend } from '../src';
import { cleanupAiFixture, makeAiFixture } from './helpers';

function codeOf(error: unknown): string | undefined {
  return error instanceof GenealogyError ? error.code : undefined;
}

describe('agent tools share the facade contract', () => {
  it('maps the same invalid inputs to the same structured error codes as direct commands', async () => {
    const fixture = makeAiFixture();
    try {
      const { service } = fixture;
      const backend = new AgentToolBackend(service);
      service.addPerson({ id: 'P1', names: [], sex: 'U', facts: [] });
      service.addFamily({ id: 'F1', partners: ['P1'], children: [] });

      const cases: Array<{ direct: () => unknown; tool: () => Promise<unknown> }> = [
        {
          direct: () => service.addFact({ id: 'F2', personId: 'P1', type: 'NOT_A_TAG' as never }),
          tool: () => backend.invoke('add_fact', { ownerType: 'person', ownerId: 'P1', type: 'NOT_A_TAG' }),
        },
        {
          direct: () => service.addFact({ id: 'F2', personId: 'P1', type: 'OCCU', negation: true }),
          tool: () => backend.invoke('add_fact', { ownerType: 'person', ownerId: 'P1', type: 'OCCU', negation: true }),
        },
        {
          direct: () => service.addFact({ id: 'F2', personId: 'missing', type: 'BIRT' }),
          tool: () => backend.invoke('add_fact', { ownerType: 'person', ownerId: 'missing', type: 'BIRT' }),
        },
        {
          direct: () => service.updateFamilyMembers('F1', {}),
          tool: () => backend.invoke('update_family', { familyId: 'F1' }),
        },
        {
          direct: () => service.patchPerson('P1', { removeNameIds: ['missing'] }),
          tool: () => backend.invoke('update_person', { personId: 'P1', removeNameIds: ['missing'] }),
        },
        {
          direct: () => service.patchPerson('missing', { sex: 'F' }),
          tool: () => backend.invoke('update_person', { personId: 'missing', sex: 'F' }),
        },
        {
          direct: () => service.patchFact('missing', { value: 'x' }),
          tool: () => backend.invoke('update_fact', { factId: 'missing', value: 'x' }),
        },
      ];

      for (const entry of cases) {
        let directError: unknown;
        try {
          entry.direct();
        } catch (error) {
          directError = error;
        }
        let toolError: unknown;
        try {
          await entry.tool();
        } catch (error) {
          toolError = error;
        }
        expect(directError).toBeInstanceOf(GenealogyError);
        expect(toolError).toBeInstanceOf(GenealogyError);
        expect(codeOf(toolError)).toBe(codeOf(directError));
        expect((toolError as GenealogyError).message).toBe((directError as GenealogyError).message);
      }
    } finally {
      cleanupAiFixture(fixture);
    }
  });

  it('accepts nameless persons through tools just like direct commands', async () => {
    const fixture = makeAiFixture();
    try {
      const backend = new AgentToolBackend(fixture.service);
      const created = (await backend.invoke('add_person', { names: [{ givenName: '   ' }], sex: 'U' })) as {
        id: string;
      };
      expect(fixture.service.getPerson(created.id)?.names).toEqual([]);
    } finally {
      cleanupAiFixture(fixture);
    }
  });
});
