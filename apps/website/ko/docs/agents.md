---
source-hash: fe1d3431f56d
---

# AI와 에이전트

## 앱 내 채팅

채팅 패널은 창 하단에 있습니다. 질문을 입력하면 에이전트가 내장 도구를 사용해 가계도를 읽고 편집할 수 있습니다: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

대화는 **채팅 세션**으로 저장됩니다. 채팅 패널 헤더에 세션이 나열되며, 전환하거나 새 채팅을 시작하거나 삭제할 수 있습니다. 세션은 프로젝트별로 앱 데이터 디렉터리에 저장되고(`.doru` 파일 안이 아님), 제목은 첫 메시지에서 만들어지며, 모든 것이 앱을 다시 시작해도 유지됩니다. 모든 답변에는 원본 마크다운을 시스템 클립보드에 복사하는 복사 버튼이 있습니다.

제공자는 `settings.json`의 `ai` 섹션에서 구성합니다([설정](settings.md) 참조):

- **제공자 프리셋**: Ollama, LM Studio, 사용자 지정 OpenAI 호환 엔드포인트 또는 ACP 에이전트. 클라우드 프리셋은 통합이 재구축되면서 하나씩 돌아옵니다. ID를 `"provider"`에 설정하세요. 각 프리셋은 기본 URL을 제공하며, 모델은 설정 마법사에서 선택합니다——로컬 엔드포인트의 경우 제공자에서 가져오고, 클라우드 프리셋의 경우 함께 제공되는 카탈로그에서 선택합니다. 각 제공자는 자체 구성(모델, 기본 URL, 추론, 키)을 `"providers"` 아래에 유지하며, 제공자를 전환하면 각각의 저장된 설정이 복원됩니다.
- **API 키**는 앱 데이터 디렉터리의 `secrets.json`(모드 0600)에 제공자 ID를 키로 저장됩니다. 키는 설정 파일에 나타나지 않습니다.

## Dóru AI(오프라인 어시스턴트)

기본 제공자는 **Dóru AI**입니다. 완전히 여러분의 컴퓨터에서 실행되는 로컬 어시스턴트입니다. AI 설정에서 한 번 다운로드하세요(단일 파일, 약 3GB). 그 후에는 계정도 인터넷 연결도 없이 채팅이 작동합니다. 새로 설치하면 기본으로 선택되며 최소 8GB의 RAM이 필요합니다.

