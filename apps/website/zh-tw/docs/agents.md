---
source-hash: fe1d3431f56d
---

# AI 與代理人

## 應用程式內聊天

聊天面板位於視窗底部。輸入問題後，代理人可以使用內建工具讀取和編輯家譜：`tree_query`、`tree_get`、`tree_stats`、`person_add`、`person_update`、`tree_add_relative`、`family_get`、`family_update`、`fact_add`、`fact_update`、`fact_delete`。

對話儲存為 **聊天工作階段**：聊天面板的標題列會列出您的工作階段，您可以切換工作階段、開始新聊天或刪除工作階段。工作階段依專案儲存在應用程式資料目錄中（不在 `.doru` 檔案內），標題來自您的第一則訊息，所有內容在應用程式重新啟動後仍然保留。每則回覆都有一個複製按鈕，可將其原始 Markdown 放入系統剪貼簿。

提供者在 `settings.json` 的 `ai` 區段中設定（見[設定](settings.md)）：

- **提供者預設集**：Ollama、LM Studio、自訂 OpenAI 相容端點或 ACP 代理人。雲端預設集會隨著整合重建逐一回歸。在 `"provider"` 中設定 ID；每個預設集提供預設基礎 URL，模型在設定精靈中選擇——本機端點從提供者取得，雲端預設集從隨附的目錄中選擇。每個提供者在 `"providers"` 下保留自己的設定（模型、基礎 URL、推理、金鑰）——切換提供者時會還原各自的已儲存設定。
- **API 金鑰** 儲存在應用程式資料目錄的 `secrets.json`（模式 0600）中，以提供者 ID 為鍵。金鑰永遠不會出現在設定檔案中。

## Dóru AI（離線助手）

預設提供者是 **Dóru AI**：一個完全在您的電腦上執行的本機助手。在 AI 設定中下載一次（單一檔案，約 3 GB）；之後聊天無需帳戶和網際網路連線即可運作。全新安裝時預設選取，需要至少 8 GB 記憶體。

下載的模型是 Qwen3.5-4B（Q4_K_M 量化 GGUF，Apache-2.0 授權——見[模型卡](https://huggingface.co/Qwen/Qwen3.5-4B)）。權重在應用程式清單中透過 SHA-256 固定，並在每次下載後驗證。

## ACP 代理人

設定 `"ai": { "provider": "acp", "providers": { "acp": { "command": "…", "args": [] } } }` 即可與使用 Agent Client Protocol 的代理人（Zed 風格代理人）對話。Dóru 將專案作為 MCP 伺服器傳遞給代理人，因此代理人可以像內建聊天一樣查詢和編輯家譜。

## 作為 MCP 伺服器的 Dóru

任何 MCP 用戶端——Claude Desktop、Cursor、程式設計代理人——都可以處理您的家譜。以伺服器模式執行 Dóru，指向 `.doru` 檔案：

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Claude Desktop 設定範例（`Claude → Settings → Developer → Edit Config`）：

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

Linux AppImage：指向 AppImage 檔案的路徑。Windows：`"command": "C:\\Program Files\\Doru\\doru.exe"`。無論 UI 語言為何，工具名稱始終保持英文。

伺服器是**無介面且無狀態的**：沒有視窗、沒有 Dock 圖示、沒有聊天工作階段——它直接讀取和編輯家譜檔案，並在用戶端中斷連線時結束。任意數量的用戶端可以同時指向同一個檔案（Claude Desktop、Cursor、多個程式設計代理人）；並行寫入會安全排隊。如果用戶端無法啟動伺服器，請在終端機中執行該命令——輔助程式會將問題記錄到 stderr，其暫存設定檔會在結束時捨棄。

## 工具參考

應用程式內聊天、ACP 代理人和 MCP 伺服器從共用的 `doruTools` 定義註冊相同的 11 個工具；每次呼叫前都會驗證參數結構，並套用與介面相同的領域規則。

### 通用規則

- 工具名稱、參數名稱、ID 與事實標籤無論介面語言為何都保持英文。
- 使用先前工具傳回的精確 ID；在需要 ID 的地方不要傳入姓名。
- 修改是可復原的原子步驟；工具錯誤會拒絕呼叫並保持家譜不變。
- 正向事實類型必須適用於擁有者；只有事件類型可以否定。家庭最多有兩位伴侶，親子循環會被拒絕。
- 新人物需要至少一個非空姓名；現有人物必須保留至少一個非空姓名。

### 日期輸入

日期支援結構化格式，如 `1890`、`MAR 1890`、`12 MAR 1890`、`1890-03-12`、`12.03.1890`、`ABT 1923`、`BEF 1850`、`AFT 1850`、`BET 1890 AND 1900`、`FROM 1890 TO 1900` 和 `TO 1900`，可加選用前綴 `[julian]`、`[hebrew]` 或 `[french_republican]`。支援英文與俄文月份名稱及限定詞。儲存前會驗證：年份 1–9999、月份符合該曆法、日期符合該月天數。

### 工具

#### `tree_query`

依姓名、性別、事實與日期搜尋人物。傳回含分頁的精簡摘要；事實篩選會包含符合的事實。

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

讀取一個人物及其姓名、事實與家庭（含親屬姓名、關聯 ID 與關係）。

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

傳回家譜中的人物數與家庭數。

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

新增沒有家庭關聯的獨立人物。伺服器產生 ID 並傳回。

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

修改性別、編輯或新增姓名，或依 ID 刪除姓名。空字串會清除選用的姓名字段。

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

建立新親屬，或將現有人物關聯為子女、配偶、父母或兄弟姊妹。relation 是該親屬相對於 anchorId 的角色。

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

讀取一個家庭，包含具名伴侶與子女、成員關聯 linkId、子女與父母關係及家庭事實。

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

依精確的成員關聯 linkId 移除伴侶或子女，或依子女與父母 ID 設定/清除子女與父母關係。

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

為人物或家庭新增生活事件或屬性。人物的 ADOP、BIRT 與 CHR 事件可參照事件家庭；ADOP 也接受 adoptedByPersonIds 與 adoptionPhrase。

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

編輯現有事實。省略的欄位保留原值；null 或空字串會清除選用欄位。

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

依精確 ID 刪除事實。

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### 工具不能做什麼

- 工具不會刪除人物或家庭。
- 沒有針對來源、引用、資料庫、備註、媒體、任務、聯絡人、地址或地點的工具操作。
- 事實不能透過工具設定 `placeId` 或 `addressId`；地點與地址在介面中編輯或從 GEDCOM 匯入。
- 復原/重做、GEDCOM 匯入/匯出與應用程式設定不是工具。應用程式內聊天的修改仍可透過視窗歷史復原。
- 查詢只涵蓋人物摘要與事實篩選；沒有祖先/後代遍歷或來源搜尋工具。

## 範例提示

- *「找出所有在 1850 年之前出生的人。」*
- *「為伊萬·彼得羅夫新增一個名叫阿列克謝的孩子，大約出生於 1923 年。」*
- *「移除安娜·科瓦廖娃多餘的別名阿尼亞。」*
- *「在伊萬·彼得羅夫的家庭中將彼得·彼得羅夫標記為收養的孩子。」*
