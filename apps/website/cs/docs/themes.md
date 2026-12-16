---
source-hash: 06873577631b
---

# Motivy

Rozhraní je stylováno pomocí vlastních vlastností CSS aplikovaných na úrovni aplikace — motiv nikdy není pro jednotlivý projekt. Motiv vyberte v **Nastavení → Motiv** nebo nastavte `"theme"` v `settings.json` (viz [Konfigurační soubory](configuration.md)). Vzhled operačního systému je jedinou autoritou pro tmavou nebo světlou variantu: jeden soubor motivu obsahuje obě palety a Dóru se okamžitě přepne, když OS změní vzhled.

## Vestavěné motivy

Každý dodávaný motiv má tmavou a světlou paletu:

| ID motivu    | Zobrazovaný název |
| ------------ | ----------------- |
| `doru`       | Dóru (výchozí) |
| `one-dark`   | One Dark          |
| `github`     | GitHub            |
| `solarized`  | Solarized         |
| `gruvbox`    | Gruvbox           |
| `catppuccin` | Catppuccin        |
| `ayu`        | Ayu               |
| `rose-pine`  | Rosé Pine         |
| `everforest` | Everforest        |

Výchozí paleta Dóru sleduje ikonu aplikace: hluboká lesní zelená s teplými papírovými tóny. Tmavá paleta vrství povrchy od téměř černého plátna se zeleným nádechem po světlejší prvky rozhraní a popovery; světlá paleta používá teplý papír a krém.

## Uživatelské motivy

Vložte soubor `<id>.json` do složky `themes` ve složce s daty aplikace (stejné místo jako `settings.json`; složku otevřete pomocí **Otevřít složku motivů** v Nastavení). Poté ho vyberte v **Nastavení → Motiv** nebo napište `"theme": "<id>"` do `settings.json`. Uživatelský motiv se stejným ID jako vestavěný motiv ho přepíše.

Soubory motivů se sledují: přidání, úprava nebo odebrání souboru se projeví bez restartování aplikace a seznam motivů v Nastavení se obnoví. Soubor, který je poškozený nebo neodpovídá schématu, se přeskočí a skryje ze seznamu, přičemž se do protokolu zapíše varování.

Soubor motivu je prostý JSON (bez komentářů):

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

Název souboru (bez `.json`) je ID motivu; `name` je zobrazovaný název a při chybějící hodnotě se použije ID. `dark` a `light` jsou objekty mapující klíč palety na libovolnou hodnotu CSS; každý klíč se stane vlastní vlastností `--doru-<key>`. Vynechané klíče si ponechají výchozí hodnotu. Přidejte řádek `$schema`, abyste získali automatické doplňování a validaci v editorech, které rozumí JSON Schema. Vestavěné motivy jsou jen pro čtení a žijí v prostředcích aplikace.

## Proměnné palety

| Proměnná                  | Význam                                               |
| ------------------------- | ---------------------------------------------------- |
| `bg-canvas`               | pozadí editoru a pruh karet                          |
| `bg-chrome`               | panel aktivit, postranní panely, povrch plovoucích panelů |
| `bg-chrome-active`        | aktivní karta a aktivní povrchy prvků rozhraní       |
| `bg-raised`               | karty, chipy, vstup chatu                            |
| `bg-popover`              | nabídky a výběry                                     |
| `bg-input`                | tlačítka, vstupy, selecty                            |
| `fg`                      | hlavní text                                          |
| `fg-muted`                | tlumený text                                         |
| `fg-faint`                | slabý text                                           |
| `border`                  | tenké linky                                          |
| `border-strong`           | silnější ohraničení                                  |
| `accent`                  | akcentní barva (lesní/šalvějová zelená)              |
| `accent-hover`            | akcent při najetí                                    |
| `accent-active`           | akcent při stisknutí                                 |
| `on-accent`               | text na akcentním pozadí                             |
| `accent-alpha`            | průsvitný akcent (chipy, bubliny chatu)              |
| `overlay-hover`           | překryv při najetí                                   |
| `overlay-pressed`         | překryv při stisknutí                                |
| `success`                 | barva stavu úspěchu                                  |
| `warning`                 | barva stavu varování                                 |
| `danger`                  | barva stavu nebezpečí                                |
| `info`                    | barva stavu informace                                |
| `ring`                    | vynášecí prstenec 0.5px (hodnota box-shadow)         |

Stejné pojmenování klíčů může přepsat i další tokeny `--doru-*` s vestavěnými výchozími hodnotami: geometrie (`radius-sm` / `radius-md` / `radius-lg` = 4 / 6 / 8 px, `control-height` = 28 px, `panel-gutter` = 4 px, `panel-radius` = 8 px), tokeny odsazení, `focus` (výchozí `accent`) a odstíny linií rodokmenu `line-paternal` a `line-maternal`.
