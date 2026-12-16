---
source-hash: 06873577631b
---

# 主題

介面透過應用程式在應用程式層級套用的 CSS 自訂屬性設定樣式——主題絕不是依專案套用的。在 **設定 → 主題** 中選擇主題，或在 `settings.json` 中設定 `"theme"`（見 [設定檔案](configuration.md)）。作業系統外觀是深色或淺色的唯一決定因素：一個主題檔案同時包含兩種調色盤，當作業系統切換外觀時 Dóru 會立即切換。

## 內建主題

每個隨附主題都有深色和淺色調色盤：

| 主題 ID      | 顯示名稱     |
| ------------ | ------------ |
| `doru`       | Dóru（預設） |
| `one-dark`   | One Dark     |
| `github`     | GitHub       |
| `solarized`  | Solarized    |
| `gruvbox`    | Gruvbox      |
| `catppuccin` | Catppuccin   |
| `ayu`        | Ayu          |
| `rose-pine`  | Rosé Pine    |
| `everforest` | Everforest   |

預設 Dóru 調色盤跟隨應用程式圖示：深森林綠搭配溫暖的紙張色調。深色調色盤將表面從接近黑色的綠色調畫布逐層過渡到更明亮的介面框架和彈出式視窗；淺色調色盤使用溫暖的紙張和奶油色。

## 使用者主題

將 `<id>.json` 檔案放入應用程式資料目錄內的 `themes` 資料夾（與 `settings.json` 相同的位置；使用設定中的 **開啟主題資料夾** 開啟它）。然後在 **設定 → 主題** 中選擇它，或在 `settings.json` 中寫入 `"theme": "<id>"`。ID 與內建主題相同的使用者主題會覆寫它。

主題檔案會被監視：新增、編輯或移除檔案會在未重新啟動應用程式的情況下生效，並且設定中的主題清單會重新整理。格式錯誤或不符合結構描述的檔案會被略過並從清單中隱藏，同時在記錄檔中寫入警告。

主題檔案是純 JSON（不允許註解）：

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

檔案名稱（不含 `.json`）是主題 ID；`name` 是顯示名稱，退回 ID。`dark` 和 `light` 是將調色盤鍵對應到任意 CSS 值的物件；每個鍵都會成為 `--doru-<key>` 自訂屬性。省略的鍵保留其基準值。新增 `$schema` 行可在支援 JSON Schema 的編輯器中獲得自動完成和驗證。隨附主題是唯讀的，位於應用程式的資源中。

## 調色盤變數

| 變數                  | 意義                                              |
| ------------------------- | ---------------------------------------------------- |
| `bg-canvas`               | 編輯器背景和分頁條                                |
| `bg-chrome`               | 活動列、側邊欄、浮動面板表面                      |
| `bg-chrome-active`        | 目前分頁和目前介面框架表面                        |
| `bg-raised`               | 卡片、標籤、聊天輸入框                            |
| `bg-popover`              | 功能表和選擇器                                    |
| `bg-input`                | 按鈕、輸入框、選取方塊                            |
| `fg`                      | 主要文字                                          |
| `fg-muted`                | 柔和文字                                          |
| `fg-faint`                | 淡色文字                                          |
| `border`                  | 細線邊框                                          |
| `border-strong`           | 更強邊框                                          |
| `accent`                  | 強調色（森林/鼠尾草綠）                           |
| `accent-hover`            | 懸停的強調色                                      |
| `accent-active`           | 按下的強調色                                      |
| `on-accent`               | 強調背景上的文字                                  |
| `accent-alpha`            | 半透明強調色（標籤、聊天氣泡）                    |
| `overlay-hover`           | 懸停覆蓋層                                        |
| `overlay-pressed`         | 按下覆蓋層                                        |
| `success`                 | 成功狀態顏色                                      |
| `warning`                 | 警告狀態顏色                                      |
| `danger`                  | 危險狀態顏色                                      |
| `info`                    | 資訊狀態顏色                                      |
| `ring`                    | 0.5px 高度環（box-shadow 值）                     |

相同的鍵命名可以覆寫其他具有內建預設值的 `--doru-*` 權杖：幾何（`radius-sm` / `radius-md` / `radius-lg` = 4 / 6 / 8 px，`control-height` = 28 px，`panel-gutter` = 4 px，`panel-radius` = 8 px）、間距權杖、`focus`（預設為 `accent`），以及世系線色調 `line-paternal` 和 `line-maternal`。
