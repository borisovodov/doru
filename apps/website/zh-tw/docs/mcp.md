---
source-hash: 6de3c8772b39
---

# MCP 伺服器與外部代理人

任何 MCP 用戶端——Claude Desktop、Cursor、程式設計代理人——都可以讀取和編輯您的家譜。同一個 Electron 二進位檔可以透過 stdio 作為無介面 MCP 伺服器執行。

## 啟動伺服器

使用 `--mcp-server` 後跟專案的絕對路徑來執行 Dóru：

```sh
doru --mcp-server /absolute/path/to/family.doru
```

除非您想在該路徑建立新的空專案，否則路徑必須已經存在。請使用已安裝二進位檔的完整路徑，因為 `doru` 不一定在您的 `PATH` 中：

| 平台                | 命令                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux（AppImage）   | `~/Applications/Doru.AppImage --mcp-server /path/family.doru`          |
| Linux（Flatpak）    | `flatpak run org.doru.doru --mcp-server /path/family.doru`             |
| Windows（Scoop）    | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

伺服器是**無介面且無狀態的**：沒有視窗、沒有 Dock 圖示、沒有聊天工作階段。它直接開啟 `.doru` 檔案，透過 stdio 使用 JSON-RPC，並在用戶端中斷連線時結束。它使用暫存使用者資料設定檔，正常結束時會被移除（除非設定了 `DORU_USER_DATA`），因此不會與正在執行的圖形介面設定檔衝突。標準輸出承載協定；記錄檔傳送到標準錯誤。如果用戶端無法啟動伺服器，請在終端機中執行該命令以查看錯誤。

## 用戶端設定

將您的 MCP 用戶端指向二進位檔和專案路徑：

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

在 Linux 和 Windows 上，請使用上表中適合的完整命令作為 `"command"`。僅支援 stdio 傳輸；伺服器不提供任何資源或提示。

## 工具

伺服器公開與應用程式內聊天相同的工具：

| 工具               | 功能                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `tree_query`       | 按姓名、性別、事實和日期搜尋人物，支援分頁；傳回精簡摘要                      |
| `tree_get`         | 讀取一個人物及其姓名、事實和家庭                                                            |
| `tree_stats`       | 傳回人物和家庭數量                                                                    |
| `person_add`       | 新增一個帶有姓名和性別的獨立人物                                                                 |
| `person_update`    | 變更性別、編輯或新增姓名，或刪除姓名                                                             |
| `tree_add_relative`| 建立或關聯子女、配偶、父母或兄弟姊妹；有多種選擇時選擇一個家庭                 |
| `family_get`       | 讀取一個家庭及其伴侶、子女、關係和事實                                              |
| `family_update`    | 移除伴侶或子女，或變更子女的關係類型                                         |
| `fact_add`         | 在人物或家庭上新增生活事件或屬性；接受友善的日期文字                            |
| `fact_update`      | 編輯現有事實；省略的欄位保留其值                                                    |
| `fact_delete`      | 從人物或家庭中刪除事實                                                                    |

工具名稱無論介面語言如何都保持英文。工具引數在執行前會經過驗證；許多工具需要來自先前 `tree_query`、`tree_get` 或 `family_get` 結果的精確 id。涵蓋範圍僅限於人物、姓名、家庭和事實：筆記、來源、引用、媒體、地點、地址、存放庫和任務無法透過 MCP 工具編輯。

## 並行、即時重新載入與復原

任意數量的用戶端可以同時指向同一個檔案，與一個開啟的 Dóru 視窗並存。SQLite 會序列化寫入者；另一個寫入者正忙時，寫入會短暫等待（最多 5 秒），如果檔案忙碌時間更長則失敗。開啟的 Dóru 視窗會監視專案檔案，並在外部用戶端寫入時重新載入家譜。

每個輔助處理程序都有自己的記憶體復原歷史，因此透過外部 MCP 用戶端或 ACP 代理人所做的編輯**不會**由桌面視窗的復原/重做還原；它們透過即時重新載入在開啟的視窗中可見。外部用戶端不會更新聊天記錄。

## ACP 代理人

在 **設定 → AI 提供者** 中設定的 ACP 代理人使用相同的機制：Dóru 啟動這個 `--mcp-server` 輔助程式並將其傳遞給代理人，因此代理人透過 MCP 獲得完整的工具集。ACP 設定見 [AI 提供者與模型](ai-providers.md)。
