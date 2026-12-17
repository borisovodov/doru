---
source-hash: 06873577631b
---

# Temas

A interface é estilizada por propriedades personalizadas de CSS aplicadas no
nível do aplicativo — um tema nunca é por projeto. Escolha um tema em
**Configurações → Tema** ou defina `"theme"` em `settings.json` (veja
[Arquivos de configuração](configuration.md)). A aparência do sistema operacional
é a única autoridade para escuro ou claro: um arquivo de tema contém ambas as
paletas, e o Dóru alterna instantaneamente quando o sistema operacional muda de
aparência.

## Temas integrados

Cada tema incluído tem uma paleta escura e uma clara:

| Id do tema   | Nome de exibição |
| ------------ | ---------------- |
| `doru`       | Dóru (padrão)    |
| `one-dark`   | One Dark         |
| `github`     | GitHub           |
| `solarized`  | Solarized        |
| `gruvbox`    | Gruvbox          |
| `catppuccin` | Catppuccin       |
| `ayu`        | Ayu              |
| `rose-pine`  | Rosé Pine        |
| `everforest` | Everforest       |

A paleta padrão do Dóru segue o ícone do aplicativo: um verde-floresta profundo
com tons de papel quente. A paleta escura distribui as superfícies em camadas, de
uma tela quase preta com tons esverdeados até elementos de interface e popovers
mais claros; a paleta clara usa papel quente e creme.

## Temas do usuário

Coloque um arquivo `<id>.json` na pasta `themes` dentro do diretório de dados do
aplicativo (o mesmo lugar de `settings.json`; use **Abrir pasta de temas** em
Configurações para abri-la). Depois selecione-o em **Configurações → Tema** ou
escreva `"theme": "<id>"` em `settings.json`. Um tema do usuário com o mesmo id de
um tema incluído o substitui.

Os arquivos de tema são observados: adicionar, editar ou remover um arquivo é
aplicado sem reiniciar o aplicativo, e a lista de temas em Configurações é
atualizada. Um arquivo malformado ou que não corresponde ao esquema é ignorado e
oculto da lista, com um aviso gravado no log.

Um arquivo de tema é JSON simples (sem comentários):

```json
{
  "$schema": "https://doru.family/theme.json",
  "name": "My theme",
  "dark": {
    "bg-canvas": "#0f1311",
    "bg-chrome": "#161a17",
    "fg": "#c7cdc8",
    "accent": "#63a37f",
    "ring": "0 0 0 0.5px rgba(255, 255, 255, 0.14)"
  },
  "light": {
    "bg-canvas": "#fdfcf9",
    "bg-chrome": "#f2efe7",
    "fg": "#1f2621",
    "accent": "#3f7355",
    "ring": "0 0 0 0.5px rgba(0, 0, 0, 0.12)"
  }
}
```

O nome do arquivo (sem `.json`) é o id do tema; `name` é o nome de exibição e
recorre ao id. `dark` e `light` são objetos que mapeiam uma chave da paleta para
qualquer valor CSS; cada chave se torna uma propriedade personalizada
`--doru-<key>`. Chaves omitidas mantêm seu valor de base. Adicione a linha
`$schema` para obter preenchimento automático e validação em editores que entendem
JSON Schema. Os temas incluídos são somente leitura e ficam nos recursos do
aplicativo.

## Variáveis da paleta

| Variável                  | Significado                                          |
| ------------------------- | ---------------------------------------------------- |
| `bg-canvas`               | fundo do editor e faixa de abas                      |
| `bg-chrome`               | barra de atividades, barras laterais, superfície dos painéis flutuantes |
| `bg-chrome-active`        | aba ativa e superfícies ativas da interface          |
| `bg-raised`               | cartões, chips, o campo do chat                      |
| `bg-popover`              | menus e seletores                                    |
| `bg-input`                | botões, campos de entrada, seletores                 |
| `fg`                      | texto principal                                      |
| `fg-muted`                | texto atenuado                                       |
| `fg-faint`                | texto esmaecido                                      |
| `border`                  | bordas finas                                         |
| `border-strong`           | bordas mais fortes                                   |
| `accent`                  | cor de destaque (verde-floresta/sálvia)              |
| `accent-hover`            | destaque ao passar o mouse                           |
| `accent-active`           | destaque pressionado                                 |
| `on-accent`               | texto sobre o fundo de destaque                      |
| `accent-alpha`            | destaque translúcido (chips, balões do chat)         |
| `overlay-hover`           | sobreposição ao passar o mouse                       |
| `overlay-pressed`         | sobreposição pressionada                             |
| `success`                 | cor do estado de sucesso                             |
| `warning`                 | cor do estado de aviso                               |
| `danger`                  | cor do estado de perigo                              |
| `info`                    | cor do estado de informação                          |
| `ring`                    | anel de elevação de 0.5px (valor de box-shadow)      |

A mesma nomenclatura de chaves pode substituir outros tokens `--doru-*` que têm
padrões integrados: geometria (`radius-sm` / `radius-md` / `radius-lg` = 4 / 6 /
8 px, `control-height` = 28 px, `panel-gutter` = 4 px, `panel-radius` = 8 px),
tokens de espaçamento, `focus` (padrão `accent`) e as tonalidades das linhas de
pedigree `line-paternal` e `line-maternal`.
