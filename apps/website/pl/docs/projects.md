---
source-hash: 6e3a6d3766eb
---

# Projekty, okna i linki

## Plik projektu

Projekt to pojedynczy plik `.doru`: baza danych SQLite. Zdjęcia i skany to
zwykłe pliki w folderze `media/` obok niego, tworzonym w razie potrzeby. Nazwa
pliku to nazwa projektu; przeniesienie lub zmiana nazwy pliku przenosi lub
zmienia nazwę projektu. Na plik projektu przypada jedno drzewo.

**Utwórz nowy projekt…** pyta o lokalizację i nazwę (domyślnie `Family Tree.doru`) i tworzy tam nowy, pusty projekt. Istniejące pliki nigdy nie są zastępowane: jeśli wybrana nazwa jest już zajęta, Dóru prosi o inną nazwę i pozostawia istniejący plik nietknięty. **Otwórz projekt…** otwiera istniejący plik `.doru`. Otwarcie projektu, który jest już otwarty w oknie, ustawia fokus na tym oknie zamiast otwierać drugą kopię. Utworzenie i zapisanie projektu wymaga systemu plików obsługującego twarde dowiązania, np. lokalnego dysku NTFS, APFS lub ext4; w przeciwnym razie Dóru poprosi o wybranie innego folderu.

Strona startowa wymienia do dziesięciu ostatnich projektów, najnowsze pierwsze.
Usuń wpis jego przyciskiem **Usuń z ostatnich**.

## Zapisywanie

Nie ma przycisku Zapisz dla zapisanego projektu, ponieważ każda zmiana jest
zapisywana w miarę pracy:

- Dodawanie, edytowanie i usuwanie rekordów i załączników stosuje się
  natychmiast.
- Istniejące edytory zapisują się, gdy pole traci fokus. Opuszczenie karty lub
  zamknięcie okna najpierw zapisuje oczekujące zmiany; jeśli zapis się nie
  powiedzie, karta lub okno pozostaje otwarte i można spróbować ponownie.
- Nowe osoby, źródła, miejsca, repozytoria i zadania nie są zapisywane, dopóki
  nie naciśniesz **Utwórz**. Nowy rekord brakującej wymaganej wartości jest
  pokazywany z błędem i odrzucany, jeśli zamkniesz go bez poprawienia.
- Wiele akcji można cofnąć za pomocą **Cofnij**; zobacz
  [Skróty klawiszowe](shortcuts.md).

**Zapisz** (`⌘S`, `Ctrl+S` lub przycisk na pasku tytułu) jest używany tylko dla projektu rozpoczętego przez otwarcie pliku GEDCOM. Ten projekt żyje w tymczasowej lokalizacji ze znakiem `•` w tytule, dopóki go nie zapiszesz: okno zapisu pyta o nową lokalizację `.doru`, przenosi tam projekt i jego multimedia, a od tego momentu projekt zapisuje się automatycznie jak każdy inny. Istniejące pliki nie są zastępowane; jeśli lokalizacja jest już zajęta, wybierz inną nazwę.

## Okna

Każdy projekt otwiera się w swoim oknie. **Nowe okno** (`⌘⇧N`,
`Ctrl+Shift+N`) otwiera kolejną stronę startową bez zamykania bieżącego projektu.
Zamknięcie ostatniego okna projektu na macOS pozostawia aplikację uruchomioną;
ponowne otwarcie Dóru pokazuje stronę startową.

Otwarte okna projektów są przywracane przy następnym uruchomieniu. Lista otwiera
tylko okna projektów — układ kart nie jest przywracany. Na macOS Dóru ponownie
tworzy dostęp do plików ostatnich projektów za pomocą zakładek o zakresie
bezpieczeństwa, więc ostatnie projekty otwierają się niezawodnie nawet w
kompilacjach piaskownicy.

## Pliki i linki

- **Skojarzenia plików.** Otwarcie pliku `.doru` z menedżera plików uruchamia
  Dóru (lub ustawia fokus na działającym oknie) i otwiera projekt. Pliki `.ged`
  i `.gdz` otwierają się w ten sam sposób i rozpoczynają import (zobacz
  poniżej). W Windowsie zainstalowanym przez Scoop skojarzenia plików są
  opcjonalne: zaimportuj raz plik `install-associations.reg` z folderu aplikacji
  Scoop, aby je zarejestrować.
- **Linki `doru://`.** Aplikacja rejestruje schemat URL `doru://`, więc link
  `doru://open?path=…` otwiera projekt — albo importuje plik `.ged`/`.gdz` —
  nawet gdy aplikacja jeszcze nie działa.

Dla linków `doru://`:

- Ścieżka musi być **bezwzględna** i **zakodowana w URL** (`%20` dla spacji
  itd.), na przykład `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Jeśli aplikacja nie działa, link ją uruchamia i od razu otwiera projekt. Jeśli
  aplikacja już działa, projekt otwiera się w działającej instancji — druga
  instancja nigdy nie jest uruchamiana, a okno już otwartego projektu otrzymuje
  fokus.
- Linki działają tylko dla typów plików, które aplikacja otwiera bezpośrednio:
  projektów `.doru` i plików GEDCOM `.ged`/`.gdz`.

Na macOS `open "doru://open?path=…"` wysyła link z terminala lub z innych
aplikacji; na Linuksie robi to samo `xdg-open`.

## Otwieranie plików GEDCOM

Dóru importuje pliki GEDCOM 5.x i 7.0 (`.ged`) i archiwa GEDZIP (`.gdz`), gdy
otworzysz je z menedżera plików, przekażesz w wierszu poleceń lub otworzysz
przez link `doru://`. Import tworzy nowy, jeszcze niezapisany projekt nazwany po
zaimportowanym pliku; jego okno pokazuje znak `•` i przycisk **Zapisz**. Zapisz
go do `.doru` tak, jak opisano powyżej.

Import to mapowanie na własny model Dóru, a nie kopia bit po bicie: pola i dane
producentów, których Dóru nie modeluje, są pomijane. Multimedia w archiwum
GEDZIP, lokalne pliki obok pliku `.ged` (w tym samym folderze) i zwykłe adresy
URL `http(s)` są kopiowane lub pobierane do folderu `media/` projektu, gdy są
obrazami JPEG lub AVIF. Nieobsługiwane pliki są rejestrowane w dzienniku i
pomijane; nieudane pobranie zdalne pozostaje zewnętrzną referencją multimediów
z obrazem zastępczym.
