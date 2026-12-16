---
source-hash: fe1d3431f56d
---

# IA y agentes

## El chat de la app

El panel de chat está en la parte inferior de la ventana. Escribe una pregunta y
el agente podrá leer y editar el árbol con herramientas integradas: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Las conversaciones se guardan como **sesiones de chat**: el encabezado del panel
de chat enumera tus sesiones, y puedes cambiar entre ellas, iniciar un chat nuevo
o eliminarlas. Las sesiones se guardan por proyecto en el directorio de datos de la
app (no dentro del archivo `.doru`), el título proviene de tu primer mensaje y todo
sobrevive a los reinicios de la app. Cada respuesta tiene un botón de copiar que
pone su markdown sin formato en el portapapeles del sistema.

El proveedor se configura en la sección `ai` de `settings.json` (ver
[Ajustes](settings.md)):

- **Preajustes de proveedor**: Ollama, LM Studio, un punto de conexión
  personalizado compatible con OpenAI o un agente ACP. Los preajustes en la nube van volviendo
  uno a uno a medida que se reconstruyen sus integraciones. Define el id en
  `"provider"`; cada preajuste proporciona una URL base predeterminada, mientras
  que el modelo se elige en el asistente de ajustes — obtenido del proveedor para
  los puntos de conexión locales, seleccionado del catálogo incluido para los preajustes en
  la nube. Cada proveedor mantiene su propia configuración (modelo, URL base,
  razonamiento, clave) en `"providers"` — cambiar de proveedor restaura la
  configuración guardada de cada uno.
- **Las claves API** se guardan en `secrets.json` (modo 0600) en el directorio de
  datos de la app, indexadas por id de proveedor. La clave nunca aparece en el
  archivo de ajustes.

## Dóru AI (asistente sin conexión)

El proveedor predeterminado es **Dóru AI**: un asistente local que funciona
enteramente en tu ordenador. Descárgalo una vez en los ajustes de IA (un único
archivo, unos 3 GB); después, el chat funciona sin cuenta y sin conexión a
internet. Se selecciona por defecto en una instalación nueva y necesita al menos
8 GB de RAM.

El modelo descargado es Qwen3.5-4B (GGUF cuantizado Q4_K_M, licencia Apache-2.0 —
ver la [tarjeta del modelo](https://huggingface.co/Qwen/Qwen3.5-4B)). Los pesos
están fijados por SHA-256 en el manifiesto de la app y se verifican después de cada
descarga.

## Agentes ACP

Define `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }` para hablar con un agente que usa el Agent Client Protocol
(agentes estilo Zed). Dóru pasa el proyecto al agente como servidor MCP, así que el
agente puede consultar y editar el árbol igual que el chat integrado.

## Dóru como servidor MCP

Cualquier cliente MCP — Claude Desktop, Cursor, agentes de programación — puede
trabajar con tu árbol. Ejecuta Dóru en modo servidor, apuntando al archivo `.doru`:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Ejemplo de configuración de Claude Desktop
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

Linux AppImage: la ruta al archivo AppImage. Windows:
`"command": "C:\\Program Files\\Doru\\doru.exe"`. Los nombres de las herramientas
permanecen en inglés independientemente del idioma de la interfaz.

El servidor es **sin interfaz y sin estado**: sin ventana, sin icono en el Dock,
sin sesiones de chat — lee y edita directamente el archivo del árbol y termina
cuando el cliente se desconecta. Cualquier número de clientes puede apuntar al
mismo archivo a la vez (Claude Desktop, Cursor, varios agentes de programación);
las escrituras concurrentes se ponen en cola de forma segura. Si un cliente no
puede iniciar el servidor, ejecuta el comando en una terminal — el asistente
registra los problemas en stderr y su perfil temporal se descarta al salir.

## Referencia de herramientas

El chat integrado, los agentes ACP y el servidor MCP registran las mismas 11 herramientas desde las definiciones compartidas `doruTools`; los esquemas se validan antes de cada llamada y rigen las mismas reglas de dominio que en la interfaz.

### Reglas comunes

- Los nombres de herramientas, parámetros, ids y etiquetas de hechos permanecen en inglés independientemente del idioma de la interfaz.
- Use ids exactos devueltos por herramientas anteriores; nunca pase nombres donde se espera un id.
- Los cambios son pasos atómicos reversibles; un error de herramienta rechaza la llamada y deja el árbol sin cambios.
- Los tipos positivos de hecho deben ser válidos para el propietario; solo los eventos se pueden negar. Las familias tienen como máximo dos parejas y se rechazan los ciclos de parentesco.
- Una persona nueva necesita al menos un nombre no vacío; una persona existente debe conservar al menos un nombre no vacío.

### Entrada de fechas

Las fechas aceptan formas estructuradas como `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` y `TO 1900`, con prefijo opcional `[julian]`, `[hebrew]` o `[french_republican]`. Se aceptan nombres de meses y calificadores en inglés y ruso. Las fechas se validan antes de guardarse: año 1–9999, mes válido para el calendario y día válido para ese mes.

### Herramientas

#### `tree_query`

Busca personas por nombre, sexo, hechos y fechas. Devuelve resúmenes compactos con paginación; los filtros de hechos incluyen los hechos coincidentes.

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

Lee una persona con nombres, hechos y familias con nombres de parientes, ids de vínculo y relaciones.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Devuelve el número de personas y familias del árbol.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Añade una persona independiente sin vínculos familiares. El servidor genera el id y lo devuelve.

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

Cambia el sexo, edita o añade nombres o elimina nombres por id. Las cadenas vacías borran campos opcionales del nombre.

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

Crea un pariente nuevo o vincula una persona existente como hijo, cónyuge, padre/madre o hermano. Relation es el papel del pariente respecto a anchorId.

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

Lee una familia con parejas e hijos nombrados, ids de membresía, relaciones hijo-padre y hechos familiares.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Elimina parejas o hijos por ids exactos de membresía, o establece/borra relaciones hijo-padre por ids de hijo y padre.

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

Añade un evento vital o atributo a una persona o familia. Los eventos ADOP, BIRT y CHR de una persona pueden referenciar una familia de evento; ADOP también acepta adoptedByPersonIds y adoptionPhrase.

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

Edita un hecho existente. Los campos omitidos conservan su valor; null o una cadena vacía borra un campo opcional.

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

Elimina un hecho por su id exacto.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Lo que las herramientas no hacen

- Las herramientas no eliminan personas ni familias.
- No hay operaciones para fuentes, citas, repositorios, notas, medios, tareas, contactos, direcciones ni lugares.
- Los hechos no pueden establecer `placeId` ni `addressId` mediante herramientas; los lugares y direcciones se editan en la interfaz o se importan de GEDCOM.
- Deshacer/rehacer, importar/exportar GEDCOM y los ajustes de la aplicación no son herramientas. Las ediciones del chat integrado aún se pueden deshacer desde el historial de la ventana.
- Las consultas cubren resúmenes de personas y filtros de hechos; no hay herramienta de recorrido de ancestros/descendientes ni de búsqueda de fuentes.

## Prompts de ejemplo

- *«Encuentra a todos los nacidos antes de 1850.»*
- *«Añade a Iván Petrov un hijo llamado Alexéi, nacido alrededor de 1923.»*
- *«Elimina el alias adicional Anya de Anna Kovaleva.»*
- *«Marca a Piotr Petrov como hijo adoptado en la familia de Iván Petrov.»*
