---
source-hash: ff90133e8c74
---

# MCP 伺服器與外部代理人

任何 MCP 用戶端——Claude Desktop、OpenCode、Cursor、程式設計代理——都可以讀取和編輯您的家譜。Dóru 以一般 Node 進入點的形式提供小型無介面 MCP 伺服器；用戶端使用已安裝的 Dóru 可執行檔以 Node 模式啟動它，因此不需要另外安裝 Node.js，也不會開啟視窗或啟動 Chromium 程序。

## 啟動伺服器

讓用戶端指向已安裝的可執行檔、隨附的 `mcp.js` 進入點和專案的絕對路徑，並設定 `ELECTRON_RUN_AS_NODE=1`，讓可執行檔以 Node 執行而不是啟動桌面應用程式：

| 平台 | 可執行檔 | MCP 進入點 |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

專案路徑必須已經存在，除非您想在該路徑建立新的空白專案。請使用完整路徑，因為 `doru` 不一定在 `PATH` 中。在 AppImage 和 Flatpak 上，安裝或更新後請先開啟一次 Dóru：桌面啟動會將最新的獨立 MCP 進入點複製到表中所示的使用者資料目錄。

伺服器**無介面且無狀態**：沒有視窗、Dock 圖示、瀏覽器設定檔或聊天工作階段。它直接開啟 `.doru` 檔案，透過 stdio 使用 JSON-RPC，並在用戶端中斷連線時結束。它不會與執行中的 GUI 設定檔衝突。標準輸出承載協定，記錄檔傳送到標準錯誤。如果用戶端無法啟動伺服器，請在終端機中執行命令以查看錯誤：

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## 用戶端設定

對於使用傳統 `mcpServers` 格式的用戶端（Claude Desktop、Cursor 等），使用表中的可執行檔和進入點：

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

對於 OpenCode，請在 `mcp.servers` 下新增伺服器，並透過 `environment` 傳遞變數：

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

在 Linux 和 Windows 上，請使用上表中對應的可執行檔和進入點。在 Linux Flatpak 上執行 `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`。僅支援 stdio 傳輸；伺服器不提供資源或提示。

## 工具

伺服器公開與應用程式內聊天相同的工具：

| 工具               | 功能                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `query_persons`       | 按姓名、性別、事實和日期搜尋人物，支援分頁；傳回精簡摘要                      |
| `get_person`         | 讀取一個人物及其姓名、事實和家庭                                                            |
| `get_stats`       | 傳回人物和家庭數量                                                                    |
| `add_person`       | 新增一個帶有姓名和性別的獨立人物                                                                 |
| `update_person`    | 變更性別、編輯或新增姓名，或刪除姓名                                                             |
| `add_relative`| 建立或關聯子女、配偶、父母或兄弟姊妹；有多種選擇時選擇一個家庭                 |
| `get_family`       | 讀取一個家庭及其伴侶、子女、關係和事實                                              |
| `update_family`    | 移除伴侶或子女，或變更子女的關係類型                                         |
| `add_fact`         | 在人物或家庭上新增生活事件或屬性；接受友善的日期文字                            |
| `update_fact`      | 編輯現有事實；省略的欄位保留其值                                                    |
| `delete_fact`      | 從人物或家庭中刪除事實                                                                    |

工具名稱無論介面語言如何都保持英文。工具引數在執行前會經過驗證；許多工具需要來自先前 `query_persons`、`get_person` 或 `get_family` 結果的精確 id。涵蓋範圍僅限於人物、姓名、家庭、事實以及附加到事實的地點：筆記、來源、引用、媒體、地址、存放庫和任務無法透過 MCP 工具編輯。

## 並行、即時重新載入與復原

任意數量的用戶端可以同時指向同一個檔案，與一個開啟的 Dóru 視窗並存。SQLite 會序列化寫入者；另一個寫入者正忙時，寫入會短暫等待（最多 5 秒），如果檔案忙碌時間更長則失敗。開啟的 Dóru 視窗會監視專案檔案，並在外部用戶端寫入時重新載入家譜。

每個輔助處理程序都有自己的記憶體復原歷史，因此透過外部 MCP 用戶端或 ACP 代理人所做的編輯**不會**由桌面視窗的復原/重做還原；它們透過即時重新載入在開啟的視窗中可見。外部用戶端不會更新聊天記錄。

## ACP 代理人

在**設定 → AI 供應商**中設定的 ACP 代理使用相同機制：Dóru 以 `ELECTRON_RUN_AS_NODE=1` 啟動此 Node MCP 進入點並傳遞給代理，因此代理可透過 MCP 取得完整工具集。ACP 設定請參閱 [AI 供應商與模型](ai-providers.md)。
