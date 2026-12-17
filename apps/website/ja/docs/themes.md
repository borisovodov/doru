---
source-hash: 06873577631b
---

# テーマ

インターフェースはアプリレベルで適用される CSS カスタムプロパティでスタイル設定されます——テーマがプロジェクトごとに設定されることはありません。**設定 → テーマ** でテーマを選ぶか、`settings.json` で `"theme"` を設定します（[設定ファイル](configuration.md)を参照）。ダークかライトかを決めるのはオペレーティングシステムの外観だけです。1 つのテーマファイルが両方のパレットを持ち、OS が外観を切り替えると Dóru も即座に切り替わります。

## 組み込みテーマ

同梱の各テーマにはダークとライトのパレットがあります：

| テーマ ID | 表示名 |
| --- | --- |
| `doru` | Dóru（デフォルト） |
| `one-dark` | One Dark |
| `github` | GitHub |
| `solarized` | Solarized |
| `gruvbox` | Gruvbox |
| `catppuccin` | Catppuccin |
| `ayu` | Ayu |
| `rose-pine` | Rosé Pine |
| `everforest` | Everforest |

デフォルトの Dóru パレットはアプリアイコンに合わせています。深いフォレストグリーンと温かみのある紙の色合いです。ダークパレットは、黒に近い緑がかったキャンバスから、より明るいクロームとポップオーバーへとサーフェスを重ねます。ライトパレットは温かい紙とクリーム色を使用します。

## ユーザーテーマ

アプリのデータディレクトリ内の `themes` フォルダー（`settings.json` と同じ場所。設定の **テーマフォルダーを開く** で開けます）に `<id>.json` ファイルを置きます。次に **設定 → テーマ** で選択するか、`settings.json` に `"theme": "<id>"` と書きます。同梱テーマと同じ id のユーザーテーマは、それを上書きします。

テーマファイルは監視されています。ファイルの追加、編集、削除はアプリを再起動せずに反映され、設定のテーマ一覧も更新されます。形式が不正なファイルやスキーマに一致しないファイルはスキップされて一覧から隠れ、警告がログに書き込まれます。

テーマファイルはプレーンな JSON です（コメント不可）：

```json
{
  "$schema": "https://doru.family/theme.json",
  "name": "My theme",
  "dark": {
    "bg-canvas": "#0f1311",
    "bg-chrome": "#161a17",
    "fg": "#c7cdc8",
    "accent": "#63a37f",
    "ring": "0 0 0 0.5px rgba(255, 255, 255, 0.14)"
  },
  "light": {
    "bg-canvas": "#fdfcf9",
    "bg-chrome": "#f2efe7",
    "fg": "#1f2621",
    "accent": "#3f7355",
    "ring": "0 0 0 0.5px rgba(0, 0, 0, 0.12)"
  }
}
```

ファイル名（`.json` を除く）がテーマ id です。`name` は表示名で、省略時は id にフォールバックします。`dark` と `light` は、パレットのキーを任意の CSS 値にマッピングするオブジェクトです。すべてのキーが `--doru-<key>` カスタムプロパティになります。省略したキーは基本値を保ちます。`$schema` 行を追加すると、JSON Schema を理解するエディターで自動補完と検証を得られます。同梱テーマは読み取り専用で、アプリのリソース内にあります。

## パレット変数

| 変数 | 意味 |
| --- | --- |
| `bg-canvas` | エディターの背景とタブストリップ |
| `bg-chrome` | アクティビティバー、サイドバー、フローティングパネルのサーフェス |
| `bg-chrome-active` | アクティブなタブとアクティブなクロームのサーフェス |
| `bg-raised` | カード、チップ、チャット入力欄 |
| `bg-popover` | メニューとピッカー |
| `bg-input` | ボタン、入力欄、セレクト |
| `fg` | メインテキスト |
| `fg-muted` | ミュートされたテキスト |
| `fg-faint` | かすかなテキスト |
| `border` | 細い境界線 |
| `border-strong` | より強い境界線 |
| `accent` | アクセントカラー（フォレスト／セージグリーン） |
| `accent-hover` | ホバー時のアクセント |
| `accent-active` | 押下時のアクセント |
| `on-accent` | アクセント背景上のテキスト |
| `accent-alpha` | 半透明のアクセント（チップ、チャットバブル） |
| `overlay-hover` | ホバーオーバーレイ |
| `overlay-pressed` | 押下オーバーレイ |
| `success` | 成功状態の色 |
| `warning` | 警告状態の色 |
| `danger` | 危険状態の色 |
| `info` | 情報状態の色 |
| `ring` | 0.5px の浮き上がりリング（box-shadow の値） |

同じキーの命名で、既定値を持つ他の `--doru-*` トークンも上書きできます：ジオメトリ（`radius-sm`／`radius-md`／`radius-lg` = 4／6／8 px、`control-height` = 28 px、`panel-gutter` = 4 px、`panel-radius` = 8 px）、スペーシングトークン、`focus`（デフォルトは `accent`）、および家系図の線の色 `line-paternal` と `line-maternal`。
