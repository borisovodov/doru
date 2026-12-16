---
source-hash: fe1d3431f56d
---

# KI und Agenten

## Der Chat in der App

Das Chat-Panel sitzt unten im Fenster. Geben Sie eine Frage ein, und der Agent
kann den Stammbaum mit eingebauten Werkzeugen lesen und bearbeiten: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Unterhaltungen werden als **Chat-Sitzungen** gespeichert: Der Kopf des
Chat-Panels listet Ihre Sitzungen auf, und Sie können zwischen ihnen wechseln,
einen neuen Chat beginnen oder sie löschen. Sitzungen werden pro Projekt im
Datenverzeichnis der App gespeichert (nicht in der `.doru`-Datei), der Titel
stammt aus Ihrer ersten Nachricht, und alles überlebt App-Neustarts. Jede Antwort
hat eine Kopierschaltfläche, die ihr rohes Markdown in die Systemzwischenablage
legt.

Der Anbieter wird im Abschnitt `ai` von `settings.json` konfiguriert (siehe
[Einstellungen](settings.md)):

- **Anbieter-Presets**: Ollama, LM Studio, ein benutzerdefinierter
  OpenAI-kompatibler Endpunkt oder ein ACP-Agent. Cloud-Presets kehren nach und
  nach zurück, während ihre Integrationen neu aufgebaut werden. Setzen Sie die ID
  in `"provider"`; jedes Preset liefert eine Standard-Basis-URL, während das
  Modell im Einstellungsassistenten gewählt wird — für lokale Endpunkte vom
  Anbieter abgerufen, für Cloud-Presets aus dem mitgelieferten Katalog
  ausgewählt. Jeder Anbieter behält seine eigene Konfiguration (Modell,
  Basis-URL, Reasoning, Schlüssel) unter `"providers"` — beim Wechseln der
  Anbieter wird die gespeicherte Einrichtung jedes einzelnen wiederhergestellt.
- **API-Schlüssel** werden in `secrets.json` (Modus 0600) im Datenverzeichnis der
  App gespeichert, benannt nach der Anbieter-ID. Der Schlüssel erscheint nie in
  der Einstellungsdatei.

## Dóru AI (Offline-Assistent)

Der Standardanbieter ist **Dóru AI**: ein lokaler Assistent, der vollständig auf
Ihrem Computer läuft. Laden Sie ihn einmal in den KI-Einstellungen herunter (eine
einzelne Datei, etwa 3 GB); danach funktioniert der Chat ohne Konto und ohne
Internetverbindung. Bei einer Neuinstallation ist er standardmäßig ausgewählt und
benötigt mindestens 8 GB RAM.

