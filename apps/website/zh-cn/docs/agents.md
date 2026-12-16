---
source-hash: fe1d3431f56d
---

# AI 与智能体

## 应用内聊天

聊天面板位于窗口底部。输入问题后，智能体可以使用内置工具读取和编辑家谱：`tree_query`、`tree_get`、`tree_stats`、`person_add`、`person_update`、`tree_add_relative`、`family_get`、`family_update`、`fact_add`、`fact_update`、`fact_delete`。

对话保存为 **聊天会话**：聊天面板的标题栏会列出您的会话，您可以切换会话、开始新聊天或删除会话。会话按项目存储在应用数据目录中（不在 `.doru` 文件内），标题来自您的第一条消息，所有内容在应用重启后仍然保留。每条回复都有一个复制按钮，可将其原始 Markdown 放入系统剪贴板。

提供商在 `settings.json` 的 `ai` 部分配置（见[设置](settings.md)）：

- **提供商预设**：Ollama、LM Studio、自定义 OpenAI 兼容端点或 ACP 智能体。云端预设会随着集成重建逐一回归。在 `"provider"` 中设置 ID；每个预设提供默认基础 URL，模型在设置向导中选择——本地端点从提供商获取，云端预设从随附的目录中选择。每个提供商在 `"providers"` 下保留自己的配置（模型、基础 URL、推理、密钥）——切换提供商时会恢复各自的已保存设置。
- **API 密钥** 存储在应用数据目录的 `secrets.json`（模式 0600）中，以提供商 ID 为键。密钥永远不会出现在设置文件中。

## Dóru AI（离线助手）

默认提供商是 **Dóru AI**：一个完全在您的电脑上运行的本地助手。在 AI 设置中下载一次（单个文件，约 3 GB）；之后聊天无需账户和互联网连接即可工作。全新安装时默认选中，需要至少 8 GB 内存。

下载的模型是 Qwen3.5-4B（Q4_K_M 量化 GGUF，Apache-2.0 许可证——见[模型卡](https://huggingface.co/Qwen/Qwen3.5-4B)）。权重在应用清单中通过 SHA-256 固定，并在每次下载后验证。

## ACP 智能体

设置 `"ai": { "provider": "acp", "providers": { "acp": { "command": "…", "args": [] } } }` 即可与使用 Agent Client Protocol 的智能体（Zed 风格智能体）对话。Dóru 将项目作为 MCP 服务器传递给智能体，因此智能体可以像内置聊天一样查询和编辑家谱。

## 作为 MCP 服务器的 Dóru

任何 MCP 客户端——Claude Desktop、Cursor、编程智能体——都可以处理您的家谱。以服务器模式运行 Dóru，指向 `.doru` 文件：

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Claude Desktop 配置示例（`Claude → Settings → Developer → Edit Config`）：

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

Linux AppImage：指向 AppImage 文件的路径。Windows：`"command": "C:\\Program Files\\Doru\\doru.exe"`。无论 UI 语言如何，工具名称始终保持英文。

服务器是**无界面且无状态的**：没有窗口、没有程序坞图标、没有聊天会话——它直接读取和编辑家谱文件，并在客户端断开连接时退出。任意数量的客户端可以同时指向同一个文件（Claude Desktop、Cursor、多个编程智能体）；并发写入会安全排队。如果客户端无法启动服务器，请在终端中运行该命令——辅助程序会将问题记录到 stderr，其临时配置文件会在退出时丢弃。

## 工具参考

应用内聊天、ACP 智能体和 MCP 服务器从共享的 `doruTools` 定义注册同样的 11 个工具；每次调用前都会校验参数模式，并执行与界面相同的领域规则。

### 通用规则

- 工具名、参数名、ID 和事实标签无论界面语言为何都保持英文。
- 使用先前工具返回的精确 ID；在需要 ID 的地方不要传入姓名。
- 修改是可撤销的原子步骤；工具出错会拒绝调用并保持谱系不变。
- 正向事实类型必须适用于其所有者；只有事件类型可以取反。家庭最多有两个伴侣，亲子循环会被拒绝。
- 新人物需要至少一个非空姓名；现有人物必须保留至少一个非空姓名。

### 日期输入

日期支持结构化形式，如 `1890`、`MAR 1890`、`12 MAR 1890`、`1890-03-12`、`12.03.1890`、`ABT 1923`、`BEF 1850`、`AFT 1850`、`BET 1890 AND 1900`、`FROM 1890 TO 1900` 和 `TO 1900`，可加可选前缀 `[julian]`、`[hebrew]` 或 `[french_republican]`。支持英文和俄文月份名及限定词。保存前会校验：年份 1–9999、月份符合该历法、日期符合该月天数。

### 工具

#### `tree_query`

按姓名、性别、事实和日期搜索人物。返回带分页的简洁摘要；事实筛选会包含匹配的事实。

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

读取一个人物及其姓名、事实和家庭（含亲属姓名、关联 ID 和关系）。

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

返回谱系中的人物数和家庭数。

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

添加没有家庭关联的独立人物。服务器生成 ID 并返回。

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

修改性别、编辑或添加姓名，或按 ID 删除姓名。空字符串会清除可选的姓名字段。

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

创建新亲属，或将已有人物关联为子女、配偶、父母或兄弟姐妹。relation 是该亲属相对于 anchorId 的角色。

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

读取一个家庭，包含具名伴侣和子女、成员关系 linkId、子女与父母关系及家庭事实。

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

按精确的成员关系 linkId 移除伴侣或子女，或按子女和父母 ID 设置/清除子女与父母关系。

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

为人物或家庭添加生活事件或属性。人物的 ADOP、BIRT 和 CHR 事件可引用事件家庭；ADOP 还接受 adoptedByPersonIds 和 adoptionPhrase。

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

编辑现有事实。省略的字段保留原值；null 或空字符串清除可选字段。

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

按精确 ID 删除事实。

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### 工具不能做什么

- 工具不会删除人物或家庭。
- 没有针对来源、引用、资料库、备注、媒体、任务、联系人、地址或地点的工具操作。
- 事实不能通过工具设置 `placeId` 或 `addressId`；地点和地址在界面中编辑或从 GEDCOM 导入。
- 撤销/重做、GEDCOM 导入/导出和应用设置不是工具。应用内聊天的修改仍可通过窗口历史撤销。
- 查询只覆盖人物摘要和事实筛选；没有祖先/后代遍历或来源搜索工具。

## 示例提示

- *“找出所有在 1850 年之前出生的人。”*
- *“给伊万·彼得罗夫添加一个名叫阿列克谢的孩子，大约出生于 1923 年。”*
- *“删除安娜·科瓦廖娃多余的别名阿尼亚。”*
- *“在伊万·彼得罗夫的家庭中将彼得·彼得罗夫标记为收养的孩子。”*
