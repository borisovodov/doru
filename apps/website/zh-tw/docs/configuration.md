---
source-hash: 58829220a2c5
---

# 設定檔案

## 資料目錄

Dóru 將其全域檔案儲存在應用程式的資料目錄中：

| 平台                   | 路徑                                                          |
| ---------------------- | ------------------------------------------------------------- |
| macOS                  | `~/Library/Application Support/Doru`                          |
| Linux                  | `~/.config/Doru`                                              |
| Windows                | `%APPDATA%\Doru`                                              |
| Linux（Flatpak）       | `~/.var/app/org.doru.doru/config/Doru`                        |

設定 `DORU_USER_DATA` 可使用不同的資料目錄。它適用於隔離的設定檔和測試。

該目錄包含 `settings.json`、`secrets.json`、`themes/`、`models/`、`sessions/`、`recent.json`、`session.json` 以及記錄檔。關於每個檔案包含什麼以及需要複製什麼，見 [資料、隱私與備份](data-backups.md)。

## settings.json

`settings.json` 在首次啟動時建立，僅包含一個 `$schema` 參照。預設值位於應用程式中；檔案只記錄明確的覆寫項目，因此新的預設值會隨應用程式更新生效。在設定中所做的變更會寫入此處，手動編輯的變更會在應用程式執行時即時生效。

該檔案是 JSONC——允許註解和尾隨逗號——並且發佈在 `https://doru.family/settings.json` 的結構描述可在支援 JSON Schema 的編輯器中提供自動完成。檔案會被嚴格驗證：如果無法解析或包含未知鍵，它會被取代為空白範本，並在記錄檔中寫入警告。

| 欄位                           | 類型     | 意義                                                                                          |
| ------------------------------ | -------- | --------------------------------------------------------------------------------------------- |
| `$schema`                      | string   | 指向已發佈結構描述的參照。                                                                     |
| `theme`                        | string   | 主題 ID（不含 `.json` 的檔案名稱）。預設為 `doru`。                                              |
| `ai.provider`                  | string   | 目前提供者 ID：`doru`、`ollama`、`lmstudio`、`custom` 或 `acp`。預設為 `doru`；未知 ID 退回 `doru`。 |
| `ai.providers.<id>.baseUrl`    | string   | 該提供者的 API 基礎 URL。省略則使用預設集預設值；對 `acp` 無效。                                   |
| `ai.providers.<id>.model`      | string   | 該提供者的模型名稱。省略則使用預設集預設值；對 `acp` 無效。                                         |
| `ai.providers.<id>.reasoning`  | string   | 推理層級：`none`、`minimal`、`low`、`medium`、`high`、`xhigh` 或 `max`。省略則使用提供者預設值；對 `acp` 無效。 |
| `ai.providers.<id>.command`    | string   | 僅用於 `acp`：要啟動的代理人二進位檔。                                                        |
| `ai.providers.<id>.args`       | string[] | 僅用於 `acp`：代理人命令的引數。                                                                |

每個提供者在 `ai.providers` 下保留自己的項目；只有目前提供者的項目會被使用，其他項目在您切換回來時會還原。不要為 `baseUrl` 或 `model` 寫入空字串——省略該鍵以退回預設集預設值；明確的空值會被保留，並使提供者保持未設定狀態。

範例：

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

API 金鑰個別儲存在資料目錄的 `secrets.json` 中，權限為 `0600`：

```json
{ "apiKeys": { "custom": "sk-…" } }
```

該檔案是純 JSON，未加密，也不儲存在作業系統鑰匙圈中。金鑰以提供者 ID 為鍵，永遠不會寫入 `settings.json`，並且儲存後應用程式不會再顯示它們。清除最後一個金鑰會刪除該檔案。

## 記錄檔與環境

應用程式將診斷資訊附加到資料目錄中的 `doru.log`。檔案在 5 MB 時輪替；舊檔案保留為 `doru.old.log`。預設詳細程度為 `warn`（開發版本以 `debug` 記錄）；設定 `DORU_LOG_LEVEL=trace|debug|info|warn|error` 可覆寫。設定和主題的結構描述驗證警告會記錄在這裡。設定中的 **開啟記錄檔** 會在尚未記錄任何內容時視需要建立檔案。

在預設詳細程度下，外部工具（例如無法啟動或回應的 ACP 代理）發生錯誤時，記錄檔中會包含其診斷輸出的有限尾端。設定 `DORU_LOG_LEVEL=debug` 還會逐行記錄 ACP 代理的完整 stderr 串流。MCP 伺服器作為獨立的 Node 程序執行：啟動它的用戶端從標準錯誤讀取診斷資訊，而從聊天透過 ACP 代理啟動的輔助程式還會透過 `DORU_LOG_FILE` 將其警告和錯誤附加到 `doru.log`。記錄檔可能包含檔案路徑和工具輸出，分享前請檢查。
