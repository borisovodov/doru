---
source-hash: b0a5b0c0cfbd
---

# Solução de problemas

## Projetos e arquivos

- **Um projeto `.doru` de uma versão anterior se recusa a abrir** — antes da 1.0
  o esquema do projeto muda sem migrações, então arquivos escritos por outra
  versão não são compreendidos. Abra o projeto na versão que o criou ou restaure
  um backup feito com a versão atual. O motivo é mostrado no diálogo de erro e
  gravado no log.
- **Um projeto não abre depois de um travamento** — mova o arquivo `.doru`
  danificado e qualquer journal restante (`*.doru-journal`) para outro lugar e
  restaure um backup. Abrir o projeto uma vez no Dóru permite que o SQLite reverta
  um journal restante inofensivo. Veja
  [Dados, privacidade e backups](data-backups.md).
- **O projeto recente sumiu** — uma entrada recente cujo arquivo não pode mais ser
  lido é removida silenciosamente; quando a abertura pelo seletor de arquivos
  falha, o diálogo de erro é mostrado. Verifique se o arquivo ainda existe e é
  legível.
- **Um arquivo GEDCOM não abre** — abra-o pelo gerenciador de arquivos ou com um
  link `doru://open?path=…`. Apenas arquivos `.doru`, `.ged` e `.gdz` são abertos
  diretamente; outras extensões são ignoradas.

## Provedores de IA e chat

- **“O provedor de IA não está configurado. Abra as configurações para
  configurá-lo.”** — abra Configurações (ícone de engrenagem na barra de
  atividades) e escolha um provedor. Para Dóru AI pressione **Baixar**; para Ollama
  ou LM Studio inicie o servidor local, busque modelos e escolha um modelo; para
  um endpoint personalizado insira a URL base (e a chave se necessário); para ACP
  insira o comando do agente.
- **O Dóru AI não pode ser baixado** — verifique a conexão e o espaço livre em
  disco (o modelo tem cerca de 6 GB). O download continua de onde parou. Em um
  computador com menos de 16 GB de RAM o botão Baixar fica desabilitado. Se o
  arquivo concluído falhar na verificação de integridade, tente o download
  novamente; use **Remover modelo** para excluir uma cópia quebrada.
- **“O Dóru AI ainda não foi baixado”** — baixe o modelo em Configurações ou
  escolha outro provedor.
- **A conexão com Ollama ou LM Studio falha** — selecione a predefinição e
  verifique se o servidor local está em execução no endereço padrão
  (`http://localhost:11434/v1` para Ollama, `http://localhost:1234/v1` para
  LM Studio). Pressione **Buscar modelos do provedor**; nenhuma chave de API é
  necessária.
- **O provedor rejeita a chave de API, o modelo ou o endereço** — verifique a
  chave, o nome do modelo e a URL base em Configurações; use **Testar conexão**
  para verificar a configuração.
- **Um agente ACP não inicia ou não responde** — verifique **Comando do agente**
  e **Argumentos** em Configurações. O comando deve ser executável e o handshake
  deve terminar em até um minuto. Os erros são mostrados no chat e gravados no log.
- **O agente alterou algo que eu não queria** — desfaça com `⌘Z` / `Ctrl+Z` para
  provedores do chat integrado. Edições de agentes ACP e clientes MCP externos não
  podem ser desfeitas pela janela; veja
  [Servidor MCP e agentes externos](mcp.md).

## Configurações e temas

- **`settings.json` foi redefinido** — um erro de sintaxe ou uma chave
  desconhecida faz o Dóru substituir o arquivo pelo modelo vazio e registrar um
  aviso no log. Recrie suas configurações; use o esquema em
  `https://doru.family/settings.json` para validação. Veja
  [Arquivos de configuração](configuration.md).
- **Meu tema sumiu ou não é aplicado** — verifique se o arquivo é JSON simples
  (sem comentários), corresponde ao esquema de tema e tem extensão `.json`.
  Arquivos de tema inválidos são ignorados e registrados; verifique o log com
  **Abrir arquivo de log** em Configurações. Veja [Temas](themes.md).

## Mídia

- **Adicionar uma foto não faz nada** — o Dóru aceita apenas imagens JPEG e AVIF
  do seu computador, até 100 MB e 100 megapixels; arquivos AVIF animados são
  rejeitados. Arquivos não suportados são registrados e ignorados.
- **Adicionar mídia de um link falha** — use um link `http(s)` direto para uma
  imagem JPEG ou AVIF. Downloads com falha e conteúdo não suportado são rejeitados
  com um erro.
- **Falta uma foto na pasta do projeto** — os arquivos de mídia ficam em `media/`
  ao lado do arquivo `.doru`. Restaure-os de um backup; um registro de mídia cujo
  arquivo sumiu mostra um espaço reservado.
- **Desfazer não restaurou um arquivo de foto excluído** — desfazer restaura o
  registro no banco de dados, mas uma cópia local excluída do arquivo não é
  restaurada. Restaure-a de um backup.

## Logs e relato de problemas

Abra o log em **Configurações → Diagnóstico → Abrir arquivo de log**. O log fica em `doru.log` no diretório de dados do aplicativo, é rotacionado para `doru.old.log` em 5 MB e usa a verbosidade `warn` por padrão; defina `DORU_LOG_LEVEL=trace|debug|info|warn|error` para obter mais detalhes.

Quando uma ferramenta externa falha (por exemplo, um agente ACP que não inicia ou não responde), o log inclui um trecho limitado de sua saída de diagnóstico mesmo no nível padrão; `DORU_LOG_LEVEL=debug` registra o fluxo completo de stderr. Os diagnósticos do servidor MCP vão para a saída de erro padrão nos clientes externos, e o auxiliar iniciado pelo chat também acrescenta avisos e erros a `doru.log`. Os logs podem conter caminhos de arquivos e saída de ferramentas, então revise-os antes de compartilhar.

Se o problema persistir, relate-o com os passos para reproduzir, a versão do
aplicativo de **Configurações → Sobre** e as linhas de log relevantes em
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues).
