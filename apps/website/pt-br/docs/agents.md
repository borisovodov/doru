---
source-hash: fe1d3431f56d
---

# IA e agentes

## O chat integrado

O painel de chat fica na parte inferior da janela. Digite uma pergunta e o
agente pode ler e editar a árvore usando ferramentas integradas: `tree_query`, `tree_get`, `tree_stats`, `person_add`, `person_update`, `tree_add_relative`, `family_get`, `family_update`, `fact_add`, `fact_update`, `fact_delete`.

As conversas são salvas como **sessões de chat**: o cabeçalho do painel de chat
lista suas sessões, e você pode alternar entre elas, iniciar um novo chat ou
excluí-las. As sessões são armazenadas por projeto na pasta de dados do
aplicativo (não dentro do arquivo `.doru`), o título vem da sua primeira
mensagem, e tudo sobrevive a reinicializações do aplicativo. Cada resposta tem
um botão de copiar que coloca seu markdown bruto na área de transferência do
sistema.

O provedor é configurado na seção `ai` de `settings.json` (veja
[Configurações](settings.md)):

- **Predefinições de provedor**: Ollama, LM Studio, um endpoint personalizado
  compatível com OpenAI ou um agente ACP. As predefinições de nuvem retornam uma
  a uma conforme suas integrações são reconstruídas. Defina o id em
  `"provider"`; cada predefinição fornece uma URL base padrão, enquanto o
  modelo é escolhido no assistente em Configurações — buscado do provedor para
  endpoints locais, selecionado do catálogo incluído para predefinições de
  nuvem. Cada provedor mantém sua própria configuração (modelo, URL base,
  raciocínio, chave) em `"providers"` — trocar de provedor restaura a
  configuração salva de cada um.
- **As chaves de API** são armazenadas em `secrets.json` (modo 0600) na pasta
  de dados do aplicativo, indexadas pelo id do provedor. A chave nunca aparece
  no arquivo de configurações.

## Dóru AI (assistente offline)

O provedor padrão é o **Dóru AI**: um assistente local que roda inteiramente no
seu computador. Baixe-o uma vez nas configurações de IA (um único arquivo,
cerca de 3 GB); depois disso, o chat funciona sem conta e sem conexão com a
internet. Ele é selecionado por padrão em uma instalação nova e precisa de pelo
menos 8 GB de RAM.

