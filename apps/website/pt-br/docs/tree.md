---
source-hash: 1a2834454b76
---

# Trabalhando com a árvore

A árvore abre como uma tela interativa. Tudo abaixo acontece na própria tela; a
lista de pessoas fica na visão **Pessoas** da barra de atividades à esquerda.

## Navegação

- **Desloque** arrastando o fundo, **aplique zoom** com a roda do mouse ou o
  trackpad; os botões de zoom ficam no canto da tela.
- **Recentralize** uma pessoa com um clique duplo no cartão dela. Os botões Voltar/Avançar da janela retornam às abas e posições anteriores da árvore.
- **Ancestrais e descendentes** são sempre exibidos juntos: quatro gerações de pais e avós acima do foco, quatro gerações de filhos abaixo.
- **Irmãos e cônjuges** de cada pessoa direta aparecem ao lado do cartão dela. Uma pequena dica em um cartão lateral indica que há mais parentes não expandidos.
- **Pesquisa**: digite um nome na caixa de pesquisa da barra de ferramentas e
  escolha um resultado para ir até essa pessoa.

## Cartões

Cada cartão mostra um avatar com as iniciais, o nome, os anos de vida (com †
para pessoas falecidas) e pequenos indicadores com a contagem de notas, fontes
e mídia. A borda esquerda marca a linha do pai (azul) e da mãe (rosa) nos
gráficos de antepassados; a moldura de destaque marca a pessoa em foco.

## Edição

Selecione um cartão para revelar a barra de ferramentas de ações:

- **Adicionar parente** — abre um menu com **Filho**, **Cônjuge**, **Genitor** e **Irmão**. Um novo cartão vazio aparece ao lado da pessoa; digite o nome diretamente no cartão e confirme com a marca de seleção (o X descarta o cartão). Quando várias uniões ou famílias de origem se encaixam, o menu mostra um submenu com a família concreta. **Cônjuge** sempre cria uma nova união.
- **Editar** — abre o editor completo da pessoa como uma aba: nomes, sexo,
  datas de nascimento/morte com um marcador de qualidade (*Exata / Aproximada
  / Antes / Depois*) e um campo de texto livre para a data (por exemplo, uma
  data do calendário “23 Nivôse” que não corresponde ao gregoriano), famílias,
  eventos, fontes, notas e mídia.
- **Vincular uma pessoa existente, remover um membro da família ou excluir a pessoa** é feito no editor de pessoa, não na barra do cartão.

Clique em uma linha de união para abrir sua barra de ferramentas. Uma união sem parceiros mostra apenas **Editar família**. **Adicionar à família** abre um menu: **Filho** adiciona um filho quando a união tem um parceiro, e **Cônjuge** adiciona o cônjuge que falta quando a família monoparental já tem um filho. **Editar família** abre a aba do editor de família.

Uma árvore nova (vazia) mostra um cartão vazio: clique nele, digite o nome,
confirme com a marca de seleção e a primeira pessoa aparece na tela. Depois
disso, faça a árvore crescer a partir dos próprios cartões.

## Famílias

Dentro do editor completo da pessoa, adicione pais, um parceiro ou filhos.
Digite um nome para escolher uma pessoa existente; os chips mostram os membros
de cada família. Remover uma pessoa de uma família ou excluir uma família é um
clique.

## Fontes e notas

- **Citações de fontes**: anexe uma fonte a uma pessoa (com título e autor) ou reutilize uma fonte existente. Cada anexo é uma citação com página, qualidade e texto próprios; edite-a ou remova-a da lista.
- **Notas**: notas de pesquisa livres anexadas a uma pessoa. Cada nota pertence a um único registro: adicione, edite ou exclua-a na seção Notas desse registro. Uma nota compartilhada de um arquivo GEDCOM importado é copiada para cada registro que a referencia.

## Endereços

Cada fato e repositório tem um endereço privado. O endereço de uma pessoa é um fato de residência, então pode ter data e fontes como qualquer outro fato. Edite-o na seção Endereço do registro; notas, fontes, mídias e tarefas do endereço ficam ali. Não há mais uma lista ou aba de endereços separada.

## Tarefas

As tarefas têm uma data de criação e uma data de lembrete. Concluir uma tarefa apenas altera seu status; nenhuma data de conclusão separada é armazenada. A maioria dos editores tem uma seção **Tarefas**: adicione uma tarefa ali e ela é vinculada automaticamente àquele registro. A exceção é o editor de tarefas: o cartão de uma tarefa mantém Notas e Mídia, e um vínculo de mídia não é alvo de tarefas. Eventos e nomes têm sua própria seção Tarefas no painel de anexos. Uma citação tem apenas Notas, então anexe tarefas relacionadas a evidências à sua fonte. **Relacionado a** vincula uma tarefa a um ou mais registros da árvore — uma pessoa, família, evento, nome, fonte, mídia, lugar, repositório, endereço ou obra, mas não outra tarefa, uma citação ou um vínculo de mídia; deixe vazio para uma tarefa independente. Uma tarefa é compartilhada: editá-la em qualquer lugar atualiza o mesmo registro, e excluir um registro relacionado mantém a tarefa. Use **Anexar uma tarefa existente** para reutilizar uma tarefa compartilhada em vez de criar uma nova.

Obras, endereços e vínculos de parceiro/filho das famílias têm as mesmas seções Notas, Fontes e Tarefas das abas das entidades principais. Os contatos pertencem à pessoa, ao evento ou ao repositório que descrevem, não a um endereço. As tarefas mantêm Notas e Mídia, mas não têm Fontes, Contatos nem Tarefas. Um vínculo de mídia não é um destino de anexos.

## Mídia

As fotos são arquivos comuns na pasta `media/` ao lado do projeto. Adicione-as a partir de uma pessoa, família, fonte, lugar, repositório, obra, tarefa ou endereço; a seção **Relacionado a** da aba de mídia gerencia os registros aos quais esta mídia está vinculada. Cada cartão de mídia contém exatamente um arquivo. Clique em uma prévia para abrir a aba de mídia, onde você pode editar o título e a data. Use a estrela na seção Mídia de um destino para escolher sua foto principal.

Um registro de mídia pode ser vinculado a vários destinos ou a nenhum. **Desvincular deste registro** remove um vínculo e está disponível para cada vínculo, inclusive o último; a mídia permanece na biblioteca. **Excluir mídia** remove o registro e a cópia do seu arquivo. Excluir um registro de destino remove apenas seus vínculos, então um registro de mídia pode permanecer sem vínculos. Uma mídia importada de um `OBJE` GEDCOM com vários arquivos se torna um cartão por arquivo; formatos alternativos `TRAN` não são importados.

## Ordenação

As listas em que a ordem importa — nomes, parceiros e filhos de uma família e participantes de eventos — têm controles para cima/para baixo. A ordem é armazenada como a
posição da linha.
