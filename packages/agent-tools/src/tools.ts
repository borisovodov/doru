import { z } from 'zod';
import { FAMILY_RELATION_TYPES, NAME_TYPES, SEX_VALUES } from '@doru/domain';

export interface ToolDefinition {
  name: string;
  description: string;
  /** The zod object schema — single source of truth for both surfaces. */
  schema: z.ZodType;
}

const sexSchema = z.enum(SEX_VALUES);

const nameFieldShape = {
  namePrefix: z
    .string()
    .optional()
    .describe('Title or prefix before the given name (GEDCOM NPFX: Dr., Sir). Omit for ordinary names.'),
  givenName: z
    .string()
    .optional()
    .describe('First given name, e.g. "Alexander". Put only the given name here, never a surname or patronymic.'),
  middleName: z
    .string()
    .optional()
    .describe(
      'Additional GIVEN names only, joined into one string, e.g. "Paul" in John Paul Smith (never a surname or patronymic). Omit when there is no second given name.',
    ),
  patronymic: z
    .string()
    .optional()
    .describe(
      'Patronymic (a father\'s-name-derived part such as Russian "Ivanovich"/"Ivanovna"; GEDCOM _PATN/_PATR). Use for patronymics only, not for an ordinary middle given name. Never put a patronymic in nameSuffix, nickname, middleName or surname.',
    ),
  surnamePrefix: z.string().optional().describe('Non-indexing surname prefix (SPFX: von, de, van). Usually omit.'),
  surname: z.string().optional().describe('Family name (GEDCOM SURN), e.g. "Petrov". Put only the family name here.'),
  nameSuffix: z
    .string()
    .optional()
    .describe('Name suffix after the full name (NSFX: Jr., III, Sr.). Never a patronymic.'),
  nickname: z
    .string()
    .optional()
    .describe('Descriptive or familiar name (NICK: Sasha, Grandpa). Never a patronymic or surname.'),
};

const nameTypeDescription =
  "Name type: birth, maiden (a married woman's birth surname), married, immigrant, aka, professional, or religious.";

/** A new name attached to a newly created person; type is optional for the main name. */
const newPersonNameSchema = z.strictObject({
  type: z.enum(NAME_TYPES).optional().describe(`${nameTypeDescription} Omit for the ordinary untyped main name.`),
  ...nameFieldShape,
});

/** A separate name added to an existing person; type is required so duplicates cannot be untyped. */
const addedNameSchema = z.strictObject({
  type: z.enum(NAME_TYPES).describe(`${nameTypeDescription} Required for a separately added name.`),
  ...nameFieldShape,
});

/** An existing name edited in place; its id is required and its type cannot change. */
const nameEditSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(1)
    .describe(
      'Existing name id from get_person (or from add_person/add_relative results); required to edit that name in place. Omitted fields keep their values; an empty string clears a wrong old field.',
    ),
  ...nameFieldShape,
});

const newPersonNamesDescription =
  'Names of the new person. Usually one object with givenName, optional patronymic for a father\'s-name patronymic (Sergey Olegovich Kuznetsov = givenName "Sergey", patronymic "Olegovich", surname "Kuznetsov"), optional middleName for ordinary extra given names (John Paul Smith = givenName "John", middleName "Paul", surname "Smith"), and surname. Include only the parts the user gave; add extra typed names (for example type "maiden") as separate entries. Omit or leave empty for an unknown person.';

const newPersonSchema = z.strictObject({
  names: z.array(newPersonNameSchema).optional().describe(newPersonNamesDescription),
  sex: sexSchema.describe('M (male), F (female), X (other), U (unknown)'),
});

