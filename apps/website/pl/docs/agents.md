---
source-hash: fe1d3431f56d
---

# AI i agenci

## Czat w aplikacji

Panel czatu znajduje się na dole okna. Wpisz pytanie, a agent może czytać i
edytować drzewo za pomocą wbudowanych narzędzi: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Rozmowy są zapisywane jako **sesje czatu**: nagłówek panelu czatu wymienia Twoje
sesje, a Ty możesz przełączać się między nimi, rozpocząć nowy czat lub je
usunąć. Sesje są przechowywane dla każdego projektu w folderze danych aplikacji
(nie w pliku `.doru`), tytuł pochodzi z Twojej pierwszej wiadomości, a wszystko
przetrwa restarty aplikacji. Każda odpowiedź ma przycisk kopiowania, który
umieszcza jej surowy markdown w schowku systemowym.

Dostawca jest konfigurowany w sekcji `ai` pliku `settings.json` (zobacz
[Ustawienia](settings.md)):

- **Presety dostawców**: Ollama, LM Studio, własny endpoint zgodny z OpenAI lub
  agent ACP. Presety chmurowe wracają jeden po drugim w miarę odbudowywania ich
  integracji. Ustaw id w `"provider"`; każdy preset ma domyślny bazowy URL, a
  model wybiera się w kreatorze w Ustawieniach — pobierany od dostawcy dla
  endpointów lokalnych, wybierany z dołączonego katalogu dla presetów
  chmurowych. Każdy dostawca zachowuje własną konfigurację (model, bazowy URL,
  rozumowanie, klucz) w `"providers"` — przełączenie dostawcy przywraca
  zapisaną konfigurację każdego z nich.
- **Klucze API** są przechowywane w `secrets.json` (tryb 0600) w folderze
  danych aplikacji, indeksowane identyfikatorem dostawcy. Klucz nigdy nie
  pojawia się w pliku ustawień.

## Dóru AI (asystent offline)

Domyślnym dostawcą jest **Dóru AI**: lokalny asystent działający w całości na
Twoim komputerze. Pobierz go raz w ustawieniach AI (pojedynczy plik, około
3 GB); potem czat działa bez konta i bez połączenia z internetem. Jest
wybierany domyślnie przy nowej instalacji i wymaga co najmniej 8 GB RAM.

