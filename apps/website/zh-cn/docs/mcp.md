---
source-hash: ff90133e8c74
---

# MCP 服务器与外部智能体

任何 MCP 客户端——Claude Desktop、OpenCode、Cursor、编程智能体——都可以读取和编辑您的家谱。Dóru 以普通 Node 入口的形式提供一个小型无界面 MCP 服务器；客户端使用已安装的 Dóru 可执行文件以 Node 模式启动它，因此不需要单独安装 Node.js，也不会打开窗口或启动 Chromium 进程。

## 启动服务器

让客户端指向已安装的可执行文件、随附的 `mcp.js` 入口和项目的绝对路径，并设置 `ELECTRON_RUN_AS_NODE=1`，使可执行文件作为 Node 运行而不是启动桌面应用：

| 平台 | 可执行文件 | MCP 入口 |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

项目路径必须已经存在，除非您想在该路径创建新的空项目。请使用完整路径，因为 `doru` 不一定在 `PATH` 中。在 AppImage 和 Flatpak 上，安装或更新后请先打开一次 Dóru：桌面启动会将最新的独立 MCP 入口复制到表中所示的用户数据目录。

服务器**无界面且无状态**：没有窗口、Dock 图标、浏览器配置文件或聊天会话。它直接打开 `.doru` 文件，通过 stdio 使用 JSON-RPC，并在客户端断开时退出。它不会与正在运行的 GUI 配置文件冲突。标准输出承载协议，日志发送到标准错误。如果客户端无法启动服务器，请在终端中运行命令查看错误：

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## 客户端配置

对于使用经典 `mcpServers` 格式的客户端（Claude Desktop、Cursor 等），使用表中的可执行文件和入口：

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

对于 OpenCode，请在 `mcp.servers` 下添加服务器，并通过 `environment` 传递变量：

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

在 Linux 和 Windows 上，请使用上表中对应的可执行文件和入口。在 Linux Flatpak 上运行 `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`。仅支持 stdio 传输；服务器不提供资源或提示。

## 工具

服务器公开与应用程序内聊天相同的工具：

| 工具               | 功能                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `query_persons`       | 按姓名、性别、事实和日期搜索人物，支持分页；返回精简摘要                      |
| `get_person`         | 读取一个人物及其姓名、事实和家庭                                                            |
| `get_stats`       | 返回人物和家庭数量                                                                    |
| `add_person`       | 添加一个带有姓名和性别的独立人物                                                                 |
| `update_person`    | 更改性别、编辑或添加姓名，或删除姓名                                                             |
| `add_relative`| 创建或关联子女、配偶、父母或兄弟姐妹；有多种选择时选择一个家庭                 |
| `get_family`       | 读取一个家庭及其伴侣、子女、关系和事实                                              |
| `update_family`    | 移除伴侣或子女，或更改子女的关系类型                                         |
| `add_fact`         | 在人物或家庭上添加生活事件或属性；接受友好的日期文本                            |
| `update_fact`      | 编辑现有事实；省略的字段保留其值                                                    |
| `delete_fact`      | 从人物或家庭中删除事实                                                                    |

工具名称无论界面语言如何都保持英文。工具参数在执行前会经过验证；许多工具需要来自之前 `query_persons`、`get_person` 或 `get_family` 结果的精确 id。覆盖范围仅限于人物、姓名、家庭、事实以及附加到事实的地点：笔记、来源、引用、媒体、地址、存储库和任务无法通过 MCP 工具编辑。

## 并发、实时重载与撤消

任意数量的客户端可以同时指向同一个文件，与一个打开的 Dóru 窗口并存。SQLite 会串行化写入者；另一个写入者正忙时，写入会短暂等待（最多 5 秒），如果文件忙碌时间更长则失败。打开的 Dóru 窗口会监视项目文件，并在外部客户端写入时重新加载家谱。

每个辅助进程都有自己的内存撤消历史，因此通过外部 MCP 客户端或 ACP 智能体所做的编辑**不会**由桌面窗口的撤消/重做恢复；它们通过实时重载在打开的窗口中可见。外部客户端不会更新聊天记录。

## ACP 智能体

在**设置 → AI 提供商**中配置的 ACP 智能体使用相同机制：Dóru 以 `ELECTRON_RUN_AS_NODE=1` 启动此 Node MCP 入口并将其传递给智能体，因此智能体可通过 MCP 获得完整工具集。ACP 配置请参阅 [AI 提供商与模型](ai-providers.md)。
