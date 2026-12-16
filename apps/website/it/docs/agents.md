---
source-hash: fe1d3431f56d
---

# IA e agenti

## La chat integrata

Il pannello della chat si trova in fondo alla finestra. Digita una domanda e
l'agente può leggere e modificare l'albero usando gli strumenti integrati:
`tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Le conversazioni vengono salvate come **sessioni di chat**: l'intestazione del
pannello della chat elenca le tue sessioni e puoi passare dall'una all'altra,
avviare una nuova chat o eliminarle. Le sessioni sono archiviate per progetto
nella cartella dei dati dell'app (non dentro il file `.doru`), il titolo deriva
dal tuo primo messaggio e tutto sopravvive ai riavvii dell'app. Ogni risposta
ha un pulsante di copia che mette il suo markdown non elaborato negli appunti
di sistema.

Il provider si configura nella sezione `ai` di `settings.json` (vedi
[Impostazioni](settings.md)):

- **Preset dei provider**: Ollama, LM Studio, un endpoint personalizzato
  compatibile con OpenAI o un agente ACP. I preset cloud tornano uno alla volta
  man mano che le loro integrazioni vengono ricostruite. Imposta l'id in
  `"provider"`; ogni preset fornisce un URL di base predefinito, mentre il
  modello viene scelto nella procedura guidata delle Impostazioni — recuperato
  dal provider per gli endpoint locali, selezionato dal catalogo incluso per i
  preset cloud. Ogni provider mantiene la propria configurazione (modello, URL
  di base, ragionamento, chiave) sotto `"providers"` — cambiando provider si
  ripristina la configurazione salvata di ciascuno.
- **Le chiavi API** sono archiviate in `secrets.json` (modalità 0600) nella
  cartella dei dati dell'app, indicizzate per id del provider. La chiave non
  appare mai nel file delle impostazioni.

## Dóru AI (assistente offline)

Il provider predefinito è **Dóru AI**: un assistente locale che gira interamente
sul tuo computer. Scaricalo una volta nelle impostazioni IA (un singolo file,
circa 3 GB); dopodiché la chat funziona senza account e senza connessione a
internet. È selezionato per impostazione predefinita su un'installazione nuova
e richiede almeno 8 GB di RAM.

Il modello scaricato è Qwen3.5-4B (GGUF quantizzato Q4_K_M, licenza Apache-2.0
— vedi la [scheda del modello](https://huggingface.co/Qwen/Qwen3.5-4B)). I pesi
sono fissati tramite SHA-256 nel manifest dell'app e verificati dopo ogni
download.

## Agenti ACP

Imposta `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }` per parlare con un agente che parla l'Agent Client Protocol
(agenti in stile Zed). Dóru passa il progetto all'agente come server MCP, così
l'agente può interrogare e modificare l'albero proprio come la chat integrata.

## Dóru come server MCP

Qualsiasi client MCP — Claude Desktop, Cursor, agenti di programmazione — può
lavorare con il tuo albero. Avvia Dóru in modalità server, puntando al file
`.doru`:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Esempio di configurazione di Claude Desktop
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

Linux AppImage: il percorso del file AppImage. Windows:
`"command": "C:\\Program Files\\Doru\\doru.exe"`. I nomi degli strumenti
restano in inglese indipendentemente dalla lingua dell'interfaccia.

Il server è **headless e stateless**: nessuna finestra, nessuna icona nel dock,
nessuna sessione di chat — legge e modifica direttamente il file dell'albero ed
esce quando il client si disconnette. Qualsiasi numero di client può puntare
allo stesso file contemporaneamente (Claude Desktop, Cursor, diversi agenti di
programmazione); le scritture concorrenti si accodano in sicurezza. Se un client
non riesce ad avviare il server, esegui il comando in un terminale — l'helper
registra i problemi su stderr e il suo profilo temporaneo viene scartato
all'uscita.

## Riferimento degli strumenti

La chat integrata, gli agenti ACP e il server MCP registrano gli stessi 11 strumenti dalle definizioni condivise `doruTools`; gli schemi vengono validati prima di ogni chiamata e valgono le stesse regole di dominio dell’interfaccia.

### Regole comuni

- Nomi degli strumenti, dei parametri, id e tag dei fatti restano in inglese indipendentemente dalla lingua dell’interfaccia.
- Usa gli id esatti restituiti dagli strumenti precedenti; non passare mai nomi dove è atteso un id.
- Le modifiche sono passi atomici annullabili; un errore dello strumento rifiuta la chiamata e lascia l’albero invariato.
- I tipi positivi dei fatti devono essere validi per il proprietario; solo gli eventi possono essere negati. Le famiglie hanno al massimo due partner e i cicli genitoriali sono rifiutati.
- Una nuova persona richiede almeno un nome non vuoto; una persona esistente deve mantenere almeno un nome non vuoto.

### Inserimento date

Le date accettano forme strutturate come `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` e `TO 1900`, con prefisso facoltativo `[julian]`, `[hebrew]` o `[french_republican]`. Sono accettati nomi dei mesi e qualificatori in inglese e russo. Le date vengono validate prima del salvataggio: anno 1–9999, mese valido per il calendario e giorno valido per quel mese.

### Strumenti

#### `tree_query`

Cerca persone per nome, sesso, fatti e date. Restituisce riepiloghi compatti con paginazione; i filtri sui fatti includono i fatti corrispondenti.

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

Legge una persona con nomi, fatti e famiglie con nomi dei parenti, id di collegamento e relazioni.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Restituisce il numero di persone e famiglie nell’albero.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Aggiunge una persona indipendente senza collegamenti familiari. Il server genera l’id e lo restituisce.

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

Cambia il sesso, modifica o aggiunge nomi o rimuove nomi per id. Le stringhe vuote cancellano i campi facoltativi del nome.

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

Crea un nuovo parente o collega una persona esistente come figlio, coniuge, genitore o fratello/sorella. Relation è il ruolo del parente rispetto a anchorId.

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

Legge una famiglia con partner e figli nominati, id di appartenenza, relazioni figlio-genitore e fatti familiari.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Rimuove partner o figli tramite id esatti di appartenenza o imposta/cancella relazioni figlio-genitore tramite id di figlio e genitore.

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

Aggiunge un evento di vita o attributo a una persona o famiglia. Gli eventi personali ADOP, BIRT e CHR possono riferire una famiglia di evento; ADOP accetta anche adoptedByPersonIds e adoptionPhrase.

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

Modifica un fatto esistente. I campi omessi mantengono i valori; null o una stringa vuota cancella un campo facoltativo.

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

Elimina un fatto in base al suo id esatto.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Cosa non fanno gli strumenti

- Gli strumenti non eliminano persone o famiglie.
- Non esistono operazioni per fonti, citazioni, archivi, note, media, attività, contatti, indirizzi o luoghi.
- I fatti non possono impostare `placeId` o `addressId` tramite strumenti; luoghi e indirizzi si modificano nell’interfaccia o si importano da GEDCOM.
- Annulla/ripristina, import/export GEDCOM e impostazioni dell’app non sono strumenti. Le modifiche dalla chat integrata restano annullabili dalla cronologia della finestra.
- Le query coprono riepiloghi delle persone e filtri sui fatti; non esiste uno strumento di attraversamento antenati/discendenti o di ricerca fonti.

## Esempi di prompt

- *«Trova tutti i nati prima del 1850.»*
- *«Aggiungi a Ivan Petrov un figlio di nome Alexey, nato intorno al 1923.»*
- *«Rimuovi l'alias aggiuntivo Anya da Anna Kovaleva.»*
- *«Segna Pëtr Petrov come figlio adottivo nella famiglia di Ivan Petrov.»*
