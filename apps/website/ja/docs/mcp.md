---
source-hash: ff90133e8c74
---

# MCP サーバーと外部エージェント

Claude Desktop、OpenCode、Cursor、コーディングエージェントなど任意の MCP クライアントが家系図を読み書きできます。Dóru は小さなヘッドレス MCP サーバーを通常の Node エントリとして同梱しており、クライアントはインストール済みの Dóru 実行ファイルを Node モードで起動します。別途 Node.js のインストールやウィンドウ、Chromium プロセスは不要です。

## サーバーの起動

クライアントにインストール済みの実行ファイル、同梱の `mcp.js` エントリ、プロジェクトへの絶対パスを指定し、実行ファイルがデスクトップアプリを起動せず Node として動くよう `ELECTRON_RUN_AS_NODE=1` を設定します:

| プラットフォーム | 実行ファイル | MCP エントリ |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

プロジェクトのパスは、その場所に新しい空のプロジェクトを作成したい場合を除き、既に存在している必要があります。`doru` は必ずしも `PATH` にあるとは限らないため、完全なパスを使ってください。AppImage と Flatpak では、インストールまたは更新後に一度 Dóru を開いてください。デスクトップ起動時に、現在の自己完結した MCP エントリが表のユーザーデータディレクトリへコピーされます。

サーバーは**ヘッドレスでステートレス**です。ウィンドウ、Dock アイコン、ブラウザープロファイル、チャットセッションはありません。`.doru` ファイルを直接開き、stdio で JSON-RPC を話し、クライアントが切断すると終了します。実行中の GUI プロファイルと競合することはありません。標準出力はプロトコル用で、ログは標準エラーに出力されます。クライアントがサーバーを起動できない場合は、ターミナルで次のコマンドを実行してエラーを確認してください:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## クライアントの設定

従来の `mcpServers` 形式を使うクライアント（Claude Desktop、Cursor など）では、表の実行ファイルとエントリを使います:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

OpenCode では、`mcp.servers` の下にサーバーを追加し、`environment` で変数を渡します:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

Linux と Windows では、上の表から該当する実行ファイルとエントリを使ってください。Linux Flatpak では `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>` を実行します。対応トランスポートは stdio のみで、サーバーはリソースやプロンプトを公開しません。

## ツール

サーバーはアプリ内チャットと同じツールを公開します：

| ツール | 内容 |
| --- | --- |
| `query_persons` | 名前、性別、事実、日付で人物を検索。ページング付き。簡潔な概要を返す |
| `get_person` | 名前、事実、家族を含む 1 人の人物を読み取る |
| `get_stats` | 人物と家族の数を返す |
| `add_person` | 名前と性別を持つ単独の人物を追加する |
| `update_person` | 性別を変更し、名前を編集・追加・削除する |
| `add_relative`| 子ども、配偶者、親、兄弟姉妹を作成またはリンクする。複数ある場合は家族を選ぶ |
| `get_family` | パートナー、子ども、関係、事実を含む 1 つの家族を読み取る |
| `update_family` | パートナーや子どもを削除するか、子どもの関係の種類を変更する |
| `add_fact` | 人物または家族にライフイベントまたは属性を追加する。親しみやすい日付テキストを受け付ける |
| `update_fact` | 既存の事実を編集する。省略したフィールドは値を保つ |
| `delete_fact` | 人物または家族から事実を削除する |

ツール名は UI の言語に関係なく英語のままです。ツールの引数は実行前に検証されます。多くのツールは、以前の `query_persons`、`get_person`、`get_family` の結果から得た正確な id を必要とします。対象は人物、名前、家族、事実、および事実に紐づく場所に限られます。メモ、情報源、引用、メディア、住所、所蔵機関、タスクは MCP ツールからは編集できません。

## 並行性、ライブリロード、元に戻す

任意の数のクライアントが、開いている Dóru のウィンドウと並行して、同じファイルを同時に指定できます。SQLite が書き込みを直列化するため、別の書き込みが使用中の場合、書き込みは一時的に待機し（最大 5 秒）、それ以上ファイルが使用中のままなら失敗します。開いている Dóru のウィンドウはプロジェクトファイルを監視し、外部クライアントが書き込むと家系図をリロードします。

各ヘルパープロセスは独自のメモリ内の元に戻す履歴を持つため、外部 MCP クライアントや ACP エージェントを介した編集は、デスクトップウィンドウの元に戻す／やり直すでは **復元されません**。開いているウィンドウにはライブリロードで反映されます。チャットのトランスクリプトは外部クライアントによって更新されません。

## ACP エージェント

**設定 → AI プロバイダー**で構成した ACP エージェントも同じ仕組みを使います。Dóru はこの Node MCP エントリを `ELECTRON_RUN_AS_NODE=1` で起動してエージェントに渡すため、エージェントは MCP 経由で全ツールを利用できます。ACP の設定は [AI プロバイダーとモデル](ai-providers.md) を参照してください。