Das heruntergeladene Modell ist Qwen3.5-4B (Q4_K_M-quantisiertes GGUF,
Apache-2.0-Lizenz — siehe [Modellkarte](https://huggingface.co/Qwen/Qwen3.5-4B)).
Die Gewichte sind per SHA-256 im App-Manifest fixiert und werden nach jedem
Download überprüft.

## ACP-Agenten

Setzen Sie `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }`, um mit einem Agenten zu sprechen, der das Agent Client Protocol
spricht (Agenten im Zed-Stil). Dóru übergibt dem Agenten das Projekt als
MCP-Server, sodass der Agent den Stammbaum genauso abfragen und bearbeiten kann
wie der eingebaute Chat.

## Dóru als MCP-Server

Jeder MCP-Client — Claude Desktop, Cursor, Coding-Agenten — kann mit Ihrem
Stammbaum arbeiten. Führen Sie Dóru im Servermodus aus und zeigen Sie auf die
`.doru`-Datei:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Beispielkonfiguration für Claude Desktop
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

Linux AppImage: der Pfad zur AppImage-Datei. Windows:
`"command": "C:\\Program Files\\Doru\\doru.exe"`. Werkzeugnamen bleiben unabhängig
von der Oberflächensprache auf Englisch.

Der Server ist **ohne Oberfläche und zustandslos**: kein Fenster, kein Dock-Symbol, keine
Chat-Sitzungen — er liest und bearbeitet die Stammbaumdatei direkt und beendet
sich, wenn der Client die Verbindung trennt. Beliebig viele Clients können
gleichzeitig auf dieselbe Datei zeigen (Claude Desktop, Cursor, mehrere
Coding-Agenten); gleichzeitige Schreibvorgänge werden sicher in eine Warteschlange
gestellt. Wenn ein Client den Server nicht starten kann, führen Sie den Befehl in
einem Terminal aus — der Helfer protokolliert Probleme auf stderr, und sein
temporäres Profil wird beim Beenden verworfen.

## Werkzeugreferenz

Der In-App-Chat, ACP-Agenten und der MCP-Server registrieren dieselben 11 Werkzeuge aus den gemeinsamen `doruTools`-Definitionen; Schemas werden vor jedem Aufruf geprüft und es gelten dieselben Domänenregeln wie in der Oberfläche.

### Gemeinsame Regeln

- Werkzeugnamen, Parameternamen, IDs und Fakten-Tags bleiben unabhängig von der Oberflächensprache englisch.
- Verwenden Sie exakte IDs aus vorherigen Werkzeugergebnissen; übergeben Sie niemals Namen, wo eine ID erwartet wird.
- Änderungen sind atomare, rückgängig machbare Schritte; ein Werkzeugfehler lehnt den Aufruf ab und lässt den Baum unverändert.
- Positive Faktentypen müssen zum Besitzer passen; nur Ereignisse können negiert werden. Familien haben höchstens zwei Partner, Elternzyklen werden abgelehnt.
- Eine neue Person braucht mindestens einen nicht leeren Namen; eine bestehende Person muss mindestens einen nicht leeren Namen behalten.

### Datumseingabe

Daten akzeptieren strukturierte Formen wie `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` und `TO 1900`, optional mit Präfix `[julian]`, `[hebrew]` oder `[french_republican]`. Englische und russische Monatsnamen und Qualifikatoren werden akzeptiert. Daten werden vor dem Speichern validiert: Jahr 1–9999, gültiger Monat für den Kalender und gültiger Tag für diesen Monat.

### Werkzeuge

#### `tree_query`

Sucht Personen nach Name, Geschlecht, Fakten und Daten. Liefert kompakte Zusammenfassungen mit Seitenweise; Faktenfilter schließen die passenden Fakten ein.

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

Liest eine Person mit Namen, Fakten und Familien mit Namen der Verwandten, Link-IDs und Beziehungen.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Gibt die Anzahl der Personen und Familien im Baum zurück.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Fügt eine eigenständige Person ohne Familienverknüpfungen hinzu. Der Server erzeugt die ID und gibt sie zurück.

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

Ändert das Geschlecht, bearbeitet oder fügt Namen hinzu oder entfernt Namen per ID. Leere Zeichenketten leeren optionale Namensfelder.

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

Erstellt einen neuen Verwandten oder verknüpft eine bestehende Person als Kind, Ehepartner, Elternteil oder Geschwister. Relation ist die Rolle des Verwandten gegenüber anchorId.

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

Liest eine Familie mit benannten Partnern und Kindern, Mitgliedschafts-Link-IDs, Kind-Eltern-Beziehungen und Familienfakten.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Entfernt Partner oder Kinder über exakte Mitgliedschafts-Link-IDs oder setzt/leert Kind-Eltern-Beziehungen über Kind- und Eltern-IDs.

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

Fügt einer Person oder Familie ein Lebensereignis oder Attribut hinzu. Persönliche ADOP-, BIRT- und CHR-Ereignisse können auf eine Ereignisfamilie verweisen; ADOP akzeptiert auch adoptedByPersonIds und adoptionPhrase.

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

Bearbeitet einen vorhandenen Fakt. Ausgelassene Felder behalten ihre Werte; null oder eine leere Zeichenkette leert ein optionales Feld.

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

Löscht einen Fakt anhand seiner exakten ID.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Was die Werkzeuge nicht tun

- Die Werkzeuge löschen keine Personen oder Familien.
- Es gibt keine Werkzeugoperationen für Quellen, Zitate, Archive, Notizen, Medien, Aufgaben, Kontakte, Adressen oder Orte.
- Fakten können über Werkzeuge kein `placeId` oder `addressId` setzen; Orte und Adressen werden in der Oberfläche bearbeitet oder aus GEDCOM importiert.
- Rückgängig/Wiederholen, GEDCOM-Import/-Export und App-Einstellungen sind keine Werkzeuge. Änderungen aus dem In-App-Chat lassen sich weiterhin über die Fensterhistorie rückgängig machen.
- Abfragen umfassen Personenzusammenfassungen und Faktenfilter; es gibt kein Werkzeug für Vorfahren-/Nachkommen-Traversierung oder Quellensuche.

## Beispiel-Prompts

- *„Finde alle, die vor 1850 geboren wurden.“*
- *„Füge Iwan Petrow ein Kind namens Alexey hinzu, geboren um 1923.“*
- *„Entferne den zusätzlichen Alias Anya von Anna Kowalewa.“*
- *„Markiere Pjotr Petrow als adoptiertes Kind in Iwans Familie.“*
