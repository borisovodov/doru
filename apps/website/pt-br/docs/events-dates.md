---
source-hash: fafc70f33317
---

# Eventos, fatos e datas

Os editores de pessoas e famílias dividem seus dados em **Eventos** (coisas que
aconteceram: Nascimento, Óbito, Casamento, …) e **Fatos** (atributos: Ocupação,
Residência, Educação, …). A mesma distinção se aplica na aba completa do fato.

## Eventos versus fatos

| Registro | Eventos                                                                                                                                                                                                                         | Fatos                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Pessoa   | Adoção, Batismo, Bar/Bat Mitzvá, Nascimento, Bênção, Sepultamento, Censo, Batismo infantil, Batismo de adulto, Crisma, Cremação, Óbito, Emigração, Primeira comunhão, Formatura, Imigração, Naturalização, Ordenação, Homologação do testamento, Aposentadoria, Testamento | Casta, Descrição física, Educação, Nacionalidade, Número de filhos, Número de casamentos, Ocupação, Propriedade, Religião, Residência, Número da previdência social, Título |
| Família  | Anulação do casamento, Censo, Divórcio, Pedido de divórcio, Noivado, Proclamas de casamento, Contrato de casamento, Licença matrimonial, Casamento, Acordo matrimonial | Número de filhos, Residência                                                                                      |

Os menus **Adicionar evento** e **Adicionar fato** mostram apenas os tipos
permitidos para aquele registro. Escolher um tipo cria a linha imediatamente e
abre um editor rápido em linha com a data e a descrição (eventos) ou o valor
(fatos). A linha tem indicadores de anexos, **Abrir em uma aba** e um botão de
remoção. A aba completa do fato é onde você define lugar, endereço, causa,
instituição, religião, detalhes de adoção e anexos.

## A aba completa do fato

- O tipo é mostrado como um rótulo e não pode ser alterado depois da criação.
- **Não ocorreu** nega uma afirmação de evento (por exemplo `NO DEAT`). É
  oferecido para tipos de evento.
- **Valor** contém a descrição ou o valor do atributo.
- **Família relacionada** vincula um evento de Adoção, Nascimento ou Batismo a
  uma família. Um evento de Adoção também tem **Adotado por** (Pai, Mãe, Ambos)
  e **Frase de adoção**.
- **Data** usa o editor de datas descrito abaixo.
- **Local** mostra o lugar vinculado e pode abri-lo, desvinculá-lo, criar um novo
  lugar pelo nome ou vincular um lugar existente.
- **Causa**, **Instituição** e **Religião** são detalhes de texto livre.
- **Endereço** é o endereço privado do fato (veja
  [Lugares, endereços e contatos](places.md)).
- **Notas**, **Citações de fontes**, **Mídia**, **Contatos** e **Tarefas** são
  as seções de anexos do fato.
- **Excluir** remove o fato.

## Datas

Toda data usa um único editor: um campo de texto, um menu **Tipo de data** e um
controle de calendário. O menu de tipo oferece Exata, Aproximada, Antes, Depois,
Entre, De…a, Estimada e Calculada. Entre e De…a mostram campos de início e fim. O
controle de calendário oferece os calendários gregoriano, juliano, republicano
francês e hebraico, além de qualquer calendário personalizado importado de um
arquivo GEDCOM; uma data tem um único calendário para todo o seu valor, incluindo
ambos os limites de um intervalo.

- O campo de texto aceita datas numéricas estruturadas: um ano, ano e mês, a
  ordem regional dia/mês/ano do sistema operacional ou datas ISO. Datas fora do
  calendário gregoriano usam os códigos de mês do calendário. Qualquer outra
  coisa é rejeitada com uma dica **Data inválida** e o valor anterior é mantido.
- Um popover de calendário está disponível para datas gregorianas; ele tem
  navegação por mês e ano, **Hoje** e **Limpar**. O campo de texto de uma data
  não gregoriana é limpo editando seu texto.
- Frases de texto livre, horas do dia, anos duplos e datas a.C. não são
  armazenados.
- Uma data sem valor e sem tipo selecionado não é salva; limpar todas as partes
  remove a data.

## Endereço

Um fato tem no máximo um endereço privado: um campo **Endereço** multilinha mais
Cidade, Estado / região, Código postal e País. Limpar todos os campos do endereço
e salvar remove o endereço. Não há uma lista ou aba de endereços separada; o
endereço de uma pessoa é um fato de residência.
