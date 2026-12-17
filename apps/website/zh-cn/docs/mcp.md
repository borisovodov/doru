---
source-hash: 6de3c8772b39
---

# MCP 服务器与外部智能体

任何 MCP 客户端——Claude Desktop、Cursor、编程智能体——都可以读取和编辑您的家谱。同一个 Electron 二进制文件可以通过 stdio 作为无界面 MCP 服务器运行。

## 启动服务器

使用 `--mcp-server` 后跟项目的绝对路径来运行 Dóru：

```sh
doru --mcp-server /absolute/path/to/family.doru
```

除非您想在该路径创建新的空项目，否则路径必须已经存在。请使用已安装二进制文件的完整路径，因为 `doru` 不一定在您的 `PATH` 中：

| 平台                | 命令                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux（AppImage）   | `~/Applications/Doru.AppImage --mcp-server /path/family.doru`          |
| Linux（Flatpak）    | `flatpak run org.doru.doru --mcp-server /path/family.doru`             |
| Windows（Scoop）    | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

服务器是**无界面且无状态的**：没有窗口、没有程序坞图标、没有聊天会话。它直接打开 `.doru` 文件，通过 stdio 使用 JSON-RPC，并在客户端断开连接时退出。它使用临时用户数据配置文件，正常退出时会被移除（除非设置了 `DORU_USER_DATA`），因此不会与正在运行的图形界面配置文件冲突。标准输出承载协议；日志发送到标准错误。如果客户端无法启动服务器，请在终端中运行该命令以查看错误。

## 客户端配置

将您的 MCP 客户端指向二进制文件和项目路径：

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

在 Linux 和 Windows 上，请使用上表中适合的完整命令作为 `"command"`。仅支持 stdio 传输；服务器不提供任何资源或提示。

## 工具

服务器公开与应用程序内聊天相同的工具：

| 工具               | 功能                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `tree_query`       | 按姓名、性别、事实和日期搜索人物，支持分页；返回精简摘要                      |
| `tree_get`         | 读取一个人物及其姓名、事实和家庭                                                            |
| `tree_stats`       | 返回人物和家庭数量                                                                    |
| `person_add`       | 添加一个带有姓名和性别的独立人物                                                                 |
| `person_update`    | 更改性别、编辑或添加姓名，或删除姓名                                                             |
| `tree_add_relative`| 创建或关联子女、配偶、父母或兄弟姐妹；有多种选择时选择一个家庭                 |
| `family_get`       | 读取一个家庭及其伴侣、子女、关系和事实                                              |
| `family_update`    | 移除伴侣或子女，或更改子女的关系类型                                         |
| `fact_add`         | 在人物或家庭上添加生活事件或属性；接受友好的日期文本                            |
| `fact_update`      | 编辑现有事实；省略的字段保留其值                                                    |
| `fact_delete`      | 从人物或家庭中删除事实                                                                    |

工具名称无论界面语言如何都保持英文。工具参数在执行前会经过验证；许多工具需要来自之前 `tree_query`、`tree_get` 或 `family_get` 结果的精确 id。覆盖范围仅限于人物、姓名、家庭和事实：笔记、来源、引用、媒体、地点、地址、存储库和任务无法通过 MCP 工具编辑。

## 并发、实时重载与撤消

任意数量的客户端可以同时指向同一个文件，与一个打开的 Dóru 窗口并存。SQLite 会串行化写入者；另一个写入者正忙时，写入会短暂等待（最多 5 秒），如果文件忙碌时间更长则失败。打开的 Dóru 窗口会监视项目文件，并在外部客户端写入时重新加载家谱。

每个辅助进程都有自己的内存撤消历史，因此通过外部 MCP 客户端或 ACP 智能体所做的编辑**不会**由桌面窗口的撤消/重做恢复；它们通过实时重载在打开的窗口中可见。外部客户端不会更新聊天记录。

## ACP 智能体

在 **设置 → AI 提供商** 中配置的 ACP 智能体使用相同的机制：Dóru 启动这个 `--mcp-server` 辅助程序并将其传递给智能体，因此智能体通过 MCP 获得完整的工具集。ACP 配置见 [AI 提供商与模型](ai-providers.md)。
