---
source-hash: edfd6a52d6b0
---

# Okno aplikacji

Okno Dóru to obszar roboczy: jeden projekt, lewy pasek aktywności i pasek
boczny, obszar edytora z kartami oraz panel Czat z agentem po prawej stronie.

## Pasek tytułu i menu

- Pasek tytułu pokazuje nazwę projektu (nazwę pliku `.doru` bez rozszerzenia).
  Jeszcze niezapisany zaimportowany projekt pokazuje nazwę zaimportowanego pliku
  ze znakiem `•`.
- **Wstecz** i **Dalej** poruszają się po historii nawigacji okna.
- **Zapisz** pojawia się tylko dla jeszcze niezapisanego zaimportowanego
  projektu.
- **Przełącz czat z agentem AI** pokazuje lub ukrywa panel czatu.
- Na macOS aplikacja ma natywny pasek menu. Na Linuksie i Windowsie te same
  polecenia **Plik**, **Edycja** i **Widok** znajdują się za przyciskiem
  **Menu** na pasku tytułu.

## Pasek aktywności i pasek boczny

Lewy pasek zawiera widoki. Kliknięcie widoku otwiera go; pasek boczny obok
paska wymienia rekordy tego widoku.

- **Drzewo genealogiczne** — płótno drzewa. Wypełnia obszar edytora, więc pasek
  boczny jest ukryty, gdy jest aktywne.
- **Osoby** — wszystkie osoby; otwiera kartę edytora osoby.
- **Rodziny** — wszystkie rodziny; otwiera kartę edytora rodziny.
- **Miejsca** — wszystkie miejsca; otwiera kartę edytora miejsca.
- **Zadania** — wszystkie zadania; otwiera kartę edytora zadania.
- **Źródła** — przełącza między **Źródłami** i **Repozytoriami**; otwiera
  kartę edytora źródła lub repozytorium.
- **Media** — biblioteka multimediów; otwiera kartę edytora multimediów.
- **Ustawienia** — koło zębate na dole otwiera kartę Ustawienia.

Pasek boczny i panel Czat z agentem można zmienić w rozmiarze, przeciągając
dzielnik między panelami.

## Karty

Wszystko, co nie jest widokiem paska bocznego, otwiera się jako karta w obszarze
edytora: edytory osoby, rodziny, faktu, źródła, miejsca, repozytorium, zadania
i multimediów oraz **Drzewo genealogiczne**, **Ustawienia** i **Informacje o
oprogramowaniu stron trzecich**. Karty pozostają żywe przy przełączaniu między
nimi. Zamknij kartę jej przyciskiem zamykania, średnim przyciskiem myszy lub
`⌘W` / `Ctrl+W`; przeciągaj karty, aby zmienić ich kolejność. Przełączanie
kart jest zapisywane w historii nawigacji okna, więc **Wstecz** i **Dalej**
wracają do wcześniej odwiedzonych kart.

Gdy wszystkie karty są zamknięte, obszar edytora pokazuje rotującą próbkę
skrótów klawiszowych. Strona powitalna (Utwórz nowy projekt, Otwórz projekt i
lista ostatnich projektów) jest pokazywana w oknie bez projektu.

## Historia nawigacji

Każda odwiedzona lokalizacja — aktywna karta, a dla karty drzewa wyśrodkowana
osoba — jest zapisywana w jednej historii okna. Przyciski Wstecz i Dalej na
pasku tytułu, ich skróty i dwukrotne kliknięcie karty drzewa, aby ponownie
ustawić fokus, korzystają z tej samej historii. Przełączanie kart i ustawianie
fokusu na osobie dodają wpisy; zamknięcie karty pomija ją przy nawigacji wstecz.

## Język i daty

Język interfejsu podąża za systemem operacyjnym; nie ma ustawienia języka w
aplikacji. Dóru jest dostarczane w 17 językach. Preferencje regionalne dotyczące
porządku i separatora daty numerycznej również pochodzą z ustawień regionalnych
systemu operacyjnego, nawet gdy język interfejsu to angielski.

## Ustawienia

Karta **Ustawienia** ma cztery sekcje: **Dostawca AI**, **Motyw**,
**Diagnostyka** i **Informacje**. Zobacz [Ustawienia](settings.md).
