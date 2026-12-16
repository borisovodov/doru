---
source-hash: 2940599328bc
---

# Skróty klawiszowe

Dóru stosuje zwykłe konwencje edytorów: na macOS skróty używają ⌘, na Linuksie
i Windowsie Ctrl; Shift i Alt/Option (⌥) są wszędzie takie same. Kombinacje
skrótów (z ⌘/Ctrl/Alt) działają z dowolnego miejsca, także w polach tekstowych i
polu czatu; samo pisanie nigdy nie uruchamia skrótu.

## Projekty

| Działanie | macOS | Linux / Windows |
| --- | --- | --- |
| Nowy projekt… | `⌘N` | `Ctrl+N` |
| Nowe okno | `⌘⇧N` | `Ctrl+Shift+N` |
| Otwórz projekt… | `⌘O` | `Ctrl+O` |
| Zapisz (niezapisane importy) | `⌘S` | `Ctrl+S` |
| Otwórz ustawienia | `⌘,` | `Ctrl+,` |

## Nawigacja

| Działanie | macOS | Linux / Windows |
| --- | --- | --- |
| Wstecz | `⌘[` | `Alt+←` |
| Dalej | `⌘]` | `Alt+→` |
| Przełącz czat z agentem | `⌘⌥B` | `Ctrl+Alt+B` |

Wstecz i Dalej poruszają się po historii nawigacji okna: aktywna karta plus, na
karcie drzewa, wyśrodkowana osoba.

## Karty

| Działanie | macOS | Linux / Windows |
| --- | --- | --- |
| Zamknij kartę | `⌘W` | `Ctrl+W` |
| Następna karta | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Poprzednia karta | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Przełącz na kartę 1–9 | `⌘1`…`⌘9` | `Ctrl+1`…`Ctrl+9` |

Skróty następnej i poprzedniej karty działają na każdej platformie: akceptowane
są zarówno para `Ctrl+Tab`, jak i para `⌘⇧]` / `⌘⇧[`. Przełączanie kart zawija
się na końcach. `⌘9` (`Ctrl+9`) przeskakuje do ostatniej karty, nawet gdy
otwartych jest mniej niż dziewięć kart; numer za ostatnią kartą również ląduje
na ostatniej karcie.

## Edycja

| Działanie | macOS | Linux / Windows |
| --- | --- | --- |
| Cofnij | `⌘Z` | `Ctrl+Z` |
| Ponów | `⌘⇧Z` | `Ctrl+Shift+Z` |

Każda zmiana drzewa wykonana w oknie — w tym edycje czatu w aplikacji z lokalnym
dostawcą lub dostawcą zgodnym z OpenAI — to jeden krok możliwy do cofnięcia.
Nie można cofnąć zaimportowania pliku GEDCOM ani utworzenia projektu, a zapisanie
niezapisanego importu resetuje historię. Zmiany wykonane przez czat agenta ACP lub
zewnętrznego klienta MCP działają w osobnym procesie pomocniczym i nie są
przywracane przez cofanie/ponawianie okna. Historia cofania jest w pamięci i ginie
po zamknięciu projektu lub ponownym uruchomieniu aplikacji.

## Płótno i menu

- Na płótnie `Enter` lub `Space` wybiera kartę lub linię rodziny z fokusem, a
  `Escape` czyści zaznaczenie. Na karcie szkicu `Enter` lub `Space` rozpoczyna
  edycję, a `Escape` ją anuluje.
- Menu obsługują klawisze strzałek, `Home`/`End`, `Enter`/`Space`, `ArrowRight`,
  aby otworzyć podmenu, i `ArrowLeft`/`Escape`, aby zamknąć.
- Panele kalendarza zamykają się `Escape`; menu systemu kalendarza obsługuje
  nawigację strzałkami.
- Przeciąganie kart jest anulowane `Escape`.

## Podczas pisania

- **Czat**: `Enter` wysyła wiadomość; `Shift+Enter` wstawia nowy wiersz.
- **Notatki**: naciśnij **Dodaj notatkę**, aby dodać notatkę; `Enter` w polu
  notatek nie wysyła jej.

## Standardowe elementy menu

Na macOS natywne menu **Plik**, **Edycja**, **Widok**, **Aplikacja** i **Okno**
zapewniają standardowe dla platformy elementy i akceleratory dla akcji edycji,
okna i aplikacji (kopiuj, wytnij, wklej, zaznacz wszystko, powiększ, pełny
ekran, odśwież, narzędzia programistyczne, minimalizuj, zamknij okno, zakończ).
Na Linuksie i Windowsie te same polecenia pojawiają się w przycisku **Menu** w
oknie; kopiuj, wytnij, wklej i zaznacz wszystko działają też przez zwykłe skróty
edycji tekstu, a same okna zamykają się systemowymi kontrolkami okna.

Pusta strona edytora (pokazywana, gdy wszystkie karty są zamknięte) wyświetla
rotującą próbkę pięciu skrótów jako przypomnienie; otwórz i zamknij kartę, aby
zobaczyć inny zestaw.
