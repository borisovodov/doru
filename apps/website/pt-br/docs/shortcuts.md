---
source-hash: 2940599328bc
---

# Atalhos de teclado

O Dóru segue as convenções usuais de editores: no macOS, os atalhos usam ⌘; no
Linux e no Windows, Ctrl; Shift e Alt/Option (⌥) são iguais em todos os lugares.
As combinações de atalhos (com ⌘/Ctrl/Alt) funcionam de qualquer lugar, inclusive
nos campos de texto e na entrada do chat; a digitação simples nunca dispara um
atalho.

## Projetos

| Ação                      | macOS   | Linux / Windows   |
| ------------------------- | ------- | ----------------- |
| Novo projeto…             | `⌘N`    | `Ctrl+N`          |
| Nova janela               | `⌘⇧N`   | `Ctrl+Shift+N`    |
| Abrir projeto…            | `⌘O`    | `Ctrl+O`          |
| Salvar (importações não salvas) | `⌘S`    | `Ctrl+S`          |
| Abrir configurações       | `⌘,`    | `Ctrl+,`          |

## Navegação

| Ação                   | macOS   | Linux / Windows |
| ---------------------- | ------- | --------------- |
| Voltar                 | `⌘[`    | `Alt+←`         |
| Avançar                | `⌘]`    | `Alt+→`         |
| Alternar chat com o agente | `⌘⌥B`  | `Ctrl+Alt+B`    |

Voltar e Avançar percorrem o histórico de navegação da janela: a aba ativa mais,
na aba da árvore, a pessoa em foco.

## Abas

| Ação                | macOS      | Linux / Windows         |
| ------------------- | ---------- | ----------------------- |
| Fechar aba          | `⌘W`       | `Ctrl+W`                |
| Próxima aba         | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Aba anterior        | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Mudar para a aba 1–9 | `⌘1`…`⌘9`  | `Ctrl+1`…`Ctrl+9`       |

Os atalhos de próxima e anterior funcionam em todas as plataformas: tanto o par
`Ctrl+Tab` quanto o par `⌘⇧]` / `⌘⇧[` são aceitos. A troca de abas dá a volta nas
extremidades. `⌘9` (`Ctrl+9`) salta para a última aba, mesmo quando há menos de
nove abas abertas; um número além da última aba também chega à última aba.

## Edição

| Ação | macOS   | Linux / Windows |
| ------ | ------- | --------------- |
| Desfazer | `⌘Z`    | `Ctrl+Z`        |
| Refazer | `⌘⇧Z`   | `Ctrl+Shift+Z`  |

Toda alteração na árvore feita na janela — incluindo edições do chat integrado com
um provedor local ou compatível com OpenAI — é uma única etapa desfazível.
Importar um arquivo GEDCOM e criar um projeto não são ações desfazíveis, e salvar
uma importação sem título reinicia o histórico. As edições feitas pelo chat com um
agente ACP ou por um cliente MCP externo rodam em um processo auxiliar separado e
não são restauradas pelo desfazer/refazer da janela. O histórico de desfazer fica
na memória e se perde quando o projeto é fechado ou o aplicativo é reiniciado.

## Tela e menus

- Na tela, `Enter` ou `Espaço` seleciona um cartão ou linha de família em foco, e
  `Escape` limpa a seleção. Em um cartão de rascunho, `Enter` ou `Espaço` inicia a
  edição e `Escape` a cancela.
- Os menus suportam as teclas de seta, `Home`/`End`, `Enter`/`Espaço`, `ArrowRight`
  para abrir um submenu e `ArrowLeft`/`Escape` para fechar.
- Os popovers de calendário fecham com `Escape`; o menu do sistema de calendários
  suporta navegação com setas.
- Arrastos de abas são cancelados com `Escape`.

## Ao digitar

- **Chat**: `Enter` envia a mensagem; `Shift+Enter` insere uma quebra de linha.
- **Notas**: pressione **Adicionar nota** para adicionar uma nota; `Enter` na
  caixa de notas não a envia.

## Itens de menu padrão

No macOS, os menus nativos **Arquivo**, **Editar**, **Exibir**, **App** e
**Janela** fornecem os itens e aceleradores padrão da plataforma para ações de
edição, janela e aplicativo (copiar, recortar, colar, selecionar tudo, zoom, tela
cheia, recarregar, ferramentas do desenvolvedor, minimizar, fechar janela, sair).
No Linux e no Windows, os mesmos comandos aparecem no botão **Menu** dentro da
janela; copiar, recortar, colar e selecionar tudo também funcionam pelos atalhos
usuais de edição de texto, enquanto as próprias janelas fecham com os controles
de janela do sistema operacional.

A página vazia do editor (mostrada quando todas as abas estão fechadas) exibe uma
amostra rotativa de cinco atalhos como lembrete; abra e feche uma aba para ver
outro conjunto.
