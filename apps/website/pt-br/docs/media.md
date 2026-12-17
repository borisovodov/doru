---
source-hash: b3c8ed481af5
---

# Mídia

Um registro de mídia é um arquivo de imagem (ou um link externo para uma
imagem), seu título e data histórica, e os registros aos quais está vinculado. A
visão **Mídia** lista toda a biblioteca; clique em um registro de mídia para abrir
sua aba.

## Adicionando mídia

**Adicionar mídia** abre um menu com duas opções:

- **Do computador…** abre um seletor de arquivos com seleção múltipla para
  imagens JPEG e AVIF. Imagens JPEG são convertidas para AVIF; arquivos AVIF são
  mantidos como estão. Cada arquivo é armazenado em `media/` ao lado do arquivo
  `.doru`. Os arquivos são nomeados pelo conteúdo, então adicionar a mesma imagem
  duas vezes compartilha um único arquivo. Arquivos não suportados são ignorados,
  e o aplicativo rejeita arquivos acima de 100 MB, imagens acima de 100 megapixels
  e arquivos AVIF animados.
- **Do link** pede um link `http(s)` direto para uma imagem JPEG ou AVIF. O Dóru
  baixa a imagem e a armazena como uma cópia AVIF local; o link de origem não é
  mantido no registro. Se o link falhar no download ou não for uma imagem
  suportada, um erro é mostrado e nada é adicionado.

A mídia também pode ser adicionada diretamente pela seção **Mídia** de um
registro com seu controle **Adicionar mídia**.

## Registros de mídia

A aba de mídia mostra a prévia, os campos **Título** e **Data** e o seletor
**Relacionado a**. Um registro de mídia pode ser vinculado a uma ou mais pessoas,
famílias, eventos, fontes, lugares ou tarefas. **Notas**, **Citações de fontes**
e **Tarefas** anexam registros à própria mídia. A mídia não tem seção de
contatos.

**Excluir mídia** pede confirmação e remove o registro e, quando nenhum outro
registro o referencia, sua cópia local do arquivo. Excluir a cópia do arquivo não
pode ser desfeito, embora desfazer restaure o registro do banco de dados. Uma
referência de mídia externa sem arquivo local (por exemplo, um download remoto
com falha de um arquivo GEDCOM importado) mostra uma imagem de espaço reservado.

## Foto principal e vínculos

Na seção **Mídia** de um registro, os blocos mostram as imagens vinculadas:

- A estrela **Definir como foto principal** escolhe a foto principal do registro,
  que é então mostrada no cartão ou no cabeçalho. A primeira imagem local
  vinculada visível é usada quando nenhum vínculo principal está definido.
- **Abrir mídia** abre a aba de mídia.
- **Desvincular deste registro** remove apenas este vínculo, incluindo o último;
  o registro de mídia permanece na biblioteca.
- **Excluir mídia** remove o registro de mídia e sua cópia do arquivo não
  referenciada.
- **Vincular mídia existente** vincula um registro de mídia existente a este
  registro.

Excluir um registro de destino remove apenas seus vínculos, então a mídia pode
ficar sem vínculos e ainda aparece listada na visão Mídia. Em um arquivo GEDCOM
importado, um registro `OBJE` com vários arquivos se torna um cartão de mídia por
arquivo; formatos alternativos `TRAN` não são importados.
