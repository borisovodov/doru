---
source-hash: fe1d3431f56d
---

# ИИ и агенти

## Вграденият чат

Панелът за чат се намира в долната част на прозореца. Въведете въпрос и агентът може да чете и редактира дървото с вградени инструменти: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Разговорите се запазват като **чат сесии**: заглавната част на панела за чат изброява сесиите ви и можете да превключвате между тях, да започнете нов чат или да ги изтриете. Сесиите се съхраняват за всеки проект в папката с данни на приложението (не във файла `.doru`), заглавието идва от първото ви съобщение и всичко оцелява след рестартиране на приложението. Всеки отговор има бутон за копиране, който поставя суровия му markdown в системния клипборд.

Доставчикът се конфигурира в секцията `ai` на `settings.json` (вижте [Настройки](settings.md)):

- **Шаблони за доставчици**: Ollama, LM Studio, персонализирана крайна точка, съвместима с OpenAI, или ACP агент. Облачните шаблони се връщат един по един, докато интеграциите им се възстановяват. Задайте идентификатора в `"provider"`; всеки шаблон предоставя основен URL по подразбиране, а моделът се избира в съветника за настройки — извлечен от доставчика за локални крайни точки, избран от доставения каталог за облачни шаблони. Всеки доставчик пази собствената си конфигурация (модел, основен URL, разсъждение, ключ) под `"providers"` — превключването на доставчици възстановява запазената настройка на всеки.
- **API ключовете** се съхраняват в `secrets.json` (режим 0600) в папката с данни на приложението, ключовани по идентификатор на доставчика. Ключът никога не се появява във файла с настройки.

## Dóru AI (офлайн асистент)

Доставчикът по подразбиране е **Dóru AI**: локален асистент, който работи изцяло на вашия компютър. Изтеглете го веднъж в настройките за ИИ (един файл, около 3 GB); след това чатът работи без акаунт и без интернет връзка. Избран е по подразбиране при нова инсталация и се нуждае от поне 8 GB RAM.

Изтегленият модел е Qwen3.5-4B (квантизиран GGUF Q4_K_M, лиценз Apache-2.0 — вижте [картата на модела](https://huggingface.co/Qwen/Qwen3.5-4B)). Теглата са фиксирани с SHA-256 в манифеста на приложението и се проверяват след всяко изтегляне.

## ACP агенти

Задайте `"ai": { "provider": "acp", "providers": { "acp": { "command": "…", "args": [] } } }`, за да говорите с агент, който говори Agent Client Protocol (агенти в стил Zed). Dóru предава проекта на агента като MCP сървър, така че агентът може да прави заявки и да редактира дървото точно като вградения чат.

## Dóru като MCP сървър

Всеки MCP клиент — Claude Desktop, Cursor, агенти за програмиране — може да работи с вашето дърво. Стартирайте Dóru в режим на сървър, сочейки към файла `.doru`:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Пример за конфигурация на Claude Desktop (`Claude → Settings → Developer → Edit Config`):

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

Linux AppImage: пътят до файла на AppImage. Windows: `"command": "C:\\Program Files\\Doru\\doru.exe"`. Имената на инструментите остават на английски независимо от езика на интерфейса.

Сървърът е **без графичен интерфейс и без състояние**: без прозорец, без икона в дока, без чат сесии — той чете и редактира файла на дървото директно и излиза, когато клиентът се разкачи. Произволен брой клиенти могат да сочат към същия файл едновременно (Claude Desktop, Cursor, няколко агента за програмиране); едновременните записи се подреждат безопасно. Ако клиент не може да стартира сървъра, изпълнете командата в терминал — помощната програма записва проблемите в stderr и временният ѝ профил се изхвърля при изход.

## Справочник на инструментите

Чатът в приложението, ACP агентите и MCP сървърът регистрират едни и същи 11 инструмента от общите дефиниции `doruTools`; схемите се валидират преди всяко извикване и се прилагат същите домейн правила, както в интерфейса.

### Общи правила

- Имената на инструментите, параметрите, идентификаторите и факт-таговете остават на английски независимо от езика на интерфейса.
- Използвайте точните идентификатори от предишни инструменти; никога не подавайте имена там, където се очаква идентификатор.
- Промените са атомарни стъпки с възможност за отмяна; грешка на инструмент отхвърля извикването и не променя дървото.
- Положителните типове факти трябва да са валидни за собственика; само събитията могат да се отрицават. Семействата имат най-много двама партньори, а родителските цикли се отхвърлят.
- Нов човек изисква поне едно непразно име; съществуващ човек трябва да запази поне едно непразно име.

### Въвеждане на дати

Датите приемат структурирани форми като `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` и `TO 1900` с незадължителен префикс `[julian]`, `[hebrew]` или `[french_republican]`. Приемат се английски и руски имена на месеци и квалификатори. Датите се валидират преди запис: година 1–9999, валиден месец за календара и валиден ден за този месец.

### Инструменти

#### `tree_query`

Търси хора по име, пол, факти и дати. Връща кратки обобщения със страниране; филтрите по факти включват съвпадащите факти.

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

Чете един човек с имена, факти и семейства с имена на роднини, идентификатори на връзки и роднински връзки.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Връща броя хора и семейства в дървото.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Добавя самостоятелен човек без семейни връзки. Сървърът генерира идентификатора и го връща.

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

Променя пол, редактира или добавя имена или премахва имена по идентификатор. Празните низове изчистват незадължителните полета на името.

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

Създава нов роднина или свързва съществуващ човек като дете, съпруг, родител или брат/сестра. Relation е ролята на роднината спрямо anchorId.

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

Чете едно семейство с именувани партньори и деца, идентификатори на членство, връзки дете-родител и семейни факти.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Премахва партньори или деца по точни идентификатори на връзки или задава/изчиства връзки дете-родител по идентификатори на дете и родител.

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

Добавя житейско събитие или атрибут към човек или семейство. ADOP, BIRT и CHR на човек могат да сочат семейство на събитието; ADOP приема и adoptedByPersonIds и adoptionPhrase.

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

Редактира съществуващ факт. Пропуснатите полета запазват стойностите си; null или празен низ изчиства незадължително поле.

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

Изтрива факт по точния му идентификатор.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Какво не правят инструментите

- Инструментите не изтриват хора или семейства.
- Няма операции за източници, цитати, хранилища, бележки, медия, задачи, контакти, адреси или места.
- Фактите не могат да задават `placeId` или `addressId` чрез инструменти; местата и адресите се редактират в интерфейса или се импортират от GEDCOM.
- Отмяна/повторение, импорт/експорт на GEDCOM и настройките не са инструменти. Промените от чата в приложението все още могат да се отменят от историята на прозореца.
- Заявките покриват обобщения на хора и филтри по факти; няма инструмент за обхождане на предци/потомци или търсене в източници.

## Примерни заявки

- *„Намерете всички, родени преди 1850 г.“*
- *„Добавете на Иван Петров дете на име Алексей, родено около 1923 г.“*
- *„Премахнете допълнителния псевдоним Аня от Анна Ковалёва.“*
- *„Отбележете Пьотр Петров като осиновено дете в семейството на Иван Петров.“*
