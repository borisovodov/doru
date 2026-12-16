---
source-hash: de86eb2425cb
---

# Dados, privacidade e backups

## O que fica na sua máquina

Seus dados são um arquivo comum — e continuam seus. O Dóru não tem contas, nem
backend na nuvem, nem telemetria, nem análises e nem verificações de
atualizações. Nada é enviado a lugar nenhum a menos que *você* configure um
provedor de IA remoto ou abra conteúdo da rede:

- **Provedor de IA.** As mensagens e os registros da árvore que o assistente
  recupera por meio de suas ferramentas são enviados ao provedor que você
  configurar. Provedores locais (Dóru AI, Ollama, LM Studio) rodam no seu
  computador; o Dóru AI baixa seu modelo uma vez do Hugging Face quando você
  pressiona **Baixar** e funciona totalmente offline depois disso.
- **Mídia remota.** Adicionar mídia **Do link**, ou abrir um arquivo GEDCOM com
  URLs de mídia `http(s)`, baixa essas imagens da rede. Downloads com falha
  ficam como referências externas com uma imagem de espaço reservado.
- **Agentes ACP.** Um agente ACP é um programa externo que você configura; sua
  própria atividade de rede está fora do controle do Dóru.
- **Arquivos de projeto.** O arquivo `.doru` é um banco de dados SQLite comum e
  não é criptografado. As chaves de API são armazenadas em `secrets.json` no
  diretório de dados do aplicativo com modo `0600`, como JSON simples em vez de
  em um chaveiro criptografado. Proteja o projeto e o diretório de dados de
  acordo.

## Onde os dados ficam

Um projeto é formado pelo arquivo `.doru` e uma pasta `media/` opcional ao lado
dele. O diretório de dados do aplicativo contém os arquivos globais (a tabela de
caminhos está em [Arquivos de configuração](configuration.md)):

- `settings.json` — substituições explícitas de configurações.
- `secrets.json` — chaves de API para provedores de IA (modo `0600`).
- `themes/` — seus arquivos de tema.
- `models/` — o modelo Dóru AI baixado.
- `sessions/` — sessões de chat, uma pasta com nome em hash por projeto
  contendo `index.json` e uma transcrição `.jsonl` por sessão.
- `recent.json` — projetos recentes (e marcadores com escopo de segurança no
  macOS).
- `session.json` — as janelas de projetos abertas restauradas ao iniciar.
- `doru.log` e `doru.old.log` — logs.

Um projeto GEDCOM importado fica em uma pasta temporária até você salvá-lo pela
primeira vez; antes desse salvamento ele não pode receber backup como arquivo
`.doru`. Um projeto renomeado ou movido ganha um novo caminho, então suas
sessões de chat antigas não estão mais associadas a ele e devem receber backup
separadamente se você precisar delas.

## Backup e restauração

Para fazer backup de um projeto, pare todo processo que possa escrever nele —
feche-o no Dóru e pare quaisquer clientes MCP ou agentes ACP usando-o — e então
copie o arquivo `.doru` e a pasta `media/` ao lado dele. É só isso. Restaurar é
copiar de volta o arquivo `.doru` e a pasta `media/` com o projeto fechado e sem
outros processos gravando.

Como o projeto é um banco de dados SQLite com um journal de rollback, um
travamento pode deixar um journal ao lado dele. Abra o projeto uma vez no Dóru
para que o SQLite possa recuperar qualquer journal restante e depois feche-o antes
de copiar ou restaurar. Se o projeto não puder ser aberto, mova o arquivo `.doru`
danificado e qualquer journal restante para outro lugar antes de restaurar um
backup.

Antes da versão 1.0, o esquema do projeto muda sem migrações: um arquivo `.doru`
escrito por outra versão é recusado em vez de atualizado. Mantenha os backups
vinculados à versão que os criou; o mesmo vale para a importação GEDCOM, que
mapeia dados no modelo atual e pode descartar campos que o modelo não representa.

## Sincronização entre máquinas

O Dóru não tem um mecanismo de sincronização integrado — projetos são arquivos
comuns, e mantê-los sincronizados é sua tarefa: iCloud Drive, Dropbox, rclone,
rsync, um pendrive, o que você preferir.

Uma ressalva: o arquivo `.doru` é um banco de dados SQLite, e sincronizar ao vivo
um projeto **aberto** com uma ferramenta de sincronização de arquivos pode copiar
o arquivo em um estado de gravação incompleta e corrompê-lo. A prática segura é:
feche o projeto (ou o aplicativo) e pare qualquer outro processo que escreva
antes de sincronizar. Um projeto fechado corretamente e sem outros processos
gravando pode ser copiado com segurança. Depois de um travamento, abra o projeto
uma vez no Dóru para que o SQLite possa reverter qualquer journal restante e
feche-o antes de copiar. Se o projeto não puder ser aberto, mova o arquivo `.doru`
danificado e qualquer journal restante para outro lugar antes de restaurar um
backup.

O arquivo `.doru` é binário e muda a cada gravação, então um histórico de
controle de versão conterá diffs binários em vez de legíveis; faça commit dele
com o projeto fechado e lembre-se de que mudanças de esquema entre versões podem
tornar um arquivo mais antigo ilegível.
