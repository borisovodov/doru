---
source-hash: edfd6a52d6b0
---

# A janela do aplicativo

Uma janela do Dóru é uma bancada de trabalho: um projeto, uma barra de atividades
e uma barra lateral à esquerda, uma área de editor com abas e o painel de chat
com o agente à direita.

## Barra de título e menus

- A barra de título mostra o nome do projeto (o nome do arquivo `.doru` sem a
  extensão). Um projeto importado ainda não salvo mostra o nome do arquivo
  importado com uma marca `•`.
- **Voltar** e **Avançar** percorrem o histórico de navegação da janela.
- **Salvar** aparece apenas para um projeto importado ainda não salvo.
- **Alternar chat com o agente de IA** mostra ou oculta o painel de chat.
- No macOS o aplicativo tem uma barra de menus nativa. No Linux e no Windows os
  mesmos comandos **Arquivo**, **Editar** e **Exibir** ficam atrás de um botão
  **Menu** na barra de título.

## Barra de atividades e barra lateral

O trilho esquerdo contém as visões. Clicar em uma visão a abre; a barra lateral
ao lado do trilho lista registros para aquela visão.

- **Árvore genealógica** — a tela da árvore. Ela preenche a área do editor, então
  a barra lateral fica oculta enquanto ela está ativa.
- **Pessoas** — todas as pessoas; abre uma aba do editor de pessoa.
- **Famílias** — todas as famílias; abre uma aba do editor de família.
- **Lugares** — todos os lugares; abre uma aba do editor de lugar.
- **Tarefas** — todas as tarefas; abre uma aba do editor de tarefa.
- **Fontes** — alterna entre **Fontes** e **Repositórios**; abre uma aba do
  editor de fonte ou repositório.
- **Mídia** — a biblioteca de mídia; abre uma aba do editor de mídia.
- **Configurações** — a engrenagem na parte inferior abre a aba Configurações.

A barra lateral e o painel de chat com o agente podem ser redimensionados
arrastando o divisor entre os painéis.

## Abas

Tudo que não é uma visão de barra lateral abre como uma aba na área do editor:
editores de pessoa, família, fato, fonte, lugar, repositório, tarefa e mídia,
além de **Árvore genealógica**, **Configurações** e **Avisos de terceiros**. As
abas continuam ativas quando você alterna entre elas. Feche uma aba com seu botão
de fechar, com o clique do meio ou com `⌘W` / `Ctrl+W`; arraste as abas para
reordená-las. Alternar abas é registrado no histórico de navegação da janela,
então **Voltar** e **Avançar** retornam às abas visitadas anteriormente.

Quando todas as abas estão fechadas, a área do editor mostra uma amostra
rotativa de atalhos de teclado. A página de boas-vindas (Criar novo projeto,
Abrir projeto e a lista de projetos recentes) é mostrada em uma janela sem
projeto.

## Histórico de navegação

Cada local que você visita — a aba ativa e, na aba da árvore, a pessoa em foco —
é registrado em um único histórico no nível da janela. Os botões Voltar e Avançar
da barra de título, seus atalhos e o clique duplo em um cartão da árvore para
refocalizar usam todos o mesmo histórico. Alternar abas e focar uma pessoa adicionam
entradas; fechar uma aba a pula quando você navega para trás.

## Idioma e datas

O idioma da interface segue o sistema operacional; não há configuração de idioma
dentro do aplicativo. O Dóru traz 17 idiomas. As preferências regionais para a
ordem numérica e o separador das datas também vêm do idioma do sistema
operacional, mesmo quando o idioma da interface é inglês.

## Configurações

A aba **Configurações** tem quatro seções: **Provedor de IA**, **Tema**,
**Diagnóstico** e **Sobre**. Veja [Configurações](settings.md).
