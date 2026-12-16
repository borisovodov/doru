# AI and agents

## The in-app chat

The chat panel sits at the bottom of the window. Type a question and the agent
can read and edit the tree using built-in tools: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Conversations are saved as **chat sessions**: the header of the chat panel
lists your sessions, and you can switch between them, start a new chat or
delete them. Sessions are stored per project in the app data directory
(not inside the `.doru` file), the title comes from your first message, and
everything survives app restarts. Every reply has a copy button that puts
its raw markdown on the system clipboard.

The provider is configured in the `ai` section of `settings.json` (see
[Settings](settings.md)):

- **Provider presets**: Ollama, LM Studio, a custom
  OpenAI-compatible endpoint, or an ACP agent. Cloud presets return one by
  one as their integrations are rebuilt. Set the id in `"provider"`; each
  preset provides a default base URL, while the model is picked in the
  Settings wizard — fetched from the provider for local endpoints, selected
  from the shipped catalog for cloud presets. Every provider keeps its own
  configuration (model, base URL, reasoning, key) under `"providers"` —
  switching providers restores each one's saved setup.
- **API keys** are stored in `secrets.json` (mode 0600) in the app data
  directory, keyed by provider id. The key never appears in the settings
  file.

## Dóru AI (offline assistant)

The default provider is **Dóru AI**: a local assistant that runs entirely on
your computer. Download it once in the AI settings (a single file, about
3 GB); after that the chat works with no account and no internet connection.
It is selected by default on a fresh install and needs at least 8 GB of RAM.