다운로드되는 모델은 Qwen3.5-4B(Q4_K_M 양자화 GGUF, Apache-2.0 라이선스——[모델 카드](https://huggingface.co/Qwen/Qwen3.5-4B) 참조)입니다. 가중치는 앱 매니페스트에 SHA-256으로 고정되며 다운로드할 때마다 검증됩니다.

## ACP 에이전트

Agent Client Protocol을 사용하는 에이전트(Zed 스타일 에이전트)와 대화하려면 `"ai": { "provider": "acp", "providers": { "acp": { "command": "…", "args": [] } } }`를 설정하세요. Dóru는 프로젝트를 MCP 서버로 에이전트에 전달하므로, 에이전트는 내장 채팅과 똑같이 가계도를 조회하고 편집할 수 있습니다.

## MCP 서버로서의 Dóru

모든 MCP 클라이언트——Claude Desktop, Cursor, 코딩 에이전트——가 가계도로 작업할 수 있습니다. Dóru를 서버 모드로 실행하고 `.doru` 파일을 지정하세요:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Claude Desktop 구성 예(`Claude → Settings → Developer → Edit Config`):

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

Linux AppImage: AppImage 파일 경로. Windows: `"command": "C:\\Program Files\\Doru\\doru.exe"`. 도구 이름은 UI 언어와 관계없이 영어로 유지됩니다.

서버는 **헤드리스이고 상태를 저장하지 않습니다**: 창도, Dock 아이콘도, 채팅 세션도 없이 가계도 파일을 직접 읽고 편집하며 클라이언트가 연결을 끊으면 종료됩니다. 여러 클라이언트가 동시에 같은 파일을 지정할 수 있으며(Claude Desktop, Cursor, 여러 코딩 에이전트), 동시 쓰기는 안전하게 대기열에 들어갑니다. 클라이언트가 서버를 시작할 수 없으면 터미널에서 명령을 실행하세요——도우미가 문제를 stderr에 기록하고 임시 프로필은 종료 시 폐기됩니다.

## 도구 참고

앱 내 채팅, ACP 에이전트, MCP 서버는 공유 `doruTools` 정의에서 동일한 11개 도구를 등록합니다. 각 호출 전에 스키마가 검증되며 UI와 동일한 도메인 규칙이 적용됩니다.

### 공통 규칙

- 도구 이름, 매개변수 이름, ID, 팩트 태그는 UI 언어와 관계없이 영어로 유지됩니다.
- 이전 도구가 반환한 정확한 ID를 사용하세요. ID가 필요한 곳에 이름을 전달하지 마세요.
- 변경은 되돌릴 수 있는 원자적 단계입니다. 도구 오류는 호출을 거부하고 트리를 변경하지 않습니다.
- 긍정 팩트 유형은 소유자에게 유효해야 하며, 부정은 이벤트 유형만 가능합니다. 가족은 파트너가 최대 2명이고 부모 순환은 거부됩니다.
- 새 사람은 비어 있지 않은 이름이 하나 이상 필요하며, 기존 사람도 비어 있지 않은 이름을 하나 이상 유지해야 합니다.

### 날짜 입력

날짜는 `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900`, `TO 1900` 같은 구조화 형식을 받습니다. 선택적으로 `[julian]`, `[hebrew]`, `[french_republican]` 접두사를 붙일 수 있습니다. 영어와 러시아어 월 이름 및 수식어를 지원합니다. 저장 전에 검증됩니다: 연도 1–9999, 달력에 유효한 월, 해당 월에 유효한 일.

### 도구

#### `tree_query`

이름, 성별, 팩트, 날짜로 사람을 검색합니다. 페이징이 있는 간결한 요약을 반환하며 팩트 필터는 일치한 팩트를 포함합니다.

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

한 사람의 이름, 팩트, 가족을 읽습니다. 가족에는 친척 이름, 링크 ID, 관계가 포함됩니다.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

트리의 사람 수와 가족 수를 반환합니다.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

가족 연결이 없는 독립된 사람을 추가합니다. 서버가 ID를 생성해 반환합니다.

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

성별을 바꾸고 이름을 편집·추가하거나 ID로 이름을 삭제합니다. 빈 문자열은 선택적 이름 필드를 지웁니다.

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

새 친척을 만들거나 기존 사람을 자녀, 배우자, 부모, 형제자매로 연결합니다. relation은 anchorId에 대한 친척의 역할입니다.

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

한 가족의 이름 있는 파트너와 자녀, 구성원 linkId, 자녀-부모 관계, 가족 팩트를 읽습니다.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

정확한 구성원 linkId로 파트너나 자녀를 제거하거나 자녀·부모 ID로 자녀-부모 관계를 설정/해제합니다.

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

사람 또는 가족에 생애 사건이나 속성을 추가합니다. 사람의 ADOP, BIRT, CHR 이벤트는 이벤트 가족을 참조할 수 있고 ADOP는 adoptedByPersonIds와 adoptionPhrase도 받습니다.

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

기존 팩트를 편집합니다. 생략한 필드는 값을 유지하고 null 또는 빈 문자열은 선택적 필드를 지웁니다.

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

정확한 ID로 팩트를 삭제합니다.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### 도구가 하지 않는 일

- 도구는 사람이나 가족을 삭제하지 않습니다.
- 출처, 인용, 저장소, 메모, 미디어, 작업, 연락처, 주소, 장소에 대한 도구 작업은 없습니다.
- 팩트의 `placeId`나 `addressId`는 도구로 설정할 수 없습니다. 장소와 주소는 UI에서 편집하거나 GEDCOM에서 가져옵니다.
- 실행 취소/다시 실행, GEDCOM 가져오기/내보내기, 앱 설정은 도구가 아닙니다. 앱 내 채팅 변경은 창 기록에서 되돌릴 수 있습니다.
- 쿼리는 사람 요약과 팩트 필터를 다룹니다. 조상/후손 탐색이나 출처 검색 도구는 없습니다.

## 예시 프롬프트

- *"1850년 이전에 태어난 모든 사람을 찾아 줘."*
- *"이반 페트로프에게 1923년경에 태어난 알렉세이를 자녀로 추가해 줘."*
- *"안나 코발료바에서 추가 별명 아냐를 삭제해 줘."*
- *"이반 페트로프의 가족에서 표트르 페트로프를 입양된 자녀로 표시해 줘."*
