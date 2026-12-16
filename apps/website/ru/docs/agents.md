---
source-hash: fe1d3431f56d
---

# ИИ и агенты

## Чат в приложении

Панель чата находится внизу окна. Введите вопрос, и агент сможет читать и
редактировать древо с помощью встроенных инструментов: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

Разговоры сохраняются как **сессии чата**: в заголовке панели чата перечислены
ваши сессии, между ними можно переключаться, начинать новый чат или удалять их.
Сессии хранятся для каждого проекта в каталоге данных приложения (не внутри
файла `.doru`), название берётся из вашего первого сообщения, и всё переживает
перезапуски приложения. У каждого ответа есть кнопка копирования, которая
помещает его исходный markdown в системный буфер обмена.

Провайдер настраивается в разделе `ai` файла `settings.json` (см.
[Настройки](settings.md)):

- **Пресеты провайдеров**: Ollama, LM Studio, пользовательская конечная точка,
  совместимая с OpenAI, или ACP-агент. Облачные пресеты возвращаются по одному
  по мере пересборки их интеграций. Задайте id в `"provider"`; каждый пресет
  предоставляет базовый URL по умолчанию, а модель выбирается в мастере
  настроек — загружается у провайдера для локальных конечных точек, выбирается
  из поставляемого каталога для облачных пресетов. Каждый провайдер хранит свою
  конфигурацию (модель, базовый URL, рассуждения, ключ) в `"providers"` — при
  переключении провайдеров восстанавливаются сохранённые настройки каждого.
- **Ключи API** хранятся в `secrets.json` (права 0600) в каталоге данных
  приложения с ключом по id провайдера. Ключ никогда не попадает в файл
  настроек.

## Dóru AI (офлайн-ассистент)

Провайдер по умолчанию — **Dóru AI**: локальный ассистент, работающий целиком
на вашем компьютере. Скачайте его один раз в настройках ИИ (один файл, около
3 ГБ); после этого чат работает без аккаунта и подключения к интернету. Он
выбран по умолчанию при чистой установке и требует не менее 8 ГБ оперативной
памяти.

Скачанная модель — Qwen3.5-4B (GGUF, квантование Q4_K_M, лицензия Apache-2.0 —
см. [карточку модели](https://huggingface.co/Qwen/Qwen3.5-4B)). Веса закреплены
по SHA-256 в манифесте приложения и проверяются после каждой загрузки.

## ACP-агенты

Задайте `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }`, чтобы общаться с агентом, поддерживающим Agent Client
Protocol (агенты в стиле Zed). Dóru передаёт проект агенту как MCP-сервер,
поэтому агент может запрашивать и редактировать древо так же, как встроенный
чат.

## Dóru как MCP-сервер

Любой MCP-клиент — Claude Desktop, Cursor, агенты для программирования — может
работать с вашим древом. Запустите Dóru в режиме сервера, указав файл `.doru`:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Пример конфигурации Claude Desktop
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

Linux AppImage: путь к файлу AppImage. Windows:
`"command": "C:\\Program Files\\Doru\\doru.exe"`. Имена инструментов остаются на
английском независимо от языка интерфейса.

Сервер **без графического интерфейса и без сохранения состояния**: без окна, без значка в доке,
без сессий чата — он читает и редактирует файл древа напрямую и завершается,
когда клиент отключается. Любое число клиентов может одновременно указывать на
один и тот же файл (Claude Desktop, Cursor, несколько агентов для
программирования); параллельные записи безопасно встают в очередь. Если клиент
не может запустить сервер, выполните команду в терминале — помощник записывает
проблемы в stderr, а его временный профиль удаляется при выходе.

## Справочник инструментов

Чат в приложении, ACP-агенты и MCP-сервер регистрируют одни и те же 11 инструментов из общих определений `doruTools`; схемы проверяются перед каждым вызовом, а доменные правила те же, что и в интерфейсе.

### Общие правила

- Имена инструментов, параметров, id и теги фактов остаются на английском независимо от языка интерфейса.
- Используйте точные id из результатов предыдущих инструментов; никогда не передавайте имена там, где ожидается id.
- Изменения — атомарные шаги с возможностью отмены; ошибка инструмента отклоняет вызов и оставляет древо без изменений.
- Положительные типы фактов должны подходить владельцу; отрицать можно только события. В семье не больше двух партнёров, циклы родительства отклоняются.
- Новой персоне нужно хотя бы одно непустое имя; существующая персона должна сохранить хотя бы одно непустое имя.

### Ввод дат

Даты принимают структурированные формы: `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` и `TO 1900`, с необязательным префиксом `[julian]`, `[hebrew]` или `[french_republican]`. Поддерживаются английские и русские названия месяцев и квалификаторы. Даты проверяются до записи: год 1–9999, месяц допустим для календаря и день допустим для этого месяца.

### Инструменты

#### `tree_query`

Ищет персон по имени, полу, фактам и датам. Возвращает компактные сводки со страницами; фильтры по фактам включают подходящие факты.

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

Читает одну персону с именами, фактами и семьями с именами родственников, id связей и отношениями.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Возвращает число персон и семей в древе.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Добавляет отдельную персону без семейных связей. Сервер генерирует id и возвращает его.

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

Меняет пол, редактирует или добавляет имена либо удаляет имена по id. Пустые строки очищают необязательные поля имени.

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

Создаёт нового родственника или связывает существующую персону как ребёнка, супруга, родителя или брата/сестру. Relation — роль родственника относительно anchorId.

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

Читает одну семью с именами партнёров и детей, id членства, связями ребёнок-родитель и семейными фактами.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Удаляет партнёров или детей по точным id членства либо задаёт/очищает связи ребёнок-родитель по id ребёнка и родителя.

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

Добавляет событие или атрибут персоне или семье. Персональные события ADOP, BIRT и CHR могут ссылаться на семью события; ADOP также принимает adoptedByPersonIds и adoptionPhrase.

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

Редактирует существующий факт. Пропущенные поля сохраняют значения; null или пустая строка очищают необязательное поле.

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

Удаляет факт по его точному id.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### Чего инструменты не делают

- Инструменты не удаляют персон и семьи.
- Нет операций для источников, цитат, репозиториев, заметок, медиа, задач, контактов, адресов и мест.
- Факты не могут задавать `placeId` или `addressId` через инструменты; места и адреса редактируются в интерфейсе или импортируются из GEDCOM.
- Отмена/повтор, импорт/экспорт GEDCOM и настройки приложения не являются инструментами. Правки из чата в приложении по-прежнему можно отменить через историю окна.
- Запросы покрывают сводки персон и фильтры фактов; нет инструмента обхода предков/потомков или поиска по источникам.

## Примеры запросов

- *«Найдите всех, кто родился до 1850 года».*
- *«Добавьте Ивану Петрову ребёнка по имени Алексей, родившегося около 1923 года».*
- *«Удалите лишнее имя Аня у Анны Ковалёвой».*
- *«Отметьте Петра Петрова как приёмного ребёнка в семье Ивана Петрова».*
