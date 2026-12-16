import { z } from 'zod';
import { CITATION_TARGET_TYPES, NAME_TYPES, NOTE_TARGET_TYPES } from '@doru/domain';

export interface ToolDefinition {
  name: string;
  description: string;
  /** The zod object schema — single source of truth for both surfaces. */
  schema: z.ZodType;
}

const sexSchema = z.enum(['M', 'F', 'X', 'U']);

const nameInputSchema = z.object({
  id: z
    .string()
    .optional()
    .describe(
      'Existing name id for person_update; include it to edit that name and omit it to add a new name. Ignored when creating a person.',
    ),
  type: z
    .enum(NAME_TYPES)
    .optional()
    .describe(
      'Name type: birth, maiden, married, immigrant, aka, professional, or religious. Omit for the ordinary untyped name.',
    ),
  namePrefix: z.string().optional().describe('Title or prefix before the given name (NPFX: Dr., Sir)'),
  givenName: z.string().optional().describe('First given name (GIVN)'),
  middleName: z.string().optional().describe('Further given names, joined into one string'),
  patronymic: z.string().optional().describe('Patronymic (vendor _PATN/_PATR)'),
  surnamePrefix: z.string().optional().describe('Non-indexing surname prefix (SPFX: von, de)'),
  surname: z.string().optional().describe('Family name (SURN)'),
  nameSuffix: z.string().optional().describe('Suffix after the name (NSFX: Jr., III)'),
  nickname: z.string().optional().describe('Descriptive or familiar name (NICK)'),
});

const newPersonSchema = z.object({
  names: z.array(nameInputSchema).min(1).describe('At least one name for the new person'),
  sex: sexSchema.describe('M (male), F (female), X (other), U (unknown)'),
});

const treeQuerySchema = z.object({
  query: z.string().optional().describe('Free-text search query, matched against names'),
  sex: sexSchema.optional().describe('Only persons with this sex; omit to include every sex'),
  limit: z.number().int().min(1).max(100).optional().describe('Maximum number of results (default 20, max 100)'),
  offset: z.number().int().min(0).optional().describe('Number of results to skip for paging (default 0)'),
});

const treeGetSchema = z.object({
  personId: z.string().describe('Person id from a search result'),
});

const treeStatsSchema = z.object({});

const personAddSchema = z.object({
  names: z.array(nameInputSchema).min(1).describe('At least one name for the new person'),
  sex: sexSchema.describe('M (male), F (female), X (other), U (unknown)'),
});

const personUpdateSchema = z.object({
  personId: z.string().describe('Id of the person to edit'),
  sex: sexSchema.optional().describe('New sex; omit to keep the current value'),
  names: z
    .array(nameInputSchema)
    .min(1)
    .optional()
    .describe(
      'Names to change or add. Include an existing name id to edit that name (omitted fields keep their values; an empty string clears a field). Entries without id add new names. Names not listed are kept, never deleted.',
    ),
});

const treeAddRelativeSchema = z.object({
  relation: z
    .enum(['child', 'spouse', 'parent', 'sibling'])
    .describe('How the relative relates to the anchor: child, spouse, parent or sibling'),
  anchorId: z.string().describe('Id of the existing person, from a search result'),
  person: newPersonSchema
    .optional()
    .describe('Create a NEW person and link them; omit when linking an existing person with relativeId'),
  relativeId: z
    .string()
    .optional()
    .describe('Id of an EXISTING person to link; omit when creating a new person with person'),
  familyId: z
    .string()
    .optional()
    .describe(
      'Existing family id to add the relative to (needed to choose among several unions); omit for a safe default',
    ),
});

const familyGetSchema = z.object({
  familyId: z.string().describe('Family id from tree_get or a person result'),
});

const factAddSchema = z.object({
  ownerType: z.enum(['person', 'family']).describe('Whether the fact belongs to a person or a family'),
  ownerId: z.string().describe('Id of the person or family that owns the fact'),
  type: z
    .string()
    .describe(
      'GEDCOM fact type tag: BIRT, DEAT, BURI, CREM, ADOP, BAPM, CHR, CENS, MARR, DIV, ENGA, OCCU, RESI, EDUC, RELI, IMMI, EMIG, WILL, or another valid tag for the owner',
    ),
  date: z
    .string()
    .optional()
    .describe(
      'Date text: "1890", "MAR 1890", "12 MAR 1890", "ABT 1923", "BEF 1850", "AFT 1850", "BET 1890 AND 1900", "FROM 1890 TO 1900"',
    ),
  place: z
    .string()
    .optional()
    .describe('Place name; an existing place with this name is reused, otherwise a new place is created'),
  value: z.string().optional().describe('Attribute value or short description (for example an occupation)'),
  negation: z.boolean().optional().describe('True for a negated event claim (NO DEAT, NO MARR)'),
  agency: z.string().optional().describe('Responsible agency or office'),
  religiousAffiliation: z.string().optional().describe('Religious affiliation'),
  cause: z.string().optional().describe('Cause or reason, such as a cause of death'),
});

const factUpdateSchema = z.object({
  factId: z.string().describe('Fact id from tree_get or family_get'),
  type: z.string().optional().describe('Replacement GEDCOM fact type tag; omit to keep the current type'),
  date: z
    .string()
    .nullable()
    .optional()
    .describe('Replacement date text; null clears the date; omit to keep the current date'),
  place: z
    .string()
    .nullable()
    .optional()
    .describe('Replacement place name; null clears the place; omit to keep the current place'),
  value: z.string().nullable().optional().describe('Replacement value; null or empty clears it'),
  negation: z.boolean().optional().describe('Replacement negation flag (false clears it)'),
  agency: z.string().nullable().optional().describe('Replacement agency; null or empty clears it'),
  religiousAffiliation: z
    .string()
    .nullable()
    .optional()
    .describe('Replacement religious affiliation; null or empty clears it'),
  cause: z.string().nullable().optional().describe('Replacement cause; null or empty clears it'),
});

