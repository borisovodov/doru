---
source-hash: 6de3c8772b39
---

# Servidor MCP e agentes externos

Qualquer cliente MCP — Claude Desktop, Cursor, agentes de programação — pode ler
e editar sua árvore. O mesmo binário Electron roda como um servidor MCP headless
sobre stdio.

## Iniciando o servidor

Execute o Dóru com `--mcp-server` seguido do caminho absoluto para o projeto:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

O caminho já deve existir, a menos que você queira criar um novo projeto vazio
naquele caminho. Use o caminho completo do binário instalado, porque `doru` não
está necessariamente no seu `PATH`:

| Plataforma          | Comando                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage)    | `~/Applications/Doru.AppImage --mcp-server /path/family.doru`          |
| Linux (Flatpak)     | `flatpak run org.doru.doru --mcp-server /path/family.doru`             |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

O servidor é **headless e sem estado**: sem janela, sem ícone no dock, sem
sessões de chat. Ele abre o arquivo `.doru` diretamente, fala JSON-RPC por stdio
e encerra quando o cliente se desconecta. Ele usa um perfil temporário de dados
do usuário que é removido na saída limpa (a menos que `DORU_USER_DATA` esteja
definido), então nunca entra em conflito com um perfil gráfico em execução. A
saída padrão transporta o protocolo; os logs vão para a saída de erro padrão. Se
um cliente não conseguir iniciar o servidor, execute o comando em um terminal para
ver o erro.

## Configuração do cliente

Aponte seu cliente MCP para o binário e o caminho do projeto:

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

No Linux e no Windows use o comando apropriado da tabela acima para `"command"`.
Apenas o transporte stdio é suportado; o servidor não expõe recursos nem prompts.

## Ferramentas

O servidor expõe as mesmas ferramentas do chat integrado:

| Ferramenta         | O que faz                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `tree_query`       | Pesquisa pessoas por nome, sexo, fatos e datas, com paginação; retorna resumos compactos                       |
| `tree_get`         | Lê uma pessoa com nomes, fatos e famílias                                                                   |
| `tree_stats`       | Retorna as contagens de pessoas e famílias                                                                  |
| `person_add`       | Adiciona uma pessoa autônoma com nomes e sexo                                                               |
| `person_update`    | Altera o sexo, edita ou adiciona nomes, ou exclui nomes                                                     |
| `tree_add_relative`| Cria ou vincula um filho, cônjuge, genitor ou irmão/irmã; escolha uma família quando houver várias            |
| `family_get`       | Lê uma família com parceiros, filhos, relações e fatos                                                      |
| `family_update`    | Remove parceiros ou filhos, ou altera o tipo de relação de um filho                                          |
| `fact_add`         | Adiciona um evento de vida ou atributo a uma pessoa ou família; aceita texto de data amigável              |
| `fact_update`      | Edita um fato existente; campos omitidos mantêm seus valores                                                |
| `fact_delete`      | Exclui um fato de sua pessoa ou família                                                                     |

Os nomes das ferramentas permanecem em inglês independentemente do idioma da
interface. Os argumentos das ferramentas são validados antes da execução; muitas
ferramentas exigem ids exatos de um resultado anterior de `tree_query`,
`tree_get` ou `family_get`. A cobertura é limitada a pessoas, nomes, famílias e
fatos: notas, fontes, citações, mídia, lugares, endereços, repositórios e tarefas
não são editáveis pelas ferramentas MCP.

## Concorrência, recarga ao vivo e desfazer

Qualquer número de clientes pode apontar para o mesmo arquivo ao mesmo tempo,
ao lado de uma janela do Dóru aberta. O SQLite serializa os escritores; uma
gravação espera brevemente (até 5 segundos) quando outro escritor está ocupado e
falha se o arquivo continuar ocupado por mais tempo. Uma janela do Dóru aberta
observa o arquivo do projeto e recarrega a árvore quando um cliente externo grava
nele.

Cada processo auxiliar tem seu próprio histórico de desfazer na memória, então
edições feitas por clientes MCP externos ou agentes ACP **não** são restauradas
pelo desfazer/refazer da janela do desktop; elas ficam visíveis na janela aberta
pela recarga ao vivo. A transcrição do chat não é atualizada por clientes
externos.

## Agentes ACP

Um agente ACP configurado em **Configurações → Provedor de IA** usa o mesmo
mecanismo: o Dóru inicia este auxiliar `--mcp-server` e o passa ao agente, para
que o agente obtenha o conjunto completo de ferramentas por MCP. Veja
[Provedores e modelos de IA](ai-providers.md) para a configuração de ACP.
