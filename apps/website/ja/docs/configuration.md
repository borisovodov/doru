---
source-hash: 58829220a2c5
---

# 設定ファイル

## データディレクトリ

Dóru はグローバルファイルをアプリのデータディレクトリに保存します：

| プラットフォーム | パス |
| --- | --- |
| macOS | `~/Library/Application Support/Doru` |
| Linux | `~/.config/Doru` |
| Windows | `%APPDATA%\Doru` |
| Linux（Flatpak） | `~/.var/app/org.doru.doru/config/Doru` |

`DORU_USER_DATA` を設定すると別のデータディレクトリを使えます。分離されたプロファイルやテストに便利です。

ディレクトリには `settings.json`、`secrets.json`、`themes/`、`models/`、`sessions/`、`recent.json`、`session.json`、およびログが入ります。各ファイルの中身と何をコピーすべきかは[データ、プライバシー、バックアップ](data-backups.md)を参照してください。

## settings.json

`settings.json` は初回起動時に `$schema` 参照だけを含む形で作成されます。デフォルトはアプリ内にあり、ファイルには明示的な上書きだけが記録されるため、新しいデフォルトはアプリの更新とともに届きます。設定で行った変更はここに書き込まれ、手動で行った編集はアプリの実行中にリアルタイムで反映されます。

ファイルは JSONC です——コメントと末尾のカンマが許可されます——また `https://doru.family/settings.json` にある公開スキーマが、JSON Schema をサポートするエディターで自動補完を提供します。ファイルは厳密に検証されます。解析できない場合や未知のキーが含まれる場合は、空のテンプレートに置き換えられ、警告がログに書き込まれます。

| フィールド | 型 | 意味 |
| --- | --- | --- |
| `$schema` | string | 公開スキーマへの参照。 |
| `theme` | string | テーマ id（`.json` を除いたファイル名）。デフォルトは `doru`。 |
| `ai.provider` | string | アクティブなプロバイダー id：`doru`、`ollama`、`lmstudio`、`custom`、`acp`。デフォルトは `doru`。未知の id は `doru` にフォールバックします。 |
| `ai.providers.<id>.baseUrl` | string | そのプロバイダーの API ベース URL。省略するとプリセットのデフォルトを使います。`acp` では無視されます。 |
| `ai.providers.<id>.model` | string | そのプロバイダーのモデル名。省略するとプリセットのデフォルトを使います。`acp` では無視されます。 |
| `ai.providers.<id>.reasoning` | string | 推論レベル：`none`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max`。省略するとプロバイダーのデフォルトを使います。`acp` では無視されます。 |
| `ai.providers.<id>.command` | string | `acp` のみ：起動するエージェントバイナリ。 |
| `ai.providers.<id>.args` | string[] | `acp` のみ：エージェントコマンドの引数。 |

各プロバイダーは `ai.providers` の下に独自のエントリーを保持します。使われるのはアクティブなプロバイダーのエントリーのみで、他のエントリーは切り替え時に復元されます。`baseUrl` や `model` に空文字列を書かないでください——キーを省略するとプリセットのデフォルトにフォールバックします。明示的な空の値は保持され、プロバイダーは未設定のままになります。

例：

```jsonc
{
  "$schema": "https://doru.family/settings.json",
  "theme": "doru",
  "ai": {
    "provider": "doru",
    "providers": {
      "ollama": { "model": "llama3.2" },
      "custom": { "baseUrl": "https://example.com/v1", "model": "my-model", "reasoning": "medium" },
      "acp": { "command": "my-acp-agent", "args": ["--stdio"] }
    }
  }
}
```

## secrets.json

API キーはデータディレクトリの `secrets.json` にモード `0600` で別に保存されます：

```json
{ "apiKeys": { "custom": "sk-…" } }
```

ファイルはプレーンな JSON で、暗号化も OS のキーチェーンへの保存もされません。キーはプロバイダー id をキーにし、`settings.json` に書き込まれることはなく、保存後にアプリで再び表示されることもありません。最後のキーを削除するとファイルが削除されます。

## ログと環境変数

アプリは診断情報をデータディレクトリの `doru.log` に追記します。ファイルは 5 MB でローテーションし、前のファイルは `doru.old.log` として保持されます。デフォルトの詳細度は `warn` です（開発ビルドは `debug` で記録します）。上書きするには `DORU_LOG_LEVEL=trace|debug|info|warn|error` を設定します。設定とテーマのスキーマ検証の警告はここに記録されます。設定の **ログファイルを開く** は、まだ何も記録されていない場合に必要に応じてファイルを作成します。

デフォルトの詳細度では、外部ツール（起動しない、または応答しない ACP エージェントなど）のエラー時に、診断出力の末尾が上限付きでログに含まれます。`DORU_LOG_LEVEL=debug` を設定すると、ACP エージェントの stderr の全行が追加で記録されます。MCP サーバーは別の Node プロセスとして動作します。起動したクライアントは標準エラーから診断を読み取り、チャットから ACP エージェント経由で起動されたヘルパーは警告とエラーを `doru.log` にも追記します（`DORU_LOG_FILE` 経由）。ログにはファイルパスやツールの出力が含まれることがあるため、共有する前に確認してください。
