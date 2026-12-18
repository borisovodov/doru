---
source-hash: 6e3a6d3766eb
---

# Projetos, janelas e links

## O arquivo de projeto

Um projeto é um único arquivo `.doru`: um banco de dados SQLite. Fotos e
digitalizações são arquivos comuns em uma pasta `media/` ao lado dele, criada sob
demanda. O nome do arquivo é o nome do projeto; mover ou renomear o arquivo move
ou renomeia o projeto. Há uma árvore por arquivo de projeto.

**Criar novo projeto…** pede um local e um nome (padrão `Árvore genealógica.doru`) e cria um novo projeto vazio ali. Arquivos existentes nunca são substituídos: se o nome escolhido já estiver em uso, o Dóru pede outro nome e deixa o arquivo existente intacto. **Abrir projeto…** abre um arquivo `.doru` existente. Abrir um projeto que já está aberto em uma janela foca essa janela em vez de abrir uma segunda cópia. Criar e salvar um projeto requer um sistema de arquivos com suporte a links físicos, como uma unidade local NTFS, APFS ou ext4; caso contrário, o Dóru pede para escolher outra pasta.

A página inicial lista até dez projetos recentes, do mais novo para o mais antigo.
Remova uma entrada com seu botão **Remover dos recentes**.

## Salvamento

Não há botão Salvar para um projeto já salvo, porque toda alteração é salva
enquanto você trabalha:

- Adicionar, editar e excluir registros e anexos é aplicado imediatamente.
- Editores existentes salvam quando um campo perde o foco. Sair da aba ou fechar
  a janela primeiro libera as alterações pendentes; se um salvamento falhar, a aba
  ou a janela permanece aberta e você pode tentar novamente.
- Novas pessoas, fontes, lugares, repositórios e tarefas não são gravados até
  você pressionar **Criar**. Um novo registro sem um valor obrigatório é mostrado
  com um erro e é descartado se você fechá-lo sem corrigi-lo.
- Muitas ações podem ser desfeitas com **Desfazer**; veja
  [Atalhos de teclado](shortcuts.md).

**Salvar** (`⌘S`, `Ctrl+S` ou o botão na barra de título) só é usado para um projeto iniciado pela abertura de um arquivo GEDCOM. Esse projeto fica em um local temporário com uma marca `•` no título até você salvá-lo: o diálogo de salvar pede um novo local `.doru`, move o projeto e sua mídia para lá, e a partir daí o projeto salva automaticamente como qualquer outro. Arquivos existentes não são substituídos; escolha outro nome se o local já estiver ocupado.

## Janelas

Cada projeto abre em sua própria janela. **Nova janela** (`⌘⇧N`, `Ctrl+Shift+N`)
abre outra página inicial sem fechar o projeto atual. Fechar a última janela de
projeto no macOS deixa o aplicativo em execução; abrir o Dóru novamente mostra a
página inicial.

As janelas de projetos abertas são restauradas na próxima inicialização. A lista
abre apenas as janelas dos projetos — o layout das abas não é restaurado. No
macOS, o Dóru recria o acesso aos arquivos de projetos recentes por meio de
marcadores com escopo de segurança, então projetos recentes reabrem de forma
confiável até em builds em sandbox.

## Arquivos e links

- **Associações de arquivos.** Abrir um arquivo `.doru` pelo gerenciador de
  arquivos inicia o Dóru (ou foca a janela em execução) e abre o projeto.
  Arquivos `.ged` e `.gdz` abrem da mesma forma e iniciam uma importação (veja
  abaixo). No Windows instalado com o Scoop, as associações de arquivos são
  opcionais: importe uma vez o arquivo `install-associations.reg` da pasta do
  aplicativo no Scoop para registrá-las.
- **Links `doru://`.** O aplicativo registra o esquema de URL `doru://`, então um
  link `doru://open?path=…` abre o projeto — ou importa um arquivo `.ged`/`.gdz` —
  mesmo quando o aplicativo ainda não está em execução.

Para links `doru://`:

- O caminho deve ser um **caminho absoluto** e **codificado na URL** (`%20` para
  espaços, e assim por diante), por exemplo
  `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Se o aplicativo não estiver em execução, o link o inicia e abre o projeto
  imediatamente. Se o aplicativo já estiver em execução, o projeto abre na
  instância em execução — uma segunda instância nunca é iniciada, e uma janela de
  projeto já aberta recebe o foco.
- Os links só funcionam para os tipos de arquivo que o aplicativo abre
  diretamente: projetos `.doru` e arquivos GEDCOM `.ged`/`.gdz`.

No macOS, `open "doru://open?path=…"` envia o link pelo terminal ou por outros
aplicativos; no Linux, o `xdg-open` faz o mesmo.

## Abrindo arquivos GEDCOM

O Dóru importa arquivos GEDCOM 5.x e 7.0 (`.ged`) e arquivos GEDZIP (`.gdz`)
quando você os abre pelo gerenciador de arquivos, os passa na linha de comando ou
os abre por um link `doru://`. A importação cria um novo projeto ainda não salvo
com o nome do arquivo importado; sua janela mostra a marca `•` e o botão
**Salvar**. Salve-o como `.doru` conforme descrito acima.

A importação é um mapeamento para o modelo do próprio Dóru, não uma cópia bit a
bit: campos e dados de fornecedores que o Dóru não modela são ignorados. Mídia em
um arquivo GEDZIP, arquivos locais ao lado do arquivo `.ged` (na mesma pasta) e
URLs `http(s)` simples são copiados ou baixados para a pasta `media/` do projeto
quando são imagens JPEG ou AVIF. Arquivos não suportados são registrados e
ignorados; um download remoto com falha permanece como referência de mídia
externa com uma imagem de espaço reservado.