The downloaded model is Qwen3.5-4B (Q4_K_M quantized GGUF, Apache-2.0
license — see the [model card](https://huggingface.co/Qwen/Qwen3.5-4B)).
The weights are pinned by SHA-256 in the app manifest and verified after
every download.

## ACP agents

Set `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }` to talk to an agent that speaks the Agent Client Protocol
(Zed-style agents). Dóru passes the project to the agent as an MCP server, so
the agent can query and edit the tree just like the built-in chat.

## Dóru as an MCP server

Any MCP client — Claude Desktop, Cursor, coding agents — can work with your
tree. Run Dóru in server mode, pointing at the `.doru` file:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Claude Desktop configuration example
(`Claude → Settings → Developer → Edit Config`):

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Linux AppImage: the path to the AppImage file. Windows:
`"command": "C:\\Program Files\\Doru\\doru.exe"`. Tool names stay in English
regardless of the UI language.

The server is **headless and stateless**: no window, no dock icon, no chat
sessions — it reads and edits the tree file directly and exits when the client
disconnects. Any number of clients can point at the same file at once
(Claude Desktop, Cursor, several coding agents); concurrent writes queue
safely. If a client cannot start the server, run the command in a terminal —
the helper logs problems to stderr and its temporary profile is discarded on
exit.

## Tool reference

The in-app chat, ACP agents and the MCP server register the same 11 tools from the shared `doruTools` definitions; schemas are validated before every call and the same domain rules run as in the UI.

### Common rules

- Tool names, parameter names, ids and fact tags stay in English regardless of the UI language.
- Use exact ids returned by previous tools; never pass names where an id is expected.
- Changes are atomic undoable steps; a tool error rejects the call and leaves the tree unchanged.
- Positive fact types must be valid for the owner; only event types can be negated. Families have at most two partners and parent cycles are rejected.
- A new person needs at least one non-empty name; an existing person must keep at least one non-empty name.

### Date input

Dates accept structured forms such as `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` and `TO 1900`, with an optional `[julian]`, `[hebrew]` or `[french_republican]` prefix. English and Russian month names and qualifiers are accepted. Dates are validated before storage: year 1–9999, a month valid for the calendar and a day valid for that month.

### Tools

#### `tree_query`

Search persons by name, sex, facts and dates. Returns compact summaries with paging; fact filters include the matched facts.

```text
Arguments:
  query?       string            Free-text name search.
  sex?         "M" | "F" | "X" | "U"
  factType?    string            Person fact tag (BIRT, DEAT, OCCU, RESI, ...).
  factValue?   string            Words in a fact value (case-insensitive).
  dateBefore?  date text         Facts dated before this date.
  dateAfter?   date text         Facts dated after this date.
  limit?       integer 1..100    Page size (default 20).
  offset?      integer >= 0      Results to skip (default 0).
Returns: { items, offset, limit, hasMore }; every item has id, name, sex, birthYear?, deathYear?; with fact filters also matchedFacts.
Example: {"query":"Petrov","factType":"BIRT","dateAfter":"1850","limit":20,"offset":0}
```

#### `tree_get`

Read one person with names, facts and families with relative names, link ids and relations.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Return the number of persons and families in the tree.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Add a standalone person without family links. The server generates the id and returns it.

```text
Arguments:
  names        array, min 1   Name objects; at least one name must have content.
  sex          "M" | "F" | "X" | "U"   Required.
Name fields: id (ignored here), type? (birth | maiden | married | immigrant | aka | professional | religious),
  namePrefix?, givenName?, middleName?, patronymic?, surnamePrefix?, surname?, nameSuffix?, nickname?.
Returns: { ok, id, person }.
Example: {"names":[{"givenName":"Alexey","surname":"Petrov"}],"sex":"M"}
```

#### `person_update`

Change sex, edit or add names, or remove names by id. Empty strings clear optional name fields.

```text
Arguments:
  personId       string             Id of the person to edit.
  sex?           "M" | "F" | "X" | "U"
  names?         array, min 1       Entries with id edit that name; entries without id add names. Omitted fields keep values; "" clears an optional field.
  removeNameIds? array, min 1       Existing name ids to delete.
Rules: at least one change; ids must belong to the person; an id cannot be edited and removed in one call; the person must keep at least one non-empty name.
Returns: { ok, id, person }.
Example: {"personId":"<person-id>","names":[{"id":"<name-id>","nickname":"Anya"}],"removeNameIds":["<name-id>"]}
```

#### `tree_add_relative`

Create a new relative or link an existing person as child, spouse, parent or sibling. Relation is the relative role toward anchorId.

```text
Arguments:
  relation     "child" | "spouse" | "parent" | "sibling"   Role of the relative toward anchorId: parent = relative is anchor's parent; child = relative is anchor's child; spouse = anchor's spouse; sibling = anchor's sibling.
  anchorId     string             Existing anchor person id.
  person?      { names, sex }     New relative (name fields as in person_add); omit when linking relativeId.
  relativeId?  string             Existing person; omit when creating person.
  familyId?    string             Existing family id to use; omit for a safe default.
Rules: exactly one of person/relativeId; anchorId must exist; self-link, duplicate spouse pair and duplicate membership are rejected; partner limit is 2; parent cycles are rejected.
Returns: { ok, personId | relativeId, familyId?, person }.
Example: {"relation":"child","anchorId":"<person-id>","person":{"names":[{"givenName":"Alexey","surname":"Petrov"}],"sex":"M"}}
```

#### `family_get`

Read one family with named partners and children, membership link ids, child relations and family facts.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Remove partners or children by exact membership link ids, or set/clear child-to-parent relations by child and parent ids.

```text
Arguments:
  familyId         string
  removePartners?  array, min 1   { personId, linkId }   Exact values from family_get.
  removeChildren?  array, min 1   { childId, linkId }    Exact values from family_get.
  childRelations?  array, min 1   { childId, parentId, relation: "birth" | "adopted" | "foster" | "step" | null }
Rules: at least one list; stale linkId is rejected; cannot edit and remove the same member; parentId must be a partner in a parent slot; null clears a relation; a family cannot lose all partners and children.
Returns: { ok, family } (same shape as family_get).
Example: {"familyId":"<family-id>","removeChildren":[{"childId":"<person-id>","linkId":"<link-id>"}],"childRelations":[{"childId":"<person-id>","parentId":"<person-id>","relation":"adopted"}]}
```

#### `fact_add`

Add a life event or attribute to a person or family. Person ADOP, BIRT and CHR events can reference an event family; ADOP also accepts adoptedByPersonIds (one or two current partner person ids) and adoptionPhrase.

```text
Arguments:
  ownerType              "person" | "family"
  ownerId                string          Existing person or family id.
  type                   string          GEDCOM fact tag valid for the owner (BIRT, DEAT, MARR, OCCU, RESI, ...); non-empty.
  date?                  date text
  value?                 string
  negation?              boolean         Only event types can be negated.
  agency?                string
  religiousAffiliation?  string
  cause?                 string
  eventFamilyId?         string          Person ADOP, BIRT or CHR only; existing family id.
  adoptedByPersonIds?    array, 1..2 ids   Person ADOP with eventFamilyId only; current partner person ids from family_get.
  adoptionPhrase?        string          Person ADOP with eventFamilyId only.
Returns: { ok, fact } with id, type, value?, negation?, date?, agency?, religiousAffiliation?, cause?, eventFamilyId?, adoptedBy?, adoptionPhrase?.
Example: {"ownerType":"person","ownerId":"<person-id>","type":"ADOP","eventFamilyId":"<family-id>","adoptedByPersonIds":["<person-id>"]}
```

#### `fact_update`

Edit an existing fact. Omitted fields keep their values; null or an empty string clears an optional field.

```text
Arguments:
  factId                 string
  type?                  string             Replacement GEDCOM fact tag.
  date?                  date text | null   null clears.
  value?                 string | null      null or "" clears.
  negation?              boolean            false clears.
  agency?                string | null      null or "" clears.
  religiousAffiliation?  string | null      null or "" clears.
  cause?                 string | null      null or "" clears.
  eventFamilyId?         string | null      Person ADOP, BIRT or CHR; null or "" clears.
  adoptedByPersonIds?    array, 1..2 ids | null   Person ADOP with eventFamilyId; null clears; current partner ids from family_get.
  adoptionPhrase?        string | null      Person ADOP with eventFamilyId; null or "" clears.
Rules: omitted fields keep their values; clearing eventFamilyId, changing it without adoptedByPersonIds, or changing the type away from ADOP/BIRT/CHR clears incompatible adoption fields.
Returns: { ok, fact }.
Example: {"factId":"<fact-id>","date":"12 MAR 1890","agency":"Parish archive"}
```

#### `fact_delete`

Delete a fact by its exact id.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### What the tools do not do

- The tools do not delete persons or families.
- There are no tool operations for sources, citations, repositories, notes, media, tasks, contacts, addresses or places.
- Facts cannot set `placeId` or `addressId` through tools; places and addresses are edited in the UI or imported from GEDCOM.
- Undo/redo, GEDCOM import/export and application settings are not tools. In-app chat edits can still be undone from the window history.
- Queries cover person summaries and fact filters; there is no ancestor/descendant traversal or source search tool.

## Example prompts

- *“Find everyone born before 1850.”*
- *“Add a child named Alexey to Ivan Petrov, born about 1923.”*
- *“Remove the extra alias Anya from Anna Kovaleva.”*
- *“Mark Pyotr Petrov as an adopted child in Ivan Petrov's family.”*
