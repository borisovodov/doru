---
source-hash: fe1d3431f56d
---

# AI a agenti

## Chat v aplikaci

Panel chatu je ve spodní části okna. Napište otázku a agent může číst a
upravovat strom pomocí vestavěných nástrojů: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Konverzace se ukládají jako **chatové relace**: záhlaví panelu chatu uvádí vaše
relace a můžete mezi nimi přepínat, zahájit nový chat nebo je smazat. Relace se
ukládají pro každý projekt ve složce s daty aplikace (ne uvnitř souboru
`.doru`), název pochází z vaší první zprávy a vše přežije restart aplikace.
Každá odpověď má tlačítko pro kopírování, které vloží její surový markdown do
systémové schránky.

Poskytovatel se konfiguruje v sekci `ai` souboru `settings.json` (viz
[Nastavení](settings.md)):

- **Předvolby poskytovatelů**: Ollama, LM Studio, vlastní endpoint kompatibilní
  s OpenAI nebo agent ACP. Cloudové předvolby se vracejí jedna po druhé, jak se
  jejich integrace znovu budují. Nastavte ID v `"provider"`; každá předvolba
  poskytuje výchozí základní URL, zatímco model se vybírá v průvodci
  nastavením — u lokálních endpointů se načte od poskytovatele, u cloudových
  předvoleb se vybere z dodávaného katalogu. Každý poskytovatel si uchovává
  vlastní konfiguraci (model, základní URL, uvažování, klíč) pod `"providers"`
  — přepnutí poskytovatele obnoví uložené nastavení každého z nich.
- **Klíče API** se ukládají do `secrets.json` (režim 0600) ve složce s daty
  aplikace, podle ID poskytovatele. Klíč se nikdy neobjeví v souboru nastavení.

## Dóru AI (offline asistent)

Výchozím poskytovatelem je **Dóru AI**: lokální asistent, který běží zcela na
vašem počítači. Stáhněte ho jednou v nastavení AI (jeden soubor, asi 3 GB);
poté chat funguje bez účtu a bez připojení k internetu. Při čisté instalaci je
vybrán ve výchozím nastavení a vyžaduje alespoň 8 GB RAM.

Stažený model je Qwen3.5-4B (GGUF kvantovaný Q4_K_M, licence Apache-2.0 — viz
[karta modelu](https://huggingface.co/Qwen/Qwen3.5-4B)). Váhy jsou v manifestu
aplikace zafixovány pomocí SHA-256 a po každém stažení se ověřují.

## Agenti ACP

Nastavte `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }`, chcete-li mluvit s agentem, který komunikuje přes Agent
Client Protocol (agenti ve stylu Zed). Dóru předá projekt agentovi jako server
MCP, takže agent může dotazovat a upravovat strom stejně jako vestavěný chat.

## Dóru jako server MCP

Jakýkoli klient MCP — Claude Desktop, Cursor, programovací agenti — může
pracovat s vaším stromem. Spusťte Dóru v režimu serveru s odkazem na soubor
`.doru`:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Příklad konfigurace Claude Desktop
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

Linux AppImage: cesta k souboru AppImage. Windows:
`"command": "C:\\Program Files\\Doru\\doru.exe"`. Názvy nástrojů zůstávají v
angličtině bez ohledu na jazyk rozhraní.

Server je **headless a bezstavový**: žádné okno, žádná ikona v docku, žádné
chatové relace — čte a upravuje soubor stromu přímo a po odpojení klienta
skončí. Na stejný soubor může současně ukazovat libovolný počet klientů (Claude
Desktop, Cursor, několik programovacích agentů); souběžné zápisy se bezpečně
řadí do fronty. Pokud klient server nedokáže spustit, spusťte příkaz v
terminálu — pomocník zapisuje problémy na stderr a jeho dočasný profil se při
ukončení zahodí.

## Přehled nástrojů

Chat v aplikaci, agenti ACP a server MCP registrují stejných 11 nástrojů ze sdílených definic `doruTools`; schémata se ověřují před každým voláním a platí stejná doménová pravidla jako v rozhraní.

### Společná pravidla

- Názvy nástrojů, parametrů, id a značky faktů zůstávají anglicky bez ohledu na jazyk rozhraní.
- Používejte přesná id vrácená předchozími nástroji; nikdy neposílejte jména tam, kde se čeká id.
- Změny jsou atomické kroky vratné zpět; chyba nástroje volání odmítne a strom nezmění.
- Kladné typy faktů musí být platné pro vlastníka; negovat lze jen události. Rodiny mají nejvýše dva partnery a rodičovské cykly jsou odmítnuty.
- Nový člověk potřebuje alespoň jedno neprázdné jméno; stávající člověk musí mít alespoň jedno neprázdné jméno.

### Zadávání dat

Data přijímají strukturované tvary jako `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` a `TO 1900`, s volitelnou předponou `[julian]`, `[hebrew]` nebo `[french_republican]`. Přijímají se anglické a ruské názvy měsíců a kvalifikátory. Data se ověřují před uložením: rok 1–9999, platný měsíc pro kalendář a platný den pro daný měsíc.

### Nástroje

#### `tree_query`

Hledá osoby podle jména, pohlaví, faktů a dat. Vrací stručné souhrny se stránkováním; filtry faktů vracejí i odpovídající fakty.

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

Načte jednu osobu se jmény, fakty a rodinami se jmény příbuzných, id vazeb a vztahy.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Vrátí počet osob a rodin ve stromě.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Přidá samostatnou osobu bez rodinných vazeb. Server vygeneruje id a vrátí ho.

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

Změní pohlaví, upraví nebo přidá jména či odstraní jména podle id. Prázdné řetězce vymažou volitelná pole jména.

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

Vytvoří nového příbuzného nebo připojí stávající osobu jako dítě, manžela, rodiče nebo sourozence. Relation je role příbuzného vůči anchorId.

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

Načte jednu rodinu s pojmenovanými partnery a dětmi, id členství, vztahy dítě–rodič a rodinné fakty.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Odstraní partnery nebo děti podle přesných id vazeb nebo nastaví/vymaže vztahy dítě–rodič podle id dítěte a rodiče.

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

Přidá životní událost nebo atribut osobě či rodině. Osobní ADOP, BIRT a CHR mohou odkazovat na rodinu události; ADOP přijímá také adoptedByPersonIds a adoptionPhrase.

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

Upraví existující fakt. Vynechaná pole si ponechají hodnoty; null nebo prázdný řetězec vymaže volitelné pole.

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

Smaže fakt podle jeho přesného id.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Co nástroje nedělají

- Nástroje nemažou osoby ani rodiny.
- Neexistují operace pro zdroje, citace, repozitáře, poznámky, média, úkoly, kontakty, adresy ani místa.
- Fakty nemohou přes nástroje nastavit `placeId` ani `addressId`; místa a adresy se upravují v rozhraní nebo importují z GEDCOM.
- Zpět/vpřed, import/export GEDCOM a nastavení aplikace nejsou nástroje. Úpravy z chatu v aplikaci lze stále vrátit z historie okna.
- Dotazy pokrývají souhrny osob a filtry faktů; neexistuje nástroj pro průchod předky/potomky ani hledání ve zdrojích.

## Příklady promptů

- *„Najdi všechny narozené před rokem 1850.“*
- *„Přidej Ivanu Petrovovi dítě jménem Alexej, narozené kolem roku 1923.“*
- *„Odstraň nadbytečný alias Anya od Anny Kovalevové.“*
- *„Označ Petra Petrova jako adoptované dítě v rodině Ivana Petrova.“*
