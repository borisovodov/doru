---
source-hash: 06873577631b
---

# Motywy

Interfejs jest stylizowany przez niestandardowe właściwości CSS stosowane na
poziomie aplikacji — motyw nigdy nie jest przypisany do projektu. Wybierz motyw w
**Ustawienia → Motyw** lub ustaw `"theme"` w `settings.json` (zobacz
[Pliki konfiguracyjne](configuration.md)). Wygląd systemu operacyjnego jest
jedynym autorytetem dla trybu ciemnego lub jasnego: jeden plik motywu zawiera
obie palety, a Dóru przełącza się natychmiast, gdy system zmienia wygląd.

## Wbudowane motywy

Każdy dołączony motyw ma ciemną i jasną paletę:

| Identyfikator motywu | Nazwa wyświetlana |
| --- | --- |
| `doru` | Dóru (domyślny) |
| `one-dark` | One Dark |
| `github` | GitHub |
| `solarized` | Solarized |
| `gruvbox` | Gruvbox |
| `catppuccin` | Catppuccin |
| `ayu` | Ayu |
| `rose-pine` | Rosé Pine |
| `everforest` | Everforest |

Domyślna paleta Dóru podąża za ikoną aplikacji: głęboka leśna zieleń z ciepłymi
tonami papieru. Ciemna paleta układa powierzchnie od niemal czarnego płótna o
zielonym odcieniu po jaśniejsze elementy interfejsu i popovery; jasna paleta
używa ciepłego papieru i kremu.

## Motywy użytkownika

Umieść plik `<id>.json` w folderze `themes` w katalogu danych aplikacji (tym
samym miejscu co `settings.json`; użyj **Otwórz folder motywów** w Ustawieniach,
aby go otworzyć). Następnie wybierz go w **Ustawienia → Motyw** lub wpisz
`"theme": "<id>"` w `settings.json`. Motyw użytkownika o tym samym
identyfikatorze co motyw wbudowany zastępuje go.

Pliki motywów są obserwowane: dodanie, edycja lub usunięcie pliku działa bez
ponownego uruchamiania aplikacji, a lista motywów w Ustawieniach się odświeża.
Plik, który jest uszkodzony lub nie pasuje do schematu, jest pomijany i ukrywany
na liście, a ostrzeżenie trafia do dziennika.

Plik motywu to zwykły JSON (bez komentarzy):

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

Nazwa pliku (bez `.json`) to identyfikator motywu; `name` to nazwa wyświetlana,
która domyślnie przyjmuje identyfikator. `dark` i `light` to obiekty mapujące
klucz palety na dowolną wartość CSS; każdy klucz staje się niestandardową
właściwością `--doru-<key>`. Pominięte klucze zachowują swoją wartość bazową.
Dodaj linię `$schema`, aby uzyskać autouzupełnianie i walidację w edytorach
rozumiejących JSON Schema. Wbudowane motywy są tylko do odczytu i żyją w
zasobach aplikacji.

## Zmienne palety

| Zmienna | Znaczenie |
| --- | --- |
| `bg-canvas` | tło edytora i pasek kart |
| `bg-chrome` | pasek aktywności, paski boczne, powierzchnia pływającego panelu |
| `bg-chrome-active` | aktywna karta i aktywne powierzchnie elementów interfejsu |
| `bg-raised` | karty, chipy, pole czatu |
| `bg-popover` | menu i selektory |
| `bg-input` | przyciski, pola wejściowe, listy wyboru |
| `fg` | tekst główny |
| `fg-muted` | przygaszony tekst |
| `fg-faint` | słaby tekst |
| `border` | cienkie linie |
| `border-strong` | mocniejsze obramowania |
| `accent` | kolor akcentu (leśna/szałwiowa zieleń) |
| `accent-hover` | akcent po najechaniu |
| `accent-active` | akcent wciśnięty |
| `on-accent` | tekst na tle akcentu |
| `accent-alpha` | półprzezroczysty akcent (chipy, dymki czatu) |
| `overlay-hover` | nakładka po najechaniu |
| `overlay-pressed` | nakładka po wciśnięciu |
| `success` | kolor stanu sukcesu |
| `warning` | kolor stanu ostrzeżenia |
| `danger` | kolor stanu zagrożenia |
| `info` | kolor stanu informacji |
| `ring` | pierścień uniesienia 0.5px (wartość box-shadow) |

Ta sama konwencja nazw może nadpisywać inne tokeny `--doru-*` z wbudowanymi
wartościami domyślnymi: geometrię (`radius-sm` / `radius-md` / `radius-lg` = 4 /
6 / 8 px, `control-height` = 28 px, `panel-gutter` = 4 px, `panel-radius` = 8 px),
tokeny odstępów, `focus` (domyślnie `accent`) oraz odcienie linii rodowodu
`line-paternal` i `line-maternal`.
