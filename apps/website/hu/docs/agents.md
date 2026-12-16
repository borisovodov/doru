---
source-hash: fe1d3431f56d
---

# MI és ügynökök

## A beépített csevegés

A csevegőpanel az ablak alján található. Írjon be egy kérdést, és az ügynök beépített eszközökkel olvashatja és szerkesztheti a fát: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

A beszélgetések **csevegési munkamenetekként** mentődnek: a csevegőpanel fejléce listázza a munkameneteit, és válthat közöttük, új csevegést indíthat vagy törölheti őket. A munkamenetek projektenként az alkalmazás adatkönyvtárában tárolódnak (nem a `.doru` fájlon belül), a címet az első üzenete adja, és minden túléli az alkalmazás újraindítását. Minden válasznak van egy másológombja, amely a nyers markdownt a rendszer vágólapjára teszi.

A szolgáltató a `settings.json` `ai` szakaszában konfigurálható (lásd [Beállítások](settings.md)):

- **Szolgáltató-előbeállítások**: Ollama, LM Studio, egyéni OpenAI-kompatibilis végpont vagy ACP-ügynök. A felhő-előbeállítások egyenként térnek vissza, ahogy integrációik újraépülnek. Az azonosítót a `"provider"` mezőben adja meg; minden előbeállítás alapértelmezett alap URL-t biztosít, a modellt pedig a Beállítások varázslóban választja ki — helyi végpontoknál a szolgáltatótól lekért, felhő-előbeállításoknál a szállított katalógusból választott modellt. Minden szolgáltató megtartja saját konfigurációját (modell, alap URL, következtetés, kulcs) a `"providers"` alatt — a szolgáltatóváltás visszaállítja az egyes szolgáltatók mentett beállításait.
- **Az API-kulcsok** a `secrets.json` fájlban (0600 mód) tárolódnak az alkalmazás adatkönyvtárában, szolgáltató-azonosítóval kulcsolva. A kulcs soha nem jelenik meg a beállításfájlban.

## Dóru AI (offline asszisztens)

Az alapértelmezett szolgáltató a **Dóru AI**: egy helyi asszisztens, amely teljes egészében a számítógépén fut. Töltse le egyszer az MI-beállításokban (egyetlen fájl, körülbelül 3 GB); utána a csevegés fiók és internetkapcsolat nélkül működik. Friss telepítésen alapértelmezés szerint ez van kiválasztva, és legalább 8 GB RAM-ot igényel.