Pobrany model to Qwen3.5-4B (skwantyzowany GGUF Q4_K_M, licencja Apache-2.0 —
zobacz [kartę modelu](https://huggingface.co/Qwen/Qwen3.5-4B)). Wagi są
przypięte przez SHA-256 w manifeście aplikacji i weryfikowane po każdym
pobraniu.

## Agenci ACP

Ustaw `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }`, aby rozmawiać z agentem mówiącym Agent Client Protocol
(agenci w stylu Zed). Dóru przekazuje projekt agentowi jako serwer MCP, więc
agent może odpytywać i edytować drzewo tak jak wbudowany czat.

## Dóru jako serwer MCP

Dowolny klient MCP — Claude Desktop, Cursor, agenci programistyczni — może
pracować z Twoim drzewem. Uruchom Dóru w trybie serwera, wskazując plik
`.doru`:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Przykładowa konfiguracja Claude Desktop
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

Linux AppImage: ścieżka do pliku AppImage. Windows:
`"command": "C:\\Program Files\\Doru\\doru.exe"`. Nazwy narzędzi pozostają po
angielsku niezależnie od języka interfejsu.

Serwer jest **bezgłowy i bezstanowy**: bez okna, bez ikony w docku, bez sesji
czatu — czyta i edytuje plik drzewa bezpośrednio i kończy działanie, gdy klient
się rozłączy. Dowolna liczba klientów może jednocześnie wskazywać ten sam plik
(Claude Desktop, Cursor, kilku agentów programistycznych); równoległe zapisy są
bezpiecznie kolejkowane. Jeśli klient nie może uruchomić serwera, wykonaj
polecenie w terminalu — pomocnik zapisuje problemy na stderr, a jego tymczasowy
profil jest odrzucany przy wyjściu.

## Dokumentacja narzędzi

Czat w aplikacji, agenci ACP i serwer MCP rejestrują te same 11 narzędzi ze wspólnych definicji `doruTools`; schematy są sprawdzane przed każdym wywołaniem i obowiązują te same reguły domenowe co w interfejsie.

### Wspólne zasady

- Nazwy narzędzi, parametrów, identyfikatory i tagi faktów pozostają po angielsku niezależnie od języka interfejsu.
- Używaj dokładnych identyfikatorów zwróconych przez poprzednie narzędzia; nigdy nie podawaj nazw tam, gdzie oczekiwany jest identyfikator.
- Zmiany są atomowymi, odwracalnymi krokami; błąd narzędzia odrzuca wywołanie i nie zmienia drzewa.
- Pozytywne typy faktów muszą być zgodne z właścicielem; negować można tylko zdarzenia. Rodziny mają najwyżej dwóch partnerów, a cykle rodzicielskie są odrzucane.
- Nowa osoba wymaga co najmniej jednego niepustego imienia; istniejąca osoba musi zachować co najmniej jedno niepuste imię.

### Wprowadzanie dat

Daty przyjmują formy strukturalne, takie jak `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` i `TO 1900`, z opcjonalnym prefiksem `[julian]`, `[hebrew]` lub `[french_republican]`. Akceptowane są angielskie i rosyjskie nazwy miesięcy oraz kwalifikatory. Daty są sprawdzane przed zapisem: rok 1–9999, miesiąc prawidłowy dla kalendarza i dzień prawidłowy dla tego miesiąca.

### Narzędzia

#### `tree_query`

Wyszukuje osoby po imieniu, płci, faktach i datach. Zwraca zwięzłe podsumowania ze stronicowaniem; filtry faktów zawierają pasujące fakty.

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

Odczytuje jedną osobę z imionami, faktami i rodzinami z nazwami krewnych, identyfikatorami powiązań i relacjami.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Zwraca liczbę osób i rodzin w drzewie.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Dodaje samodzielną osobę bez powiązań rodzinnych. Serwer generuje identyfikator i go zwraca.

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

Zmienia płeć, edytuje lub dodaje imiona, albo usuwa imiona po identyfikatorze. Puste ciągi czyszczą opcjonalne pola imienia.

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

Tworzy nowego krewnego lub łączy istniejącą osobę jako dziecko, małżonka, rodzica lub rodzeństwo. Relation to rola krewnego wobec anchorId.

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

Odczytuje jedną rodzinę z nazwanymi partnerami i dziećmi, identyfikatorami członkostwa, relacjami dziecko-rodzic i faktami rodzinnymi.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Usuwa partnerów lub dzieci po dokładnych identyfikatorach członkostwa albo ustawia/czyści relacje dziecko-rodzic po identyfikatorach dziecka i rodzica.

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

Dodaje wydarzenie życiowe lub atrybut osobie lub rodzinie. Osobowe zdarzenia ADOP, BIRT i CHR mogą wskazywać rodzinę zdarzenia; ADOP przyjmuje też adoptedByPersonIds i adoptionPhrase.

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

Edytuje istniejący fakt. Pominięte pola zachowują wartości; null lub pusty ciąg czyści pole opcjonalne.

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

Usuwa fakt według dokładnego identyfikatora.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Czego narzędzia nie robią

- Narzędzia nie usuwają osób ani rodzin.
- Brak operacji narzędziowych dla źródeł, cytowań, repozytoriów, notatek, mediów, zadań, kontaktów, adresów i miejsc.
- Fakty nie mogą ustawiać `placeId` ani `addressId` przez narzędzia; miejsca i adresy są edytowane w interfejsie lub importowane z GEDCOM.
- Cofnij/ponów, import/eksport GEDCOM i ustawienia aplikacji nie są narzędziami. Zmiany z czatu w aplikacji nadal można cofnąć z historii okna.
- Zapytania obejmują podsumowania osób i filtry faktów; nie ma narzędzia do przechodzenia przodków/potomsków ani wyszukiwania źródeł.

## Przykładowe prompty

- *„Znajdź wszystkich urodzonych przed 1850 rokiem.”*
- *„Dodaj Iwanowi Pietrowowi dziecko o imieniu Aleksiej, urodzone około 1923 roku.”*
- *„Usuń dodatkowy alias Anya od Anny Kowalowej.”*
- *„Oznacz Piotra Pietrowa jako adoptowane dziecko w rodzinie Iwana Pietrowa.”*
