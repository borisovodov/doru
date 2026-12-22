---
source-hash: 5842427b76e7
---

# Tela da árvore genealógica

A árvore abre como uma tela interativa na aba **Árvore genealógica**. A barra de
atividades à esquerda contém as listas de registros; a tela mostra os parentes da
pessoa em foco ao redor dela.

## Navegando pela tela

- **Desloque** arrastando o fundo, ou role com a roda do mouse ou o gesto de dois
  dedos do trackpad. **Aplique zoom** com `Ctrl`+rolagem (`Cmd`+rolagem no macOS)
  ou um gesto de pinça. Os três botões no canto inferior esquerdo diminuem o zoom,
  aumentam o zoom e **Ajustam à tela**.
- **Refocalize** uma pessoa com um clique duplo no cartão dela ou com a ação
  **Focar na pessoa** na barra de ferramentas do cartão ou no cabeçalho do editor
  de pessoa. A visão **Pessoas** apenas abre a aba do editor de pessoa.
- **Voltar** e **Avançar** na barra de título retornam às abas e posições
  anteriores da árvore.

## O que o gráfico mostra

- **Ancestrais e descendentes** são exibidos juntos: quatro gerações acima do foco
  e quatro abaixo.
- **Irmãos e cônjuges** de cada pessoa direta aparecem ao lado do cartão dela, um
  nível de profundidade. Quando há mais parentes fora do diagrama, uma seta
  curta na borda do cartão indica a direção: para cima para pais ocultos, para
  baixo para filhos ocultos e para o lado para irmãos ou cônjuges ocultos. A seta
  é apenas uma dica e não abre nada.
- Uma pessoa com várias uniões ou várias famílias de origem aparece com linhas de
  família separadas; cada união e cada família de origem é desenhada explicitamente.
- Clicar em uma parte vazia da tela limpa a seleção. Os cartões são posicionados
  automaticamente e não podem ser arrastados; não há configuração de
  recolher/expandir.

## Cartões

Cada cartão mostra a foto principal da pessoa (ou um avatar com as iniciais quando
não há foto), seu nome, os anos de vida (com `†` quando a pessoa é falecida) e
pequenos indicadores contando notas, fontes citadas e mídia. A borda esquerda marca
a linha do pai em azul e da mãe em rosa. A moldura de destaque marca o cartão
selecionado e a pessoa em foco.

## Adicionando parentes

Selecione um cartão para revelar sua barra de ferramentas:

- **Adicionar parente** abre um menu com **Filho**, **Cônjuge**, **Genitor** e
  **Irmão**. Um novo cartão de rascunho aparece ao lado da pessoa; digite o nome e
  o sobrenome, escolha Feminino ou Masculino se quiser e confirme com a marca de
  seleção. O X descarta o rascunho. **Cônjuge** sempre cria uma nova família.
  Quando várias famílias se encaixam para um filho, genitor ou irmão/irmã, o menu
  mostra um submenu com a família concreta, além de uma opção de nova família
  quando se aplica.
- **Editar** abre o editor completo da pessoa como uma aba.
- **Focar na pessoa** coloca essa pessoa no centro do diagrama. A mesma ação está
  no cabeçalho do editor de pessoa, onde também muda para a aba **Árvore
  genealógica**.
- Excluir uma pessoa é feito no editor de pessoa, não pela tela.

Uma árvore nova (vazia) mostra um cartão de rascunho rotulado **Adicionar a
primeira pessoa**. Clique nele (ou pressione `Enter` ou `Espaço`) para abrir o
mesmo pequeno formulário; salvá-lo cria a primeira pessoa.

Se um salvamento falhar, a tela mostra um aviso no canto inferior direito. Quando
uma alteração foi salva mas a visão não pôde ser atualizada, o aviso oferece
**Tentar novamente**.

## Linhas de família

Clique em uma linha de família para selecioná-la. Sua barra de ferramentas oferece
**Adicionar à família** e **Editar família**:

- **Adicionar à família** adiciona um filho quando a família tem pelo menos um
  parceiro, e adiciona o cônjuge que falta quando a família tem um parceiro e pelo
  menos um filho.
- **Editar família** abre a aba do editor de família. Uma família sem parceiros
  mostra apenas **Editar família**.

Veja [Famílias](families.md) para o editor de família.

## Teclado

Os cartões são focalizáveis pelo teclado. `Enter` ou `Espaço` seleciona um cartão
em foco, `Escape` limpa a seleção e o clique duplo refocaliza um cartão com o
ponteiro. As linhas de família são botões focalizáveis com sua própria ativação
`Enter`/`Espaço`. Em um cartão de rascunho, `Enter` ou `Espaço` inicia a edição e
`Escape` a cancela. Delete e Backspace não são associados na tela.