const factDeleteSchema = z.object({
  factId: z.string().describe('Fact id from tree_get or family_get'),
});

const placesQuerySchema = z.object({
  query: z.string().optional().describe('Free-text search over place names'),
  limit: z.number().int().min(1).max(100).optional().describe('Maximum number of places (default 20, max 100)'),
});

const sourcesAddSchema = z.object({
  title: z.string().describe('Source title'),
  author: z.string().optional().describe('Author or creator'),
  publication: z.string().optional().describe('Publication details'),
  targetType: z
    .enum(CITATION_TARGET_TYPES)
    .optional()
    .describe('Optional cited record type: person, family, fact, media or place; requires targetId'),
  targetId: z.string().optional().describe('Id of the cited record; requires targetType'),
  page: z.string().optional().describe('Page or location within the source'),
  text: z.string().optional().describe('Relevant source extract'),
  quality: z.number().int().min(0).max(3).optional().describe('Citation reliability 0–3 (0 unreliable … 3 proven)'),
});

const notesWriteSchema = z.object({
  text: z.string().describe('Note text'),
  targetType: z
    .enum(NOTE_TARGET_TYPES)
    .describe('Target record type: person, family, fact, source, citation, media, place, repository or task'),
  targetId: z.string().describe('Id of the annotated record'),
});

export type ToolInputs = {
  tree_query: z.infer<typeof treeQuerySchema>;
  tree_get: z.infer<typeof treeGetSchema>;
  tree_stats: z.infer<typeof treeStatsSchema>;
  person_add: z.infer<typeof personAddSchema>;
  person_update: z.infer<typeof personUpdateSchema>;
  tree_add_relative: z.infer<typeof treeAddRelativeSchema>;
  family_get: z.infer<typeof familyGetSchema>;
  fact_add: z.infer<typeof factAddSchema>;
  fact_update: z.infer<typeof factUpdateSchema>;
  fact_delete: z.infer<typeof factDeleteSchema>;
  places_query: z.infer<typeof placesQuerySchema>;
  sources_add: z.infer<typeof sourcesAddSchema>;
  notes_write: z.infer<typeof notesWriteSchema>;
};

export type ToolName = keyof ToolInputs;

/**
 * The single source of truth for the agent toolset. Both surfaces register
 * from these definitions: the in-app AI SDK tool set (`doruToolSet` in
 * `@doru/ai`) derives its JSON Schema via `z.toJSONSchema`, and the MCP server
 * (`DoruMcpServer`) takes the schema directly — so the two can never drift
 * apart. Descriptions target small local models: concrete, with explicit
 * defaults.
 */
export const doruTools: readonly ToolDefinition[] = [
  {
    name: 'tree_query',
    description:
      'Search persons in the tree by name, optionally filtered by sex. Returns compact person summaries with paging; use tree_get for full details. An empty query lists persons without filtering.',
    schema: treeQuerySchema,
  },
  {
    name: 'tree_get',
    description:
      'Read one person with their names, facts (with resolved place names), families with relative names, notes, citations, media titles and tasks.',
    schema: treeGetSchema,
  },
  {
    name: 'tree_stats',
    description: 'Return person and family counts for the tree.',
    schema: treeStatsSchema,
  },
  {
    name: 'person_add',
    description: 'Add a new standalone person (name and sex). The server generates the person id and returns it.',
    schema: personAddSchema,
  },
  {
    name: 'person_update',
    description:
      'Edit a person: change sex and/or edit or add names. Read the person with tree_get first and include existing name ids to edit them; omitted names are kept.',
    schema: personUpdateSchema,
  },
  {
    name: 'tree_add_relative',
    description:
      "Link a relative to an existing person. Provide either person (create a new person and link it) or relativeId (link an existing person), not both. relation: child — relative is the anchor's child; spouse — married to the anchor; parent — anchor's parent; sibling — shares the anchor's parent family. Use familyId to choose a specific family when the anchor has several unions.",
    schema: treeAddRelativeSchema,
  },
  {
    name: 'family_get',
    description: 'Read one family with named partners and children, child relations, and the family facts.',
    schema: familyGetSchema,
  },
  {
    name: 'fact_add',
    description:
      'Add a life event or attribute to a person or family (for example BIRT, DEAT, MARR, OCCU, RESI). Accepts friendly date text and a place name; creates or reuses the place automatically.',
    schema: factAddSchema,
  },
  {
    name: 'fact_update',
    description:
      'Edit an existing fact (from tree_get or family_get). Omitted fields keep their current values; null or an empty string clears an optional field.',
    schema: factUpdateSchema,
  },
  {
    name: 'fact_delete',
    description: 'Delete a fact from its person or family. Use the exact fact id from tree_get or family_get.',
    schema: factDeleteSchema,
  },
  {
    name: 'places_query',
    description: 'Search stored places by name.',
    schema: placesQuerySchema,
  },
  {
    name: 'sources_add',
    description:
      'Add a source with an optional citation attached to a record (person, family, fact, media or place). Include targetType and targetId together to cite the source; page, text and quality describe that citation.',
    schema: sourcesAddSchema,
  },
  {
    name: 'notes_write',
    description:
      'Write a research note attached to a person, family, fact, source, citation, media, place, repository or task.',
    schema: notesWriteSchema,
  },
];