A letöltött modell a Qwen3.5-4B (Q4_K_M kvantált GGUF, Apache-2.0 licenc — lásd a [modellkártyát](https://huggingface.co/Qwen/Qwen3.5-4B)). A súlyokat SHA-256 rögzíti az alkalmazás manifesztjében, és minden letöltés után ellenőrzésre kerülnek.

## ACP-ügynökök

Állítsa be a `"ai": { "provider": "acp", "providers": { "acp": { "command": "…", "args": [] } } }` értéket, hogy olyan ügynökkel beszéljen, amely az Agent Client Protocolt (Zed-stílusú ügynökök) beszéli. A Dóru MCP-kiszolgálóként adja át a projektet az ügynöknek, így az ugyanúgy lekérdezheti és szerkesztheti a fát, mint a beépített csevegés.

## A Dóru mint MCP-kiszolgáló

Bármely MCP-kliens — Claude Desktop, Cursor, kódoló ügynökök — dolgozhat a fával. Futtassa a Dóru-t kiszolgáló módban, a `.doru` fájlra mutatva:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Claude Desktop konfigurációs példa (`Claude → Settings → Developer → Edit Config`):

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

Linux AppImage: az AppImage fájl elérési útja. Windows: `"command": "C:\\Program Files\\Doru\\doru.exe"`. Az eszköznevek az UI nyelvétől függetlenül angolul maradnak.

A kiszolgáló **fej nélküli és állapotmentes**: nincs ablak, nincs dock ikon, nincsenek csevegési munkamenetek — közvetlenül olvassa és szerkeszti a fa fájlját, és kilép, amikor a kliens leválik. Bármennyi kliens mutathat ugyanarra a fájlra egyszerre (Claude Desktop, Cursor, több kódoló ügynök); az egyidejű írások biztonságosan sorba állnak. Ha egy kliens nem tudja elindítani a kiszolgálót, futtassa a parancsot egy terminálban — a segédprogram a stderr-re naplózza a problémákat, és ideiglenes profilja kilépéskor eldobásra kerül.

## Eszközreferencia

Az alkalmazáson belüli csevegés, az ACP-ügynökök és az MCP-kiszolgáló ugyanazt a 11 eszközt regisztrálja a közös `doruTools` definíciókból; a sémák minden hívás előtt ellenőrződnek, és ugyanazok a domain szabályok érvényesek, mint a felületen.

### Közös szabályok

- Az eszköz-, paraméternevek, azonosítók és ténycímkék a felület nyelvétől függetlenül angolul maradnak.
- Korábbi eszközeredményekből származó pontos azonosítókat használjon; soha ne adjon nevet ott, ahol azonosító kell.
- A módosítások atomi, visszavonható lépések; az eszközhiba elutasítja a hívást, és a fa változatlan marad.
- A pozitív ténytípusoknak illeszkedniük kell a tulajdonoshoz; csak események tagadhatók. A családoknak legfeljebb két partnere lehet, a szülői ciklusok elutasítódnak.
- Egy új személyhez legalább egy nem üres név kell; a meglévő személynek meg kell tartania legalább egy nem üres nevet.

### Dátumbevitel

A dátumok strukturált formákat fogadnak el, például `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` és `TO 1900`, opcionális `[julian]`, `[hebrew]` vagy `[french_republican]` előtaggal. Angol és orosz hónapnevek és jelzők is elfogadottak. A dátumok mentés előtt ellenőrződnek: év 1–9999, a naptárhoz érvényes hónap és a hónaphoz érvényes nap.

### Eszközök

#### `tree_query`

Személyeket keres név, nem, tények és dátumok szerint. Tömör összegzéseket ad lapozással; a tény szűrők tartalmazzák az egyező tényeket.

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

Beolvas egy személyt nevekkel, tényekkel és családokkal a rokonok nevével, kapcsolat-azonosítókkal és kapcsolatokkal.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Visszaadja a fában lévő személyek és családok számát.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Családi kapcsolatok nélküli önálló személyt ad hozzá. A kiszolgáló generálja és visszaadja az azonosítót.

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

Módosítja a nemet, szerkeszt vagy hozzáad neveket, illetve azonosító szerint töröl neveket. Az üres karakterláncok törlik az opcionális névmezőket.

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

Új rokont hoz létre, vagy meglévő személyt kapcsol gyermekként, házastársként, szülőként vagy testvérként. A relation a rokon szerepe az anchorId felé.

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

Beolvas egy családot elnevezett partnerekkel és gyermekekkel, tagsági kapcsolat-azonosítókkal, gyermek-szülő kapcsolatokkal és családi tényekkel.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Eltávolít partnereket vagy gyermekeket pontos tagsági kapcsolat-azonosítóval, illetve beállítja/törli a gyermek-szülő kapcsolatokat gyermek- és szülő-azonosítóval.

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

Életeseményt vagy attribútumot ad egy személyhez vagy családhoz. A személyi ADOP, BIRT és CHR események hivatkozhatnak eseménycsaládra; az ADOP az adoptedByPersonIds és adoptionPhrase mezőt is elfogadja.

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

Meglévő tényt szerkeszt. A kihagyott mezők megőrzik értéküket; a null vagy üres karakterlánc töröl egy opcionális mezőt.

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

Töröl egy tényt a pontos azonosítója alapján.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Mit nem tesznek az eszközök

- Az eszközök nem törölnek személyeket vagy családokat.
- Nincs eszközművelet forrásokhoz, hivatkozásokhoz, tárolókhoz, jegyzetekhez, médiához, feladatokhoz, névjegyekhez, címekhez vagy helyekhez.
- A tények eszközökkel nem állíthatnak `placeId` vagy `addressId` mezőt; a helyek és címek a felületen szerkeszthetők vagy GEDCOM-ból importálhatók.
- A visszavonás/újra, a GEDCOM import/export és az alkalmazásbeállítások nem eszközök. Az alkalmazáson belüli csevegés módosításai továbbra is visszavonhatók az ablak előzményeiből.
- A lekérdezések személyösszegzéseket és tény szűrőket fednek le; nincs ős/leszármazott bejárás vagy forráskereső eszköz.

## Példakérdések

- *„Keresd meg mindazokat, akik 1850 előtt születtek.”*
- *„Adj hozzá Ivan Petrovhoz egy Alexey nevű gyermeket, aki 1923 körül született.”*
- *„Távolítsd el az Anya becenevet Anna Kovalevától.”*
- *„Jelöld Pjotr Petrovot örökbefogadott gyermekként Ivan Petrov családjában.”*
