---
source-hash: 06873577631b
---

# 主题

界面通过应用在应用级别应用的 CSS 自定义属性设置样式——主题绝不是按项目应用的。在 **设置 → 主题** 中选择主题，或在 `settings.json` 中设置 `"theme"`（见 [配置文件](configuration.md)）。操作系统外观是深色或浅色的唯一决定因素：一个主题文件同时包含两种调色板，当操作系统切换外观时 Dóru 会立即切换。

## 内置主题

每个捆绑主题都有深色和浅色调色板：

| 主题 ID      | 显示名称     |
| ------------ | ------------ |
| `doru`       | Dóru（默认） |
| `one-dark`   | One Dark     |
| `github`     | GitHub       |
| `solarized`  | Solarized    |
| `gruvbox`    | Gruvbox      |
| `catppuccin` | Catppuccin   |
| `ayu`        | Ayu          |
| `rose-pine`  | Rosé Pine    |
| `everforest` | Everforest   |

默认 Dóru 调色板跟随应用图标：深森林绿搭配温暖的纸张色调。深色调色板将表面从接近黑色的绿色调画布逐层过渡到更明亮的界面框架和弹出层；浅色调色板使用温暖的纸张和奶油色。

## 用户主题

将 `<id>.json` 文件放入应用数据目录内的 `themes` 文件夹（与 `settings.json` 相同的位置；使用设置中的 **打开主题文件夹** 打开它）。然后在 **设置 → 主题** 中选择它，或在 `settings.json` 中写入 `"theme": "<id>"`。ID 与内置主题相同的用户主题会覆盖它。

主题文件会被监视：添加、编辑或移除文件会在不重启应用的情况下生效，并且设置中的主题列表会刷新。格式错误或不符合架构的文件会被跳过并从列表中隐藏，同时在日志中写入警告。

主题文件是纯 JSON（不允许注释）：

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

文件名（不含 `.json`）是主题 ID；`name` 是显示名称，回退到 ID。`dark` 和 `light` 是将调色板键映射到任意 CSS 值的对象；每个键都会成为 `--doru-<key>` 自定义属性。省略的键保留其基线值。添加 `$schema` 行可在支持 JSON Schema 的编辑器中获得自动补全和验证。捆绑主题是只读的，位于应用的资源中。

## 调色板变量

| 变量                  | 含义                                              |
| ------------------------- | ---------------------------------------------------- |
| `bg-canvas`               | 编辑器背景和标签条                                |
| `bg-chrome`               | 活动栏、侧边栏、浮动面板表面                      |
| `bg-chrome-active`        | 当前标签页和当前界面框架表面                      |
| `bg-raised`               | 卡片、标签、聊天输入框                            |
| `bg-popover`              | 菜单和选择器                                      |
| `bg-input`                | 按钮、输入框、选择框                              |
| `fg`                      | 主要文本                                          |
| `fg-muted`                | 柔和文本                                          |
| `fg-faint`                | 淡色文本                                          |
| `border`                  | 细线边框                                          |
| `border-strong`           | 更强边框                                          |
| `accent`                  | 强调色（森林/鼠尾草绿）                           |
| `accent-hover`            | 悬停的强调色                                      |
| `accent-active`           | 按下的强调色                                      |
| `on-accent`               | 强调背景上的文本                                  |
| `accent-alpha`            | 半透明强调色（标签、聊天气泡）                    |
| `overlay-hover`           | 悬停叠加层                                        |
| `overlay-pressed`         | 按下叠加层                                        |
| `success`                 | 成功状态颜色                                      |
| `warning`                 | 警告状态颜色                                      |
| `danger`                  | 危险状态颜色                                      |
| `info`                    | 信息状态颜色                                      |
| `ring`                    | 0.5px 高度环（box-shadow 值）                     |

相同的键命名可以覆盖其他具有内置默认值的 `--doru-*` 令牌：几何（`radius-sm` / `radius-md` / `radius-lg` = 4 / 6 / 8 px，`control-height` = 28 px，`panel-gutter` = 4 px，`panel-radius` = 8 px）、间距令牌、`focus`（默认为 `accent`），以及世系线色调 `line-paternal` 和 `line-maternal`。
