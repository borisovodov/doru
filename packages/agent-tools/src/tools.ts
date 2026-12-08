import { z } from 'zod';

export interface ToolDefinition {
  name: string;
  description: string;
  /** Zod raw shape — the single source of truth for both surfaces. */
  inputSchema: Record<string, z.ZodType>;
}

/**
 * The single source of truth for the agent toolset. Both surfaces register
 * from these definitions: the in-app AI SDK tool set (`doruToolSet` in
 * `@doru/ai`) derives its JSON Schema via `z.toJSONSchema`, and the MCP server
 * (`DoruMcpServer`) takes the zod shape directly — so the two can never drift
 * apart. Descriptions target small local models: concrete, with explicit
 * defaults.
 */
export const doruTools: ToolDefinition[] = [
  {
    name: 'tree_query',
    description:
      'Search persons in the tree by name, optionally filtered by sex. If the query is omitted, returns the first 20 persons in the tree — use this to list everyone when no specific name is known.',
    inputSchema: {
      query: z.string().optional().describe('Free-text search query, matched against names'),
      sex: z
        .enum(['M', 'F', 'X', 'U'])
        .optional()
        .describe(
          'Only persons with this sex: M (male), F (female), X (other), U (unknown). Omit to include every sex.',
        ),
      limit: z.number().optional().describe('Maximum number of results (default 20)'),
    },
  },
  {
    name: 'tree_get',
    description: 'Read a person with the families they belong to.',
    inputSchema: {
      personId: z.string().describe('Person id from a search result'),
    },
  },
  {
    name: 'tree_stats',
    description: 'Return person and family counts for the tree.',
    inputSchema: {},
  },
  {
    name: 'tree_edit',
    description:
      'Apply an edit to the tree. Supports person.add and person.update. Returns the inverse operation for undo.',
    inputSchema: {
      op: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('person.add'),
            person: z.object({
              id: z.string().describe('Id of the NEW person — must not exist in the tree yet; invent a fresh UUID'),
              names: z.array(
                z.object({
                  type: z.string().optional().describe('Mapped NAME.TYPE, e.g. birth, married, aka, nick'),
                  pieces: z
                    .array(
                      z.object({
                        kind: z.enum(['NPFX', 'GIVN', 'SPFX', 'SURN', 'NSFX', 'NICK']),
                        value: z.string(),
                      }),
                    )
                    .describe('GEDCOM name pieces: repeated GIVN values, SURN, NPFX, NSFX, SPFX, NICK'),
                }),
              ),
              sex: z.enum(['M', 'F', 'X', 'U']),
            }),
          }),
          z.object({
            kind: z.literal('person.update'),
            before: z
              .unknown()
              .describe(
                'The person as currently stored (read it with tree_get), including every name and name-piece id',
              ),
            after: z
              .unknown()
              .describe(
                'The complete edited person; keep existing name and piece ids, and omit ids only for newly added rows',
              ),
          }),
        ])
        .describe('Edit operation'),
    },
  },
  {
    name: 'tree_add_relative',
    description:
      'Add a new relative to an existing person. anchorId is the person already in the tree; person is the new person. relation: "child" — the new person is the anchor\'s child; "spouse" — the new person is married to the anchor; "parent" — the new person is the anchor\'s parent. Creates the person and the family link in one step — do not search for the new person first.',
    inputSchema: {
      relation: z.enum(['child', 'spouse', 'parent']).describe('How the new person relates to the anchor person'),
      anchorId: z.string().describe('Id of the existing person, from a search result'),
      person: z.object({
        id: z.string().describe('Id of the NEW person — must not exist in the tree yet; invent a fresh UUID'),
        names: z.array(
          z.object({
            type: z.string().optional().describe('Mapped NAME.TYPE, e.g. birth, married, aka, nick'),
            pieces: z
              .array(
                z.object({
                  kind: z.enum(['NPFX', 'GIVN', 'SPFX', 'SURN', 'NSFX', 'NICK']),
                  value: z.string(),
                }),
              )
              .describe('GEDCOM name pieces: repeated GIVN values, SURN, NPFX, NSFX, SPFX, NICK'),
          }),
        ),
        sex: z.enum(['M', 'F', 'X', 'U']),
      }),
    },
  },
  {
    name: 'sources_add',
    description: 'Add a source with an optional citation attached to a record.',
    inputSchema: {
      title: z.string().describe('Source title'),
      author: z.string().optional(),
      targetType: z.string().optional().describe('"person" or "family"'),
      targetId: z.string().optional().describe('Id of the cited record'),
    },
  },
  {
    name: 'notes_write',
    description: 'Write a research note attached to a person, family or source.',
    inputSchema: {
      text: z.string().describe('Note text'),
      targetType: z.string().describe('Target record type'),
      targetId: z.string().describe('Id of the annotated record'),
    },
  },
];
