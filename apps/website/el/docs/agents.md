---
source-hash: fe1d3431f56d
---

# ΤΝ και πράκτορες

## Η ενσωματωμένη συνομιλία

Το πλαίσιο συνομιλίας βρίσκεται στο κάτω μέρος του παραθύρου. Πληκτρολογήστε μια ερώτηση και ο πράκτορας μπορεί να διαβάσει και να επεξεργαστεί το δέντρο χρησιμοποιώντας ενσωματωμένα εργαλεία: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Οι συνομιλίες αποθηκεύονται ως **σύνοδοι συνομιλίας**: η κεφαλίδα του πλαισίου συνομιλίας απαριθμεί τις συνόδους σας και μπορείτε να εναλλάσσεστε μεταξύ τους, να ξεκινήσετε νέα συνομιλία ή να τις διαγράψετε. Οι σύνοδοι αποθηκεύονται ανά έργο στον κατάλογο δεδομένων της εφαρμογής (όχι μέσα στο αρχείο `.doru`), ο τίτλος προέρχεται από το πρώτο σας μήνυμα και όλα επιβιώνουν από επανεκκινήσεις της εφαρμογής. Κάθε απάντηση έχει κουμπί αντιγραφής που τοποθετεί το ακατέργαστο markdown της στο πρόχειρο του συστήματος.

Ο πάροχος ρυθμίζεται στην ενότητα `ai` του `settings.json` (βλ. [Ρυθμίσεις](settings.md)):

- **Προεπιλογές παρόχων**: Ollama, LM Studio, προσαρμοσμένο τελικό σημείο συμβατό με OpenAI ή πράκτορας ACP. Οι προεπιλογές cloud επιστρέφουν μία μία καθώς οι ενσωματώσεις τους ξαναχτίζονται. Ορίστε το αναγνωριστικό στο `"provider"`· κάθε προεπιλογή παρέχει προεπιλεγμένο βασικό URL, ενώ το μοντέλο επιλέγεται στον οδηγό Ρυθμίσεων — ανακτάται από τον πάροχο για τοπικά τελικά σημεία, επιλέγεται από τον παρεχόμενο κατάλογο για προεπιλογές cloud. Κάθε πάροχος διατηρεί τη δική του διαμόρφωση (μοντέλο, βασικό URL, συλλογισμό, κλειδί) κάτω από το `"providers"` — η εναλλαγή παρόχου επαναφέρει τις αποθηκευμένες ρυθμίσεις καθενός.
- **Τα κλειδιά API** αποθηκεύονται στο `secrets.json` (λειτουργία 0600) στον κατάλογο δεδομένων της εφαρμογής, με κλειδί το αναγνωριστικό παρόχου. Το κλειδί δεν εμφανίζεται ποτέ στο αρχείο ρυθμίσεων.

## Dóru AI (βοηθός εκτός σύνδεσης)

Ο προεπιλεγμένος πάροχος είναι το **Dóru AI**: ένας τοπικός βοηθός που εκτελείται εξ ολοκλήρου στον υπολογιστή σας. Κατεβάστε το μία φορά στις ρυθμίσεις AI (ένα μόνο αρχείο, περίπου 3 GB)· μετά από αυτό η συνομιλία λειτουργεί χωρίς λογαριασμό και χωρίς σύνδεση στο διαδίκτυο. Είναι προεπιλεγμένο σε νέα εγκατάσταση και χρειάζεται τουλάχιστον 8 GB μνήμης RAM.

