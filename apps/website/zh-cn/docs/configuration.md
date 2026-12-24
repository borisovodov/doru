---
source-hash: 58829220a2c5
---

# 配置文件

## 数据目录

Dóru 将其全局文件存储在应用的数据目录中：

| 平台                   | 路径                                                          |
| ---------------------- | ------------------------------------------------------------- |
| macOS                  | `~/Library/Application Support/Doru`                          |
| Linux                  | `~/.config/Doru`                                              |
| Windows                | `%APPDATA%\Doru`                                              |
| Linux（Flatpak）       | `~/.var/app/org.doru.doru/config/Doru`                        |

设置 `DORU_USER_DATA` 可使用不同的数据目录。它适用于隔离的配置文件和测试。

该目录包含 `settings.json`、`secrets.json`、`themes/`、`models/`、`sessions/`、`recent.json`、`session.json` 以及日志。关于每个文件包含什么以及需要复制什么，见 [数据、隐私与备份](data-backups.md)。

## settings.json

`settings.json` 在首次启动时创建，仅包含一个 `$schema` 引用。默认值位于应用中；文件只记录显式覆盖项，因此新的默认值会随应用更新生效。在设置中所做的更改会写入此处，手动编辑的更改会在应用运行时实时生效。

该文件是 JSONC——允许注释和尾随逗号——并且发布在 `https://doru.family/settings.json` 的架构可在支持 JSON Schema 的编辑器中提供自动补全。文件会被严格验证：如果无法解析或包含未知键，它会被替换为空模板，并在日志中写入警告。

| 字段                           | 类型     | 含义                                                                                          |
| ------------------------------ | -------- | --------------------------------------------------------------------------------------------- |
| `$schema`                      | string   | 指向已发布架构的引用。                                                                         |
| `theme`                        | string   | 主题 ID（不含 `.json` 的文件名）。默认为 `doru`。                                               |
| `ai.provider`                  | string   | 当前提供商 ID：`doru`、`ollama`、`lmstudio`、`custom` 或 `acp`。默认为 `doru`；未知 ID 回退到 `doru`。 |
| `ai.providers.<id>.baseUrl`    | string   | 该提供商的 API 基础 URL。省略则使用预设默认值；对 `acp` 无效。                                    |
| `ai.providers.<id>.model`      | string   | 该提供商的模型名称。省略则使用预设默认值；对 `acp` 无效。                                         |
| `ai.providers.<id>.reasoning`  | string   | 推理级别：`none`、`minimal`、`low`、`medium`、`high`、`xhigh` 或 `max`。省略则使用提供商默认值；对 `acp` 无效。 |
| `ai.providers.<id>.command`    | string   | 仅用于 `acp`：要启动的智能体二进制文件。                                                        |
| `ai.providers.<id>.args`       | string[] | 仅用于 `acp`：智能体命令的参数。                                                                |

每个提供商在 `ai.providers` 下保留自己的条目；只有当前提供商的条目会被使用，其他条目在您切换回来时会恢复。不要为 `baseUrl` 或 `model` 写入空字符串——省略该键以回退到预设默认值；显式空值会被保留，并使提供商保持未配置状态。

示例：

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

API 密钥单独存储在数据目录的 `secrets.json` 中，权限为 `0600`：

```json
{ "apiKeys": { "custom": "sk-…" } }
```

该文件是纯 JSON，未加密，也不存储在操作系统钥匙串中。密钥以提供商 ID 为键，永远不会写入 `settings.json`，并且保存后应用不会再显示它们。清除最后一个密钥会删除该文件。

## 日志与环境

应用将诊断信息追加到数据目录中的 `doru.log`。文件在 5 MB 时轮换；旧文件保留为 `doru.old.log`。默认详细程度为 `warn`（开发版本以 `debug` 记录）；设置 `DORU_LOG_LEVEL=trace|debug|info|warn|error` 可覆盖。设置和主题的架构验证警告会记录在这里。设置中的 **打开日志文件** 会在尚未记录任何内容时按需创建文件。

在默认详细程度下，外部工具（例如无法启动或应答的 ACP 代理）出错时，日志中会包含其诊断输出的有限尾部。设置 `DORU_LOG_LEVEL=debug` 还会逐行记录 ACP 代理的完整 stderr 流。MCP 服务器作为单独的 Node 进程运行：启动它的客户端从标准错误读取诊断信息，而从聊天通过 ACP 代理启动的辅助程序还会通过 `DORU_LOG_FILE` 将其警告和错误追加到 `doru.log`。日志可能包含文件路径和工具输出，分享前请检查。
