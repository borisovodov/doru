---
source-hash: 936ca61bd37b
---

# Chat de IA

O chat de IA integrado, **Chat com o agente**, permite que um assistente leia e
edite sua árvore por meio de ferramentas integradas. Ele funciona com qualquer
provedor de IA configurado; veja
[Provedores e modelos de IA](ai-providers.md).

## Abrindo o painel de chat

O painel **Chat com o agente** fica no lado direito da janela. Alterne-o com o
botão da barra de título, **Exibir → Alternar chat com o agente de IA**, ou
`⌘⌥B` (`Ctrl+Alt+B` no Linux e no Windows). Arraste o divisor esquerdo para
redimensioná-lo. O painel é de nível de janela: fica igual quando você troca de
aba. Ele fica aberto por padrão, e seu estado aberto não é lembrado entre
execuções.

Se nenhum provedor de IA ainda estiver configurado e Dóru AI estiver selecionado, o painel oferece **Baixar Dóru AI** para o modelo local e, abaixo, **Abrir configurações**. Durante o download, o progresso e o cancelamento aparecem no lugar; ao cancelar, as duas opções voltam. Com o modelo instalado, o chat é aberto. Se outro provedor estiver selecionado, mas ainda não configurado, o painel mostra apenas **Abrir configurações**.

## Sessões de chat

O cabeçalho do painel gerencia conversas salvas por projeto:

- O seletor **Sessão de chat** lista as sessões salvas; **Novo chat** cria uma e
  **Excluir chat** remove imediatamente a sessão ativa sem confirmação. Esses
  controles ficam desabilitados enquanto uma resposta está em andamento.
- Uma nova sessão se chama **Chat sem título**. Após a primeira mensagem, recebe
  o título da primeira mensagem do usuário, cortada em no máximo 60 caracteres.
  Não há ação de renomear.
- As sessões ficam armazenadas no diretório de dados do aplicativo, não dentro
  do arquivo `.doru`; veja [Arquivos de configuração](configuration.md). Uma
  importação GEDCOM ainda não salva usa uma chave de projeto temporária, então
  suas sessões continuam separadas depois que você a salva.

## Mensagens e respostas

- Digite na caixa de mensagem e pressione `Enter` para enviar; `Shift+Enter`
  insere uma quebra de linha.
- Enquanto uma resposta está sendo transmitida, o botão **Enviar** se torna
  **Parar** e aparece um indicador de pensamento. **Parar** cancela a execução,
  remove a troca em andamento e devolve seu texto à caixa de entrada para edição.
  Uma troca cancelada não é salva. As alterações de ferramentas que já foram
  executadas permanecem aplicadas: com Dóru AI, Ollama, LM Studio ou um provedor
  personalizado compatível com OpenAI, podem ser desfeitas na janela, enquanto as
  alterações de um agente ACP não podem ser desfeitas pela janela.
- As respostas renderizam Markdown (títulos, listas, tabelas, listas de tarefas,
  blocos de código). HTML bruto não é renderizado e imagens não são carregadas.
  Links abrem no navegador e apenas links `http:`/`https:` são permitidos.
- A atividade das ferramentas aparece sob a resposta como passos
  **Ferramenta: nome** com um resultado abreviado (cerca de 400 caracteres) ou
  uma mensagem de erro.
- Toda resposta com texto ou erro tem um botão **Copiar resposta** que copia seu
  Markdown bruto para a área de transferência.
- Uma resposta é executada por vez por janela. Os erros são mostrados na resposta
  como um alerta e salvos na transcrição da sessão.

## O que o agente pode alterar

O chat e os clientes MCP externos compartilham um único conjunto de ferramentas:

- `query_persons`, `get_person`, `get_stats` leem pessoas e famílias.
- `add_person` e `update_person` adicionam uma pessoa ou editam sexo e nomes.
- `add_relative` cria ou vincula um filho, cônjuge, genitor ou irmão/irmã.
- `get_family` e `update_family` leem uma família e removem parceiros ou filhos
  ou alteram os tipos de relação dos filhos.
- `add_fact`, `update_fact` e `delete_fact` adicionam, editam e excluem fatos e
  eventos em uma pessoa ou família.

As ferramentas cobrem apenas pessoas, nomes, famílias, fatos e os lugares vinculados aos fatos. Elas não podem
editar fontes, notas, citações, mídia, endereços, repositórios ou
tarefas. O agente não vê automaticamente sua aba aberta ou a pessoa em foco; ele
procura as coisas com suas ferramentas. Os argumentos das ferramentas são
verificados antes de executar, mas não há confirmações ou pedidos de permissão —
as edições acontecem imediatamente.

## Desfazer e histórico

As edições feitas pelo chat integrado com Dóru AI, Ollama, LM Studio ou um
provedor personalizado compatível com OpenAI entram no histórico da própria
janela e podem ser desfeitas com **Desfazer**. As edições feitas por um **agente
ACP** rodam em um processo auxiliar separado e não podem ser desfeitas pela
janela; veja [Servidor MCP e agentes externos](mcp.md). O histórico de desfazer
fica na memória e se perde quando o projeto é fechado ou o aplicativo é
reiniciado. A transcrição do chat é o único registro do que o agente fez — não
há um log de auditoria separado.

## Exemplos de prompts

- *“Encontre todos os nascidos antes de 1850.”*
- *“Adicione a Ivan Petrov um filho chamado Alexey, nascido por volta de 1923.”*
- *“Remova o nome extra Anya de Anna Kovaleva.”*
- *“Marque Pyotr Petrov como filho adotivo na família de Ivan Petrov.”*
