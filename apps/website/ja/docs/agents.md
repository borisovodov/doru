---
source-hash: fe1d3431f56d
---

# AI とエージェント

## アプリ内チャット

チャットパネルはウィンドウの下部にあります。質問を入力すると、エージェントは組み込みツールを使って家系図を読み取り、編集できます：`tree_query`、`tree_get`、`tree_stats`、`person_add`、`person_update`、`tree_add_relative`、`family_get`、`family_update`、`fact_add`、`fact_update`、`fact_delete`。

会話は **チャットセッション** として保存されます。チャットパネルのヘッダーにセッションが一覧表示され、切り替え、新しいチャットの開始、削除ができます。セッションはプロジェクトごとにアプリのデータディレクトリに保存され（`.doru` ファイル内ではありません）、タイトルは最初のメッセージから作られ、すべてアプリの再起動後も残ります。各返信にはコピーボタンがあり、生の Markdown をシステムのクリップボードにコピーします。

プロバイダーは `settings.json` の `ai` セクションで設定します（[設定](settings.md)を参照）：

- **プロバイダーのプリセット**：Ollama、LM Studio、カスタムの OpenAI 互換エンドポイント、または ACP エージェント。クラウドのプリセットは統合の再構築に合わせて 1 つずつ復活します。ID は `"provider"` に設定します。各プリセットはデフォルトのベース URL を提供し、モデルは設定ウィザードで選択します——ローカルエンドポイントではプロバイダーから取得し、クラウドプリセットでは同梱のカタログから選択します。各プロバイダーは独自の設定（モデル、ベース URL、推論、キー）を `"providers"` の下に保持し、プロバイダーを切り替えるとそれぞれの保存済み設定が復元されます。
- **API キー** はアプリのデータディレクトリにある `secrets.json`（モード 0600）にプロバイダー ID をキーとして保存されます。キーが設定ファイルに表示されることはありません。

## Dóru AI（オフラインアシスタント）

デフォルトのプロバイダーは **Dóru AI** です。これは完全にあなたのコンピューター上で動作するローカルアシスタントです。AI 設定で一度ダウンロードしてください（単一ファイル、約 3 GB）。その後はアカウントもインターネット接続もなしでチャットが機能します。新規インストールではデフォルトで選択され、少なくとも 8 GB の RAM が必要です。