const treeQuerySchema = z.strictObject({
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

const treeGetSchema = z.strictObject({
  personId: z
    .string()
    .describe('Exact person id from query_persons, get_person, add_person or add_relative; never a name.'),
});

const treeStatsSchema = z.strictObject({});

const personAddSchema = z.strictObject({
  names: z.array(newPersonNameSchema).optional().describe(newPersonNamesDescription),
  sex: sexSchema.describe('M (male), F (female), X (other), U (unknown)'),
});

const personUpdateSchema = z.strictObject({
  personId: z
    .string()
    .describe(
      'Exact id of the person to edit, from query_persons, get_person, add_person or add_relative; never a name.',
    ),
  sex: sexSchema.optional().describe('New sex; omit to keep the current value'),
  names: z
    .array(nameEditSchema)
    .optional()
    .describe(
      "Existing names to EDIT in place. Read get_person first and pass each name's exact id with only the fields to change (an empty string clears a wrong old field). To fix a name, always edit the existing entry here; never add a duplicate. Names not listed are kept unless removed through removeNameIds.",
    ),
  addNames: z
    .array(addedNameSchema)
    .optional()
    .describe(
      'Separate NEW names to add, each WITHOUT an id and with a required type, for example {type: "maiden", givenName: "Anna", patronymic: "Ivanovna", surname: "Orlova"} for a mother\'s maiden name. Existing names stay unchanged. Do not use for fixing an existing name.',
    ),
  removeNameIds: z
    .array(z.string().trim().min(1))
    .min(1)
    .optional()
    .describe('Exact existing name ids from get_person to delete; a person without names is a valid unknown person.'),
});

const treeAddRelativeSchema = z
  .strictObject({
    relation: z
      .enum(['child', 'spouse', 'parent', 'sibling'])
      .describe(
        'Role of the relative toward anchorId: "parent" = the relative is anchorId\'s parent; "child" = relative is anchorId\'s child; "spouse" = relative is anchorId\'s spouse; "sibling" = shares anchorId\'s parent family. To add a father to Boris use anchorId=Boris and relation="parent". To add both parents call add_relative once per parent with relation="parent" and the same anchorId.',
      ),
    anchorId: z
      .string()
      .describe(
        'Exact id of the existing anchor person from query_persons, get_person, add_person or add_relative (never a name); the reference person the relation points from',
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

const familyGetSchema = z.strictObject({
  familyId: z.string().describe('Exact family id from get_person, add_relative or get_family; never a name.'),
});

const relationTypeSchema = z.enum(FAMILY_RELATION_TYPES);

const partnerRemovalSchema = z.strictObject({
  personId: z.string().min(1).describe('Partner person id from get_family'),
  linkId: z.string().min(1).describe('Exact partner linkId from the same get_family result'),
});

const childRemovalSchema = z.strictObject({
  childId: z.string().min(1).describe('Child person id from get_family'),
  linkId: z.string().min(1).describe('Exact child linkId from the same get_family result'),
});

const familyUpdateSchema = z.strictObject({
  familyId: z.string().describe('Exact id of the family to edit, from get_person, add_relative or get_family'),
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
      z.strictObject({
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

const factAddSchema = z.strictObject({
  ownerType: z.enum(['person', 'family']).describe('Whether the fact belongs to a person or a family'),
  ownerId: z
    .string()
    .describe('Exact id of the person or family that owns the fact, from a tool result (never a name)'),
  type: z
    .string()
    .describe(
      'GEDCOM fact type tag. Person events/attributes: BIRT (birth), DEAT (death), BURI, CREM, ADOP, BAPM, CHR, CENS, OCCU (occupation), RESI (residence), EDUC, RELI, IMMI, EMIG, WILL. Family events: MARR (marriage), DIV, ENGA (ownerType="family").',
    ),
  date: z
    .string()
    .optional()
    .describe(
      'Date text: "1890", "MAR 1890", "1 APR 1997", "12 MAR 1890", "ABT 1923", "BEF 1850", "AFT 1850", "BET 1890 AND 1900", "FROM 1890 TO 1900". Convert day-month-year dates like 01.04.1997 to "1 APR 1997". Prefix non-Gregorian dates with [julian], [hebrew] or [french_republican], e.g. "[julian] 12 MAR 1890".',
    ),
  value: z
    .string()
    .optional()
    .describe('Attribute value or short description (for example an occupation). Never a place name — use place.'),
  place: z
    .string()
    .optional()
    .describe(
      'Place where the event happened, e.g. "Samara" for a birth. An existing place with the same text is reused; otherwise a new place record is created.',
    ),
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

const factUpdateSchema = z.strictObject({
  factId: z.string().describe('Exact fact id from get_person, get_family or add_fact; never a name.'),
  type: z.string().optional().describe('Replacement GEDCOM fact type tag; omit to keep the current type'),
  date: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Replacement date text (prefix non-Gregorian dates with [julian]/[hebrew]/[french_republican]); null clears the date; omit to keep the current date',
    ),
  value: z
    .string()
    .nullable()
    .optional()
    .describe('Replacement attribute value or description; null or empty clears it. Never a place name — use place.'),
  place: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Replacement place text; null or an empty string clears the place; omit to keep the current place. An existing place with the same text is reused; otherwise a new place record is created.',
    ),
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

const factDeleteSchema = z.strictObject({
  factId: z.string().describe('Exact fact id from get_person, get_family or add_fact; never a name.'),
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
 * defaults and negative constraints; schemas are strict so invalid fields
 * fail loudly instead of being dropped silently.
 */
export const doruTools: readonly ToolDefinition[] = [
  {
    name: 'query_persons',
    description:
      'Find persons by name, sex, fact filters or dates and return compact summaries with exact person ids: items with id, name, sex, birthYear/deathYear and matchedFacts when fact filters are used, plus offset, limit and hasMore for paging. Use the returned ids for get_person, add_relative, update_person and add_fact; never pass a display name as an id. factType/factValue/dateBefore/dateAfter filter by a person fact. If a full-name query finds nobody, retry with just the surname or another shorter part before assuming the person is absent. Use get_person to read structured names with name ids, facts and relatives.',
    schema: treeQuerySchema,
  },
  {
    name: 'get_person',
    description:
      'Read one person: sex, structured names (each with its exact name id, type and givenName/middleName/patronymic/surname fields), facts (id, type, date, value) and direct parents, siblings, spouses and children with role-labelled families. Use the name ids for update_person. In a family with personRole "child", parents are the family partners, siblings are its other children, and parentRelations/linkId describe the queried person\'s own links in that family; in a family with personRole "partner", spouses are its other partners and children are its children. The person is never listed in their own parents, siblings, spouses or children. Family facts (e.g. MARR) belong to the family and its partners, not to each child; spouses are family partners, so a marriage is confirmed by a MARR fact rather than by the spouses list alone.',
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
      "Create a NEW standalone person with no family links and return ok, the new person id, and person (display name, sex, and structured names with their name ids). First search query_persons and edit an existing match instead of creating a duplicate. Omit names or leave names empty for an unknown person — that is valid. Use add_relative instead to add a relative of an existing person. Add birth dates and other facts with add_fact in a separate call. Copy names exactly as written. Name fields: givenName = first name, patronymic = father's-name middle name, surname = family name; never put a patronymic in nameSuffix or nickname.",
    schema: personAddSchema,
  },
  {
    name: 'update_person',
    description:
      'Edit one person: change sex, edit existing names in names, add separate names in addNames, or delete names with removeNameIds. Read get_person first for the exact personId and existing name ids. To fix a name, edit that name in names with its required id and only the fields to change (an empty string clears a wrong old field). To add a separate name such as a maiden name, pass addNames entries without id and with a required type (for example {type: "maiden", givenName, patronymic, surname}); existing names stay unchanged. Never add a duplicate untyped name to fix an existing name; never pass a display name as personId. Returns ok and the updated person with all names and name ids.',
    schema: personUpdateSchema,
  },
  {
    name: 'add_relative',
    description:
      "Add or link ONE relative to the existing anchor person anchorId. For a NEW relative give person (names and sex): this tool creates the person and family link in one step — never call add_person first. For an EXISTING person give relativeId instead of person (exact person id from a tool result, never a name). relation is the relative's role toward anchorId: parent = the relative is the anchor's parent; child = the anchor's child; spouse = the anchor's spouse; sibling = the anchor's sibling. To add both parents call this tool once per parent with relation \"parent\" and the same anchorId. Use familyId only to choose a specific union. Returns ok, personId, person with structured names, and familyId.",
    schema: treeAddRelativeSchema,
  },
  {
    name: 'get_family',
    description:
      'Read one family with named partners and children (including exact membership linkId), child relations, and family facts. Child relations are available via child.parentRelations (parentId -> relation). Family facts (e.g. MARR) belong to the family and its partners, not to each child; partners are not proof of marriage without a MARR fact.',
    schema: familyGetSchema,
  },
  {
    name: 'update_family',
    description:
      "Edit one family: remove partners or children by pairing an exact person id with the exact membership linkId from get_family, or change/clear an existing child's relation type (birth, adopted, foster, step) by child and parent ids. Use this — not add_relative — to change a child's relation type; never create a duplicate person for an existing child. Read the family with get_family first for exact ids; family facts (e.g. MARR) belong to the family and its partners, not to each child.",
    schema: familyUpdateSchema,
  },
  {
    name: 'add_fact',
    description:
      'Add one life event or attribute to a person or family and return ok and the stored fact with its id, type, date, value and place. ownerType and ownerId must use an exact person/family id from a tool result (never a name). type is a GEDCOM tag: BIRT (birth), DEAT (death), MARR (marriage; family fact), OCCU (occupation), RESI (residence), etc. date accepts friendly date text. Use place for where the event happened (e.g. a birth city); value is an attribute value or short description (for example an occupation), never a place name. Person ADOP, BIRT and CHR facts may set eventFamilyId; person ADOP also accepts adoptedByPersonIds and adoptionPhrase.',
    schema: factAddSchema,
  },
  {
    name: 'update_fact',
    description:
      'Edit an existing fact using an exact factId from get_person, get_family or add_fact. Omitted fields keep their current values; null or an empty string clears an optional field. Use place to change or clear the place (null or "" clears it); value is not a place. Adoption/event-family fields follow the person ADOP/BIRT/CHR rule of add_fact; adoptedByPersonIds must name current partners of the event family.',
    schema: factUpdateSchema,
  },
  {
    name: 'delete_fact',
    description:
      'Delete a fact from its person or family. Use the exact factId from get_person, get_family or add_fact.',
    schema: factDeleteSchema,
  },
];
