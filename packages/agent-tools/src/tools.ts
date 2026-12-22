import { z } from 'zod';
import { FAMILY_RELATION_TYPES, NAME_TYPES, SEX_VALUES } from '@doru/domain';

export interface ToolDefinition {
  name: string;
  description: string;
  /** The zod object schema — single source of truth for both surfaces. */
  schema: z.ZodType;
}

const sexSchema = z.enum(SEX_VALUES);

const nameInputSchema = z.object({
  id: z
    .string()
    .optional()
    .describe(
      'Existing name id for update_person; include it to edit that name and omit it to add a new name. Ignored when creating a person.',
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

const newPersonNameSchema = nameInputSchema.omit({ id: true });

const newPersonSchema = z.object({
  names: z
    .array(newPersonNameSchema)
    .optional()
    .describe(
      'Names of the new person, each with any structured name fields; omit or leave empty for an unknown person',
    ),
  sex: sexSchema.describe('M (male), F (female), X (other), U (unknown)'),
});

const treeQuerySchema = z.object({
  query: z.string().optional().describe('Free-text search query, matched against names'),
  sex: sexSchema.optional().describe('Only persons with this sex; omit to include every sex'),
  factType: z
    .string()
    .optional()
    .describe(
      'Only persons with a person fact of this GEDCOM type: BIRT, DEAT, OCCU, RESI, EDUC, CENS, BAPM, BURI, IMMI, EMIG, WILL, or another valid tag',
    ),
  factValue: z
    .string()
    .optional()
    .describe('Only persons with a matching fact whose value contains these words (case-insensitive)'),
  dateBefore: z
    .string()
    .optional()
    .describe('Only persons with a matching fact dated before this date, e.g. "1850" or "12 MAR 1890"'),
  dateAfter: z
    .string()
    .optional()
    .describe('Only persons with a matching fact dated after this date, e.g. "1850" or "12 MAR 1890"'),
  limit: z.number().int().min(1).max(100).optional().describe('Maximum number of results (default 20, max 100)'),
  offset: z.number().int().min(0).optional().describe('Number of results to skip for paging (default 0)'),
});

const treeGetSchema = z.object({
  personId: z.string().describe('Person id from query_persons, get_person or get_family'),
});

const treeStatsSchema = z.object({});

const personAddSchema = z.object({
  names: z
    .array(newPersonNameSchema)
    .optional()
    .describe(
      'Names of the new person, each with any structured name fields; omit or leave empty for an unknown person',
    ),
  sex: sexSchema.describe('M (male), F (female), X (other), U (unknown)'),
});

const personUpdateSchema = z.object({
  personId: z.string().describe('Id of the person to edit'),
  sex: sexSchema.optional().describe('New sex; omit to keep the current value'),
  names: z
    .array(nameInputSchema)
    .optional()
    .describe(
      'Names to change or add. Include an existing name id to edit that name (omitted fields keep their values; an empty string clears a field). Entries without id add new names; a person without names is valid. Names not listed are kept unless removed through removeNameIds.',
    ),
  removeNameIds: z
    .array(z.string().min(1))
    .min(1)
    .optional()
    .describe('Existing name ids to delete; a person without names is a valid unknown person.'),
});

const treeAddRelativeSchema = z
  .object({
    relation: z
      .enum(['child', 'spouse', 'parent', 'sibling'])
      .describe(
        'Role of the relative toward anchorId: "parent" = the relative is anchorId\'s parent; "child" = relative is anchorId\'s child; "spouse" = relative is anchorId\'s spouse; "sibling" = shares anchorId\'s parent family. To add a father to Boris use anchorId=Boris and relation="parent".',
      ),
    anchorId: z
      .string()
      .describe(
        'Exact id of the existing anchor person from query_persons, get_person or get_family (not a name); the reference person the relation points from',
      ),
    person: newPersonSchema
      .optional()
      .describe(
        'Create a NEW relative and link them in one step. Do NOT call add_person first. Omit when linking an existing person with relativeId.',
      ),
    relativeId: z
      .string()
      .optional()
      .describe(
        'Exact id of an EXISTING person from query_persons, get_person or get_family (not a name); omit when creating a new person with person',
      ),
    familyId: z
      .string()
      .optional()
      .describe(
        'Existing family id to add the relative to (needed to choose among several unions); omit for a safe default',
      ),
  })
  .refine(
    (value) => (value.person !== undefined) !== (value.relativeId !== undefined && value.relativeId.trim() !== ''),
    { message: 'add_relative requires exactly one of "person" (new person) or "relativeId" (existing person)' },
  );

const familyGetSchema = z.object({
  familyId: z.string().describe('Family id from get_person or a person result'),
});

const relationTypeSchema = z.enum(FAMILY_RELATION_TYPES);

const partnerRemovalSchema = z.object({
  personId: z.string().min(1).describe('Partner person id from get_family'),
  linkId: z.string().min(1).describe('Exact partner linkId from the same get_family result'),
});

const childRemovalSchema = z.object({
  childId: z.string().min(1).describe('Child person id from get_family'),
  linkId: z.string().min(1).describe('Exact child linkId from the same get_family result'),
});

const familyUpdateSchema = z.object({
  familyId: z.string().describe('Id of the family to edit, from get_person or get_family'),
  removePartners: z
    .array(partnerRemovalSchema)
    .min(1)
    .optional()
    .describe('Remove partners by personId and the exact partner linkId from get_family; rejects a replaced link'),
  removeChildren: z
    .array(childRemovalSchema)
    .min(1)
    .optional()
    .describe('Remove children by childId and the exact child linkId from get_family; rejects a replaced link'),
  childRelations: z
    .array(
      z.object({
        childId: z.string().describe('Existing child id in the family'),
        parentId: z
          .string()
          .describe('Existing partner person id from get_family; identifies the parent by id, never by slot or name'),
        relation: relationTypeSchema
          .nullable()
          .describe('New child-to-parent relation type (birth, adopted, foster, step); null clears it'),
      }),
    )
    .min(1)
    .optional()
    .describe('Change child-to-parent relation types, one entry per child and parent id'),
});

const factAddSchema = z.object({
  ownerType: z.enum(['person', 'family']).describe('Whether the fact belongs to a person or a family'),
  ownerId: z.string().describe('Id of the person or family that owns the fact, from a tree tool result'),
  type: z
    .string()
    .describe(
      'GEDCOM fact type tag: BIRT, DEAT, BURI, CREM, ADOP, BAPM, CHR, CENS, MARR, DIV, ENGA, OCCU, RESI, EDUC, RELI, IMMI, EMIG, WILL, or another valid tag for the owner',
    ),
  date: z
    .string()
    .optional()
    .describe(
      'Date text: "1890", "MAR 1890", "12 MAR 1890", "ABT 1923", "BEF 1850", "AFT 1850", "BET 1890 AND 1900", "FROM 1890 TO 1900". Prefix non-Gregorian dates with [julian], [hebrew] or [french_republican], e.g. "[julian] 12 MAR 1890".',
    ),
  value: z.string().optional().describe('Attribute value or short description (for example an occupation)'),
  negation: z.boolean().optional().describe('True for a negated event claim (NO DEAT, NO MARR)'),
  agency: z.string().optional().describe('Responsible agency or office'),
  religiousAffiliation: z.string().optional().describe('Religious affiliation'),
  cause: z.string().optional().describe('Cause or reason, such as a cause of death'),
  eventFamilyId: z
    .string()
    .optional()
    .describe(
      'Existing family id (from get_family or get_person) that a person ADOP, BIRT or CHR event belongs to (GEDCOM event-level FAMC); omit for other facts or family facts',
    ),
  adoptedByPersonIds: z
    .array(z.string().min(1))
    .min(1)
    .max(2)
    .optional()
    .describe(
      'Person ids of the adopting partner(s) from get_family: one id for one partner or two ids for both. Must still be partners of eventFamilyId when saved; only for a person ADOP fact with eventFamilyId set',
    ),
  adoptionPhrase: z
    .string()
    .optional()
    .describe('Adoption phrase (ADOP.FAMC.PHRASE); only for a person ADOP fact with eventFamilyId set'),
});

const factUpdateSchema = z.object({
  factId: z.string().describe('Fact id from get_person or get_family'),
  type: z.string().optional().describe('Replacement GEDCOM fact type tag; omit to keep the current type'),
  date: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Replacement date text (prefix non-Gregorian dates with [julian]/[hebrew]/[french_republican]); null clears the date; omit to keep the current date',
    ),
  value: z.string().nullable().optional().describe('Replacement value; null or empty clears it'),
  negation: z.boolean().optional().describe('Replacement negation flag (false clears it)'),
  agency: z.string().nullable().optional().describe('Replacement agency; null or empty clears it'),
  religiousAffiliation: z
    .string()
    .nullable()
    .optional()
    .describe('Replacement religious affiliation; null or empty clears it'),
  cause: z.string().nullable().optional().describe('Replacement cause; null or empty clears it'),
  eventFamilyId: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Family id for a person ADOP, BIRT or CHR event (GEDCOM event-level FAMC); null or empty clears it; omit to keep the current value',
    ),
  adoptedByPersonIds: z
    .array(z.string().min(1))
    .min(1)
    .max(2)
    .nullable()
    .optional()
    .describe(
      'Replacement adopting partner person ids for a person ADOP fact with eventFamilyId; validated against the current family partners; null clears it',
    ),
  adoptionPhrase: z
    .string()
    .nullable()
    .optional()
    .describe('Replacement ADOP.FAMC phrase for a person ADOP fact with eventFamilyId; null or empty clears it'),
});

const factDeleteSchema = z.object({
  factId: z.string().describe('Fact id from get_person or get_family'),
});

export type ToolInputs = {
  query_persons: z.infer<typeof treeQuerySchema>;
  get_person: z.infer<typeof treeGetSchema>;
  get_stats: z.infer<typeof treeStatsSchema>;
  add_person: z.infer<typeof personAddSchema>;
  update_person: z.infer<typeof personUpdateSchema>;
  add_relative: z.infer<typeof treeAddRelativeSchema>;
  get_family: z.infer<typeof familyGetSchema>;
  update_family: z.infer<typeof familyUpdateSchema>;
  add_fact: z.infer<typeof factAddSchema>;
  update_fact: z.infer<typeof factUpdateSchema>;
  delete_fact: z.infer<typeof factDeleteSchema>;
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
    name: 'query_persons',
    description:
      'Search persons by name, sex, facts and dates. factType/factValue/dateBefore/dateAfter filter persons by a person fact; matched facts are included in each result. Returns compact summaries with paging; use get_person for full details.',
    schema: treeQuerySchema,
  },
  {
    name: 'get_person',
    description:
      'Read one person with names, facts (type, date, value), direct parents, siblings, spouses and children, and role-labelled families. In a family with personRole "child", parents are the family partners, siblings are its other children, and parentRelations/linkId describe the queried person\'s own links in that family; in a family with personRole "partner", spouses are its other partners and children are its children. The person is never listed in their own parents, siblings, spouses or children. Child entries expose child-to-parent relations as child.parentRelations (parentId -> relation). Family facts (e.g. MARR) belong to the family and its partners, not to each child; spouses are family partners, so a marriage is confirmed by a MARR fact rather than by the spouses list alone.',
    schema: treeGetSchema,
  },
  {
    name: 'get_stats',
    description: 'Return person and family counts for the tree.',
    schema: treeStatsSchema,
  },
  {
    name: 'add_person',
    description:
      'Add a new standalone person with no family links (name and sex). To add a relative use add_relative instead. The server generates the person id and returns it.',
    schema: personAddSchema,
  },
  {
    name: 'update_person',
    description:
      'Edit a person: change sex, edit or add names, or delete names by id with removeNameIds. Read the person with get_person first; omitted names are kept.',
    schema: personUpdateSchema,
  },
  {
    name: 'add_relative',
    description:
      "Add or link one relative to anchorId. For a NEW relative give person: this tool creates the person and family link in one step — never call add_person first. For an EXISTING person give relativeId instead of person. relation is the relative's role toward anchorId (parent = the relative is the anchor's parent; child = the anchor's child; spouse = the anchor's spouse; sibling = the anchor's sibling). Use familyId only to choose a specific union.",
    schema: treeAddRelativeSchema,
  },
  {
    name: 'get_family',
    description:
      'Read one family with named partners and children (including membership linkId), child relations, and the family facts. Child relations are available via child.parentRelations (parentId -> relation). Family facts (e.g. MARR) belong to the family and its partners, not to each child; partners are not proof of marriage without a MARR fact.',
    schema: familyGetSchema,
  },
  {
    name: 'update_family',
    description:
      'Edit one family: remove partners or children by pairing a person id with the exact membership linkId from get_family, or change/clear a child relation type (birth, adopted, foster, step) by child and parent ids. Read the family with get_family first for exact ids; child relations are returned via child.parentRelations (parentId -> relation), and family facts (e.g. MARR) belong to the family and its partners, not to each child.',
    schema: familyUpdateSchema,
  },
  {
    name: 'add_fact',
    description:
      'Add a life event or attribute to a person or family (for example BIRT, DEAT, MARR, OCCU, RESI). Accepts friendly date text. Person ADOP, BIRT and CHR facts may set eventFamilyId; person ADOP also accepts adoptedByPersonIds and adoptionPhrase.',
    schema: factAddSchema,
  },
  {
    name: 'update_fact',
    description:
      'Edit an existing fact (from get_person or get_family). Omitted fields keep their current values; null or an empty string clears an optional field. Adoption/event-family fields follow the person ADOP/BIRT/CHR rule of add_fact; adoptedByPersonIds must name current partners of the event family.',
    schema: factUpdateSchema,
  },
  {
    name: 'delete_fact',
    description: 'Delete a fact from its person or family. Use the exact fact id from get_person or get_family.',
    schema: factDeleteSchema,
  },
];
