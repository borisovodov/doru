---
source-hash: ff90133e8c74
---

# Servidor MCP e agentes externos

Qualquer cliente MCP — Claude Desktop, OpenCode, Cursor, agentes de programação — pode ler e editar sua árvore. O Dóru inclui um pequeno servidor MCP headless como uma entrada Node comum; o cliente o executa com o executável instalado do Dóru em modo Node, sem precisar instalar Node.js, abrir janela ou iniciar Chromium.

## Iniciando o servidor

Aponte o cliente para o executável instalado, a entrada incluída `mcp.js` e o caminho absoluto do projeto, e defina `ELECTRON_RUN_AS_NODE=1` para que o executável rode como Node em vez de iniciar o aplicativo de desktop:

| Plataforma | Executável | Entrada MCP |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

O caminho do projeto já deve existir, a menos que você queira criar um novo projeto vazio ali. Use caminhos completos, porque `doru` não está necessariamente no seu `PATH`. No AppImage e no Flatpak, abra o Dóru uma vez após instalar ou atualizar: a inicialização da área de trabalho copia a entrada MCP autônoma atual para o diretório de dados do usuário da tabela.

O servidor é **headless e sem estado**: sem janela, ícone no dock, perfil de navegador ou sessões de chat. Ele abre o arquivo `.doru` diretamente, fala JSON-RPC via stdio e sai quando o cliente desconecta. Nunca conflita com um perfil GUI em execução. A saída padrão leva o protocolo; os logs vão para a saída de erro. Se um cliente não conseguir iniciar o servidor, execute o comando em um terminal:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Configuração do cliente

Para clientes com o formato clássico `mcpServers` (Claude Desktop, Cursor, …), use o executável e a entrada da tabela:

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

Para OpenCode, adicione o servidor em `mcp.servers` e passe a variável por `environment`:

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

No Linux e no Windows, use o executável e a entrada apropriados da tabela acima. No Linux Flatpak, execute `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`. Apenas o transporte stdio é suportado; o servidor não expõe recursos nem prompts.

## Ferramentas

O servidor expõe as mesmas ferramentas do chat integrado:

| Ferramenta         | O que faz                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `query_persons`       | Pesquisa pessoas por nome, sexo, fatos e datas, com paginação; retorna resumos compactos                       |
| `get_person`         | Lê uma pessoa com nomes, fatos e famílias                                                                   |
| `get_stats`       | Retorna as contagens de pessoas e famílias                                                                  |
| `add_person`       | Adiciona uma pessoa autônoma com nomes e sexo                                                               |
| `update_person`    | Altera o sexo, edita ou adiciona nomes, ou exclui nomes                                                     |
| `add_relative`| Cria ou vincula um filho, cônjuge, genitor ou irmão/irmã; escolha uma família quando houver várias            |
| `get_family`       | Lê uma família com parceiros, filhos, relações e fatos                                                      |
| `update_family`    | Remove parceiros ou filhos, ou altera o tipo de relação de um filho                                          |
| `add_fact`         | Adiciona um evento de vida ou atributo a uma pessoa ou família; aceita texto de data amigável              |
| `update_fact`      | Edita um fato existente; campos omitidos mantêm seus valores                                                |
| `delete_fact`      | Exclui um fato de sua pessoa ou família                                                                     |

Os nomes das ferramentas permanecem em inglês independentemente do idioma da
interface. Os argumentos das ferramentas são validados antes da execução; muitas
ferramentas exigem ids exatos de um resultado anterior de `query_persons`,
`get_person` ou `get_family`. A cobertura é limitada a pessoas, nomes, famílias,
fatos e lugares vinculados aos fatos: notas, fontes, citações, mídia, endereços, repositórios e tarefas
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

Um agente ACP configurado em **Configurações → Provedor de IA** usa o mesmo mecanismo: o Dóru inicia esta entrada Node MCP com `ELECTRON_RUN_AS_NODE=1` e a passa ao agente, que recebe todo o conjunto de ferramentas via MCP. Veja [Provedores de IA e modelos](ai-providers.md) para configurar o ACP.