ダウンロードされるモデルは Qwen3.5-4B（Q4_K_M 量子化 GGUF、Apache-2.0 ライセンス——[モデルカード](https://huggingface.co/Qwen/Qwen3.5-4B)を参照）です。重みはアプリのマニフェストで SHA-256 により固定され、ダウンロードのたびに検証されます。

## ACP エージェント

Agent Client Protocol を話すエージェント（Zed スタイルのエージェント）と対話するには、`"ai": { "provider": "acp", "providers": { "acp": { "command": "…", "args": [] } } }` を設定します。Dóru はプロジェクトを MCP サーバーとしてエージェントに渡すため、エージェントは組み込みチャットと同じように家系図を照会および編集できます。

## MCP サーバーとしての Dóru

任意の MCP クライアント——Claude Desktop、Cursor、コーディングエージェント——が家系図を扱えます。Dóru をサーバーモードで実行し、`.doru` ファイルを指定します：

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Claude Desktop の設定例（`Claude → Settings → Developer → Edit Config`）：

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

Linux AppImage：AppImage ファイルへのパス。Windows：`"command": "C:\\Program Files\\Doru\\doru.exe"`。ツール名は UI の言語に関係なく英語のままです。

サーバーは **ヘッドレスでステートレス** です。ウィンドウも Dock アイコンもチャットセッションもなく、家系図ファイルを直接読み書きし、クライアントが切断すると終了します。任意の数のクライアントが同じファイルを同時に指定できます（Claude Desktop、Cursor、複数のコーディングエージェント）。同時書き込みは安全にキューに入れられます。クライアントがサーバーを起動できない場合は、ターミナルでコマンドを実行してください——ヘルパーは問題を stderr に記録し、一時プロファイルは終了時に破棄されます。

## ツールリファレンス

アプリ内チャット、ACP エージェント、MCP サーバーは共通の `doruTools` 定義から同じ 11 個のツールを登録します。各呼び出しの前にスキーマが検証され、UI と同じドメインルールが適用されます。

### 共通ルール

- ツール名、引数名、ID、ファクトタグは UI の言語に関係なく英語のままです。
- 前のツールが返した正確な ID を使ってください。ID が期待される場所に名前を渡さないでください。
- 変更は元に戻せる原子的な操作です。ツールのエラーは呼び出しを拒否し、ツリーは変更されません。
- 肯定ファクトの型は所有者に有効でなければなりません。否定できるのはイベント型だけです。家族のパートナーは最大 2 人で、親子の循環は拒否されます。
- 新しい人物には空でない名前が少なくとも 1 つ必要で、既存の人物も空でない名前を少なくとも 1 つ保持する必要があります。

### 日付入力

日付には `1890`、`MAR 1890`、`12 MAR 1890`、`1890-03-12`、`12.03.1890`、`ABT 1923`、`BEF 1850`、`AFT 1850`、`BET 1890 AND 1900`、`FROM 1890 TO 1900`、`TO 1900` のような構造化形式を使えます。任意で `[julian]`、`[hebrew]`、`[french_republican]` の接頭辞を付けられます。英語とロシア語の月名と修飾子に対応しています。保存前に検証されます：年は 1–9999、暦に有効な月、その月に有効な日。

### ツール

#### `tree_query`

名前、性別、ファクト、日付で人物を検索します。ページング付きの簡潔な要約を返します。ファクトフィルターでは一致したファクトも含まれます。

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

人物 1 人を名前、ファクト、家族とともに読み取ります。家族には親族名、リンク ID、関係が含まれます。

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

ツリー内の人物数と家族数を返します。

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

家族リンクを持たない単独の人物を追加します。サーバーが ID を生成して返します。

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

性別を変更し、名前を編集・追加し、ID で名前を削除します。空文字列は任意の名前フィールドを消去します。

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

新しい親族を作成するか、既存の人物を子・配偶者・親・兄弟姉妹としてリンクします。relation は anchorId に対する親族の役割です。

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

家族 1 つを読み取ります。名前付きのパートナーと子、メンバーシップの linkId、子から親への関係、家族ファクトが含まれます。

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

正確なメンバーシップ linkId でパートナーや子を削除するか、子と親の ID で子から親への関係を設定・消去します。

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

人物または家族にライフイベントや属性を追加します。人物の ADOP・BIRT・CHR イベントはイベント家族を参照でき、ADOP は adoptedByPersonIds と adoptionPhrase も受け付けます。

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

既存のファクトを編集します。省略したフィールドは値を保持し、null または空文字列で任意フィールドを消去します。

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

正確な ID でファクトを削除します。

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### ツールでできないこと

- 人物や家族の削除はできません。
- 出典、引用、リポジトリ、ノート、メディア、タスク、連絡先、住所、場所の操作はありません。
- ファクトの `placeId` や `addressId` はツールで設定できません。場所と住所は UI で編集するか GEDCOM からインポートします。
- 元に戻す/やり直し、GEDCOM のインポート/エクスポート、アプリ設定はツールではありません。アプリ内チャットの変更はウィンドウ履歴から元に戻せます。
- 検索は人物要約とファクトフィルターに対応します。祖先・子孫の走査や出典検索のツールはありません。

## プロンプト例

- *「1850 年より前に生まれた人を全員見つけて。」*
- *「イワン・ペトロフに、1923 年ごろ生まれたアレクセイという子どもを追加して。」*
- *「アンナ・コヴァリョーワから余分な別名アーニャを削除して。」*
- *「イワン・ペトロフの家族でピョートル・ペトロフを養子として設定して。」*
