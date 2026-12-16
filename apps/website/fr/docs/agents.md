---
source-hash: fe1d3431f56d
---

# IA et agents

## Le chat intégré

Le panneau de chat se trouve en bas de la fenêtre. Saisissez une question et
l'agent peut lire et modifier l'arbre à l'aide d'outils intégrés : `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Les conversations sont enregistrées sous forme de **sessions de discussion** :
l'en-tête du panneau de chat liste vos sessions, et vous pouvez passer de l'une à
l'autre, démarrer une nouvelle discussion ou les supprimer. Les sessions sont
stockées par projet dans le répertoire de données de l'application (pas dans le
fichier `.doru`), le titre provient de votre premier message, et tout survit aux
redémarrages de l'application. Chaque réponse a un bouton de copie qui place son
markdown brut dans le presse-papiers du système.

Le fournisseur se configure dans la section `ai` de `settings.json` (voir
[Paramètres](settings.md)) :

- **Préréglages de fournisseur** : Ollama, LM Studio, un point de terminaison
  personnalisé compatible OpenAI, ou un agent ACP. Les préréglages cloud reviennent un par un au
  fur et à mesure que leurs intégrations sont reconstruites. Définissez l'id dans
  `"provider"` ; chaque préréglage fournit une URL de base par défaut, tandis que
  le modèle est choisi dans l'assistant des paramètres — récupéré auprès du
  fournisseur pour les points de terminaison locaux, sélectionné dans le catalogue fourni pour
  les préréglages cloud. Chaque fournisseur conserve sa propre configuration
  (modèle, URL de base, raisonnement, clé) sous `"providers"` — changer de
  fournisseur restaure la configuration enregistrée de chacun.
- **Les clés API** sont stockées dans `secrets.json` (mode 0600) dans le répertoire
  de données de l'application, indexées par id de fournisseur. La clé n'apparaît
  jamais dans le fichier de paramètres.

## Dóru AI (assistant hors ligne)

Le fournisseur par défaut est **Dóru AI** : un assistant local qui fonctionne
entièrement sur votre ordinateur. Téléchargez-le une fois dans les paramètres IA
(un seul fichier, environ 3 Go) ; ensuite, le chat fonctionne sans compte et sans
connexion internet. Il est sélectionné par défaut sur une installation neuve et
nécessite au moins 8 Go de RAM.

Le modèle téléchargé est Qwen3.5-4B (GGUF quantifié Q4_K_M, licence Apache-2.0 —
voir la [carte du modèle](https://huggingface.co/Qwen/Qwen3.5-4B)). Les poids sont
épinglés par SHA-256 dans le manifeste de l'application et vérifiés après chaque
téléchargement.

## Agents ACP

Définissez `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }` pour dialoguer avec un agent qui parle l'Agent Client Protocol
(agents de style Zed). Dóru transmet le projet à l'agent en tant que serveur MCP,
afin que l'agent puisse interroger et modifier l'arbre comme le chat intégré.

## Dóru en tant que serveur MCP

N'importe quel client MCP — Claude Desktop, Cursor, agents de codage — peut
travailler avec votre arbre. Lancez Dóru en mode serveur en pointant vers le
fichier `.doru` :

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Exemple de configuration Claude Desktop
(`Claude → Settings → Developer → Edit Config`) :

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

Linux AppImage : le chemin du fichier AppImage. Windows :
`"command": "C:\\Program Files\\Doru\\doru.exe"`. Les noms des outils restent en
anglais quelle que soit la langue de l'interface.

Le serveur est **sans interface et sans état** : pas de fenêtre, pas d'icône dans
le Dock, pas de sessions de chat — il lit et modifie directement le fichier de
l'arbre et se termine lorsque le client se déconnecte. Un nombre quelconque de
clients peuvent pointer simultanément vers le même fichier (Claude Desktop,
Cursor, plusieurs agents de codage) ; les écritures concurrentes sont mises en
file d'attente en toute sécurité. Si un client ne parvient pas à démarrer le
serveur, exécutez la commande dans un terminal — l'assistant journalise les
problèmes sur stderr et son profil temporaire est supprimé à la sortie.

## Référence des outils

Le chat intégré, les agents ACP et le serveur MCP enregistrent les mêmes 11 outils à partir des définitions partagées `doruTools` ; les schémas sont validés avant chaque appel et les mêmes règles métier qu'interface s'appliquent.

### Règles communes

- Les noms d'outils, de paramètres, les identifiants et les balises de faits restent en anglais quelle que soit la langue de l'interface.
- Utilisez les identifiants exacts renvoyés par les outils précédents ; ne passez jamais de noms là où un identifiant est attendu.
- Les modifications sont des étapes atomiques annulables ; une erreur d’outil rejette l’appel et laisse l’arbre inchangé.
- Les types de faits positifs doivent être valides pour le propriétaire ; seuls les événements peuvent être niés. Les familles ont au plus deux partenaires et les cycles de parenté sont rejetés.
- Une nouvelle personne a besoin d’au moins un nom non vide ; une personne existante doit conserver au moins un nom non vide.

### Saisie des dates

Les dates acceptent des formes structurées comme `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` et `TO 1900`, avec un préfixe facultatif `[julian]`, `[hebrew]` ou `[french_republican]`. Les noms de mois et qualificatifs anglais et russes sont acceptés. Les dates sont validées avant l’enregistrement : année 1–9999, mois valide pour le calendrier et jour valide pour ce mois.

### Outils

#### `tree_query`

Recherche des personnes par nom, sexe, faits et dates. Renvoie des résumés compacts avec pagination ; les filtres de faits incluent les faits correspondants.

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

Lit une personne avec ses noms, faits et familles avec noms des proches, identifiants de lien et relations.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Renvoie le nombre de personnes et de familles de l’arbre.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Ajoute une personne autonome sans liens familiaux. Le serveur génère l’identifiant et le renvoie.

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

Change le sexe, modifie ou ajoute des noms, ou supprime des noms par identifiant. Les chaînes vides effacent les champs facultatifs du nom.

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

Crée un nouveau proche ou relie une personne existante comme enfant, conjoint, parent ou frère/sœur. Relation est le rôle du proche vis-à-vis de anchorId.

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

Lit une famille avec partenaires et enfants nommés, identifiants d’adhésion, relations enfant-parent et faits familiaux.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Supprime des partenaires ou enfants par identifiants exacts d’adhésion, ou définit/efface les relations enfant-parent par identifiants d’enfant et de parent.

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

Ajoute un événement de vie ou attribut à une personne ou famille. Les événements personnels ADOP, BIRT et CHR peuvent référencer une famille d’événement ; ADOP accepte aussi adoptedByPersonIds et adoptionPhrase.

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

Modifie un fait existant. Les champs omis conservent leur valeur ; null ou une chaîne vide efface un champ facultatif.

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

Supprime un fait par son identifiant exact.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Ce que les outils ne font pas

- Les outils ne suppriment ni personnes ni familles.
- Aucune opération d’outil pour les sources, citations, dépôts, notes, médias, tâches, contacts, adresses ou lieux.
- Les faits ne peuvent pas définir `placeId` ou `addressId` via les outils ; les lieux et adresses se modifient dans l'interface ou s'importent depuis GEDCOM.
- Annuler/rétablir, l’import/export GEDCOM et les paramètres de l’application ne sont pas des outils. Les modifications du chat intégré restent annulables depuis l’historique de la fenêtre.
- Les requêtes couvrent les résumés de personnes et les filtres de faits ; il n’y a pas d’outil de parcours ancêtres/descendants ni de recherche de sources.

## Exemples de prompts

- *« Trouve toutes les personnes nées avant 1850. »*
- *« Ajoute à Ivan Petrov un enfant nommé Alexeï, né vers 1923. »*
- *« Supprime l'alias supplémentaire Anya d'Anna Kovaleva. »*
- *« Marque Piotr Petrov comme enfant adopté dans la famille d'Ivan Petrov. »*