Το μοντέλο που λαμβάνεται είναι το Qwen3.5-4B (κβαντισμένο GGUF Q4_K_M, άδεια Apache-2.0 — βλ. [κάρτα μοντέλου](https://huggingface.co/Qwen/Qwen3.5-4B)). Τα βάρη σταθεροποιούνται με SHA-256 στο δηλωτικό της εφαρμογής και επαληθεύονται μετά από κάθε λήψη.

## Πράκτορες ACP

Ορίστε `"ai": { "provider": "acp", "providers": { "acp": { "command": "…", "args": [] } } }` για να μιλήσετε με πράκτορα που μιλά το Agent Client Protocol (πράκτορες τύπου Zed). Το Dóru περνά το έργο στον πράκτορα ως διακομιστή MCP, ώστε ο πράκτορας να μπορεί να αναζητά και να επεξεργάζεται το δέντρο ακριβώς όπως η ενσωματωμένη συνομιλία.

## Το Dóru ως διακομιστής MCP

Οποιοσδήποτε πελάτης MCP — Claude Desktop, Cursor, πράκτορες προγραμματισμού — μπορεί να δουλέψει με το δέντρο σας. Εκτελέστε το Dóru σε λειτουργία διακομιστή, δείχνοντας στο αρχείο `.doru`:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Παράδειγμα διαμόρφωσης Claude Desktop (`Claude → Settings → Developer → Edit Config`):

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

Linux AppImage: η διαδρομή προς το αρχείο AppImage. Windows: `"command": "C:\\Program Files\\Doru\\doru.exe"`. Τα ονόματα εργαλείων μένουν στα αγγλικά ανεξάρτητα από τη γλώσσα της διεπαφής.

Ο διακομιστής είναι **χωρίς διεπαφή και χωρίς κατάσταση**: χωρίς παράθυρο, χωρίς εικονίδιο στο dock, χωρίς συνόδους συνομιλίας — διαβάζει και επεξεργάζεται απευθείας το αρχείο δέντρου και εξέρχεται όταν ο πελάτης αποσυνδεθεί. Οποιοσδήποτε αριθμός πελατών μπορεί να δείχνει στο ίδιο αρχείο ταυτόχρονα (Claude Desktop, Cursor, αρκετοί πράκτορες προγραμματισμού)· οι ταυτόχρονες εγγραφές μπαίνουν σε ασφαλή ουρά. Αν ένας πελάτης δεν μπορεί να ξεκινήσει τον διακομιστή, εκτελέστε την εντολή σε τερματικό — το βοηθητικό πρόγραμμα καταγράφει τα προβλήματα στο stderr και το προσωρινό προφίλ του απορρίπτεται κατά την έξοδο.

## Αναφορά εργαλείων

Η συνομιλία στην εφαρμογή, οι πράκτορες ACP και ο διακομιστής MCP καταχωρούν τα ίδια 11 εργαλεία από τους κοινόχρηστους ορισμούς `doruTools`· τα σχήματα επικυρώνονται πριν από κάθε κλήση και ισχύουν οι ίδιοι κανόνες τομέα με το περιβάλλον χρήστη.

### Κοινοί κανόνες

- Τα ονόματα εργαλείων, παραμέτρων, τα αναγνωριστικά και οι ετικέτες γεγονότων μένουν στα αγγλικά ανεξάρτητα από τη γλώσσα του περιβάλλοντος.
- Χρησιμοποιήστε ακριβή αναγνωριστικά από προηγούμενα αποτελέσματα εργαλείων· μη δίνετε ποτέ ονόματα όπου αναμένεται αναγνωριστικό.
- Οι αλλαγές είναι ατομικά βήματα με δυνατότητα αναίρεσης· ένα σφάλμα εργαλείου απορρίπτει την κλήση και αφήνει το δέντρο αμετάβλητο.
- Οι θετικοί τύποι γεγονότων πρέπει να ισχύουν για τον κάτοχο· μόνο τα συμβάντα μπορούν να αρνηθούν. Οι οικογένειες έχουν έως δύο συντρόφους και οι κύκλοι γονέων απορρίπτονται.
- Ένα νέο πρόσωπο χρειάζεται τουλάχιστον ένα μη κενό όνομα· ένα υπάρχον πρόσωπο πρέπει να κρατά τουλάχιστον ένα μη κενό όνομα.

### Εισαγωγή ημερομηνιών

Οι ημερομηνίες δέχονται δομημένες μορφές όπως `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` και `TO 1900`, με προαιρετικό πρόθεμα `[julian]`, `[hebrew]` ή `[french_republican]`. Γίνονται δεκτά αγγλικά και ρωσικά ονόματα μηνών και προσδιορισμοί. Οι ημερομηνίες επικυρώνονται πριν από την αποθήκευση: έτος 1–9999, έγκυρος μήνας για το ημερολόγιο και έγκυρη ημέρα για τον μήνα.

### Εργαλεία

#### `tree_query`

Αναζητά πρόσωπα με όνομα, φύλο, γεγονότα και ημερομηνίες. Επιστρέφει συνοπτικά αποτελέσματα με σελιδοποίηση· τα φίλτρα γεγονότων περιλαμβάνουν τα αντίστοιχα γεγονότα.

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

Διαβάζει ένα πρόσωπο με ονόματα, γεγονότα και οικογένειες με ονόματα συγγενών, αναγνωριστικά σύνδεσης και σχέσεις.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Επιστρέφει τον αριθμό προσώπων και οικογενειών στο δέντρο.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Προσθέτει ένα ανεξάρτητο πρόσωπο χωρίς οικογενειακές συνδέσεις. Ο διακομιστής δημιουργεί το αναγνωριστικό και το επιστρέφει.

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

Αλλάζει φύλο, επεξεργάζεται ή προσθέτει ονόματα ή αφαιρεί ονόματα με αναγνωριστικό. Κενές συμβολοσειρές καθαρίζουν προαιρετικά πεδία ονόματος.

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

Δημιουργεί νέο συγγενή ή συνδέει υπάρχον πρόσωπο ως παιδί, σύζυγο, γονέα ή αδελφό/ή. Το relation είναι ο ρόλος του συγγενή προς το anchorId.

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

Διαβάζει μια οικογένεια με ονομαστούς συντρόφους και παιδιά, αναγνωριστικά συμμετοχής, σχέσεις παιδιού-γονέα και οικογενειακά γεγονότα.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Αφαιρεί συντρόφους ή παιδιά με ακριβή αναγνωριστικά συνδέσμων ή ορίζει/καθαρίζει σχέσεις παιδιού-γονέα με αναγνωριστικά παιδιού και γονέα.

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

Προσθέτει γεγονός ζωής ή χαρακτηριστικό σε πρόσωπο ή οικογένεια. Τα ADOP, BIRT και CHR προσώπου μπορούν να αναφέρουν οικογένεια γεγονότος· το ADOP δέχεται επίσης adoptedByPersonIds και adoptionPhrase.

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

Επεξεργάζεται υπάρχον γεγονός. Τα πεδία που παραλείπονται κρατούν τις τιμές τους· null ή κενή συμβολοσειρά καθαρίζει ένα προαιρετικό πεδίο.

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

Διαγράφει ένα γεγονός με το ακριβές αναγνωριστικό του.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Τι δεν κάνουν τα εργαλεία

- Τα εργαλεία δεν διαγράφουν πρόσωπα ή οικογένειες.
- Δεν υπάρχουν λειτουργίες εργαλείων για πηγές, παραπομπές, αποθετήρια, σημειώσεις, πολυμέσα, εργασίες, επαφές, διευθύνσεις ή τόπους.
- Τα γεγονότα δεν μπορούν να ορίσουν `placeId` ή `addressId` μέσω εργαλείων· τόποι και διευθύνσεις επεξεργάζονται στο περιβάλλον χρήστη ή εισάγονται από GEDCOM.
- Αναίρεση/επανάληψη, εισαγωγή/εξαγωγή GEDCOM και ρυθμίσεις εφαρμογής δεν είναι εργαλεία. Οι αλλαγές από τη συνομιλία στην εφαρμογή μπορούν ακόμη να αναιρεθούν από το ιστορικό του παραθύρου.
- Τα ερωτήματα καλύπτουν συνοψίσεις προσώπων και φίλτρα γεγονότων· δεν υπάρχει εργαλείο διάσχισης προγόνων/απογόνων ή αναζήτησης πηγών.

## Παραδείγματα προτροπών

- *«Βρες όλους όσοι γεννήθηκαν πριν από το 1850.»*
- *«Πρόσθεσε στον Ιβάν Πέτροφ ένα παιδί με το όνομα Αλεξέι, γεννημένο γύρω στο 1923.»*
- *«Αφαίρεσε το επιπλέον ψευδώνυμο Anya από την Άννα Κοβαλιόβα.»*
- *«Σημείωσε τον Πιότρ Πετρόφ ως υιοθετημένο παιδί στην οικογένεια του Ιβάν Πέτροφ.»*
