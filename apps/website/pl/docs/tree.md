---
source-hash: 7687863e47b7
---

# Praca z drzewem

Drzewo otwiera się jako interaktywne płótno. Wszystko poniżej dzieje się na
samym płótnie; lista osób znajduje się w widoku **Osoby** na lewym pasku
aktywności.

## Nawigacja

- **Przesuwaj** przeciągając tło, **powiększaj** kółkiem myszy lub trackpadem;
  przyciski powiększenia znajdują się w rogu płótna.
- **Wyśrodkuj** osobę dwukrotnym kliknięciem jej karty. Przyciski Wstecz/Dalej w oknie wracają do poprzednich kart i pozycji w drzewie.
- **Przodkowie i potomkowie** są zawsze pokazywani razem: rodzice i dziadkowie nad fokusem,
  dzieci pod nim.
- **Wyszukiwanie**: wpisz imię w polu wyszukiwania na pasku narzędzi i wybierz
  wynik, aby przejść do tej osoby.

## Karty

Każda karta pokazuje awatar z inicjałami, imię i nazwisko, lata życia (z † przy
osobach zmarłych) oraz małe plakietki z liczbą notatek, źródeł i multimediów.
Lewa krawędź oznacza linię ojca (niebieską) i matki (różową) na wykresach
przodków; ramka wyróżnienia oznacza osobę w centrum.

## Edycja

Wybierz kartę, aby pokazać pasek narzędzi akcji:

- **Dodaj dziecko / małżonka / rodzica** — obok osoby pojawia się nowa pusta
  karta; wpisz imię bezpośrednio w karcie i zatwierdź je znacznikiem wyboru
  (krzyżyk ją odrzuca).
- **Edytuj** — otwiera pełny edytor osoby jako kartę: imiona, płeć, daty
  urodzenia/śmierci ze wskaźnikiem jakości (*Dokładnie / Około / Przed / Po*) i
  pole tekstu swobodnego dla daty (np. data kalendarzowa „23 Nivôse”, która
  nie odpowiada gregoriańskiej), rodziny, wydarzenia, źródła, notatki i
  multimedia.
- **Usuń** — usuwa osobę z drzewa i z każdej rodziny.

Nowe (puste) drzewo pokazuje jedną pustą kartę: kliknij ją, wpisz imię i
nazwisko, zatwierdź znacznikiem wyboru, a pierwsza osoba pojawi się na płótnie.
Potem rozwijaj drzewo z samych kart.

## Rodziny

W pełnym edytorze osoby dodaj rodziców, partnera lub dzieci. Wpisz imię, aby
wybrać istniejącą osobę; chipy pokazują członków każdej rodziny. Usunięcie
osoby z rodziny albo usunięcie rodziny to jedno kliknięcie.

## Źródła i notatki

- **Cytowania źródeł**: dołącz źródło do osoby (z tytułem i autorem) lub użyj ponownie istniejącego źródła. Każde dołączenie to cytowanie z własną stroną, jakością i tekstem; edytuj je lub usuń z listy.
- **Notatki**: swobodne notatki badawcze dołączone do osoby. Każda notatka należy do jednego rekordu: dodaj ją, edytuj lub usuń w sekcji Notatki tego rekordu. Współdzielona notatka z zaimportowanego pliku GEDCOM jest kopiowana do każdego rekordu, który ją odwołuje.

## Adresy

Widok **Źródła** ma sekcję **Adresy**. Użyj jej do tworzenia, edytowania i
usuwania samodzielnych adresów. Adresy używane przez wydarzenia, repozytoria
lub nadawców pokazują liczbę użyć; usunięcie adresu odłącza go od tych
rekordów. Selektor adresu wydarzenia ma też akcje **Nowy adres** i **Edytuj
adres** do edycji adresu na miejscu.

## Zadania

Zadania mają datę utworzenia i datę przypomnienia. Zamknięcie zadania zmienia tylko jego status; osobna data ukończenia nie jest zapisywana. Większość edytorów ma sekcję **Zadania**: dodaj tam zadanie, a zostanie automatycznie powiązane z tym rekordem. Wyjątkami są edytor zadania i edytor nadawcy: karta zadania zachowuje Notatki i Multimedia, karta nadawcy nie ma sekcji Zadania, a powiązanie multimedialne nie jest celem zadań. Wydarzenia i imiona mają własną sekcję Zadania w swoim panelu załączników. Cytat ma tylko Notatki, więc zadania dotyczące dowodów dołączaj do jego źródła. **Powiązane z** łączy zadanie z jednym lub kilkoma rekordami w drzewie — osobą, rodziną, wydarzeniem, imieniem, źródłem, multimediami, miejscem, repozytorium, adresem lub dziełem, ale nie z innym zadaniem, nadawcą, cytatem ani powiązaniem multimedialnym; pozostaw puste dla samodzielnego zadania. Zadanie jest współdzielone: edycja w dowolnym miejscu aktualizuje ten sam rekord, a usunięcie powiązanego rekordu pozostawia zadanie na miejscu. Użyj **Dołącz istniejące zadanie**, aby ponownie wykorzystać współdzielone zadanie zamiast tworzyć nowe.

Dzieła, adresy, powiązania i relacje partner/dziecko w rodzinach mają te same sekcje Notatki, Źródła i Zadania co karty głównych encji. Kontakty należą do osoby, faktu, repozytorium lub nadawcy, których opisują, a nie do adresu. Zadania zachowują Notatki i Multimedia, ale nie mają Źródeł, Kontaktów, Współtwórców ani Zadań. Powiązanie multimedialne nie jest celem załączników. Współtwórcy są dostępni tylko na kartach osoby i rodziny.

## Multimedia

Zdjęcia to zwykłe pliki w folderze `media/` obok projektu. Dodawaj je z osoby, rodziny, źródła, miejsca, archiwum, zgłaszającego, dzieła, zadania lub adresu; sekcja **Powiązane z** na karcie multimediów zarządza rekordami, do których to multimedia jest dołączone. Każda karta multimediów zawiera dokładnie jeden plik. Kliknij podgląd, aby otworzyć kartę multimediów, gdzie możesz edytować tytuł i datę. Użyj gwiazdki w sekcji Multimedia na karcie celu, aby wybrać jego główne zdjęcie.

Rekord multimediów można powiązać z kilkoma celami albo z żadnym. **Odłącz od tego rekordu** usuwa jedno powiązanie i jest dostępne dla każdego powiązania, także ostatniego; multimedia pozostają w bibliotece. **Usuń multimedia** usuwa rekord i kopię jego pliku. Usunięcie rekordu docelowego usuwa tylko jego powiązania, więc rekord multimediów może pozostać bez powiązań. Multimedia zaimportowane z GEDCOM `OBJE` z kilkoma plikami stają się osobną kartą dla każdego pliku; alternatywne formaty `TRAN` nie są importowane.

## Kolejność

Listy, w których kolejność ma znaczenie — imiona, partnerzy i dzieci rodziny,
nazwy miejsc, wiersze adresu i uczestnicy wydarzeń — mają
kontrolki w górę/w dół. Kolejność jest zapisywana jako pozycja wiersza.