O modelo baixado é o Qwen3.5-4B (GGUF quantizado em Q4_K_M, licença Apache-2.0
— veja o [cartão do modelo](https://huggingface.co/Qwen/Qwen3.5-4B)). Os pesos
são fixados por SHA-256 no manifesto do aplicativo e verificados após cada
download.

## Agentes ACP

Defina `"ai": { "provider": "acp", "providers": { "acp": { "command": "…",
"args": [] } } }` para conversar com um agente que fala o Agent Client
Protocol (agentes no estilo Zed). O Dóru passa o projeto ao agente como um
servidor MCP, para que o agente possa consultar e editar a árvore como o chat
integrado.

## Dóru como servidor MCP

Qualquer cliente MCP — Claude Desktop, Cursor, agentes de programação — pode
trabalhar com sua árvore. Execute o Dóru em modo servidor, apontando para o
arquivo `.doru`:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

Exemplo de configuração do Claude Desktop
(`Claude → Settings → Developer → Edit Config`):

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Linux AppImage: o caminho para o arquivo AppImage. Windows:
`"command": "C:\\Program Files\\Doru\\doru.exe"`. Os nomes das ferramentas
permanecem em inglês independentemente do idioma da interface.

O servidor é **headless e sem estado**: sem janela, sem ícone no dock, sem
sessões de chat — ele lê e edita o arquivo da árvore diretamente e sai quando o
cliente se desconecta. Qualquer número de clientes pode apontar para o mesmo
arquivo ao mesmo tempo (Claude Desktop, Cursor, vários agentes de programação);
gravações concorrentes entram na fila com segurança. Se um cliente não conseguir
iniciar o servidor, execute o comando em um terminal — o programa auxiliar
registra problemas em stderr e seu perfil temporário é descartado ao sair.

## Referência das ferramentas

O chat integrado, os agentes ACP e o servidor MCP registram as mesmas 11 ferramentas a partir das definições compartilhadas `doruTools`; os esquemas são validados antes de cada chamada e valem as mesmas regras de domínio da interface.

### Regras comuns

- Nomes de ferramentas, parâmetros, ids e tags de fatos permanecem em inglês independentemente do idioma da interface.
- Use ids exatos retornados por ferramentas anteriores; nunca passe nomes onde um id é esperado.
- As alterações são etapas atômicas reversíveis; um erro de ferramenta rejeita a chamada e deixa a árvore inalterada.
- Tipos positivos de fato devem ser válidos para o proprietário; apenas eventos podem ser negados. Famílias têm no máximo dois parceiros e ciclos de parentesco são rejeitados.
- Uma pessoa nova precisa de pelo menos um nome não vazio; uma pessoa existente deve manter pelo menos um nome não vazio.

### Entrada de datas

Datas aceitam formas estruturadas como `1890`, `MAR 1890`, `12 MAR 1890`, `1890-03-12`, `12.03.1890`, `ABT 1923`, `BEF 1850`, `AFT 1850`, `BET 1890 AND 1900`, `FROM 1890 TO 1900` e `TO 1900`, com prefixo opcional `[julian]`, `[hebrew]` ou `[french_republican]`. Nomes de meses e qualificadores em inglês e russo são aceitos. As datas são validadas antes de salvar: ano 1–9999, mês válido para o calendário e dia válido para o mês.

### Ferramentas

#### `tree_query`

Pesquisa pessoas por nome, sexo, fatos e datas. Retorna resumos compactos com paginação; filtros de fato incluem os fatos correspondentes.

```text
Arguments:
  query?       string            Free-text name search.
  sex?         "M" | "F" | "X" | "U"
  factType?    string            Person fact tag (BIRT, DEAT, OCCU, RESI, ...).
  factValue?   string            Words in a fact value (case-insensitive).
  dateBefore?  date text         Facts dated before this date.
  dateAfter?   date text         Facts dated after this date.
  limit?       integer 1..100    Page size (default 20).
  offset?      integer >= 0      Results to skip (default 0).
Returns: { items, offset, limit, hasMore }; every item has id, name, sex, birthYear?, deathYear?; with fact filters also matchedFacts.
Example: {"query":"Petrov","factType":"BIRT","dateAfter":"1850","limit":20,"offset":0}
```

#### `tree_get`

Lê uma pessoa com nomes, fatos e famílias com nomes de parentes, ids de vínculo e relações.

```text
Arguments:
  personId   string   Exact person id from tree_query, tree_get or family_get.
Returns: { person: { id, sex, names, facts }, families: [...] }; families include partners/children with linkId and relations, plus family facts.
Example: {"personId":"<person-id>"}
```

#### `tree_stats`

Retorna o número de pessoas e famílias da árvore.

```text
Arguments: none.
Returns: { persons, families }.
Example: {}
```

#### `person_add`

Adiciona uma pessoa avulsa sem vínculos familiares. O servidor gera o id e o retorna.

```text
Arguments:
  names        array, min 1   Name objects; at least one name must have content.
  sex          "M" | "F" | "X" | "U"   Required.
Name fields: id (ignored here), type? (birth | maiden | married | immigrant | aka | professional | religious),
  namePrefix?, givenName?, middleName?, patronymic?, surnamePrefix?, surname?, nameSuffix?, nickname?.
Returns: { ok, id, person }.
Example: {"names":[{"givenName":"Alexey","surname":"Petrov"}],"sex":"M"}
```

#### `person_update`

Altera o sexo, edita ou adiciona nomes ou remove nomes por id. Strings vazias limpam campos opcionais do nome.

```text
Arguments:
  personId       string             Id of the person to edit.
  sex?           "M" | "F" | "X" | "U"
  names?         array, min 1       Entries with id edit that name; entries without id add names. Omitted fields keep values; "" clears an optional field.
  removeNameIds? array, min 1       Existing name ids to delete.
Rules: at least one change; ids must belong to the person; an id cannot be edited and removed in one call; the person must keep at least one non-empty name.
Returns: { ok, id, person }.
Example: {"personId":"<person-id>","names":[{"id":"<name-id>","nickname":"Anya"}],"removeNameIds":["<name-id>"]}
```

#### `tree_add_relative`

Cria um novo parente ou vincula uma pessoa existente como filho, cônjuge, pai/mãe ou irmão. Relation é o papel do parente em relação a anchorId.

```text
Arguments:
  relation     "child" | "spouse" | "parent" | "sibling"   Role of the relative toward anchorId: parent = relative is anchor's parent; child = relative is anchor's child; spouse = anchor's spouse; sibling = anchor's sibling.
  anchorId     string             Existing anchor person id.
  person?      { names, sex }     New relative (name fields as in person_add); omit when linking relativeId.
  relativeId?  string             Existing person; omit when creating person.
  familyId?    string             Existing family id to use; omit for a safe default.
Rules: exactly one of person/relativeId; anchorId must exist; self-link, duplicate spouse pair and duplicate membership are rejected; partner limit is 2; parent cycles are rejected.
Returns: { ok, personId | relativeId, familyId?, person }.
Example: {"relation":"child","anchorId":"<person-id>","person":{"names":[{"givenName":"Alexey","surname":"Petrov"}],"sex":"M"}}
```

#### `family_get`

Lê uma família com parceiros e filhos nomeados, ids de participação, relações filho-pai e fatos familiares.

```text
Arguments:
  familyId   string   Exact family id from tree_get or family_get.
Returns: { family: { id, partners, children, facts } }; partners/children carry person summaries and membership linkId; children carry parent1Relation/parent2Relation.
Example: {"familyId":"<family-id>"}
```

#### `family_update`

Remove parceiros ou filhos por ids exatos de participação ou define/limpa relações filho-pai por ids de filho e pai.

```text
Arguments:
  familyId         string
  removePartners?  array, min 1   { personId, linkId }   Exact values from family_get.
  removeChildren?  array, min 1   { childId, linkId }    Exact values from family_get.
  childRelations?  array, min 1   { childId, parentId, relation: "birth" | "adopted" | "foster" | "step" | null }
Rules: at least one list; stale linkId is rejected; cannot edit and remove the same member; parentId must be a partner in a parent slot; null clears a relation; a family cannot lose all partners and children.
Returns: { ok, family } (same shape as family_get).
Example: {"familyId":"<family-id>","removeChildren":[{"childId":"<person-id>","linkId":"<link-id>"}],"childRelations":[{"childId":"<person-id>","parentId":"<person-id>","relation":"adopted"}]}
```

#### `fact_add`

Adiciona um evento de vida ou atributo a uma pessoa ou família. Eventos ADOP, BIRT e CHR de pessoa podem referenciar uma família de evento; ADOP também aceita adoptedByPersonIds e adoptionPhrase.

```text
Arguments:
  ownerType              "person" | "family"
  ownerId                string          Existing person or family id.
  type                   string          GEDCOM fact tag valid for the owner (BIRT, DEAT, MARR, OCCU, RESI, ...); non-empty.
  date?                  date text
  value?                 string
  negation?              boolean         Only event types can be negated.
  agency?                string
  religiousAffiliation?  string
  cause?                 string
  eventFamilyId?         string          Person ADOP, BIRT or CHR only; existing family id.
  adoptedByPersonIds?    array, 1..2 ids   Person ADOP with eventFamilyId only; current partner person ids from family_get.
  adoptionPhrase?        string          Person ADOP with eventFamilyId only.
Returns: { ok, fact } with id, type, value?, negation?, date?, agency?, religiousAffiliation?, cause?, eventFamilyId?, adoptedBy?, adoptionPhrase?.
Example: {"ownerType":"person","ownerId":"<person-id>","type":"ADOP","eventFamilyId":"<family-id>","adoptedByPersonIds":["<person-id>"]}
```

#### `fact_update`

Edita um fato existente. Campos omitidos mantêm seus valores; null ou string vazia limpa um campo opcional.

```text
Arguments:
  factId                 string
  type?                  string             Replacement GEDCOM fact tag.
  date?                  date text | null   null clears.
  value?                 string | null      null or "" clears.
  negation?              boolean            false clears.
  agency?                string | null      null or "" clears.
  religiousAffiliation?  string | null      null or "" clears.
  cause?                 string | null      null or "" clears.
  eventFamilyId?         string | null      Person ADOP, BIRT or CHR; null or "" clears.
  adoptedByPersonIds?    array, 1..2 ids | null   Person ADOP with eventFamilyId; null clears; current partner ids from family_get.
  adoptionPhrase?        string | null      Person ADOP with eventFamilyId; null or "" clears.
Rules: omitted fields keep their values; clearing eventFamilyId, changing it without adoptedByPersonIds, or changing the type away from ADOP/BIRT/CHR clears incompatible adoption fields.
Returns: { ok, fact }.
Example: {"factId":"<fact-id>","date":"12 MAR 1890","agency":"Parish archive"}
```

#### `fact_delete`

Exclui um fato pelo id exato.

```text
Arguments:
  factId   string   Exact fact id from tree_get or family_get.
Returns: { ok, id }.
Example: {"factId":"<fact-id>"}
```

### O que as ferramentas não fazem

- As ferramentas não excluem pessoas nem famílias.
- Não há operações de ferramenta para fontes, citações, repositórios, notas, mídia, tarefas, contatos, endereços ou lugares.
- Fatos não podem definir `placeId` ou `addressId` via ferramentas; lugares e endereços são editados na interface ou importados do GEDCOM.
- Desfazer/refazer, importação/exportação GEDCOM e configurações do aplicativo não são ferramentas. Edições do chat integrado ainda podem ser desfeitas pelo histórico da janela.
- As consultas cobrem resumos de pessoas e filtros de fatos; não há ferramenta de navegação de ancestrais/descendentes nem de busca em fontes.

## Exemplos de prompts

- *“Encontre todos os nascidos antes de 1850.”*
- *“Adicione a Ivan Petrov um filho chamado Alexey, nascido por volta de 1923.”*
- *“Remova o alias extra Anya de Anna Kovaleva.”*
- *“Marque Pyotr Petrov como filho adotivo na família de Ivan Petrov.”*
