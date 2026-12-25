---
source-hash: 58829220a2c5
---

# Arquivos de configuração

## Diretório de dados

O Dóru armazena seus arquivos globais no diretório de dados do aplicativo:

| Plataforma             | Caminho                                                       |
| ---------------------- | ------------------------------------------------------------- |
| macOS                  | `~/Library/Application Support/Doru`                          |
| Linux                  | `~/.config/Doru`                                              |
| Windows                | `%APPDATA%\Doru`                                              |
| Linux (Flatpak)        | `~/.var/app/org.doru.doru/config/Doru`                        |

Defina `DORU_USER_DATA` para usar um diretório de dados diferente. É útil para perfis isolados e testes.

O diretório contém `settings.json`, `secrets.json`, `themes/`, `models/`,
`sessions/`, `recent.json`, `session.json` e os logs. Veja
[Dados, privacidade e backups](data-backups.md) para saber o que cada um contém
e o que copiar.

## settings.json

`settings.json` é criado na primeira execução apenas com uma referência
`$schema`. Os padrões ficam no aplicativo; o arquivo registra apenas substituições
explícitas, então novos padrões chegam com atualizações do aplicativo. As
alterações feitas em Configurações são gravadas aqui, e as edições feitas à mão
são detectadas ao vivo enquanto o aplicativo está em execução.

O arquivo é JSONC — comentários e vírgulas finais são permitidos — e o esquema
publicado em `https://doru.family/settings.json` fornece preenchimento
automático em editores que suportam JSON Schema. O arquivo é validado
estritamente: se não for analisado ou contiver uma chave desconhecida, é
substituído pelo modelo vazio e um aviso é gravado no log.

| Campo                          | Tipo     | Significado                                                                                      |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------ |
| `$schema`                      | string   | Referência ao esquema publicado.                                                                 |
| `theme`                        | string   | Id do tema (o nome do arquivo sem `.json`). Padrão `doru`.                                       |
| `ai.provider`                  | string   | Id do provedor ativo: `doru`, `ollama`, `lmstudio`, `custom` ou `acp`. Padrão `doru`; ids desconhecidos recorrem a `doru`. |
| `ai.providers.<id>.baseUrl`    | string   | URL base da API para esse provedor. Omita para usar o padrão da predefinição; ignorada para `acp`. |
| `ai.providers.<id>.model`      | string   | Nome do modelo para esse provedor. Omita para usar o padrão da predefinição; ignorado para `acp`. |
| `ai.providers.<id>.reasoning`  | string   | Nível de raciocínio: `none`, `minimal`, `low`, `medium`, `high`, `xhigh` ou `max`. Omita para o padrão do provedor; ignorado para `acp`. |
| `ai.providers.<id>.command`    | string   | Somente para `acp`: o binário do agente a iniciar.                                               |
| `ai.providers.<id>.args`       | string[] | Somente para `acp`: argumentos para o comando do agente.                                         |

Cada provedor mantém sua própria entrada em `ai.providers`; apenas a entrada do
provedor ativo é usada, e as outras são restauradas quando você troca de volta.
Não escreva strings vazias para `baseUrl` ou `model` — omita a chave para recorrer
ao padrão da predefinição; um valor vazio explícito é mantido e deixa o provedor
não configurado.

Exemplo:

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

As chaves de API são armazenadas separadamente em `secrets.json` no diretório de
dados com modo `0600`:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

O arquivo é JSON simples e não é criptografado nem armazenado no chaveiro do
sistema. As chaves são indexadas pelo id do provedor, nunca são gravadas em
`settings.json` e nunca são mostradas novamente pelo aplicativo depois de salvas.
Limpar a última chave exclui o arquivo.

## Logs e ambiente

O aplicativo acrescenta diagnósticos a `doru.log` no diretório de dados. O
arquivo é rotacionado em 5 MB; o arquivo anterior é mantido como `doru.old.log`.
A verbosidade padrão é `warn` (builds de desenvolvimento registram em `debug`);
defina `DORU_LOG_LEVEL=trace|debug|info|warn|error` para substituí-la. Avisos de
validação de esquema para configurações e temas são registrados aqui. **Abrir
arquivo de log** em Configurações cria o arquivo sob demanda se nada tiver sido
registrado ainda.

No nível padrão, erros de ferramentas externas (como um agente ACP que não inicia ou não responde) incluem no log trechos limitados da saída de diagnóstico. `DORU_LOG_LEVEL=debug` registra ainda o fluxo completo de stderr dos agentes ACP linha por linha. O servidor MCP roda como um processo Node separado: os clientes que o iniciam leem seus diagnósticos da saída de erro padrão, enquanto o auxiliar iniciado pelo chat por meio de um agente ACP também acrescenta seus avisos e erros a `doru.log` (via `DORU_LOG_FILE`). O log pode conter caminhos de arquivos e saída de ferramentas; revise-o antes de compartilhar.
